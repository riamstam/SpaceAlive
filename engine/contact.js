// Classic script so examples also work directly from file://.
globalThis.ContactScene = class ContactScene {
  targets = []
  addTarget({id,geometry,interaction='touch',hold=550,cooldown=240,...handlers}) {
    if (!id || this.targets.some(t=>t.id===id) ||
        !Array.isArray(geometry) || geometry.length!==3 || !geometry.every(Number.isFinite) ||
        geometry[2]<=0 || !['touch','hover','swipe','follow'].includes(interaction))
      throw Error('Invalid or duplicate target')
    this.targets.push({id,geometry,interaction,hold,cooldown,...handlers,state:{}})
  }
  reset() {
    for(const t of this.targets) {
      if(t.state.start!=null)t.onCancel?.()
      t.state={}
    }
    this.last=null
  }
  pointer(point,now) {
    const signals=this.targets.map(({geometry:[x,y,r]})=>
      point && Math.hypot(point[0]-x,point[1]-y)<=r ? point : false)
    this.sample(Object.fromEntries(this.targets.map((t,i)=>[t.id,signals[i]])),now)
  }
  sample(signals,now=performance.now()) {
    if(this.last!=null && (now-this.last>450 || now<this.last))this.reset()
    this.last=now
    for(const t of this.targets) {
      const s=t.state, v=signals[t.id]
      if(v===false) {
        s.clear??=now
        if(!s.fired && s.start!=null) { t.onCancel?.(); delete s.start }
        if(now-s.clear>=100 && now>=(s.until??0) && (!s.armed || s.fired)) {
          if(s.fired)t.onRelease?.()
          t.state={armed:true}
        }
        continue
      }
      delete s.clear
      if(v!==true && !(Array.isArray(v)&&v.length===2&&v.every(Number.isFinite))) {
        if(!s.fired && s.start!=null){t.onCancel?.();delete s.start}
        continue
      }
      if(!s.armed)continue
      if(s.start==null) {s.start=now;s.first=v;t.onEnter?.(v);continue}
      if(now-s.start<(t.interaction==='hover'?t.hold:45))continue
      if(t.interaction==='swipe' && (!Array.isArray(v) || !Array.isArray(s.first) ||
        Math.hypot(v[0]-s.first[0],v[1]-s.first[1])<t.geometry[2]*.55))continue
      if(t.interaction!=='follow')s.armed=false
      s.fired=true
      s.until=now+t.cooldown
      t.onTouch?.(v)
    }
  }
}
