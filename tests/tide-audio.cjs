const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(require('url').pathToFileURL('show/tide.html').href)
 await p.keyboard.press('Enter')
 await p.waitForTimeout(500)
 const levels=await p.evaluate(async()=>{
  const meter=sound.createAnalyser()
  master.connect(meter)
  const data=new Float32Array(meter.fftSize)
  async function peak(ms){
   let value=0
   for(let i=0;i<ms;i+=20){
    await new Promise(r=>setTimeout(r,20))
    meter.getFloatTimeDomainData(data)
    for(const x of data)value=Math.max(value,Math.abs(x))
   }
   return value
  }
  const music=await peak(800)
  const taps=[]
  for(const [x,y] of nodes){
   touch(x,y)
   taps.push(await peak(560))
  }
  muted=true
  await new Promise(r=>setTimeout(r,400))
  return {music,taps,silent:await peak(240)}
 })
 console.log(levels,errors.slice(0,3))
 assert.deepEqual(errors,[])
 assert.ok(levels.music>.005&&levels.silent<.001)
 assert.ok(levels.taps.every(x=>x>.03&&x<1))
 }finally{await b.close()}
})()
