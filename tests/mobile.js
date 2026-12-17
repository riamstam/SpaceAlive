// Run against a disposable --camera server. No physical camera or projection.
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {WebSocket} from 'ws'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'

mkdirSync('.run',{recursive:true})
const port = process.env.TEST_PORT || '18427'
const server = spawn(process.execPath,['server.js','--camera'],{
  env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']})
const base = 'http://127.0.0.1:'+port
const headers = {'X-Map-It':'1'}
const get = async path => (await fetch(base+path,{headers})).json()
const post = action => fetch(base+'/command',{headers,method:'POST',body:JSON.stringify({action,wait:50})})
let browser
try {
  await once(server.stdout,'data')
  const {url} = await get('/sensor')
  const {origin,hash,host} = new URL(url)
  const ws = 'wss://'+host+'/camera'
  for (const [key,site] of [['wrong',origin],[hash.slice(1),'https://example.org']]) {
    const bad = new WebSocket(ws,key,{origin:site,rejectUnauthorized:false})
    await new Promise((resolve,reject)=>{bad.on('error',resolve);bad.on('open',()=>reject(Error('越权连接')))})
  }
  assert.equal((await fetch(base+'/sensor/open',{method:'POST'})).status,403)
  const shadow = () => fetch(base+'/sensor/shadow',{method:'POST',headers})
  assert.equal((await fetch(base+'/sensor/shadow',{method:'POST'})).status,403)
  assert.equal((await shadow()).status,409)
  assert.equal((await fetch(base+'/sensor/snap',{method:'POST',headers})).status,409)
  browser = await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server']})
  const out = await browser.newPage()
  await out.goto(base)
  const remote = await browser.newPage({viewport:{width:390,height:840}})
  await remote.goto(base+'/remote')
  await remote.waitForSelector('#sensorQR')
  assert.ok(await remote.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const qr = await remote.locator('#sensorQR').screenshot()
  const decoded = execFileSync(process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python',
    ['-c','import cv2,numpy as np,sys;print(cv2.QRCodeDetector().detectAndDecode(cv2.imdecode(np.frombuffer(sys.stdin.buffer.read(),np.uint8),0))[0])'],{input:qr}).toString().trim()
  assert.equal(decoded,url)
  await remote.screenshot({path:'.run/console-test.png',fullPage:true,mask:[remote.locator('#sensorQR')]})
  const phone = await browser.newPage({ignoreHTTPSErrors:true,viewport:{width:360,height:740}})
  phone.on('pageerror',console.error)
  await phone.goto(decoded)
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await phone.setViewportSize({width:800,height:360})
  await phone.click('#start')
  await phone.waitForSelector('video:not([hidden])',{timeout:10000})
  await remote.waitForSelector('#previewButton:not([disabled])')
  assert.ok(!(await get('/sensor')).url)
  assert.equal((await shadow()).status,409)
  await phone.click('#allowShadow')
  await remote.waitForFunction(async()=> (await (await fetch('/sensor',{headers:{'X-Map-It':'1'}})).json()).shadow)
  const luma = await shadow()
  assert.equal(luma.status,200)
  assert.equal((await luma.arrayBuffer()).byteLength,320*180)
  await phone.screenshot({path:'.run/phone-test.png'})
  await remote.click('#previewButton')
  await remote.waitForFunction(()=>document.querySelector('#preview').naturalWidth>0)
  await phone.waitForSelector('video[hidden]',{state:'attached',timeout:5000})
  assert.equal((await get('/status')).camera,null)
  const open = await (await post('camera')).json()
  assert.ok(open.camera?.deviceId.startsWith('phone-'),JSON.stringify(open))
  assert.equal((await post('play')).status,409)
  const frame = await post('capture')
  assert.equal(frame.headers.get('content-type'),'image/png')
  assert.deepEqual([...new Uint8Array(await frame.arrayBuffer()).slice(0,4)],[137,80,78,71])
  await phone.click('#stop')
  await remote.waitForSelector('#sensorQR')
  assert.notEqual((await get('/sensor')).url,url)
  assert.equal((await get('/status')).camera,null)
  assert.equal((await post('snap')).status,409)
  assert.equal((await post('camera')).status,409)
  await remote.click('#localCamera')
  assert.equal((await post('camera')).status,200)
  await post('off')
  console.log('配对、鉴权、预览、校准、断线保护和本机切换通过')
} finally {
  await browser?.close()
  server.kill()
}
