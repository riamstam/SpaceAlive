export const video = document.createElement('video')
video.muted = video.playsInline = true
const photo = document.createElement('canvas')
let stream, devices, generation = 0, timeout, stamp

let phone, stopping
async function request(action) {
  const res = await fetch('/sensor/'+action,{method:'POST',headers:{'X-Map-It':'1'}})
  if (!res.ok) throw Error((await res.json()).error)
  return action==='snap' ? res.blob() : res.json()
}

export function cameraState() {
  if (phone) return {...phone,lastFrame:stamp}
  const track = stream?.getVideoTracks()[0]
  return track ? {camera: track.getSettings(), devices, video: [video.videoWidth, video.videoHeight],
    lastFrame: stamp} : {camera: null}
}

export function off() {
  if (phone) {
    phone = null
    stopping = request('off').then(()=>{},()=>{})
  }
  generation++
  clearTimeout(timeout)
  stream?.getTracks().forEach(track => track.stop())
  stream = video.srcObject = null
  stamp = null
  return stopping
}

export function watchdog() {
  clearTimeout(timeout)
  timeout = setTimeout(off, 180000)
}

export async function connect(options = {}, mobile = false) {
  off()
  const session = generation
  if (mobile) {
    await stopping
    const result = await request('open')
    if (session!==generation) { await request('off'); throw Error('取景已取消') }
    phone = result
    watchdog()
    return
  }
  const {width, height, deviceId, advanced, facingMode} = options
  const result = await navigator.mediaDevices.getUserMedia({audio:false, video:{
    facingMode, width: width ? {ideal:width} : undefined, height: height ? {ideal:height} : undefined,
    deviceId: deviceId ? {exact:deviceId} : undefined, advanced
  }})
  if (session !== generation) {
    result.getTracks().forEach(track => track.stop())
    throw Error('摄像头请求已取消')
  }
  stream = result
  watchdog()
  video.srcObject = stream
  await video.play()
  devices = (await navigator.mediaDevices.enumerateDevices())
    .filter(d => d.kind === 'videoinput').map(d => ({name:d.label, id:d.deviceId}))
}

export async function snapshot(wait = 550) {
  if (phone) {
    watchdog()
    const session = generation
    await new Promise(resolve=>setTimeout(resolve,wait))
    if (session!==generation) throw Error('取景已取消')
    const blob = await request('snap')
    if (session!==generation) throw Error('取景已取消')
    stamp = (stamp || 0)+1
    return blob
  }
  if (!stream || !video.requestVideoFrameCallback) throw Error('请使用兼容的浏览器打开摄像头')
  watchdog()
  const session = generation
  await new Promise(resolve => setTimeout(resolve, wait))
  const frame = await new Promise((resolve, reject) => {
    const id = video.requestVideoFrameCallback((now, meta) => {
      clearTimeout(timer)
      resolve(meta)
    })
    const timer = setTimeout(() => {
      video.cancelVideoFrameCallback(id)
      reject(Error('摄像头取帧超时'))
    }, 3500)
  })
  if (session !== generation || frame.presentedFrames === stamp) throw Error('没有获取到新画面')
  stamp = frame.presentedFrames
  photo.width = video.videoWidth
  photo.height = video.videoHeight
  photo.getContext('2d').drawImage(video, 0, 0)
  const blob = await new Promise(resolve => photo.toBlob(resolve, 'image/png'))
  if (!blob) throw Error('PNG 编码失败')
  return blob
}
