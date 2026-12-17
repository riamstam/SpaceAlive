# Testing and delivery

## On-site acceptance

1. Check `python control.py status`, fullscreen and the actual projection. Inspect edges, adjacent masks, gaps, orientation, shadows, saturation and highlights. Compare black and several brightness levels from the primary and side positions. Finish camera-based measurements before moving the camera.
2. Stop and seek, for example `python control.py seek 1.25`. Using the authorized webcam, run `python control.py photo at-125` to save a control frame. Repeat for the start, peak, contact and release. The last visible frame precedes `duration`. The output clears at the end. Seek back with the same seed and compare.
3. Once sound is agreed, test playback, pause, seeks while playing and paused, resume, restart, mute, levels, stop and replay. Use the [optional controls](http://127.0.0.1:8420/remote) or keyboard. Watch the image itself and listen for drift at sharp contacts. Quantifying physical delay requires an external measurement of both light and sound. Playback controls lock during capture.
4. Compare `fps` during demanding movement with the output refresh rate. Paused frames need no continuous rendering. Check `audio`, `rms`, `underruns` and audible dropouts. Restart several times. For continuous work, seek far ahead, check seams and run for the intended duration on the intended equipment. Compare memory, temperature, frame rate and sound with startup and log elapsed time.
5. For optional phone control, run `npm run lan` instead of `npm start` on a trusted network. Reload both windows. **Pair phone** on the laptop controls shows a QR code and URL. Anyone with the link on that subnet can control playback until server restart. HTTP is unencrypted. Camera, snapshots and calibration commands are loopback-only. Test the phone and verify the previous key expires on restart.
6. Before stopping the local server, finish with `python control.py off` and `python control.py black`. Check `camera: null` and the hardware indicator. Keep setup notes in `scene/notes.md`. For playback, share only the reviewed HTML. For editable work, keep a separate private backup of the scene and show. Git ignores local site data and exports.
7. Back up the last good export. Run `npm run build` with a current, nonempty map. After closing the camera and stopping the server, open `dist/show.html` in Chrome at the same resolution. **F** enters fullscreen. Click, **Enter** or **R** starts over. **P** pauses or resumes. **M** toggles sound. Left and right seek five seconds. Up and down change brightness. Space stops. Compare key frames, sound and replay with the local output.

## Software regression tests for maintainers

These checks cannot replace a live webcam or a projector for mapping.

After [installing the local tools](setup.md), run these from the project root without a browser.

```sh
npm test
.venv/bin/python -m unittest discover -s tests -v
```

- Python tests cover synthetic geometry, occlusion, a cutout, a different camera resolution, noise, missing signal and a depth step. They also check grid alignment, stale approvals and cleanup after capture failure. Measurements describe the model only.
- Node tests cover time transitions, deterministic events, source scheduling and the phone pairing rules. The 24-hour time sweep is accelerated.

### Browser test

Run `npm run smoke` with Chrome installed, `playwright-core` from the development dependencies and Python in `.venv`. Set `PYTHON` to an alternate interpreter path if needed. In a restricted macOS sandbox, use a built-in browser for inspection if available. Request execution outside the sandbox with a disposable profile for the Chrome test.

The test uses a disposable workspace, a separate browser profile, software WebGL, simulated camera frames and muted audio. It checks the black initial output, control messages, camera probe, phase scan, projected mask recapture, camera shutdown, pixels after replay, offline export and Web Audio on zero samples. It substitutes a test production in the temporary workspace. Test your own show separately.
