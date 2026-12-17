# SpaceAlive · 万物有灵

[简体中文](README.zh-CN.md) · [MIT](LICENSE) · v0.1.0

Turn a wall into an interactive aquarium. Two jellyfish follow a continuous loop through a pair of flowers, a bubble jar and a tank. Move your pointer or cast a shadow over a flower to hear a chime and send a ripple across its petals.

![Tide Garden running in Chrome](docs/tide.png)

### Try it in a browser

Download the repository and open [show/tide.html](show/tide.html) locally in Chrome. Click to enable sound. Move over the flowers or tank. **M** toggles sound and **Space** blacks out the picture. This standalone demo works offline without a camera.

### Use a phone as the camera

The experimental shadow tracker uses a flat 16:9 projection area. For the Windows setup below, install Node.js 22+, Python 3.12, Chrome and OpenSSL (included with Git for Windows). Connect the computer and phone to the same trusted private network.

```powershell
git clone https://github.com/riamstam/SpaceAlive.git
cd SpaceAlive
npm ci
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run tide
```

1. Extend the desktop. By default Chrome opens at desktop coordinates `1920,0`. For a different arrangement, set `$env:PROJECTOR_POSITION="2560,0"` to a point on the projector before launching.
2. On the computer, use the QR code in the Chinese control panel. If needed open [the local remote](http://127.0.0.1:8420/remote). Verify the temporary HTTPS certificate fingerprint against the console before proceeding. Stop if you cannot verify it.
3. Fix the phone horizontally with all seven markers in view. Allow the rear camera, then tap **开启指影互动** (enable shadow interaction). Keep hands clear for about 30 seconds until **指影已就绪** appears. Pass a shadow over a lit flower. Other objects can trigger it too.
4. Press **X** in the projection window to exit. Use the phone disconnect button to stop capture. Blackout alone leaves capture active.

### Map your own room

The [map-it workflow](.agents/skills/map-it/SKILL.md) covers structured light, masks and verification. Use `npm run camera` for the phone bridge or `npm start` for a webcam. Edit [show/index.js](show/index.js) after calibration. With a verified scene, `npm run build` exports `dist/show.html`. The Tide Garden canvas demo runs independently of that export and uses a single plane, so objects at different depths can be misaligned.

### Development

Run `npm test`, `npm run test:tide`, `npm run test:mobile`, `npm run smoke` and `.venv\Scripts\python.exe -m unittest discover -s tests`. Browser tests use Chrome. Phone tests require a private LAN interface. Test a real installation separately.

Keep captures, certificates, pairing links, personal scene data and site-specific exports private. Review any files before sharing. See [contributing](CONTRIBUTING.md).

Based on [ardov/map-it](https://github.com/ardov/map-it/commit/16f7b7f), © 2026 ardov. SpaceAlive adds a Chinese console, phone camera bridge, shadow tracking and an interactive audiovisual demo. The original [MIT notice](LICENSE) is preserved.
