// One decoded track or a deterministic generator of one-second PCM blocks.
export async function makeSound(context, show) {
  const {track, renderAudio, duration, seed} = show
  if (track && renderAudio) throw Error('Choose one audio source')
  const music = track && await context.decodeAudioData(track.slice().buffer)
  if (music && duration !== null && Math.abs(music.duration - duration) > .06)
    throw Error('Track length differs from show duration')
  const output = context.createGain()
  const meter = context.createAnalyser()
  const samples = new Float32Array(meter.fftSize)
  output.connect(meter).connect(context.destination)
  let current, underruns = 0
  function start(at) {
    const nodes = new Set()
    const gain = context.createGain()
    gain.connect(output)
    let timer, index = Math.floor(at)
    function buffer() {
      if (music) return music
      const rate = context.sampleRate
      const pcm = context.createBuffer(2, rate, rate)
      renderAudio({second: index, rate, seed, left: pcm.getChannelData(0), right: pcm.getChannelData(1)})
      return pcm
    }
    const first = buffer()
    const epoch = context.currentTime + .06
    gain.gain.setValueAtTime(0, epoch)
    gain.gain.linearRampToValueAtTime(1, epoch + .005)
    function schedule(buf, when, offset, length) {
      if (length <= 0) return
      const node = context.createBufferSource()
      node.buffer = buf
      node.loop = !!music && duration === null
      node.connect(gain)
      nodes.add(node)
      node.onended = () => {
        nodes.delete(node)
        node.disconnect()
        if (!nodes.size && current?.gain !== gain) gain.disconnect()
      }
      if (length === Infinity) node.start(when, offset)
      else node.start(when, offset, length)
    }
    const end = duration ?? Infinity
    function pump() {
      const now = context.currentTime
      // Skip missed samples without moving the show clock.
      const elapsed = Math.floor(at + now - epoch)
      if (elapsed > index) {
        underruns += elapsed - index
        index = elapsed
      }
      while (index < end && epoch + index - at < now + 2.5) {
        const buf = buffer()
        const when = epoch + index - at
        const delay = Math.max(0, context.currentTime - when)
        if (delay) underruns++
        schedule(buf, when + delay, delay, Math.min(1, end - index) - delay)
        index++
      }
    }
    current = {gain, nodes}
    if (music) schedule(first, epoch, at % music.duration, end - at)
    else {
      schedule(first, epoch, at - index, Math.min(index + 1, end) - at)
      index++
      pump()
      timer = setInterval(() => {
        try { pump() } catch (error) { stop(); throw error }
      }, 120)
      current.timer = timer
    }
    return epoch
  }
  function stop() {
    if (!current) return
    const {timer, gain, nodes} = current
    current = null
    clearInterval(timer)
    const now = context.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setTargetAtTime(0, now, .002)
    for (const node of nodes) node.stop(now + .015)
    if (!nodes.size) gain.disconnect()
  }
  return {
    start, stop,
    level(value) { output.gain.setTargetAtTime(value, context.currentTime, .01) },
    stats() {
      meter.getFloatTimeDomainData(samples)
      return {audio: context.state, underruns,
        rms: Math.sqrt(samples.reduce((sum, v) => sum + v*v, 0) / samples.length)}
    }
  }
}
