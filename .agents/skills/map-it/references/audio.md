# Build a performance

Replace the silent registration check in `show/index.js` with a custom production. Keep related modules and assets in `show/`. Reload the output after changes and restore fullscreen. Reloading stops playback and capture.

| Export | Meaning |
| --- | --- |
| `title`, `duration` | Show name and positive length in seconds. Use `null` for an open-ended installation. |
| `seed` | Integer variation identifier. Save it with the score. |
| `shader` | GLSL 3 string or imported `.glsl` file. Implement `vec3 shade(int id, vec2 uv, float edge, float seconds)` returning RGB output levels from 0 to 1. The engine applies brightness and blacks out unassigned pixels. |
| `uniforms`, `frame` | Optional Three.js uniforms and a function `frame({seconds, seed, uniforms, surfaces})` called before drawing. The names `surfaceMap`, `showTime` and `brightness` are reserved. |
| `track` or `renderAudio` | A recording or generated samples. Omit both to use the silent performance clock. |

UVs start at top left. `edge` measures distance inside the visible mask in projector pixels. The first row is usually 1. For light and movement, account for the physical aspect ratio. Resolve names against `surfaces` and check event assignments when the layout changes. Keep geometry in `scene/layout.json`. The entire layout is bundled, so keep private notes elsewhere.

## Events and clocks

Define contact times, motion intervals, pauses and releases. Keep a score in `show/`. Here is an optional uniform driven by an event. Declare `uniform float amount;` in your shader.

```js
import { activeEvents } from '../engine/transport.js'
import score from './score.json'

export const uniforms = { amount: { value: 0 } }
export function frame({ seconds, uniforms }) {
  const events = activeEvents(score, seconds)
  uniforms.amount.value = events.reduce((max, e) => {
    const dt = seconds - e.at
    const width = dt < 0 ? e.lead : e.tail
    return Math.max(max, 1 - Math.abs(dt) / width)
  }, 0)
}
```

For example, `[{"at":4,"lead":1,"tail":0.5}]` in `score.json` produces an envelope from 3 to 4.5 seconds, peaking at 4. Use positive durations. Store seconds or use one conversion from beats for both sound and light. Recompute the same state after a seek. For physical simulations, save checkpoints and advance from the nearest one with a fixed time step.

## Sound and continuous playback

- Export a recording with `export { default as track } from './track.wav'`. Imports also support MP3 and OGG when the browser can decode them. The decoded length of a finite track must match the show within 60 ms. For `duration = null` the recording loops and visual time remains absolute.
- For synthesis, export `function renderAudio({second, rate, seed, left, right})`. Fill the two Float32Arrays synchronously with one second of samples in the range −1 to 1. Index i is time `second + i/rate`. Include tails from earlier events. Each block must be reproducible independently.
- The scheduler prepares a few seconds ahead and cancels sources when seeking. Sound and frames use the same `AudioContext.currentTime` and start instant. If `audio` is suspended, click the output. `rms` is digital level after gain. `underruns` counts late generated blocks. Check actual device and acoustic latency on site.
- For long runs, calculate a phrase index and local time in JS. Send short phases to GLSL in additional uniforms for precision. Use `randomAt(seed, index)` from `engine/transport.js` with stable event indices. Bound caches to adjacent phrases. Check seams, a mid-phrase start and recovery from pauses.

Verify one transition with the keyboard or controls before building the full show. Follow the [playback checks](testing.md).
