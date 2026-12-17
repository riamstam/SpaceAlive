import test from 'node:test'
import assert from 'node:assert/strict'
import {transport, activeEvents, randomAt} from '../engine/transport.js'
import {makeSound} from '../engine/sound.js'
import {pair} from '../engine/lan.js'

test('pause, seek, clock offset, playback end and replay', () => {
  let now = 0
  const started = []
  const player = transport(10, () => now, {start(t){started.push(t);return now+.125}, stop(){}})
  player.command('play')
  now = 4
  player.command('pause')
  now = 7
  assert.deepEqual(player.read(), {mode:'paused',time:3.875})
  player.command('seek', 8)
  player.command('play')
  now = 12
  assert.deepEqual(player.read(), {mode:'finished',time:10})
  player.command('play')
  player.command('seek', 2)
  assert.deepEqual(started, [0,8,0,2])
  player.command('stop')
  assert.deepEqual(player.read(), {mode:'stopped',time:0})
})

test('absolute time, bounded audio queue and reproducible events', async () => {
  let now = 0
  const player = transport(null, () => now)
  player.command('play')
  const event = {at:120, lead:3, tail:.25}
  assert.deepEqual(activeEvents([event], 118), [event])
  assert.deepEqual(activeEvents([event], 120.25), [])
  const anchor = randomAt(3, 10)
  for (let i=0; i<86400; i++) {
    now = i
    assert.equal(player.read().time, i)
    assert.ok(randomAt(3,i) < 1)
  }
  assert.equal(randomAt(3,10), anchor)
  const starts = [], stops = [], generated = []
  const node = {connect(){return node}, disconnect(){}, gain:{setValueAtTime(){},
    linearRampToValueAtTime(){}, cancelScheduledValues(){}, setTargetAtTime(){}}}
  const audio = {sampleRate:100, currentTime:50, createGain:()=>node, createAnalyser:()=>node,
    createBuffer:()=>({getChannelData:()=>new Float32Array(100)}),
    createBufferSource:()=>({...node,start(...a){starts.push(a)},stop(t){stops.push(t)}})}
  const sound = await makeSound(audio, {duration:null,renderAudio({second}){generated.push(second)}})
  const epoch = sound.start(86400.25)
  sound.stop()
  assert.deepEqual(generated,[86400,86401,86402])
  assert.deepEqual(starts[0],[epoch,.25,.75])
  assert.equal(stops.length,3)
  const fixed = await makeSound({...audio,decodeAudioData:async()=>({duration:5})},
    {duration:5,track:new Uint8Array(100)})
  fixed.start(1)
  fixed.stop()
  assert.deepEqual(starts.at(-1), [epoch,1,4])
})

test('phone links rotate and only match the selected private subnet', () => {
  const mock = {en0:[{family:'IPv4',address:'10.0.4.10',cidr:'10.0.4.10/24'}]}
  const p = pair(8100,mock)
  assert.ok(p.allows('10.0.4.82'))
  assert.ok(!p.allows('10.0.5.82'))
  assert.ok(!p.allows('127.0.0.1'))
  assert.notEqual(p.key,pair(8100,mock).key)
  assert.equal(new URL(p.url).hash.slice(1),p.key)
  assert.ok(p.qr.startsWith('data:image/'))
})

test('手机配对仅选择同网段的实体无线网卡', () => {
  const wifi = [{family:'IPv4',address:'192.168.31.103',cidr:'192.168.31.103/24'}]
  assert.throws(() => pair(8420, {'VirtualBox':wifi}))
  const p = pair(8420,{WLAN:wifi})
  assert.ok(!p.allows('192.168.30.5'))
  assert.ok(p.allows('192.168.31.5'))
})
