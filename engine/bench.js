import {prepare, apply, status, layout, fullscreen, keyboard, fail} from './player.js'
import {connect, snapshot, cameraState, off} from './camera.js'

const canvas = document.querySelector('#pattern')
const ctx = canvas.getContext('2d')
const pixels = () => [innerWidth,innerHeight].map(x => Math.round(x*devicePixelRatio))
let view = 'black', screens, fault, socket, busy = false
function state() {
  const playback = status()
  return {
    ...playback, ...cameraState(), view, screens,
    screen: [screen.width, screen.height], viewport:[innerWidth,innerHeight],
    dpr:devicePixelRatio, pixels:pixels(), projector:layout.projector,
    visible:!document.hidden, full:!!document.fullscreenElement,
    error: fault || playback.error
  }
}
function report(id, error) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({state:state(), id, error}))
}
function transport(action, value) {
  if (cameraState().camera && action !== 'stop') throw Error('Camera in use')
  apply(action, value)
  if (['play','pause','restart','seek','stop'].includes(action)) {
    canvas.hidden = true
    view = action === 'stop' ? 'black' : 'show'
  }
}
async function pattern(action, png) {
  transport('stop')
  const [w,h] = pixels()
  canvas.width = w
  canvas.height = h
  ctx.fillStyle = action === 'white' ? '#ddd' : '#000'
  ctx.fillRect(0,0,w,h)
  if (action === 'test' || action === 'swap') {
    for (let i=0; i<2; i++) {
      ctx.fillStyle = (i === 0) === (action === 'test') ? '#ddd' : '#222'
      ctx.fillRect(i*w/2, 0, w/2, h)
    }
    ctx.lineWidth = 2
    ctx.strokeStyle = '#888'
    ctx.strokeRect(1,1,w-2,h-2)
    ctx.fillStyle = '#888'
    for (let x=0; x<w; x+=8) ctx.fillRect(x, h*.46, 4, h*.08)
  }
  if (png) {
    const img = new Image()
    img.src = 'data:image/png;base64,' + png
    await img.decode()
    if (img.width !== w || img.height !== h) throw Error('Pattern must match output pixels')
    ctx.drawImage(img, 0, 0)
  }
  canvas.hidden = false
  view = action === 'capture' ? 'pattern' : action
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
}

async function run({action, value, wait, png, camera, mobile}) {
  switch (action) {
    case 'camera': return connect(camera, mobile)
    case 'off': return off()
    case 'snap': return snapshot(wait)
    case 'capture': await pattern(action, png); return snapshot(wait)
    case 'test': case 'swap': case 'white': case 'black': case 'pattern':
      return pattern(action, png)
    default: transport(action, value)
  }
}

async function boot() {
  await prepare().catch(fail)
  socket = new WebSocket('ws://' + location.host + '/output')
  socket.onopen = () => report()
  socket.onclose = () => {
    off()
    transport('stop')
    console.warn('Disconnected. Keep a single output tab and reload.')
  }
  socket.onmessage = async event => {
    const command = JSON.parse(event.data)
    if (command.lost) {
      if (cameraState().camera?.deviceId?.startsWith('phone-')) {
        off()
        transport('stop')
        fault = '手机已断开，请重新扫码'
        report()
      }
      return
    }
    busy = true
    fault = null
    try {
      const frame = await run(command)
      if (frame) { report(); socket.send(frame) }
      else report(command.id)
    } catch (error) {
      off()
      transport('stop')
      fault = String(error)
      report(command.id, fault)
    } finally { busy = false }
  }
  setInterval(() => report(), 400)
}
addEventListener('click', fullscreen)
addEventListener('keydown', async event => {
  if (event.code === 'KeyX' || event.code === 'Space') {
    if (!cameraState().camera) fetch('/sensor/off',{method:'POST',headers:{'X-Map-It':'1'}}).catch(()=>{})
    off()
    transport('stop')
  } else if (event.code === 'KeyD') {
    try {
      const info = await window.getScreenDetails()
      screens = info.screens.map(s => ({label:s.label, current:s === info.currentScreen,
        width:s.width, height:s.height, dpr:s.devicePixelRatio, primary:s.isPrimary}))
    } catch { screens = 'Check OS display settings' }
  } else if (!busy && !cameraState().camera && status().ready) keyboard(event, transport)
  else if (event.code === 'KeyF') fullscreen()
  report()
})
addEventListener('pagehide', () => { off(); socket?.close() })
addEventListener('error', event => { off(); fail(event.message); report() })
boot().catch(fail)
