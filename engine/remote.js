const el = id => document.getElementById(id)
const local = location.hostname === '127.0.0.1'
const headers = {'X-Map-It':'1', 'X-Key':location.hash.slice(1)}
const stamp = t => Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2, '0')
const percent = n => Math.round(n*100) + '%'
let state = {}, revision = 0, drag, message, pending = 0
async function api(url, data) {
  const res = await fetch(url, {headers, method:data ? 'POST' : 'GET',
    body:JSON.stringify(data), signal:AbortSignal.timeout(6000)})
  const result = await res.json()
  if (!res.ok) throw Error(res.status === 403 ? '请在电脑上重新配对。' : result.error)
  return result
}
const translate = key=>({show:'演出',playing:'播放中',paused:'已暂停',finished:'已结束',stopped:'已停止',
  black:'黑屏',white:'白屏',test:'测试图',swap:'反转',pattern:'校准图',running:'运行中',suspended:'已暂停',
  'Empty stage':'尚未校准','UV check':'投影校准','Camera in use':'摄像头正在使用','Open the output tab':'请先打开投影窗口',
  'Output busy':'投影窗口忙，请稍后再试','Output disconnected':'投影窗口已断开','Check output':'请检查投影窗口',
  'Failed to fetch':'连接失败，请检查本地服务','No mapped surfaces':'尚未校准投影区域'})[key] || key
function draw(s) {
  el('output').hidden = !local || s.live
  state = s
  el('link').textContent = s.live ? '● 已连接' : '○ 未连接'
  el('link').className = s.live ? 'live' : ''
  document.querySelector('fieldset').disabled = !s.live || !s.ready || s.busy
  el('fields').hidden = !local || !s.live || s.ready || s.busy
  document.querySelector('fieldset').hidden = !el('fields').hidden
  el('phase').textContent = s.busy ? '正在采集' : s.view === 'show' ? translate(s.mode) : translate(s.view) || '待机'
  el('title').textContent = translate(s.title) || '投影输出'
  el('note').textContent = translate(message || s.error) || (!s.live ? '请先打开投影窗口，移到投影仪屏幕。' :
    s.busy ? '正在采集，播放控制已锁定。' :
    !s.visible ? '投影窗口已隐藏。' :
    !s.ready ? '等待扫描房间并验证投影位置。' :
    s.audio === 'suspended' ? '点击投影窗口启用声音。' :
    !s.full ? '在投影窗口按 F 进入全屏。' :
    s.projector && String(s.projector) !== String(s.pixels) ? '投影分辨率和校准时不一致。' : '')
  el('play').textContent = ({playing:'暂停',paused:'继续',finished:'重播'})[s.mode] || '播放'
  el('mute').textContent = s.muted ? '取消静音' : '静音'
  el('mute').setAttribute('aria-pressed', !!s.muted)
  el('pixels').textContent = s.pixels?.join(' × ') || '—'
  el('full').textContent = s.live ? (s.full ? '全屏' : '窗口') : '—'
  el('fps').textContent = (s.fps || 0) + ' 帧/秒'
  el('audio').textContent = s.audio === 'silent' ? '无音轨' :
    s.audio ? '音频' + translate(s.audio) + ' · RMS ' + (s.rms || 0).toFixed(3) : '—'
  if (drag !== 'seek') {
    el('pos').textContent = stamp(s.time || 0)
    el('end').textContent = s.duration === null ? '∞' : stamp(s.duration || 0)
    el('seek').max = s.duration ?? Math.max(60, Math.ceil((s.time+20)/60)*60)
    el('seek').value = s.time || 0
  }
  for (const [key,label] of [['brightness','light'],['volume','level']]) {
    if (drag === key || s[key] == null) continue
    el(key).value = s[key]
    el(label).textContent = percent(s[key])
  }
}
async function refresh(action, value) {
  if (!action && pending) return
  pending++
  const id = ++revision
  try {
    const data = await (action ? api('/command', {action,value}) : api('/status'))
    if (id === revision) { if (action) message = ''; draw(data) }
  } catch (error) {
    if (id !== revision) return
    message = error.message
    draw(action ? state : {})
    message = ''
  } finally { pending-- }
}
el('play').onclick = () => refresh(state.mode === 'playing' ? 'pause' : 'play')
for (const key of ['restart','stop','mute','test','swap','black']) el(key).onclick = () => refresh(key)
for (const [key,label] of [['seek','pos'],['brightness','light'],['volume','level']]) {
  const input = el(key)
  input.oninput = () => {
    drag = key
    el(label).textContent = key === 'seek' ? stamp(+input.value) : percent(+input.value)
  }
  input.onchange = () => { drag = null; refresh(key, +input.value) }
  input.onpointercancel = () => { drag = null }
}
if (local) api('/pair').then(({url,qr}) => {
  if (!url) return
  const link = document.querySelector('#pair a')
  link.href = link.textContent = url
  document.querySelector('#pair img').src = qr
  el('phone').hidden = false
  el('phone').onclick = () => { el('pair').hidden = !el('pair').hidden }
}).catch(console.warn)
refresh()
setInterval(() => refresh(), 350)

let previewing = false, previewURL, previous
async function sensorInfo() {
  try {
    const s = await api('/sensor')
    if (s.disabled) return
    el('sensor').hidden = false
    el('sensorStatus').textContent = s.connected ? (s.active ? '已连接 · 取景中' : '已配对 · 镜头关闭') :
      s.selected ? '连接中断，请重新扫码' : '等待扫码'
    el('pairCamera').hidden = s.connected
    el('localCamera').hidden = !s.selected
    el('localCamera').disabled = previewing || !!state.busy
    el('previewButton').hidden = !s.connected
    el('previewButton').disabled = !s.connected || !state.live || !!state.busy || previewing
    if (s.url && previous!==s.url) {
      el('sensorQR').src = s.qr
      el('sensorQR').hidden = false
      el('address').textContent = s.origin+' · 一次有效，5 分钟自动刷新'
      el('fingerprint').textContent = s.fingerprint
      el('preview').hidden = true
      if (previewURL) URL.revokeObjectURL(previewURL)
      el('cameraNote').textContent = ''
    }
    previous = s.url
    if (s.connected && !state.live) el('cameraNote').textContent = '请先打开投影窗口。'
  } catch { el('sensorStatus').textContent = '服务已断开' }
}
el('localCamera').onclick = async()=>{
  try { await api('/sensor/local',{}); await sensorInfo() }
  catch (e) { el('cameraNote').textContent = translate(e.message) }
}
el('previewButton').onclick = async()=>{
  previewing = true
  el('previewButton').disabled = true
  el('cameraNote').textContent = '正在获取画面…'
  let opened = false
  try {
    await api('/command',{action:'camera'})
    opened = true
    const response = await fetch('/command',{method:'POST',headers,body:JSON.stringify({action:'snap'})})
    if (!response.ok) throw Error((await response.json()).error)
    if (previewURL) URL.revokeObjectURL(previewURL)
    el('preview').src = previewURL = URL.createObjectURL(await response.blob())
    el('preview').hidden = false
    el('cameraNote').textContent = '最近一次取景 · '+new Date().toLocaleTimeString('zh-CN')
  } catch (e) { el('cameraNote').textContent = translate(e.message) }
  finally {
    if (opened) await api('/command',{action:'off'}).catch(()=>{})
    previewing = false
    sensorInfo()
  }
}
if (local) { sensorInfo(); setInterval(sensorInfo,1200) }
