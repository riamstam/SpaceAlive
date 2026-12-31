const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({offline:true})
  for(const width of [390,1200]){
   await p.setViewportSize({width,height:850})
   await p.goto(pathToFileURL('index.html').href)
   assert.deepEqual(await p.evaluate(()=>Array.from(document.links,a=>a.getAttribute('href')).filter(s=>s.endsWith('.html'))),['show/tide.html'])
   assert.ok(await p.evaluate(()=>document.images.length===4&&Array.from(document.images,i=>i.naturalWidth>0).every(Boolean)&&document.body.scrollWidth<=innerWidth))
   await p.click('a[href="show/tide.html"]')
   await p.waitForSelector('canvas')
  }
  assert.deepEqual(fs.readdirSync('show').filter(f=>f.endsWith('.html')),['tide.html'])
  console.log('Offline desktop and mobile gallery, one runnable demo OK')
 }finally{await b.close()}
})()
