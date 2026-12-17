"""Capture into new private series only. Decode saved series without hardware."""
import argparse
from contextlib import contextmanager
import json
from pathlib import Path
import re
import time

import cv2
import numpy as np

from control import command, image_data, scene_data, RUN
from .atlas import resolution
from .phase import decode, patterns, rectify


def save(path, frame):
    if not cv2.imwrite(str(path), np.clip(frame, 0, 255).astype("uint8")):
        raise OSError(path)


def check(size=None, camera=None):
    state = command()
    if not (state.get("live") and state["full"] and state["visible"]):
        raise RuntimeError("A visible fullscreen output window is required")
    if size and state["pixels"] != list(size):
        raise RuntimeError("Output resolution changed. Check the projector and fullscreen mode.")
    if camera and (not state["camera"] or state.get("video") != camera):
        raise RuntimeError("Camera disconnected or resolution changed")
    return state


@contextmanager
def session(folder):
    cfg = scene_data("rig")
    size = resolution(check()["pixels"])
    cfg["projector"] = list(size)
    levels = cfg["levels"]
    if (len(levels) < 3 or levels[0] != 0 or sorted(set(levels)) != levels or
            not all(type(v) is int and 0 <= v <= 255 for v in levels)):
        raise ValueError("Use ascending 8-bit levels from zero")
    folder.mkdir(mode=0o700, parents=True, exist_ok=False)
    try:
        command("black")
        state = command("camera", camera=cfg["camera"])
        video = cfg["video"] = state["video"]
        check(size, video)
        cfg["actual"] = state["camera"]
        (folder/"config.json").write_text(json.dumps(cfg, indent=2))
        time.sleep(1)

        def capture(pattern=None, wait=None):
            check(size, video)
            args = {"wait": cfg["waitMs"] if wait is None else wait}
            if pattern is not None:
                ok, data = cv2.imencode(".png", pattern)
                if not ok:
                    raise RuntimeError("Cannot encode pattern")
                args["png"] = image_data(data)
            data = command("capture" if pattern is not None else "snap", **args)
            frame = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
            check(size, video)
            if frame is None or list(frame.shape[:2][::-1]) != video:
                raise RuntimeError("Unexpected frame size")
            return frame
        yield cfg, capture
    finally:
        try:
            command("off")
        finally:
            command("black")


def probe(folder):
    with session(folder) as (cfg, capture):
        w,h = cfg["projector"]
        test = np.full((h,w), 35, np.uint8)
        test[:, :w//2] = 215
        black = capture(np.zeros_like(test))
        save(folder/"black.png", black)
        first = capture(test)
        save(folder/"test.png", first)
        started = time.monotonic()
        frames = []
        for i in range(5):
            frame = capture(250-test if not i else None, 0 if i < 3 else cfg["waitMs"])
            frames.append((round(1000*(time.monotonic()-started)), frame))
        save(folder/"swap.png", frames[-1][1])
        repeat = capture(test)
        save(folder/"repeat.png", repeat)

    def gray(im):
        return cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype("f")
    delta = gray(frames[-1][1]) - gray(first)
    changed = abs(delta) >= 15
    signal = np.mean(abs(delta[changed])) if changed.any() else 0
    noise = np.mean(abs(gray(first)-gray(repeat))[changed]) if changed.any() else None
    report = {
        "brighterFraction": float(np.mean(delta >= 15)),
        "darkerFraction": float(np.mean(delta <= -15)),
        "meanChange": float(signal), "repeatDifference": None if noise is None else float(noise),
        "clippedFraction": float(np.mean(np.maximum(gray(first), gray(frames[-1][1])) >= 250)),
        "transition": [{"receivedMs": t, "meanDifferenceToFinal": float(np.mean(
            abs(gray(im)-gray(frames[-1][1]))[changed])) if changed.any() else None}
            for t, im in frames]
    }
    write_report(folder/"probe.json", report)
    if noise is None or signal < 3*noise or min(report["brighterFraction"], report["darkerFraction"]) < .001:
        raise RuntimeError("Weak or unstable reversal. Inspect probe frames before scanning.")


def write_report(path, data):
    text = json.dumps(data, indent=2, allow_nan=False)
    path.write_text(text+"\n")
    print(text)


def acquire(folder):
    with session(folder) as (cfg, capture):
        for name, pattern in patterns(cfg):
            frame = capture(pattern)
            if name == "flat-0":
                save(folder/"ambient.png", frame)
            if name == f"flat-{cfg['levels'][len(cfg['levels'])//2]}":
                save(folder/"scene.png", frame)
            save(folder/(name+".png"), cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY))
            print(name, flush=True)


def process(folder):
    cfg = json.loads((folder/"config.json").read_text())

    def read(name):
        frame = cv2.imread(str(folder/(name+".png")), cv2.IMREAD_GRAYSCALE)
        if frame is None or list(frame.shape[::-1]) != cfg["video"]:
            raise ValueError("Missing or incompatible frame: "+name)
        return frame

    scan = decode(cfg, read)
    valid = scan["valid"]
    save(folder/"valid.png", valid*255)
    save(folder/"residual.png", scan["residual"]*16)
    save(folder/"amplitude.png", scan["amplitude"]*2)
    if not valid.any():
        raise ValueError("No reliable correspondences")
    levels = cfg["levels"]
    flats = [read(f"flat-{level}") for level in levels]
    response = np.stack([a[valid] for a in flats], axis=1)
    scan["levels"] = np.asarray(levels)
    scan["response"] = response
    np.savez_compressed(folder/"dense.npz", **scan)
    rect, weights = rectify(scan, flats[len(levels)//2])
    gain, _ = rectify(scan, flats[-1].astype("f")-flats[0])
    save(folder/"rect.png", rect)
    save(folder/"response.png", gain)
    save(folder/"coverage.png", weights*255)
    write_report(folder/"quality.json", {
        "samples":int(valid.sum()), "cameraFraction":float(valid.mean()),
        "medianAmplitude":float(np.median(scan["amplitude"][valid])),
        "p90FinalStepPx":float(np.percentile(scan["residual"][valid], 90)),
        "levels":levels, "medianResponse":np.median(response, axis=0).tolist(),
        "clippedFraction":float(np.mean(response[:, -1] >= 250))
    })


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["probe", "capture", "decode"])
    parser.add_argument("name")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-zA-Z0-9_-]+", args.name):
        parser.error("Use a new series name, letters, digits, hyphens or underscores")
    folder = RUN/args.name
    if args.action == "probe":
        probe(folder)
    else:
        if args.action == "capture":
            acquire(folder)
        process(folder)
