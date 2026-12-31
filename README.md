# ![SpaceAlive · Open-source interactive projection system](docs/images/spacealive.jpg)

[简体中文](README.zh-CN.md) · [MIT](LICENSE) · 0.2.0 preview

**Turn a wall into an interactive world.** A phone sees shadows, a computer maps them to visual targets, and a projector paints the response back onto the wall.

## Play Tidal Garden locally

![Tidal Garden](docs/images/tide.png)

Download or clone, open [index.html](index.html) and select the garden, or open [show/tide.html](show/tide.html) directly. Sweep over the flowers with your pointer. Click for sound, M to mute, Space for blackout. No installation or camera needed.

## Case studies · images only

| Solar Wind | Music Box | Interactive Table |
| --- | --- | --- |
| ![Simplified stars](docs/images/solar-wind.png) | ![Music Box](docs/images/music-box.png) | ![Table](docs/images/table.png) |
| Touch planets to emit rings. The scene brightens or dims with the air conditioner. | Tap a projected speaker to play or pause. Use drawer controls to skip tracks and change volume. | A glowing orb trades colors with the tabletop. As it lands, the surface ripples and the light strip changes color. |

These browser captures illustrate separate installations. Only Tidal Garden ships as a playable demo.

**Device integration.** A separate local program handles authorized, paired devices. A sustained touch requests an explicit air conditioner state after a status check. The projection follows confirmed readback. Unknown state or timeout suspends commands. For lighting, the landing animation cues a Bluetooth color update. Acknowledgement does not verify the physical color. No appliance control code, pairing data or site measurements are included.

## One prompt

Open the repo in a coding agent with local file and terminal access. Try this in Codex or Claude Code.

> Read AGENTS.md, set up Tidal Garden on my extended projector with my phone camera, wait for me to pair and allow capture, calibrate the wall, then help test every target, hold and release. Keep site data local.

You position the hardware, approve access and test with your hand. For an original scene, ask the agent to create an independent project and preview it first. See the [agent workflow](.agents/skills/spacealive/SKILL.md).

## Hardware and setup

Use a computer with Chrome, an extended projector, a flat light wall, a fixed landscape phone with rear camera and a trusted shared LAN. USB webcams work for the separate mapping workflow. The shadow examples require a phone. Stable lighting matters. Shadows cannot establish physical contact depth.

Install Git, Node.js 22+, Python 3.12 and OpenSSL. Windows PowerShell example below. From an extracted archive start at npm ci.

```powershell
git clone https://github.com/riamstam/SpaceAlive.git
cd SpaceAlive
npm ci
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run tide
```

On macOS/Linux use python3 and .venv/bin/python. Windows detects a single secondary display. For other setups set PROJECTOR_POSITION to the measured desktop origin of the projector as x,y. Check the [hardware guide](docs/hardware.md).

1. Scan the QR on the local console. Verify the temporary certificate address and fingerprint before trusting it. Stop if uncertain.
2. Allow the rear camera and tap 开启指影互动. Keep the full projection in view and the phone in the foreground. Stand clear until the terminal shows 指影已就绪.
3. Sweep a shadow upward over a flower, move away and repeat. Enter enables sound. Restart after moving hardware. Press X to exit and disconnect the phone camera.

## Workflows

The garden uses seven projected markers and trajectory tracking. The [contact module](engine/contact.js) and [local detector](show/shadow.py) are available for developers building custom targets. Use the [map-it workflow](.agents/skills/map-it/SKILL.md) for real surfaces with depth. Run `npm run camera` for phone mapping or `npm start` for a webcam. Once measured and verified, `npm run build` exports an offline mapped show. Live interaction still needs a sensor.

[Privacy](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Interaction guide](docs/shadow-interaction.md) · [Troubleshooting](docs/troubleshooting.md)

Built on [ardov/map-it](https://github.com/ardov/map-it/commit/16f7b7f). Original MIT license retained.
