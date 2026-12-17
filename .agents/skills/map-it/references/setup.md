# Set up a custom projection

You operate the software. Use the actual projector and webcam on the owner's computer. A hidden tab, a virtual display or a remote machine cannot verify the room. Open the output in a normal desktop browser that can reach the projector. Keep a single output tab. Ask the owner only for permissions, physical setup and observations you cannot make.

## What the person at home does

1. Pick a main viewing spot and check the view from the sides. Extend the desktop to the projector. Focus fine lines in the middle and at the edges. Fix zoom, keystone, resolution and the physical position. Disable automatic geometry changes and overscan where possible.
2. Set the lighting as it will be during playback. Keep it constant during measurements. Turn off adaptive brightness, sleep and screen savers. When available, lock camera focus, exposure and white balance after framing.
3. Place the lens near eye level at the main viewing spot. Include the whole target and some space around it. A modest offset from the projector helps reveal depth differences. Too much offset hides surfaces. Changing the laptop lid angle moves a built-in webcam.
4. Remove private items from the frame. Agree on camera use, light tests and sound. Help with display placement and permission dialogs as needed.

## Install dependencies and start the server

Check installed tools first. Use Node.js 20+ with npm, Python 3.9–3.13 with venv and current Chrome with WebGL 2. First installation needs internet access. Run from the project root. On macOS or Linux use the following commands.

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm start
```

On Windows use `py -m venv .venv` and `.venv\Scripts\python.exe -m pip install -r requirements.txt`. Leave the server running. In a second terminal activate the environment with `. .venv/bin/activate` or use the venv interpreter directly wherever a guide says `python`.

## Connect the output

1. Use the available desktop controls to open [output](http://127.0.0.1:8420/) in a single Chrome window. It starts black. If you like, open [controls](http://127.0.0.1:8420/remote) on the laptop. For a different port, set the same `PORT` in both terminals. Restarting the server requires reloading the windows.
2. Identify the projector in display settings. Press **D** in the output window to request the screen list if supported, then run `python control.py` to read `screens`. Move the window to the projector yourself if possible. Ask for help only when the desktop or browser requires it. Press **D** again to refresh. If unavailable, check the desktop arrangement manually.
3. Set browser zoom to 100%. Press **F** on the output. Run `python control.py status`. Require `live`, `visible` and `full`. The reported `pixels` are the CSS `viewport` times `dpr`, rounded. Compare with the OS output and projector input resolution. A browser cannot confirm optical alignment or internal scaling.
4. Run `python control.py test`, `python control.py swap` and `python control.py black` one at a time. The two halves must trade brightness. Check the outer border, stripes and focus. Correct clipping or scaling now. On an empty stage, **Test**, **Swap** and **Black** also work from the laptop controls.
5. The server creates local `scene/layout.json` and `scene/rig.json` from templates. Leave a new layout empty during capture. The scan reads the fullscreen pixel dimensions from the live browser. Verification records them in the layout. Never guess a resolution from the laptop screen.

## Required webcam check

Run `python control.py camera` and have the owner allow the browser permission prompt. Check `video` and `camera` in the status. For a different device, copy its `id` from `devices` into `camera.deviceId` in your local `scene/rig.json`. Requested `width` and `height` are preferences. `advanced` accepts supported video constraints. Verify the actual settings. The microphone is never requested. Run `python control.py off` and check fullscreen after permission prompts.

Run `python -m calibration.scan probe p01`. Inspect `.run/p01/black.png`, `test.png`, `swap.png`, `repeat.png` and `probe.json`.

- Confirm both halves change on the intended surfaces. The difference between repeats should be small compared with the reversal. Check for clipped detail, dark noise and banding on the actual targets. Frame averages can hide a local issue.
- In `transition` find when the difference to the final frame stabilizes. `receivedMs` includes drawing, capture, encoding and transfer. It is an end-to-end observation. Increase `waitMs` in the rig settings to allow settling. If the last frames still drift, adjust exposure or delay and repeat with a fresh name.
- To take a single photo of an existing projection use `python control.py photo check01`. It writes `.run/check01.png` and closes the stream. Repeated names overwrite files. For a sequence, use `camera`, `snap name --wait 800` and `off`, with cleanup in `finally`. Idle capture expires after three minutes.

Run another probe under a fresh name, for example `p02`. **The person can step away** once the second probe works without a prompt, fresh frames show the right scene and stable contrast, fullscreen holds, and further tests are agreed. Explain what to leave untouched. If access needs repeated confirmation or the view is blocked, keep the person involved. Ask them back for a side view and the sound check. Verify `camera: null` and the camera indicator after each session.
