"""Pure phase-shift patterns and decoder. Coordinates are zero-based pixel centres."""
import cv2
import numpy as np


def frequencies(n, period):
    if not 6 <= period:
        raise ValueError("Increase minPeriodPx")
    result = [.8]
    end = max(1, n // period)
    while result[-1]*3 < end:
        result.append(result[-1]*3)
    if result[-1] < end:
        result.append(float(end))
    return result


def patterns(cfg):
    w, h = cfg["projector"]
    focus = cfg.get("focus")
    mask = np.ones((h, w), "uint8")
    if focus:
        x0, y0, x1, y1 = focus
        if not (0 <= x0 < x1 <= w and 0 <= y0 < y1 <= h):
            raise ValueError("Invalid focus region")
        mask[:] = 0
        mask[y0:y1, x0:x1] = 1
    for level in cfg["levels"]:
        yield f"flat-{level}", mask * level
    for axis, n in enumerate((w, h)):
        t = (np.arange(n)+.5)/n - .5
        for i, freq in enumerate(frequencies(n, cfg["minPeriodPx"])):
            for step in range(4):
                line = np.rint(125+110*np.cos(2*np.pi*(freq*t+step/4))).astype("uint8")
                yield f"phase-{axis}-{i}-{step}", mask * (line if not axis else line[:, None])


def decode(cfg, read):
    values = []
    amplitude = residual = None
    for axis, n in enumerate(cfg["projector"]):
        position = 0
        for i, freq in enumerate(frequencies(n, cfg["minPeriodPx"])):
            a,b,c,d = [read(f"phase-{axis}-{i}-{j}").astype("f") for j in range(4)]
            phase = np.arctan2(d-b, a-c)/(2*np.pi)
            amp = np.hypot(d-b, a-c)/2
            amplitude = amp if amplitude is None else np.minimum(amplitude, amp)
            unwrapped = (phase + np.rint(freq*position-phase))/freq
            if i:
                # A wrong cycle often disagrees with earlier estimates. Report
                # final-step displacement in projector pixels for each axis.
                delta = abs(unwrapped - position)*n
            position = unwrapped
        residual = delta if residual is None else np.maximum(residual, delta)
        values.append(n*(position+.5)-.5)
    xy = np.stack(values, axis=-1)
    w, h = cfg["projector"]
    x0, y0, x1, y1 = cfg.get("focus") or (0, 0, w, h)
    valid = (amplitude >= cfg["minAmplitude"]) & (residual <= cfg["maxResidualPx"])
    valid &= ((xy >= (x0-.5, y0-.5)) & (xy < (x1-.5, y1-.5))).all(axis=2)
    return dict(xy=xy, valid=valid, amplitude=amplitude, residual=residual,
                projector=np.array([w,h]))


def rectify(scan, field, sigma=1.6):
    w, h = scan["projector"]
    ok = scan["valid"]
    x, y = np.rint(scan["xy"][ok]).astype(int).T
    idx = np.clip(y, 0, h-1)*w + np.clip(x, 0, w-1)

    def splat(values=None):
        data = np.bincount(idx, values, minlength=w*h).reshape(h,w).astype("f")
        return cv2.GaussianBlur(data, (0,0), sigma, borderType=cv2.BORDER_CONSTANT)

    weights = splat()
    out = splat(field[ok])/np.maximum(weights, .00001)
    out[weights < .005] = 0
    return out, weights
