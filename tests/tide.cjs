const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(require('url').pathToFileURL('show/tide.html').href)
 await p.waitForTimeout(200)
 const result=await p.evaluate(()=>{
   const check=[]
   for(let i=0;i<=96;i++){
     origin=performance.now()-250*i
     frame(performance.now())
     const pixels=g.getImageData(0,0,1280,720).data
     let boundary=0
     for(let x=0;x<1280;x+=4)for(let y of [0,719])boundary=Math.max(boundary,pixels[4*(1280*y+x)+1])
     for(let y=0;y<720;y+=4)for(let x of [0,1279])boundary=Math.max(boundary,pixels[4*(1280*y+x)+1])
     check.push(boundary)
   }
   const hits=[]
   for(let i=0;i<5;i++){
     inside=-1;now+=1;events=[]
     const [x,y]=nodes[i]
     touch(x,y);touch(x,y)
     hits.push(events.map(e=>e.i))
   }
   origin=performance.now()-3000
   prev=0;inside=-1;lastTouch=-100;events=[];input=null
   const clock=origin+3000
   frame(clock)
   touch(204,300)
   const contact=events[0]?.i
   frame(clock+500)
   const burst=g.getImageData(20,294,12,12).data
   const red=Array.from(burst).filter((_,i)=>i%4===0)
   return [hits,Math.max(...check),contact,Math.max(...red)]
 })
 console.log(result)
 assert.deepEqual(result[0],[[0],[1],[2],[3],[4]])
 assert.equal(result[1],0)
 assert.equal(result[2],0)
 assert.ok(result[3]>60)
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
