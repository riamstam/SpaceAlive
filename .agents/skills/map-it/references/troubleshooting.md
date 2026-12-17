# Troubleshooting

| Symptom | What to check |
| --- | --- |
| Missing camera or projector | Check the extended display in the OS, physical camera connection, browser permissions and the actual light path. Restore the device before proceeding with measurement. |
| A saved fit moved | Match the previous fullscreen resolution, browser zoom and projector position. Check for automatic keystone changes and verify with a fresh capture. |
| Controls say Offline | Verify the server, port, one output window at `127.0.0.1`, tab visibility, terminal output and browser console. Reload after restart. A second output tab will disconnect. |
| Empty stage or stale map | An empty stage starts black. After scanning, [verify the masks and accept the fit](scene-extraction.md#verify-through-the-same-webcam). Reload the output. A failed check or layout edit requires fresh verification. |
| Missing or mismatched grid | Compare the expected grid with the webcam image on the named surface. Check focus, contrast, timing, shadows and movement. For a tiny or weak target, improve camera coverage or choose a more reliable patch. |
| Permission prompt, timeout or black capture | Check camera selection, OS permission, lens cover and other apps using it. Restore fullscreen after prompts. Commands wait up to 30 seconds. After a disconnect, reload, verify `off` and probe under a new name. |
| Delayed or unstable fields | Verify the output window location and coverage. Increase `waitMs`. Check exposure, light flicker and automatic camera controls. Keep the environment still. |
| Offset or doubled outline | Check `pixels`, display scaling, zoom, projector correction and coordinate units. Compare original frames, support and parallax across the boundary. Pull masks inside uncertain edges. |
| White, blank or frozen frame while the clock runs | Check light output, `error`, brightness, mask and console. Stop, reload and test the grid. Check GLSL signatures and uniforms. For WebGL loss, check texture dimensions, memory and load. |
| Missing sound or clicks | The UV check is silent. For a custom show, check the audio export, click output to unlock playback, check system volume and mute, then inspect track length, PCM transitions and `underruns`. |
| Phone cannot connect | Use `npm run lan` on shared Wi-Fi without client isolation. Use the latest URL. Check private IPv4, local network permissions and firewall. The first supported interface is selected. Keep the port off the public internet. |
| Python packages unavailable | Try a fresh environment with compatible wheels for the platform. Keep the camera off until dependencies work. |

To interrupt a scan, stop the running script and press **X** in the output or close the tab. Verify the camera indicator is off and the output is black.
