const {chromium}=require('playwright-core')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const {createInterface}=require('node:readline')
const {pathToFileURL}=require('node:url')
const base='http://127.0.0.1:8420/sensor'
const headers={'X-Map-It':'1'}
const info=async()=> (await fetch(base,{headers,signal:AbortSignal.timeout(1600)})).json()
async function start(){
 let server,cam,remote,done=false,tracking=false
 fs.mkdirSync('.run',{recursive:true})
 const position=process.env.PROJECTOR_POSITION||'1920,0'
 const b=await chromium.launchPersistentContext('',{channel:'chrome',headless:false,viewport:null,
 args:['--window-position='+position,'--start-fullscreen','--kiosk','--force-device-scale-factor=1'],ignoreDefaultArgs:['--enable-automation']})
 try{
 const p=b.pages()[0]
 p.on('pageerror',e=>console.log(e.message))
 p.on('close',()=>done=true)
 await p.goto(pathToFileURL('show/tide.html').href)
 await p.waitForTimeout(600)
 await p.exposeFunction('quitTide',()=>done=true)
 await p.keyboard.press('Enter')
 await p.evaluate(()=>{const fit=()=>{canvas.style.cssText='position:fixed;inset:0;margin:auto;width:min(100vw,177.77778vh);height:min(100vh,56.25vw)'};fit()})
 console.log('音频状态',await p.evaluate(()=>sound?.state))
 if(!await info().catch(()=>null)){
   server=spawn(process.execPath,['server.js','--camera'],{stdio:'inherit'})
   await p.waitForTimeout(1400)
 }
 if(!(await info()).connected){
   remote=await chromium.launchPersistentContext('',{channel:'chrome',headless:false,viewport:null,args:['--window-position=90,60','--window-size=930,970']})
   await remote.pages()[0].goto('http://127.0.0.1:8420/remote')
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
      else if(!s.point)console.log(line)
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
  await remote?.close()
  await b.close()
  server?.kill()
 }
}
start()
