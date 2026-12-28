'use strict'
// 取自共用 AudioDirector。遊戲沿用 tide-options，背景聲和配樂只解碼目前場景需要的檔案。
const AudioDirector=(()=>{
 const dB=v=>10**(v/20)
 class Director{
  constructor(dir){
   this.dir=dir
   this.hidden=document.hidden;this.background=false;this.ad=false
   this.seq={};this.loops={};this.wanted={};this.pending=new Map()
   this.last={};this.when={};this.live=[]
   this.levels={music:.45,sfx:.45}
   this.open()
   this.ready=this.load()
   document.addEventListener('visibilitychange',()=>this.visibility(document.hidden))
   window.addEventListener('pagehide',()=>this.visibility(true))
   window.addEventListener('pageshow',()=>this.visibility(document.hidden))
   for(const name of ['pointerup','touchend','keydown'])document.addEventListener(name,()=>this.unlock(),{capture:true,passive:true})
  }
  open(){
   try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
   const ctx=this.ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
   const limiter=ctx.createDynamicsCompressor()
   limiter.threshold.value=-3;limiter.knee.value=0;limiter.ratio.value=20
   limiter.attack.value=.002;limiter.release.value=.12
   this.master=ctx.createGain()
   this.master.connect(limiter).connect(ctx.destination)
   this.duckGain=ctx.createGain();this.duckGain.connect(this.master)
   this.bus={}
   for(const bus of ['music','sfx','ui','ambience']){
    const n=this.bus[bus]=ctx.createGain()
    n.connect(bus==='music'?this.duckGain:this.master)
   }
   this.volume(this.levels.music,this.levels.sfx)
  }
  volume(music,sfx){
   this.levels={music,sfx}
   for(const [bus,offset] of Object.entries({music:-2,sfx:-3,ui:-2,ambience:0})){
    const level=bus==='music'?music:sfx,g=this.bus[bus].gain,t=this.ctx.currentTime
    g.cancelScheduledValues(t)
    if(!level)g.setValueAtTime(0,t)
    else g.setTargetAtTime(level*dB(offset),t,.025)
   }
  }
  get muted(){return this.hidden||this.background||this.ad}
  visibility(hidden){this.hidden=hidden;this.gate()}
  foreground(on){this.background=!on;this.gate()}
  adBegin(){this.ad=true;this.gate()}
  adEnd(){this.ad=false;this.gate()}
  gate(){
   if(this.muted)this.ctx.suspend().then(()=>{if(!this.muted&&this.unlocked)this.unlock()}).catch(()=>{})
   else if(this.unlocked)this.unlock()
  }
  async unlock(){
   if(this.muted||this.waking)return
   this.unlocked=true
   if(this.ctx.state==='running')return
   this.waking=true
   try{
    await Promise.race([this.ctx.resume().catch(()=>{}),new Promise(r=>setTimeout(r,350))])
    if(this.muted){this.gate();return}
    if(this.ctx.state!=='running'){
     // iOS 插播或來電後有時無法 resume。新裝置沿用已解碼的音檔。
     const old=this.ctx,sources=this.loops
     this.open();old.close().catch(()=>{})
     this.loops={};this.live=[];this.when={}
     for(const [bus,cur] of Object.entries(sources)){
      if(cur.m.loop!==false&&cur.name===this.wanted[bus])this.swap(bus,cur.name,cur.m,cur.n.buffer)
     }
     this.ctx.resume().catch(()=>{})
    }
    const g=this.master.gain,t=this.ctx.currentTime
    g.cancelScheduledValues(t);g.setValueAtTime(.05,t);g.exponentialRampToValueAtTime(1,t+.35)
   }catch{}finally{this.waking=false}
  }
  async read(name){
   const r=await fetch(this.dir+'/'+name)
   if(!r.ok&&!(r.status===0&&location.protocol==='capacitor:'))throw Error(name)
   return r
  }
  decode(name){
   if(!this.pending.has(name)){
    const p=this.read(name+'.m4a').then(r=>r.arrayBuffer()).then(b=>this.ctx.decodeAudioData(b))
    this.pending.set(name,p.finally(()=>this.pending.delete(name)))
   }
   return this.pending.get(name)
  }
  async load(){
   try{
    this.set=await (await this.read('audio.json')).json()
    this.sprite=await this.decode(this.set.sprite)
   }catch{console.warn('Tiderend: audio bank unavailable')}
  }
  async select(bus,name){
   if(this.wanted[bus]===name)return
   this.wanted[bus]=name
   const seq=this.seq[bus]=(this.seq[bus]||0)+1
   await this.ready
   if(this.seq[bus]!==seq||!this.set)return
   const m=this.set[bus][name]
   try{
    const buffer=m?await this.decode(m.file):null
    if(this.seq[bus]===seq)this.swap(bus,name,m,buffer)
   }catch{
    if(this.seq[bus]===seq){this.swap(bus,'');delete this.wanted[bus]}
    console.warn('Tiderend: audio track unavailable',name)
   }
  }
  swap(bus,name,m,buffer){
   const c=this.ctx,cur=this.loops[bus],now=c.currentTime+.025
   let start=now,fade=bus==='music'?1.5:1.2
   if(cur){
    // 只有同速的兩首戰鬥曲才對拍。選單和勝利的 BPM 是零。
    if(cur.m.bpm&&cur.m.bpm===m?.bpm){
     fade=60*cur.m.bar/cur.m.bpm
     start=cur.t0+Math.max(0,Math.ceil((now-cur.t0)/fade))*fade
    }else if(!name||name==='win'||cur.m.loop===false)fade=.5
    const g=cur.g.gain
    if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(start)
    else{const v=g.value;g.cancelScheduledValues(start);g.setValueAtTime(v,start)}
    g.linearRampToValueAtTime(0,start+fade)
    cur.n.stop(start+fade+.01);delete this.loops[bus]
    if(name==='win')start+=fade
   }
   if(!m)return
   const n=c.createBufferSource(),g=c.createGain()
   n.buffer=buffer;n.connect(g).connect(this.bus[bus])
   if(m.loop!==false){
    n.loop=true;n.loopStart=m.pad;n.loopEnd=m.pad+m.seconds
    g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(1,start+fade)
    n.start(start,m.pad)
   }else n.start(start,0,m.seconds)
   this.loops[bus]={n,g,m,name,t0:start}
   n.onended=()=>{if(this.loops[bus]?.n===n)delete this.loops[bus]}
  }
  play(name,delay=0,peak,mix){
   const e=this.set?.sfx[name],c=this.ctx
   if(!e||!this.sprite||this.muted||!this.levels.sfx||c.state!=='running')return
   const t=c.currentTime+delay
   if(t-(this.when[name]??-9)<e.gap)return
   this.when[name]=t
   const k=e.web.length
   let i=Math.floor(Math.random()*k)
   if(k>1&&i===this.last[name])i=(i+1+Math.floor(Math.random()*(k-1)))%k
   this.last[name]=i
   const same=this.live.filter(x=>x.name===name)
   const evict=same.length>=e.voices?same[0]:this.live.length>=8?this.live[0]:null
   if(evict){evict.n.stop();this.live.splice(this.live.indexOf(evict),1)}
   const n=c.createBufferSource(),g=c.createGain(),voice={name,n}
   n.buffer=this.sprite
   n.playbackRate.value=(mix?.rate??1)*(1+(Math.random()*2-1)*e.pitch)
   g.gain.value=dB((mix?.gain??0)-Math.random()*e.gain)
   n.connect(g).connect(this.bus[name.startsWith('ui_')?'ui':'sfx'])
   n.onended=()=>{const j=this.live.indexOf(voice);if(j>=0)this.live.splice(j,1)}
   const [begin,seconds]=e.web[i]
   const skip=peak==null||!e.hit_at?0:Math.max(0,e.hit_at[i]-peak*n.playbackRate.value)
   const length=Math.min(seconds+.03-skip,(mix?.limit??Infinity)*n.playbackRate.value)
   const span=length/n.playbackRate.value
   if(mix){
    const volume=g.gain.value
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(volume,t+.006)
    g.gain.setValueAtTime(volume,t+span*.58)
    g.gain.linearRampToValueAtTime(0,t+span)
   }
   n.start(t,begin+skip,length)
   this.live.push(voice)
   if(e.duck&&this.levels.music){
    const duck=this.duckGain.gain
    duck.cancelScheduledValues(t);duck.setTargetAtTime(dB(-e.duck),t,.03)
    duck.setTargetAtTime(1,t+.08+span*.6,.35)
   }
  }
 }
 return Director
})()
