"""Check the projected grid, then accept the latest fit after inspecting its images."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re

import cv2
import numpy as np

from control import RUN
from .atlas import build, resolution
from .scan import save, session, write_report

LAYOUT = Path("scene/layout.json")
VERIFICATION = Path("scene/verification.json")


def replace(path, data):
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_bytes(data)
    temp.replace(path)


def measured_support(scan):
    """Allow interpolation only near a valid phase sample. Preserve large gaps."""
    w, h = scan["projector"]
    valid = scan["valid"]
    if not valid.any():
        raise ValueError("No valid camera samples")
    x, y = np.rint(scan["xy"][valid]).astype(int).T
    missing = np.ones((h, w), np.uint8)
    missing[y.clip(0, h-1), x.clip(0, w-1)] = 0
    radius = max(1.5, 1.25 * max(w / valid.shape[1], h / valid.shape[0]))
    return cv2.distanceTransform(missing, cv2.DIST_L2, 5) <= radius


def camera_view(scan, raster):
    """Predict where each projector pixel lands in the camera image."""
    return cv2.remap(raster, scan["xy"], None, cv2.INTER_NEAREST) * scan["valid"]


def gray(frame):
    return cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY).astype("f")


def response(plan, labels, dark, lit):
    delta = gray(lit) - gray(dark)
    result = []
    for part in plan["surfaces"]:
        values = delta[labels == part["id"]]
        result.append(dict(name=part["name"], samples=int(values.size),
                           medianChange=float(np.median(values)) if values.size else None))
    return result, delta


def grid_match(predicted, observed):
    """Compare the pattern within one surface, independent of mean brightness."""
    if predicted.size < 16:
        return None
    x = predicted - predicted.mean()
    y = observed - observed.mean()
    sx, sy = x.std(), y.std()
    if sx < 1 or sy < 1:
        return None
    return float(np.mean(x * y) / (sx * sy))


def verify(series, folder):
    # A failed or interrupted recheck must block export even for an unchanged layout.
    # Keep the last map on disk until a replacement has been reviewed.
    VERIFICATION.unlink(missing_ok=True)
    original = LAYOUT.read_bytes()
    plan = json.loads(original)
    if not plan["surfaces"]:
        raise ValueError("Identify surfaces from the scan before checking their masks")
    config = json.loads((series/"config.json").read_text())
    with np.load(series/"dense.npz") as file:
        scan = {k:file[k] for k in ("projector","xy","valid")}
    size = scan["projector"].tolist()
    if config["projector"] != size or config["video"] != list(scan["valid"].shape[::-1]):
        raise ValueError("Scan dimensions disagree with its capture settings")
    if plan.get("projector") is not None and list(resolution(plan["projector"])) != size:
        raise ValueError("Saved layout and camera scan have different projector sizes")
    plan["projector"] = size
    support = measured_support(scan)
    atlas, grid = build(plan, support)
    owner = atlas[:,:,0].copy()
    labels = camera_view(scan, owner)
    with session(folder) as (current, capture):
        if current["projector"] != size or current["video"] != config["video"]:
            raise ValueError("Camera or output resolution changed since the scan")
        if current["actual"].get("deviceId") != config["actual"].get("deviceId"):
            raise ValueError("Camera changed since the scan")
        dark = capture(np.zeros_like(owner, dtype="uint8"))
        lit = capture(np.uint8(owner > 0) * 160)
        actual = capture(grid)
    save(folder/"dark.png", dark)
    save(folder/"lit.png", lit)
    save(folder/"observed.png", actual)
    save(folder/"grid.png", grid)
    save(folder/"support.png", support * 255)
    expected = cv2.remap(grid, scan["xy"], None, cv2.INTER_NEAREST)
    expected[~scan["valid"]] = 0
    save(folder/"expected.png", expected)
    readings, delta = response(plan, labels, dark, lit)
    save(folder/"change.png", delta)
    prediction = gray(expected)
    observed = gray(actual) - gray(dark)
    for part, row in zip(plan["surfaces"], readings):
        mask = labels == part["id"]
        row["gridCorrelation"] = grid_match(prediction[mask], observed[mask])
    write_report(folder/"check.json", dict(series=series.name, surfaces=readings))
    if any((row["medianChange"] or 0) < 3 for row in readings):
        raise ValueError("Missing or weak response on a target. Inspect the check images and rescan.")
    weak = [row["name"] for row in readings if (row["gridCorrelation"] or 0) < .2]
    if weak:
        raise ValueError("Missing or mismatched grid on: " + ", ".join(weak) +
                         ". Inspect expected.png and observed.png and repeat the check.")
    if LAYOUT.read_bytes() != original:
        raise RuntimeError("Layout changed during verification. Run the check again.")
    source = (json.dumps(plan, indent=2)+"\n").encode()
    packed = hashlib.sha256(source).digest() + gzip.compress(atlas.tobytes(), compresslevel=5, mtime=0)
    (folder/"candidate.bin").write_bytes(packed)
    replace(LAYOUT, source)
    fit = dict(series=series.name, check=folder.name, approved=False,
               mapHash=hashlib.sha256(packed).hexdigest())
    replace(VERIFICATION, json.dumps(fit).encode())
    print("Inspect expected.png and observed.png against the real objects. If aligned, run")
    print(f"python -m calibration.verify {series.name} {folder.name} --accept")


def accept(series, folder):
    """Install only the latest passing candidate, without opening the webcam again."""
    fit = json.loads(VERIFICATION.read_bytes()) if VERIFICATION.exists() else {}
    if (fit.get("series") != series.name or fit.get("check") != folder.name
            or fit.get("approved") is not False):
        raise ValueError("No matching pending check. Verify the current masks again.")
    packed = (folder/"candidate.bin").read_bytes()
    if (hashlib.sha256(packed).hexdigest() != fit["mapHash"]
            or hashlib.sha256(LAYOUT.read_bytes()).digest() != packed[:32]):
        raise ValueError("Layout or candidate changed. Verify the current masks again.")
    replace(RUN/"grid.png", (folder/"grid.png").read_bytes())
    replace(LAYOUT.with_name("map.bin"), packed)
    fit["approved"] = True
    replace(VERIFICATION, json.dumps(fit).encode())
    print("Map installed. Reload the output and restore fullscreen.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("series", help="Existing phase scan name")
    parser.add_argument("check", help="Check name")
    parser.add_argument("--accept", action="store_true", help="Install the fit after visual inspection")
    args = parser.parse_args()
    if not all(re.fullmatch(r"[a-zA-Z0-9_-]+", n) for n in (args.series, args.check)):
        parser.error("Use local series names without paths")
    action = accept if args.accept else verify
    action(RUN/args.series, RUN/args.check)
