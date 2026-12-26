'use strict'
const score=(()=>{
 const pieces={home:[62,69,76,81,78,76,69,64,59,66,73,78,76,71,66,64],battle:[50,57,62,69,53,60,67,65,48,55,64,72,53,60,69,64],boss:[38,50,57,62,65,64,60,57,39,51,58,65,67,70,69,64]}
 const cues={pick:[78],play:[57,64],attack:[43,36],end:[69,62],tide:[50,57,69,74,81],relic:[74,78,81],forge:[50,62,69,74],win:[62,69,74,78,81],lose:[65,64,61,50],pack:[74,81,86]}
 let ctx,master,loop,song='home',index=0,vol=.45,active=true
 function note(n,d,delay,gain,wave='sine'){
   if(!ctx||!vol||!active||ctx.state!=='running')return
   let voice=ctx.createOscillator(),env=ctx.createGain(),t=ctx.currentTime+delay
   voice.type=wave;voice.frequency.value=440*2**((n-69)/12)
   env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(gain,t+.017);env.gain.exponentialRampToValueAtTime(.0001,t+d)
   voice.connect(env);env.connect(master);voice.start(t);voice.stop(t+d+.05)
 }
 function cycle(){
   if(!ctx||!active||!vol||loop)return
   const tick=()=>{
     const n=pieces[song][index%16]
     if(!(index%4))note(n-12,3,0,.12)
     note(n,1.45,0,.087,'triangle');if(index%4===2)note(n+7,1.6,.08,.03)
     index++;loop=setTimeout(tick,song==='home'?470:song==='boss'?232:328)
   };tick()
 }
 function refresh(gesture=false){
   clearTimeout(loop);loop=0
   if(!ctx)return
   master.gain.value=active?vol:0
   if(!vol||!active){ctx.suspend().catch(()=>{});return}
   if(gesture&&ctx.state!=='running')ctx.resume().then(cycle).catch(()=>{})
   else cycle()
 }
 return {unlock(){if(!vol||!active)return
   if(!ctx){try{ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination)}catch{return}}
   if(!loop||ctx.state!=='running')refresh(true)},
   select(name){if(song!==name){song=name;index=0;refresh()}},
   cue(id){(cues[id]||cues.pick).forEach((n,i)=>note(n,.55,i*.077,.19,id==='attack'?'triangle':'sine'))},
   volume(v){vol=v;refresh(true)},active(v){active=v;refresh(v)}
 }
})()
