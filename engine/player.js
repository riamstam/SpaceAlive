import * as production from '../show/index.js'
import {transport} from './transport.js'
import {makeSound} from './sound.js'
import {createRenderer} from './render.js'

export const layout = __LAYOUT__
export const configured = layout.surfaces.length > 0
const show = {...production}
const soundtrack = show.track || show.renderAudio
const context = configured && soundtrack ? new AudioContext() : null
let dirty = false
let timeline, sound, draw, failure, frames = 0, fps = 0, last = performance.now()
let volume = .5, brightness = .6, muted = false

export function fail(error) {
  failure = String(error)
  sound?.stop()
  document.querySelector('#show').hidden = true
  console.error(error)
}

function paint() {
  const {mode, time} = timeline.read()
  if (mode === 'finished' || mode === 'stopped') {
    draw(null)
    dirty = false
  } else {
    draw(time, brightness)
    dirty = true
    frames++
  }
}

export function apply(action, value) {
  if (action === 'stop') {
    timeline?.command('stop')
    draw?.(null)
    return
  }
  if (!timeline || failure) throw Error(failure || 'No mapped surfaces')
  if (action === 'brightness') brightness = value
  else if (action === 'volume') volume = value
  else if (action === 'mute') muted = !muted
  else timeline.command(action, value)
  sound?.level(muted ? 0 : volume)
  if (timeline.read().mode === 'playing') context?.resume().catch(console.warn)
  paint()
}

export function status() {
  const now = performance.now()
  if (now - last >= 1000) {
    fps = Math.round(frames * 1000 / (now - last))
    frames = 0
    last = now
  }
  return {
    title: configured ? show.title : 'Empty stage', duration: show.duration,
    ready: !!timeline && !failure, error: failure, fps, brightness, volume, muted,
    audio: 'silent', ...sound?.stats(), ...timeline?.read()
  }
}

export function fullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(console.warn)
  context?.resume().catch(console.warn)
}

export async function prepare() {
  const lock = () => navigator.wakeLock?.request('screen').catch(() => {})
  lock()
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lock() })
  if (!configured) return
  const canvas = document.querySelector('#show')
  canvas.addEventListener('webglcontextlost', () => fail('WebGL context lost. Reload.'))
  draw = await createRenderer(canvas, layout, Uint8Array.from(atob(__MAP__), c => c.charCodeAt(0)), show)
  if (context) {
    sound = await makeSound(context, show)
    sound.level(volume)
  }
  timeline = transport(show.duration, () => context ? context.currentTime : performance.now()/1000, sound)
  function tick() {
    if (failure) return
    try {
      const {mode} = timeline.read()
      if (mode === 'playing' || (dirty && mode === 'finished')) paint()
      requestAnimationFrame(tick)
    } catch (error) { fail(error) }
  }
  tick()
}

export function keyboard(event, send) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  const {mode, time} = status()
  switch (event.code) {
    case 'KeyF': fullscreen(); break
    case 'Enter': case 'KeyR': fullscreen(); send('restart'); break
    case 'KeyP': send(mode === 'playing' ? 'pause' : 'play'); break
    case 'Space': send('stop'); break
    case 'KeyM': send('mute'); break
    case 'ArrowLeft': send('seek', time - 5); break
    case 'ArrowRight': send('seek', time + 5); break
    case 'ArrowUp': send('brightness', Math.min(1, brightness + .1)); break
    case 'ArrowDown': send('brightness', Math.max(0, brightness - .1)); break
  }
}
