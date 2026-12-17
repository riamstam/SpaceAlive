const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1280,height:720}})
  await p.goto(require('url').pathToFileURL('show/tide.html').href)
  const stats=await p.evaluate(()=>{
   let maxStep=0,maxTurn=0,minSpeed=Infinity
   const visits=[0,0]
   for(let i=0;i<24*60;i++){
    const t=i/60,[x,y]=swim(t),[a,b]=swim(t-1/60),[c,d]=swim(t+1/60)
    const step=hypot(x-a,y-b)
    maxStep=Math.max(maxStep,step)
    minSpeed=Math.min(minSpeed,step*60)
    maxTurn=Math.max(maxTurn,Math.abs(atan2((x-a)*(d-y)-(y-b)*(c-x),(x-a)*(c-x)+(y-b)*(d-y))))
    if(y>560){
     if(x>1045&&x<1160&&y<680)visits[0]++
     else if(x>510&&x<790&&y<680)visits[1]++
     else throw Error('outside container '+[t,x,y])
    }
   }
   return {maxStep,minSpeed,maxTurn,visits}
  })
  console.log(stats)
  assert.ok(stats.maxStep<5&&stats.minSpeed>30&&stats.maxTurn<.24)
  assert.ok(stats.visits.every(n=>n>=90))
 }finally{await b.close()}
})()
