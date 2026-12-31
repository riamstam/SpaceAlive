import https from 'node:https'
import {randomBytes, X509Certificate} from 'node:crypto'
import {readFileSync, existsSync, mkdtempSync, unlinkSync, rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {WebSocketServer} from 'ws'
import qrcode from 'qrcode-generator'
import {pair} from './lan.js'

function certificate(address) {
  const dir = mkdtempSync(join(tmpdir(),'map-it-'))
  const exe = process.env.ProgramFiles ? join(process.env.ProgramFiles,'Git','usr','bin','openssl.exe') : ''
  try {
    execFileSync(existsSync(exe) ? exe : 'openssl',['req','-x509','-newkey','rsa:2048',
      '-nodes','-days','2','-subj','/CN=map-it','-addext','subjectAltName=IP:'+address,
      '-addext','basicConstraints=critical,CA:FALSE','-keyout','private.pem','-out','cert.pem'],
      {cwd:dir,windowsHide:true,stdio:'pipe'})
    return {cert:readFileSync(join(dir,'cert.pem')),key:readFileSync(join(dir,'private.pem'))}
  } finally {
    for (const file of ['private.pem','cert.pem']) {
      const path = join(dir,file)
      if (existsSync(path)) unlinkSync(path)
    }
    rmdirSync(dir)
  }
}

// Independent HTTPS listener. Never expose the bench, controls or stored images here.
export function sensor(port, onLost) {
  const net = pair(port)
  const tls = certificate(net.address)
  const fingerprint = new X509Certificate(tls.cert).fingerprint256
  const origin = 'https://'+net.host
  const server = https.createServer(tls,(req,res)=>{
    const file = new Map([['/','mobile.html'],['/mobile.js','mobile.js'],['/camera.js','camera.js']]).get(req.url)
    if (!allowed(req) || !file || req.method !== 'GET') return res.writeHead(403).end()
    res.writeHead(200,{'Content-Type':(file.endsWith('html')?'text/html':'text/javascript')+'; charset=utf-8',
      'Cache-Control':'no-store','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(self), microphone=()',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src wss://"+net.host+"; frame-ancestors 'none'; img-src data:"})
    res.end(readFileSync('engine/'+file))
  })
  function allowed(req) {
    return req.headers.host === net.host && net.allows(req.socket.remoteAddress)
  }
  const wss = new WebSocketServer({noServer:true,maxPayload:12*1024*1024})
  let socket, pending, code, expires, link, selected = false, active = false, last
  let shadow=false
  function info() {
    if (!socket && (!code || Date.now()>=expires)) {
      code = randomBytes(24).toString('base64url')
      expires = Date.now()+300000
      const url = origin+'/#'+code
      const qr = qrcode(0,'M')
      qr.addData(url)
      qr.make()
      link = {url,qr:qr.createDataURL(6)}
    }
    return {connected:!!socket,selected,active,shadow,origin,fingerprint,...(!socket && link)}
  }
  function disconnect() {
    const old = socket
    socket = null
    shadow=false
    active = false
    pending?.(Error('手机连接已断开，请重新扫码'))
    old?.terminate()
    if (old) onLost()
  }
  function send(action) {
    if(action==='shadow' && (!active || !shadow)) throw Error('请在手机开启指影互动')
    if (!socket) throw Error('手机未连接，请重新扫码或切换到本机')
    if (pending && action==='off') { disconnect(); return {} }
    if (pending) throw Error('手机正在处理上一次请求')
    if (action === 'snap' && !active) throw Error('请先开启手机摄像头')
    return new Promise((resolve,reject)=>{
      const timer = setTimeout(disconnect,15000)
      pending = (error,data)=>{
        clearTimeout(timer)
        pending = null
        if (error) return reject(error)
        if (action === 'off') shadow=false
        if (action === 'off' || action === 'open') active = action === 'open'
        resolve(data)
      }
      pending.action = action
      socket.send(action)
    })
  }
  function stop() {
    if (pending) disconnect()
    else if (active) send('off').catch(disconnect)
  }
  server.on('upgrade',(req,raw,head)=>{
    if (!allowed(req) || req.url !== '/camera' || req.headers.origin !== origin ||
        socket || !code || Date.now()>=expires || req.headers['sec-websocket-protocol']!==code)
      return raw.destroy()
    wss.handleUpgrade(req,raw,head,ws=>{
      code = null
      socket = ws
      selected = active = true
      last = Date.now()
      ws.on('error',()=>ws.terminate())
      ws.on('close',()=>{if (socket===ws) disconnect()})
      ws.on('message',(data,binary)=>{
        if (socket!==ws) return
        last = Date.now()
        if (!binary && data.toString()==='ping') return ws.send('pong')
        if (!binary && data.toString()==='enable-shadow') {shadow=active=true;return}
        if (!pending) return disconnect()
        try {
          if (binary) {
            if(pending.action==='shadow' && data.length===320*180) return pending(null,data)
            if (pending.action!=='snap' || data.length<24 || data.readUInt32BE(0)!==0x89504e47 ||
                data.readUInt32BE(16)>4096 || data.readUInt32BE(20)>4096) return disconnect()
            return pending(null,data)
          }
          const {error,video,id} = JSON.parse(data)
          if (error) return pending(Error('手机取景失败，请检查权限并保持前台'))
          if (pending.action==='off') return pending(null,{})
          if (pending.action!=='open' || !Array.isArray(video) || video.length!==2 ||
              !video.every(x=>Number.isInteger(x)&&x>0&&x<=4096) ||
              typeof id!=='string' || !id || id.length>256) return disconnect()
          const [width,height] = video
          pending(null,{video,camera:{width,height,deviceId:'phone-'+id}})
        } catch { disconnect() }
      })
    })
  })
  setInterval(()=>{if (socket && Date.now()-last>12000) disconnect()},2000).unref()
  server.listen(port,net.address)
  return {info,send,stop,local(){disconnect();selected=false;code=null},get selected(){return selected}}
}
