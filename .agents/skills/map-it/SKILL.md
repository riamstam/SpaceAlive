---
name: map-it
description: Use when someone asks for projection mapping, including a simple request like “Let’s do mapping” in any language. Operate the projector and webcam, measure real objects, design an original audiovisual performance and check it on the physical scene.
---

# map-it

Treat a general request as a request for the finished performance. Run the tools yourself from the folder containing `package.json`. Use the user's language, give brief progress updates and handle technical decisions without handing a checklist to the user. Both a real webcam and projector are required. If blocked, pursue [diagnostics](references/troubleshooting.md) and ask only for the specific physical or permission step that remains.

## From room to performance

1. **Set up.** Read [setup](references/setup.md). Check the existing workspace before making changes. Save any working scene, production and HTML. Identify the main viewing position, equipment and light conditions. Install missing dependencies, start the server and open one output window on the projector. Verify the physical output, focus and fullscreen raster.
2. **Establish feedback.** Explain the light tests and capture. Confirm the person is ready and the frame is clear of private material. Connect the webcam and run the reversal probes. Inspect actual images. Fix weak contrast, clipping, drift, delay or wrong coverage and repeat until stable. Tell the person when they can step away. Keep the equipment fixed.
3. **Observe.** Study the black projection and illuminated images. Record visible forms, seams, surface properties, occlusions, shadows, real light sources and inaccessible zones in `scene/notes.md`. Let the evidence guide what can move. Avoid deciding on a visual concept before seeing the space.
4. **Measure and separate.** Run the [structured-light scan](references/calibration.md) on every new setup. Review coverage and confidence. Identify the objects yourself from the captures and derive [surface masks and local coordinates](references/scene-extraction.md) from the measured correspondence. Keep real gaps dark. Use fresh captures to check a returning setup before trusting stored measurements.
5. **Close the loop.** Project the mask test and recapture it with the same webcam. Inspect the expected and observed grids against the real objects yourself. Correct shifts, spill, missing regions and perspective, then capture again. Accept the fit with `--accept` only after the images agree. Report numerical accuracy only for independently observed landmarks. If a target is unreliable, rescan, narrow it or choose a more reliable one.
6. **Test an illusion.** Follow the [creative principles](references/creative-principles.md). Choose a physical feature and try one short original study on it. Capture the start, peak and release with the webcam. Judge anchoring, apparent scale, shadows and contrast. Refine what fails before expanding.
7. **Create the performance.** Replace the registration shader in `show/`. Build a full [audiovisual show](references/audio.md) with an intentional opening, development and ending, or a continuous installation if requested. Use original sound unless a silent piece is preferred. Check before audible playback. Keep each event reproducible on seek.
8. **Verify and deliver.** Run [on-site checks](references/testing.md) using the projector and camera. Check playback and replay on the real objects. Ask for the viewer's side check where needed. Close the camera, confirm shutdown, build and test `dist/show.html` at the calibrated output size. Deliver the playable file, editable work, startup instructions and any outstanding physical checks.

Keep setup images, device IDs and observations private. Do not publish the work or enable phone access without a request.
