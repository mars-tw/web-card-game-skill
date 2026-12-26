'use strict'
// Impact is computed by the shared rules. This layer can only read anchors and draw light.
const TideFX=(()=>{
 let canvas,ctx,handle=0,lights=[],shots=[]
 function mount(){
  if(canvas)return
  canvas=document.createElement('canvas')
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2'
  canvas.setAttribute('aria-hidden','true')
  document.body.append(canvas)
  ctx=canvas.getContext('2d')
 }
 function origin(unit){
  const el=game.querySelector('[data-unit="'+CSS.escape(String(unit))+'"]')
  if(!el)return
  const b=el.getBoundingClientRect()
  return {x:Math.min(innerWidth-15,Math.max(15,b.left+b.width*.5)),y:b.top+b.height*.46}
 }
 function draw(now){
  handle=0
  if(!canvas||view!=='duel'||document.hidden){clear();return}
  const scale=Math.min(2,devicePixelRatio||1)
  if(canvas.width!==Math.round(innerWidth*scale)||canvas.height!==Math.round(innerHeight*scale)){
   canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale)
   ctx.setTransform(scale,0,0,scale,0,0)
  }
  ctx.clearRect(0,0,innerWidth,innerHeight)
  ctx.globalCompositeOperation='lighter';ctx.lineCap='round'
  for(const shot of shots){
   const f=Math.max(0,Math.min(1,(now-shot.start)/shot.duration))
   ctx.globalAlpha=.8;ctx.beginPath()
   for(let n=0;n<15;n++){
    const t=Math.max(0,f-(14-n)*.024)
    const x=shot.a.x+(shot.b.x-shot.a.x)*t+shot.bend*4*t*(1-t)
    const y=shot.a.y+(shot.b.y-shot.a.y)*t
    if(!n)ctx.moveTo(x,y);else ctx.lineTo(x,y)
   }
   ctx.strokeStyle=shot.color;ctx.lineWidth=7;ctx.stroke()
   ctx.strokeStyle='#fff8d0';ctx.lineWidth=2;ctx.stroke()
  }
  for(const light of lights){
   const t=Math.max(0,(now-light.start)/1000)
   ctx.globalAlpha=Math.max(0,1-t/.34)
   const x=light.x+light.dx*t,y=light.y+light.dy*t+370*t*t
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+light.dx*.024,y+(light.dy+740*t)*.024)
   ctx.lineWidth=light.size;ctx.strokeStyle=light.color;ctx.stroke()
  }
  shots=shots.filter(s=>now<s.start+s.duration)
  lights=lights.filter(l=>now<l.start+340)
  handle=requestAnimationFrame(shots.length||lights.length?draw:clear)
 }
 function clear(){if(handle)cancelAnimationFrame(handle);handle=0;canvas?.remove();canvas=ctx=null;shots=[];lights=[]}
 function start(){
  if(option.motion||option.fast||document.hidden)return false
  mount();if(!handle)handle=requestAnimationFrame(draw)
  return true
 }
 function strike(source,target,duration){
  const a=origin(source),b=origin(target)
  if(!a||!b||!start())return
  shots.push({a,b,start:performance.now(),duration,bend:b.x>innerWidth/2?-38:38,color:'#67c8fa'})
 }
 function burst(id,heal){
  const o=origin(id);if(!o||!start())return
  for(let i=0;i<17;i++){
   const a=i*2.4,v=70+(i*67%200)
   lights.push({...o,dx:Math.cos(a)*v,dy:Math.sin(a)*v-96,color:heal?'#54ffda':i%3?'#ffad42':'#fffeda',size:1+i%3,start:performance.now()})
  }
 }
 return {strike,burst,clear}
})()
