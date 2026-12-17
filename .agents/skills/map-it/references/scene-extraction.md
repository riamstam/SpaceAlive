# Extract surfaces from the webcam scan

## Identify objects yourself

Use the real capture from [the phase scan](calibration.md). View `.run/s01/ambient.png` and `scene.png` alongside the rectified brightness, coverage, response and validity maps. Find coherent physical surfaces and trace their visible boundaries in `rect.png` using image analysis, contour extraction and your own visual inspection. Keep separate faces where the angle, motion or material changes. Use additional capture series for uncertain dark or reflective regions. Preserve seams, occlusions and small openings.

Coordinates in `rect.png` are already in the projector raster. For a region segmented in camera space, transfer only reliable samples using `xy[region & valid]`. Check depth discontinuities before interpolating. Never ask the owner to place markers, draw masks or supply pixel positions.

## Record the measured geometry

Edit `scene/layout.json` locally. Leave `projector` null on a new setup until verification writes the measured size. In `surfaces`, order the measured regions from background to foreground.

- Give each surface a unique `name`, a unique integer `id` in 1…65535 and an `outline` polygon of integer projector pixel pairs. Zero means black. Keep material and lighting properties in this file. Keep names and properties suitable for export.
- UVs default to the bounding rectangle of the visible outline. For a planar patch with clear perspective, derive a supporting quadrilateral from the scanned edges or a fitted plane. Store it as `uvFrame` in clockwise order from top left. It must enclose the outline. Its homography supplies local axes. Always keep the measured outline and coverage mask. Verify distortion on curved regions and split into patches as needed.
- The last surface wins. Local `holes` and global `blackout` are arrays of polygons. Holes clear the background underneath too. Global blackouts apply last.

## Verify through the same webcam

Keep the output fullscreen. Run `python -m calibration.verify s01 fit01`, replacing `s01` with the scan series and `fit01` with a fresh check name. It projects the measured masks and grid, photographs them, closes the webcam and returns the output to black. Starting a check blocks export and keeps the previous map on disk. A successful check saves a candidate in the private capture folder.

Inspect the images in `.run/fit01/` before continuing.

| Evidence | Decision |
| --- | --- |
| `support.png`, `grid.png` | Check the measured footprint, color separation and local axes. Small gaps between samples are interpolated. Unsupported areas remain dark. |
| `dark.png`, `lit.png`, `change.png` | Inspect light spill, missing regions and responses to uniform illumination. Check `medianChange` for each surface in `check.json`. |
| `expected.png`, `observed.png` | Compare where the test grid was expected and where it appears through the webcam. Cross-check against real boundaries in the scene. The prediction uses the same scan, so it cannot establish independent accuracy. |

`gridCorrelation` in `check.json` compares the predicted pattern to the photographed grid after subtracting the dark frame. Each surface needs at least 16 samples, visible contrast, a median light change of 3 or more and correlation of at least 0.2. These thresholds screen for a missing or misplaced pattern. A high score can still hide spill or a shift by a whole grid cell.

If anything misses, correct the boundaries and repeat under a new check name. Rescan if the geometry changed. Once you have inspected the images and confirmed the fit, run `python -m calibration.verify s01 fit01 --accept` with the same names yourself. This installs the latest passing candidate as `scene/map.bin` without reopening the webcam. Reload the output, restore fullscreen and check `pixels` against `projector`. Replace the diagnostic UV shader with the original show after checking registration.

## Distinguish solid boundaries from shadows

Check the black frame and the even field. A shadow may stay on its supporting plane. A protrusion can produce parallax. A signal gap alone is inconclusive.

For a scan, put either or both fields below in `.run/points.json`. The example uses **camera pixels** from the unchanged capture position and resolution.

```json
{"plane": [[15,18],[95,16],[91,68],[17,70]],
 "pairs": [[[31,27],[33,28]], [[69,39],[70,39]]]}
```

Run `python -m calibration.inspect .run/s01 .run/points.json`. Read `check.json` inside the series.

- Trace a clean patch on one plane as `plane`. RANSAC fits a homography on a training subset. `heldOut` reports residuals on remaining samples from the same scan, including outliers. Check the inlier fraction and inspect distortion and depth changes. `parallax.npy` contains measured minus predicted X and Y in projector pixels, with NaN for missing observations. In the PNGs, gray is zero and displacement is doubled. Choose sign and axis using a known protrusion. Use this as relative relief for lighting. It gives no metric depth.
- For `pairs` mark a physical target under even light, then the actual center of the projected marker in a separate capture. Each pair is target followed by observed light. Use reliable points on the same patch. The tool transforms both observations through the scan. Report rejected indices, count, median vector, median absolute distance and p90 in projector pixels. Include uncertainty in locating each point and the measured area. Without reliable pairs, report visual observations only.

## What changed?

New lighting calls for a new black frame and contrast check. Moving only the camera preserves the playback map but invalidates camera correspondence. A moved object affects both its old and new boundaries, its neighbors, shadows and revealed background. For global shifts, restore fullscreen, zoom and output resolution first. After moving the projector, changing optics or changing rooms, save the previous version and remap.
