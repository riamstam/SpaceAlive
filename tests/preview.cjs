const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
   require('node:fs').mkdirSync('.run',{recursive:true})
   const p=await b.newPage({viewport:{width:1200,height:900}})
   await p.goto(pathToFileURL('index.html').href)
   await p.screenshot({path:'.run/gallery.png',fullPage:true})
 }finally{await b.close()}
})()
