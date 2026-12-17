"""Build local UVs and masks inside the measured projector footprint."""
import cv2
import numpy as np


def resolution(pair):
    if not isinstance(pair, list) or len(pair) != 2 or not all(
            type(n) is int and 2 <= n <= 8192 for n in pair):
        raise ValueError("Set projector to [width, height] in scene/layout.json")
    return tuple(pair)


def polygon(points, size):
    p = np.asarray(points)
    if (p.ndim != 2 or p.shape[1] != 2 or len(p) < 3 or p.dtype.kind not in "iu"
            or (p < 0).any() or (p >= size).any()):
        raise ValueError("Expected at least 3 integer [x,y] pairs inside the image")
    p = p.astype(np.int32)
    if cv2.contourArea(p) == 0:
        raise ValueError("Degenerate polygon")
    return p


def build(plan, support):
    w, h = resolution(plan["projector"])
    atlas = np.zeros((h, w, 4), dtype="<u2")
    owner = atlas[:, :, 0]
    names, ids = set(), set()
    for part in plan["surfaces"]:
        ident, name = part["id"], part["name"]
        if type(ident) is not int or not 1 <= ident <= 65535 or ident in ids:
            raise ValueError("Surface IDs must be unique integers in 1..65535")
        if not isinstance(name, str) or not name.strip() or name in names:
            raise ValueError("Expected a unique surface name")
        ids.add(ident)
        names.add(name)
        outline = polygon(part["outline"], (w, h))
        x, y, dx, dy = cv2.boundingRect(outline)
        bounds = [[x, y], [x+dx-1, y], [x+dx-1, y+dy-1], [x, y+dy-1]]
        q = polygon(part.get("uvFrame", bounds), (w, h))
        if (len(q) != 4 or not cv2.isContourConvex(q)
                or cv2.contourArea(q, oriented=True) <= 0):
            raise ValueError(f"{name}: use convex TL, TR, BR, BL for UV")
        if any(cv2.pointPolygonTest(q, tuple(map(float, pt)), False) < 0 for pt in outline):
            raise ValueError(f"{name}: UV corners must enclose outline")
        mask = cv2.fillPoly(np.zeros((h, w), np.uint8), [outline], 1)
        # Clear the background under cutouts as well as the visible foreground.
        atlas[mask != 0] = 0
        for hole in part.get("holes", []):
            cv2.fillPoly(mask, [polygon(hole, (w, h))], 0)
        iy, ix = np.nonzero(mask)
        if not len(ix):
            raise ValueError(f"{name}: empty mask")
        matrix = cv2.getPerspectiveTransform(q.astype("f"), np.float32([[0,0],[1,0],[1,1],[0,1]]))
        uv = cv2.perspectiveTransform(np.stack([ix, iy], 1)[None].astype("f"), matrix)[0]
        atlas[iy, ix, 2:] = np.rint(uv.clip(0, 1)*65535).astype("<u2")
        owner[iy, ix] = ident

    for cut in plan.get("blackout", []):
        mask = cv2.fillPoly(np.zeros((h, w), np.uint8), [polygon(cut, (w, h))], 1)
        atlas[mask != 0] = 0
    if support.dtype != np.bool_ or support.shape != (h,w):
        raise ValueError("Expected measured support in projector space")
    atlas[~support] = 0
    grid = np.zeros((h, w, 3), np.uint8)
    for i, part in enumerate(plan["surfaces"]):
        mask = owner == part["id"]
        if not mask.any():
            raise ValueError(f"{part['name']}: hidden or outside measured coverage")
        dist = cv2.distanceTransform(np.pad(mask.astype("uint8"), 1), cv2.DIST_L2, 5)[1:-1, 1:-1]
        atlas[mask, 1] = dist[mask].round()
        uv = atlas[mask, 2:].astype("f")/65535
        lines = np.min(abs(uv*8 - np.rint(uv*8)), axis=1) < .025
        weight = np.where(lines | (dist[mask] <= 2), 1, .2)
        tint = cv2.cvtColor(np.uint8([[[(i*71) % 180, 190, 185]]]), cv2.COLOR_HSV2BGR)[0, 0]
        color = weight[:, None]*tint
        color[(uv < .06).all(axis=1)] = 235
        grid[mask] = color
    return atlas, grid
