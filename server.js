import {sensor} from './engine/sensor.js'
import http from 'node:http'
import {readFileSync, copyFileSync, constants, existsSync} from 'node:fs'
import {WebSocketServer} from 'ws'
import {pair} from './engine/lan.js'
import {shell, bundle} from './build.js'

// Keep device settings and room geometry out of the public templates.
for (const name of ['layout', 'rig']) {
  const file = 'scene/' + name + '.json'
  if (!existsSync(file)) copyFileSync('scene/' + name + '.example.json', file, constants.COPYFILE_EXCL)
}

const port = Number(process.env.PORT ?? 8420)
const local = '127.0.0.1:' + port
const phone = process.argv.includes('--lan') ? pair(port) : null
const mobile = process.argv.includes('--camera') ? sensor(port,()=>output?.send(JSON.stringify({lost:true}))) : null
const transport = new Set(['play','restart','pause','stop','seek','brightness','volume','mute'])
const tools = new Set(['test','swap','black','white','camera','off','pattern','snap','capture'])
const wss = new WebSocketServer({noServer:true, maxPayload:64*1024*1024})
let output, state, pending, sequence = 0, stamp = 0

function request(command) {
  if (!output || !state) throw Error('Open the output tab')
  if (pending) throw Error('Output busy')
  const id = ++sequence
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending = null
      reject(Error('Output timed out. Check permissions and reload.'))
      output?.terminate()
    }, 30000)
    pending = (error, frame) => {
      clearTimeout(timer)
      pending = null
      if (error) reject(Error(error))
      else resolve(frame || state)
    }
    output.send(JSON.stringify({...command, id}))
  })
}

wss.on('connection', socket => {
  if (output) return socket.close(4001, 'Only one output tab allowed')
  output = socket
  socket.on('error', () => socket.terminate())
  socket.on('message', (data, binary) => {
    if (binary) return pending?.(null, data)
    try {
      const message = JSON.parse(data)
      state = message.state
      stamp = Date.now()
      if (message.id === sequence) pending?.(message.error)
    } catch { socket.terminate() }
  })
  socket.on('close', () => {
    mobile?.stop()
    output = state = null
    pending?.('Output disconnected')
  })
})

function summary(lan) {
  if (!state) return {live:false}
  const {title, mode, time, duration, audio, ready, brightness, volume, muted,
    full, pixels, visible, fps, error, camera, rms, underruns, view} = state
  return {live: Date.now()-stamp < 3500, title, mode, time, duration, ready,
    audio, brightness, volume, muted, full, pixels, visible, fps, rms, underruns,
    view, busy: !!camera, error: lan && error ? 'Check output' : error,
    ...(!lan && state)}
}

async function serve(req, res, lan) {
  const host = lan ? phone.host : local
  const send = (code, body, type='application/json') => {
    res.writeHead(code, {'Content-Type':type, 'Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'self'; connect-src 'self' ws://"+host+"; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
      'X-Content-Type-Options':'nosniff', 'Cross-Origin-Resource-Policy':'same-origin',
      'Permissions-Policy':lan ? 'camera=(), microphone=()' : 'microphone=()'})
    res.end(type === 'application/json' ? JSON.stringify(body) : body)
  }
  const deny = () => send(403, {error:'Access denied'})
  if (req.headers.host !== host || (lan && !phone.allows(req.socket.remoteAddress))) return deny()
  const origin = req.headers.origin
  if (origin && origin !== 'http://'+host) return deny()
  const path = req.url
  const get = req.method === 'GET'
  if (get && path === '/remote') return send(200, readFileSync('engine/remote.html'), 'text/html; charset=utf-8')
  if (get && path === '/remote.js') return send(200, readFileSync('engine/remote.js'), 'text/javascript')
  if (lan && req.headers['x-key'] !== phone.key) return deny()
  if (req.headers['sec-fetch-site'] === 'cross-site' && path !== '/') return deny()
  if (!lan && get && path === '/') {
    return send(200, shell+'<canvas id="pattern" hidden></canvas><script src="/bench.js"></script></body></html>', 'text/html; charset=utf-8')
  }
  if (!lan && get && path === '/bench.js') {
    try { return send(200, await bundle(false), 'text/javascript') }
    catch (error) {
      console.error(error.message)
      return send(500, {error:error.message})
    }
  }
  if (get && path === '/status') return send(200, summary(lan))
  if (req.headers['x-map-it'] !== '1') return deny()
  if (!lan && mobile && path.startsWith('/sensor')) {
    if (get && path === '/sensor') return send(200,mobile.info())
    const action = path.slice('/sensor/'.length)
    if (req.method !== 'POST' || !path.startsWith('/sensor/') ||
        !['open','snap','shadow','off','local'].includes(action)) return deny()
    try {
      if (action === 'local') {
        if (state?.camera || pending) return send(409,{error:'请先停止采集'})
        mobile.local()
        return send(200,{})
      }
      if (action === 'off' && !mobile.info().connected) return send(200,{})
      const result = await mobile.send(action)
      if(action==='shadow')return send(200,result,'application/octet-stream')
      return Buffer.isBuffer(result) ? send(200,result,'image/png') : send(200,result)
    } catch (error) { return send(409,{error:error.message}) }
  }
  if (!lan && get && path === '/sensor') return send(200,{disabled:true})
  if (!lan && get && path === '/pair') return send(200, phone ? {url:phone.url, qr:phone.qr} : {})
  if (req.method !== 'POST' || path !== '/command') return send(404, {error:'Unknown route'})
  try {
    let length = 0
    const chunks = []
    for await (const chunk of req) {
      length += chunk.length
      if (length > (lan ? 1024 : 48*1024*1024)) return send(413, {error:'Too large'})
      chunks.push(chunk)
    }
    const {action, value, png, wait, camera} = JSON.parse(Buffer.concat(chunks).toString())
    let command = {action, value}
    if (transport.has(action)) {
      if (['volume','brightness','seek'].includes(action) &&
          (!Number.isFinite(value) || value < 0 || value > (action === 'seek' ? 1e9 : 1)))
        return send(400, {error:'Invalid value'})
      if (state?.camera) return send(409, {error:'Camera in use'})
    } else {
      if (lan || !tools.has(action)) return deny()
      command = {action, png, wait, camera, mobile:mobile?.selected}
    }
    if (action==='off' && mobile?.selected && !state?.camera && mobile.info().active)
      await mobile.send('off')
    const result = await request(command)
    if (Buffer.isBuffer(result)) return send(200, result, 'image/png')
    send(200, summary(lan))
  } catch (error) { send(409, {error:error.message}) }
}

const server = http.createServer((req,res) => serve(req,res,false))
server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/output' || req.headers.host !== local ||
      req.headers.origin !== 'http://'+local) return socket.destroy()
  wss.handleUpgrade(req,socket,head, ws => wss.emit('connection',ws))
})
server.listen(port, '127.0.0.1', () => {
  console.log('Output http://' + local + '/   Remote http://' + local + '/remote')
  if (phone) http.createServer((req,res) => serve(req,res,true)).listen(port, phone.address,
    () => console.log('Pair a phone on the local remote'))
})
