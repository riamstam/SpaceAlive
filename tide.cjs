const {chromium}=require('playwright-core')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const {createInterface}=require('node:readline')
const {pathToFileURL}=require('node:url')
const port=Number(process.env.PORT||8420)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid PORT')
process.env.PORT=String(port)
const base='http://127.0.0.1:'+port+'/sensor'
function projector(){
 const manual=process.env.PROJECTOR_POSITION
 if(manual){
   if(!/^-?\d+,-?\d+$/.test(manual))throw Error('Expected PROJECTOR_POSITION=x,y')
   return manual
 }
 if(process.platform==='win32'){
   const screens=require('node:child_process').execFileSync('powershell.exe',['-NoProfile','-Command',
     'Add-Type -AssemblyName System.Windows.Forms; [Windows.Forms.Screen]::AllScreens | Where-Object { -not $_.Primary } | ForEach-Object { "$($_.Bounds.X),$($_.Bounds.Y)" }'
   ],{encoding:'utf8',windowsHide:true}).trim()
   if(/^-?\d+,-?\d+$/.test(screens))return screens
 }
 throw Error('Select an extended display with PROJECTOR_POSITION=x,y. See docs/hardware.md')
}
const headers={'X-Map-It':'1'}
const info=async()=> (await fetch(base,{headers,signal:AbortSignal.timeout(1600)})).json()
async function start(){
 let server,cam,remote,done=false,tracking=false
 fs.mkdirSync('.run',{recursive:true})
 const position=projector()
 const b=await chromium.launchPersistentContext('',{channel:'chrome',headless:false,viewport:null,
 args:['--window-position='+position,'--start-fullscreen','--kiosk','--force-device-scale-factor=1'],ignoreDefaultArgs:['--enable-automation']})
 try{
 const p=b.pages()[0]
 p.on('pageerror',e=>console.log(e.message))
 p.on('close',()=>done=true)
 await p.goto(pathToFileURL('show/tide.html').href)
 await p.waitForTimeout(600)
 await p.exposeFunction('quitTide',()=>done=true)
 await p.evaluate(()=>canvas.style.cssText='position:fixed;inset:0;margin:auto;width:min(100vw,177.77778vh);height:min(100vh,56.25vw)')
 server=spawn(process.execPath,['server.js','--camera'],{stdio:['ignore','pipe','inherit']})
 await Promise.race([require('node:events').once(server.stdout,'data'),
   require('node:events').once(server,'exit').then(()=>{throw Error('Camera server failed. Check PORT and OpenSSL.')})])
 server.on('exit',()=>done=true)
 server.stdout.resume()
 if(!(await info()).connected){
   remote=await chromium.launchPersistentContext('',{channel:'chrome',headless:false,viewport:null,args:[]})
   await remote.pages()[0].goto(base.replace('/sensor','/remote'))
 }
 while(!done){
  if(!cam&&(await info()).shadow){
    tracking=true
    await p.evaluate(()=>mode='markers')
    cam=spawn(process.env.PYTHON||(process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python'),['show/tide_sensor.py'],{stdio:['ignore','pipe','inherit']})
    createInterface({input:cam.stdout}).on('line',line=>{
      const s=JSON.parse(line)
      if(s.error)console.error('指影暂停，请在手机重新开启互动。',s.error)
      else if(s.mode==='play')console.log('已定位，正在学习一轮动画，请先移开手影，约 27 秒。')
      else if(s.ready)console.log('指影已就绪，可以伸手。')
      else if(s.mode)console.log('Keep the projection clear until ready.')
      p.evaluate(s=>{
        if(s.mode){mode=s.mode;origin=performance.now();prev=-1;events=[];lastTouch=-100;inside=-1;input=null}
        if(s.ready||s.error){
          const note=document.createElement('div')
          note.style.cssText='position:fixed;left:5%;top:29%;font:16px sans-serif;background:transparent;color:'+(s.ready?'#70ffdd':'#ffbd77')
          note.textContent=s.ready?'指影已就绪':'指影暂停 · 请在手机重新开启'
          document.body.append(note)
          setTimeout(()=>note.remove(),s.ready?2600:7000)
        }
        if(s.point){
          const before=lastTouch
          touch(...s.point,s.outline)
          if(lastTouch!==before)return inside
        }
      },s).then(i=>{if(i!=null)console.log('触碰组件',i,s.point)}).catch(e=>{if(!done)console.error(e.message)})
    })
    cam.on('error',e=>{console.error(e.message);done=true})
    cam.on('exit',()=>{cam=null;tracking=false;p.evaluate(()=>mode='play').catch(()=>{})})
  }
  await new Promise(r=>setTimeout(r,650))
 }
 }finally{
  cam?.kill()
  if(tracking){
    await new Promise(r=>setTimeout(r,250))
    await fetch(base+'/off',{headers,method:'POST'}).catch(()=>{})
  }
  server?.kill()
  await Promise.allSettled([remote?.close(),b.close()])
 }
}
start()
