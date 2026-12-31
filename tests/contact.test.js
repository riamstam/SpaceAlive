import test from 'node:test'
import assert from 'node:assert/strict'
import '../engine/contact.js'
test('invalid input, initial block, hold, independent release and reconnect',()=>{
  const hits=[]
  const scene=new ContactScene()
  assert.throws(()=>scene.addTarget({id:'',geometry:[1,2,-1]}))
  for(const id of ['a','b'])scene.addTarget({id,geometry:[10,20,5],onTouch:()=>hits.push(id)})
  const frame=(a,b=false)=>scene.sample({a,b},time+=100)
  let time=0
  frame(true);frame(true);frame(null)
  assert.deepEqual(hits,[])
  frame(false);frame(false);frame(false)
  frame(true);frame(true);frame(null);frame(true,true);frame(true,true)
  assert.deepEqual(hits,['a','b'])
  frame(false);frame(false);frame(false);frame(true);frame(true)
  scene.reset();frame(true);frame(true)
  assert.deepEqual(hits,['a','b','a'])
})
test('hover, swipe and follow use position and elapsed time',()=>{
 const scene=new ContactScene(), events=[]
 for(const interaction of ['hover','swipe','follow'])
   scene.addTarget({id:interaction,interaction,geometry:[50,50,40],onTouch:()=>events.push(interaction)})
 for(const t of [0,100,200])scene.pointer(null,t)
 for(const t of [300,400,500,600,700,800,900,1000])scene.pointer([t/20+10,50],t)
 assert.equal(events.filter(x=>x==='hover').length,1)
 assert.equal(events.filter(x=>x==='swipe').length,1)
 assert.ok(events.filter(x=>x==='follow').length>1)
})
