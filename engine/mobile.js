import {video, connect, cameraState, off, snapshot, watchdog} from './camera.js'
const el = id=>document.getElementById(id)
const token = location.hash.slice(1)
history.replaceState(null,'','/')
el('host').textContent = '接收电脑　'+location.host
el('screen').append(video)
video.hidden = true
let socket, timer, last, lock, closed = false
const small=document.createElement('canvas')
small.width=320
small.height=180
const ctx=small.getContext('2d',{willReadFrequently:true})
function shadowFrame() {
  if (!cameraState().camera) return close()
  watchdog()
  ctx.setTransform(1,0,0,1,0,0)
  if(video.videoHeight>video.videoWidth){
    ctx.setTransform(0,-1,1,0,0,180)
    ctx.drawImage(video,0,0,180,320)
  }else ctx.drawImage(video,0,0,320,180)
  const rgba=ctx.getImageData(0,0,320,180).data
  const bytes=new Uint8Array(320*180)
  for(let i=0,j=0;i<bytes.length;i++,j+=4)
    bytes[i]=(rgba[j]+2*rgba[j+1]+rgba[j+2])>>2
  socket.send(bytes)
}
el('allowShadow').onclick=async()=>{
  try {
    await open()
    socket.send('enable-shadow')
    el('allowShadow').hidden=true
    status('指影互动已开启','固定手机，保持页面在前台。断开可随时停止传输。')
  } catch {close()}
}
function status(title,message) {
  el('state').textContent = title
  el('message').textContent = message
}
function close(message) {
  if (closed) return
  closed = true
  el('allowShadow').hidden=el('privacy').hidden=true
  clearInterval(timer)
  off()
  socket?.close()
  lock?.release().catch(()=>{})
  video.hidden = el('stop').hidden = el('start').hidden = true
  status('已断开',message || '摄像头已关闭。请在电脑上重新扫码连接。')
}
async function open() {
  if (!cameraState().camera) await connect({width:1280,height:720,facingMode:{ideal:'environment'}})
  if (closed) return off()
  const track = video.srcObject.getVideoTracks()[0]
  track.onended = ()=>close('镜头不可用，请关闭其他相机应用后重新扫码。')
  const {camera,video:size} = cameraState()
  if (camera.facingMode==='user') throw Error('请改用后置摄像头')
  status('正在取景',size.join(' × ')+'　请保持手机位置不变')
  video.hidden = false
  return {video:size,id:camera.deviceId || token.slice(0,12)}
}
async function receive({data}) {
  if (data==='pong') { last = Date.now(); return }
  try {
    if (data==='shadow') shadowFrame()
    else if (data==='open') socket.send(JSON.stringify(await open()))
    else if (data==='off') {
      off()
      el('allowShadow').hidden=false
      video.hidden = true
      status('已配对 · 镜头关闭','等待电脑下一次采集。请保持手机位置不变。')
      socket.send('{}')
    } else if (data==='snap') socket.send(await snapshot(0))
  } catch { close('取景失败，请检查相机权限并重新扫码。') }
}
el('start').onclick = async()=>{
  el('start').hidden = true
  el('stop').hidden = false
  status('正在连接','请允许浏览器访问摄像头。')
  try {
    await open()
    if (closed) return
    socket = new WebSocket('wss://'+location.host+'/camera',token)
    socket.onmessage = receive
    socket.onclose = ()=>close('连接中断或二维码已失效，请重新扫码。')
    socket.onopen = ()=>{
      el('allowShadow').hidden=el('privacy').hidden=false
      status('已连接 · 正在取景','请在电脑控制台检查画面。')
      last = Date.now()
      timer = setInterval(()=>{
        if (Date.now()-last>12000 || (!video.hidden && !cameraState().camera)) return close()
        if (socket.readyState===1) socket.send('ping')
      },2500)
    }
    lock = await navigator.wakeLock?.request('screen').catch(()=>null)
    if (closed) lock?.release()
  } catch { close('无法打开后置镜头。请用 Chrome 扫码，允许相机访问，并关闭其他占用镜头的应用。') }
}
el('stop').onclick = ()=>close()
addEventListener('pagehide',()=>close())
document.addEventListener('visibilitychange',()=>{if (document.hidden && socket) close()})
if (!/^[\w-]{32}$/.test(token)) close('请从电脑控制台扫描最新的摄像头二维码。')
