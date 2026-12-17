export function transport(duration, clock, sound) {
  if (duration !== null && !(Number.isFinite(duration) && duration > 0))
    throw Error('Duration must be positive seconds or null')
  const limit = duration ?? Infinity
  let mode = 'stopped', held = 0, epoch = 0
  function read() {
    const time = mode === 'playing' ? held + Math.max(0, clock() - epoch) : held
    if (time >= limit && mode !== 'finished') {
      sound?.stop()
      held = limit
      mode = 'finished'
    }
    return {mode, time: Math.min(time, limit)}
  }
  function move(time, next) {
    if (!Number.isFinite(time)) throw Error('Invalid position')
    sound?.stop()
    held = Math.max(0, Math.min(time, limit))
    mode = held === limit ? 'finished' : next
    if (mode === 'playing') epoch = sound ? sound.start(held) : clock()
  }
  function command(action, value) {
    const {mode, time} = read()
    switch (action) {
      case 'stop': return move(0, 'stopped')
      case 'restart': return move(0, 'playing')
      case 'play':
        if (mode !== 'playing') move(mode === 'finished' ? 0 : time, 'playing')
        return
      case 'pause':
        if (mode === 'playing') move(time, 'paused')
        return
      case 'seek': return move(value, mode === 'playing' ? 'playing' : 'paused')
      default: throw Error('Unknown transport command')
    }
  }
  return {read, command}
}

// A stable random value per event, independent of the order of evaluation.
export function randomAt(seed, index) {
  let n = (seed ^ Math.imul(index, 0x9e3779b1)) >>> 0
  n = Math.imul(n ^ n >>> 16, 0x7feb352d)
  n = Math.imul(n ^ n >>> 15, 0x846ca68b)
  return ((n ^ n >>> 16) >>> 0) / 4294967296
}

export function activeEvents(score, seconds) {
  return score.filter(e => seconds >= e.at - (e.lead ?? 0) && seconds < e.at + (e.tail ?? 0))
}
