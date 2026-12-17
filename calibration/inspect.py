"""Check a reference plane and independent landmark observations in camera pixels."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np

from .atlas import polygon
from .scan import save, write_report


def stats(errors):
    lengths = np.linalg.norm(errors, axis=1)
    return dict(count=len(errors), medianDeltaPx=np.median(errors, axis=0).tolist(),
                medianPx=float(np.median(lengths)), p90Px=float(np.percentile(lengths, 90)))


def plane(scan, points, threshold):
    ok = scan["valid"]
    region = polygon(points, ok.shape[::-1])
    mask = cv2.fillPoly(np.zeros_like(ok, dtype=np.uint8), [region], 1)
    y, x = np.nonzero(ok & (mask > 0))
    if len(x) < 30:
        raise ValueError("Too few reliable samples in plane")
    train = (x + 3*y) % 5 != 0
    camera = np.float32(np.stack((x,y), axis=-1))
    projected = scan["xy"][y, x]
    if train.sum() < 20 or (~train).sum() < 6:
        raise ValueError("Need samples distributed over both axes")
    H, keep = cv2.findHomography(camera[train], projected[train], cv2.RANSAC, threshold)
    if H is None or keep.sum() < 12:
        raise ValueError("Cannot fit reference plane")
    predicted = cv2.perspectiveTransform(camera[None], H)[0]
    error = stats((projected - predicted)[~train])
    data = dict(cameraToProjector=H.tolist(), inliers=int(keep.sum()),
                training=int(train.sum()), heldOut=error)
    coords = np.indices(ok.shape, dtype="f")[::-1].transpose(1,2,0).copy()
    offsets = scan["xy"] - cv2.perspectiveTransform(coords, H)
    offsets[~ok] = np.nan
    return data, offsets


def landmarks(scan, pairs):
    # Compare independently marked physical points with observed light, never
    # compare a fitted model against its own generated points.
    valid, xy = scan["valid"], scan["xy"]
    errors, rejected = [], []
    for i, pair in enumerate(pairs):
        p = np.asarray(pair)
        if p.shape != (2,2) or p.dtype.kind not in "iu":
            raise ValueError("Use [[targetX,targetY],[lightX,lightY]] in camera pixels")
        if (p < 0).any() or (p >= valid.shape[::-1]).any() or not valid[p[:,1],p[:,0]].all():
            rejected.append(i)
            continue
        target, actual = xy[p[:,1],p[:,0]]
        errors.append(actual-target)
    return dict(rejected=rejected, measured=stats(np.asarray(errors)) if errors else None)


def inspect(folder, spec):
    with np.load(folder/"dense.npz") as file:
        scan = {k:file[k] for k in ("xy", "valid", "projector")}
    report = {}
    if "plane" in spec:
        report["plane"], offset = plane(scan, spec["plane"], spec.get("ransacPx", 2))
        np.save(folder/"parallax.npy", offset)
        for i, label in enumerate(["x", "y"]):
            image = np.where(scan["valid"], 128 + offset[:,:,i]*2, 0)
            save(folder/f"parallax-{label}.png", image)
    if "pairs" in spec:
        report["landmarks"] = landmarks(scan, spec["pairs"])
    if not report:
        raise ValueError("Provide plane or pairs")
    write_report(folder/"check.json", report)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("spec", type=Path)
    args = parser.parse_args()
    inspect(args.folder, json.loads(args.spec.read_text()))
