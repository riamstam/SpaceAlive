"""Plane targets in drawing coordinates. No camera captures written to disk."""
import json
import sys
import time
import cv2
import numpy as np
if __package__:
    from .tide_sensor import sample, locate, emit, request
else:
    from tide_sensor import sample, locate, emit, request


class Detector:
    def __init__(self, h, targets):
        grid = np.indices((180, 320), dtype=np.float32)[::-1].transpose(1, 2, 0).copy()
        xy = cv2.perspectiveTransform(grid, h)
        self.regions = []
        for x, y, r in targets:
            if r <= 0:
                raise ValueError("Invalid radius")
            d = np.linalg.norm(xy - [x, y], axis=2) / r
            core, ring = d < .65, (d > .75) & (d < 1)
            if min(core.sum(), ring.sum()) < 12 or any(
                    np.any(edge < 1) for edge in (d[0], d[-1], d[:, 0], d[:, -1])):
                raise ValueError("Target too small or cropped. Reframe the camera.")
            self.regions.append((core, ring))

    def read(self, frame, base):
        states = []
        for core, ring in self.regions:
            if np.percentile(base[core | ring], 20) < 48:
                states.append(None)
                continue
            ratio = frame / np.maximum(base, 1)
            outer = np.median(ratio[ring])
            if outer < .62 or outer > 1.65:
                states.append(None)
                continue
            mask = np.uint8(core & (ratio < .70 * outer))
            _, _, stats, _ = cv2.connectedComponentsWithStats(mask)
            area = stats[1:, 4].max(initial=0) / core.sum()
            states.append(True if area > .16 else False if area < .04 else None)
        return states


def run(targets):
    time.sleep(2)
    h = None
    for _ in range(10):
        h = locate(np.median([sample() for _ in range(5)], 0).astype('uint8'))
        if h is not None:
            break
    if h is None:
        raise RuntimeError('Check seven markers, focus and camera orientation')
    detector = Detector(h, targets)
    emit(mode='play')
    time.sleep(2)
    # Example targets use constant luminance with a six-second texture cycle.
    frames = []
    end = time.monotonic() + 7
    while time.monotonic() < end:
        frames.append(sample())
        time.sleep(.055)
    if len(frames) < 12:
        raise RuntimeError('Not enough camera frames')
    base = np.median(frames, 0)
    del frames
    if None in detector.read(base, base):
        raise RuntimeError('Targets too dark. Check light and exposure.')
    emit(ready=True)
    history = []
    while True:
        history.append(sample())
        if len(history) == 3:
            emit(states=detector.read(np.median(history, 0), base))
            history.pop(0)
        time.sleep(.025)


if __name__ == '__main__':
    try:
        run(json.loads(sys.argv[1]))
    except Exception as exc:
        emit(error=str(exc))
    finally:
        try:
            request('off')
        except Exception:
            pass
