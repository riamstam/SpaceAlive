# Camera-to-projector scan

Complete [the camera check](setup.md) first. On a new installation, measure the real correspondence between the webcam and projector before defining surfaces. Nothing in the scene should move during a sequence.

## Capture and reprocess

```sh
python -m calibration.scan capture s01
```

This projects gray fields and phase-shifted stripes along both axes. It closes the stream, blacks out the output and decodes the series. Use a new name for each capture. After interruption verify `off` and `black` and start a fresh series. To recalculate from the saved frames without hardware, run `python -m calibration.scan decode s01`.

Inspect `ambient.png` and `scene.png` in color. They show the actual space under black and mid-gray projection. Use the other captures to cross-check ambiguous shapes. The script copies the profile, actual camera settings and sizes into `.run/s01/config.json`. The decoder uses four shifts per frequency. A broad pattern resolves the first position and shorter periods refine it.

- Raise `minPeriodPx` if the finest stripes blend together. Refocus before deciding to use coarser stripes.
- `minAmplitude` is the minimum modulation across frequencies in 8-bit intensity units. `maxResidualPx` bounds the last refinement step along the worse axis. Start with the defaults and inspect local evidence. To try other thresholds, copy the saved series and change just these two settings in the copy. Frequencies, order, dimensions, region and gray levels must match the capture.
- `levels` starts at zero and rises to at most 255. Inspect the `flat-*.png` files for saturation and low signal. For dark material try a new series at another exposure. Set `focus` in `scene/rig.json` to `[x0,y0,x1,y1]` in projector pixels to illuminate only a rectangle. Right and bottom ends are exclusive. Verify shared landmarks before borrowing data from another series.

## Read the results

| File inside the series | What to use |
| --- | --- |
| `dense.npz` | `xy[y,x]` gives a fractional projector position for a camera pixel only where `valid[y,x]` is true. Pixel centers start at (0,0) in the top left. X increases right and Y down. `projector` is width, height. |
| `amplitude.png`, `residual.png`, `valid.png` | Camera-space diagnostics. Amplitude is displayed at 2× and residual at 16×, clipped to 255. Use the unscaled NPZ arrays for calculations. |
| `rect.png`, `coverage.png` | A mid-gray capture resampled onto the projector raster, and smoothed sample density. Interpolation can blend opposite sides of a boundary. Check the original frames and valid samples. |
| `response.png` | Brightest field minus black in projector space. NPZ `response` rows follow `xy[valid]` and columns follow `levels`. Compare medians within each material, away from edges. |
| `quality.json` | Sample count, camera coverage, amplitude, final refinement and relative response. Assess these again within target areas. |

Exposure, viewing angle, ambient light and gamma affect the entire response. Automatic exposure can make comparisons meaningless. For color, capture neutral and separate color patches with fixed white balance, check each channel for clipping and inspect by eye.

Strong modulation can still come from indirect light or a wrong phase cycle. On shiny areas, move a small spot and check where its reflection lands. Treat weak areas as unknown. Validate alignment with [physical landmarks](scene-extraction.md).

## Move from measurements to a scene

Inspect the files with an image viewer. Record the series name and observations in `scene/notes.md`. Identify usable objects across different depths and materials. Confirm that coverage exists where each effect will land. Repeat the scan after correcting a failed measurement. Then [create and verify the masks](scene-extraction.md) yourself.
