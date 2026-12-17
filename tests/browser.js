// Disposable workspace and a synthetic video stream. No external devices.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {spawn, execFileSync} from 'node:child_process'
import {cp,rm} from 'node:fs/promises'
import { writeFileSync, mkdtempSync, mkdirSync, readFileSync} from 'node:fs'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {join, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'

const python = resolve(process.env.PYTHON || (process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python'))
mkdirSync('.run', {recursive:true})
const cwd = mkdtempSync(resolve('.run/browser-'))
const tmp = file => join(cwd, file)
const socket = createServer().listen(0,'127.0.0.1')
await once(socket,'listening')
const port = socket.address().port
socket.close()
const env = {...process.env,PORT:String(port)}
const base = 'http://127.0.0.1:'+port
let browser, server
const errors = []
const status = async () => (await fetch(base+'/status')).json()
async function command(action, value) {
  const res = await fetch(base+'/command', {method:'POST', headers:{'X-Map-It':'1'},
    body:JSON.stringify({action,value})})
  assert.ok(res.ok, await res.text())
}
async function until(test) {
  for (let i=0; i<100; i++) {
    if (await test()) return
    await wait(100)
  }
  throw Error('Timed out: '+test+' '+JSON.stringify(await status())+' '+errors.join('; '))
}
async function cli(...args) {
  const child = spawn(python, args, {cwd,env,stdio:'inherit'})
  assert.equal((await once(child,'exit'))[0], 0)
}
try {
  for (const file of ['server.js','build.js','control.py','engine','calibration','node_modules','LICENSE'])
    await cp(file, tmp(file), {recursive:true, verbatimSymlinks:true})
  mkdirSync(tmp('scene'))
  mkdirSync(tmp('show'))
  await cp('scene/layout.example.json', tmp('scene/layout.example.json'))
  writeFileSync(tmp('scene/rig.json'), JSON.stringify({
    camera:{}, waitMs:100, levels:[0,80,150,215],minPeriodPx:28,minAmplitude:5,maxResidualPx:3
  }))
  const initial = `export const title='Geometry test', duration=4, seed=3
    export const shader='vec3 shade(int id, vec2 uv, float edge, float seconds){ return vec3(uv.x, uv.y, id == 502 ? 1. : .2) * (seconds < 2. ? 1. : .45); }'`
  writeFileSync(tmp('show/index.js'), initial)
  server = spawn(process.execPath, ['server.js'], {cwd, env, stdio:['ignore','pipe','inherit']})
  await once(server.stdout,'data')
  browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome',
    headless:true, args:['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const context = await browser.newContext({viewport:{width:384,height:240}})
  const out = await context.newPage()
  out.on('pageerror', e => errors.push(e.message))
  out.on('console', msg => {if(msg.type()==='error') errors.push(msg.text())})
  await out.addInitScript(() => {
    window.syntheticCalls = 0
    // Completely replace the media interface, including device enumeration.
    Object.defineProperty(navigator,'mediaDevices',{value:{
      enumerateDevices:async()=>[],
      async getUserMedia() {
        window.syntheticCalls++
        const source = document.createElement('canvas')
        source.width = 192
        source.height = 120
        const video = source.captureStream(30)
        window.mockTrack = video.getVideoTracks()[0]
        // New canvas streams get random IDs. Model a single physical webcam
        // that is opened and closed between measurement and registration.
        const track = window.mockTrack
        const settings = track.getSettings.bind(track)
        track.getSettings = () => ({...settings(), deviceId:'synthetic-camera'})
        const timer = setInterval(() => {
          if (track.readyState === 'ended') return clearInterval(timer)
          const ctx = source.getContext('2d')
          if (window.coverLens) ctx.fillRect(0,0,192,120)
          else ctx.drawImage(document.querySelector('#pattern'),0,0,192,120)
        }, 25)
        return video
      }
    }})
  })
  await out.goto(base)
  await until(async () => (await status()).live)
  const remote = await context.newPage()
  await remote.setViewportSize({width:360,height:720})
  await remote.goto(base+'/remote')
  await remote.getByText('尚未校准').waitFor()
  if (process.env.MAP_IT_PREVIEW) await remote.screenshot({path:join(process.env.MAP_IT_PREVIEW,'empty.png')})
  assert.ok(await remote.locator('#play').isDisabled())
  assert.ok(await remote.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const black = await out.screenshot()
  await remote.locator('#test').click()
  await until(async () => (await status()).view === 'test')
  const test = await out.screenshot()
  await remote.locator('#swap').click()
  await until(async () => (await status()).view === 'swap')
  assert.notDeepEqual(await out.screenshot(),test)
  await remote.locator('#black').click()
  await until(async () => (await status()).view === 'black')
  assert.deepEqual(await out.screenshot(),black)
  assert.equal(await out.evaluate(()=>window.syntheticCalls),0)
  assert.equal((await fetch(base+'/.run/config.json')).status,403)
  assert.equal((await fetch(base+'/command',{method:'POST'})).status,403)
  console.log('Black startup, local control and phone viewport OK')
  await out.bringToFront()
  await out.mouse.click(100,100)
  await until(async () => (await status()).full)
  await cli('-m','calibration.scan','probe','check')
  assert.equal(await out.evaluate(()=>window.mockTrack.readyState),'ended')
  await cli('-m','calibration.scan','capture','scan')
  const quality = JSON.parse(readFileSync(tmp('.run/scan/quality.json')))
  assert.ok(quality.cameraFraction > .90)
  assert.equal(await out.evaluate(()=>window.mockTrack.readyState),'ended')
  const plan = {projector:null,surfaces:[
    {name:'A', id:2, outline:[[21,80],[190,18],[343,108],[163,213]]},
    {name:'B', id:502, outline:[[97,100],[179,55],[259,95],[247,144],[163,185],[110,153]],
      holes:[[[154,99],[192,83],[209,130],[170,145]]]}]}
  writeFileSync(tmp('scene/layout.json'), JSON.stringify(plan))
  await cli('-m','calibration.verify','scan','check-grid')
  const check = JSON.parse(readFileSync(tmp('.run/check-grid/check.json')))
  assert.ok(check.surfaces.every(row => row.medianChange > 120 && row.gridCorrelation >= .2))
  assert.throws(() => execFileSync(process.execPath,['build.js'],{cwd,stdio:'pipe'}), /Stale map/)
  await cli('-m','calibration.verify','scan','check-grid','--accept')
  assert.deepEqual(JSON.parse(readFileSync(tmp('scene/layout.json'))).projector,[384,240])
  assert.equal(await out.evaluate(()=>window.mockTrack.readyState),'ended')
  await out.reload()
  await until(async () => (await status()).ready)
  await out.mouse.click(100,100)
  await until(async () => (await status()).full)
  await cli('control.py','pattern')
  await cli('control.py','photo','preview','--wait','300')
  assert.equal(await out.evaluate(()=>window.mockTrack.readyState),'ended')
  assert.notDeepEqual(await out.screenshot(),black)
  await command('black')
  console.log('Synthetic capture, phase scan, shutdown and grid OK')
  const button = name => remote.getByRole('button',{name,exact:true})
  await button('播放').click()
  await button('暂停').click()
  await until(async () => (await status()).mode === 'paused')
  const pos = (await status()).time
  await wait(220)
  assert.equal((await status()).time,pos)
  async function set(id, value) {
    await remote.locator('#'+id).evaluate((el,n) => {
      el.value = n
      el.dispatchEvent(new Event('input'))
      el.dispatchEvent(new Event('change'))
    }, value)
    await until(async () => (await status())[id==='seek'?'time':id] === value)
  }
  await set('seek',1)
  if (process.env.MAP_IT_PREVIEW) await remote.screenshot({path:join(process.env.MAP_IT_PREVIEW,'remote.png')})
  const lit = await out.screenshot()
  assert.notDeepEqual(lit,black)
  writeFileSync(tmp('lit.png'),lit)
  execFileSync(python,['-c',`import cv2
im=cv2.imread('lit.png')
assert im.shape==(240,384,3) and im[112,180].max()==0 and im[0,0].max()==0
assert im[98,130,0]>145 and 25<im[98,130,2]<40 and 50<im[98,130,1]<64, im[98,130]
`],{cwd})
  await set('seek',2.5)
  assert.notDeepEqual(await out.screenshot(),lit)
  await set('seek',1)
  assert.deepEqual(await out.screenshot(),lit)
  await set('brightness',0)
  assert.deepEqual(await out.screenshot(),black)
  await set('brightness',.6)
  await set('volume',.25)
  await button('静音').click()
  await button('取消静音').click()
  await set('seek',3.65)
  await button('继续').click()
  await button('重播').waitFor()
  assert.deepEqual(await out.screenshot(),black)
  await button('重播').click()
  await button('暂停').waitFor()
  assert.deepEqual(await out.screenshot(),lit)
  await button('停止').click()
  await until(async () => (await status()).mode === 'stopped')
  assert.deepEqual(await out.screenshot(),black)
  console.log('GPU pixels, transport and replay OK')
  execFileSync(process.execPath,['build.js'],{cwd,stdio:'inherit'})
  const html = readFileSync(tmp('dist/show.html'),'utf8')
  assert.ok(html.includes(readFileSync(tmp('LICENSE'),'utf8')))
  assert.ok(!/getUserMedia|WebSocket|\.run\//.test(html))
  const offline = await context.newPage()
  const requests = []
  offline.on('request', req => {if (req.url().startsWith('http')) requests.push(req.url())})
  offline.on('pageerror',e=>errors.push(e.message))
  await offline.goto(pathToFileURL(tmp('dist/show.html')).href)
  await offline.mouse.click(120,115)
  await until(async () => lit.equals(await offline.screenshot()))
  await offline.keyboard.press('Space')
  assert.deepEqual(await offline.screenshot(),black)
  assert.deepEqual(requests,[])
  assert.deepEqual(errors,[])
  console.log('Offline file, keyboard and zero network requests OK')
  // Run the real Web Audio clock with zero samples. No notes or media files.
  writeFileSync(tmp('show/index.js'), initial.replace('duration=4','duration=null') +
    '\nexport function renderAudio({left,right}) { left.fill(0); right.fill(0) }')
  await out.reload()
  await until(async () => (await status()).duration === null)
  await out.bringToFront()
  await out.mouse.click(100,100)
  await command('seek',86400.5)
  await command('play')
  await until(async () => (await status()).time > 86400.7)
  await command('pause')
  const audio = await status()
  assert.equal(audio.audio, 'running')
  assert.equal(audio.rms, 0)
  assert.equal(audio.mode, 'paused')
  await command('stop')
  console.log('Silent Web Audio clock and open-ended seek OK')
  const saved = readFileSync(tmp('scene/layout.json'))
  writeFileSync(tmp('scene/layout.json'),JSON.stringify({...plan,blackout:[]}))
  assert.throws(() => execFileSync(process.execPath,['build.js'],{cwd,stdio:'pipe'}), /Stale map/)
  writeFileSync(tmp('scene/layout.json'),saved)
  await out.evaluate(() => { window.coverLens = true })
  assert.throws(() => execFileSync(python,['-m','calibration.verify','scan','covered'],
    {cwd,env,stdio:'pipe'}), /Missing or weak response/)
  assert.throws(() => execFileSync(process.execPath,['build.js'],{cwd,stdio:'pipe'}), /Stale map/)
  console.log('Layout edits and failed rechecks block export')
} finally {
  await browser?.close()
  server?.kill()
  await rm(cwd,{recursive:true,force:true,maxRetries:5,retryDelay:150})
}
