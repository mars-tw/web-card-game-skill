'use strict'
// 每列四張不同原畫，切格播放。只使用對局給的事件和位置，不介入傷害或存檔。
const TideFX=(()=>{
 const sprite=new Image()
 sprite.src='assets/ui/spray.webp'
 const rows={slash:0,sparks:1,wave:2,wings:3}
 const still=()=>option.motion||matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden
 function show(node,kind,ms,scale=1.65){
  if(!node||still()||!Element.prototype.animate)return
  const b=node.getBoundingClientRect()
  if(!b.width||!b.height)return
  const el=document.createElement('i')
  el.className='tideFilm '+kind
  el.setAttribute('aria-hidden','true')
  const size=Math.min(Math.max(b.width,b.height)*scale,innerWidth*.95,innerHeight*.75)
  const x=Math.max(0,Math.min(innerWidth,b.x+b.width/2)),y=b.y+b.height/2
  el.style.cssText='width:'+size+'px;left:'+(x-size/2)+'px;top:'+(y-size/2)+'px;background-position-y:'+(rows[kind]*100/3)+'%'
  game.append(el)
  // 第三格保留最久，散開後淡出。用各格的實際座標，避免在連格之間滑動。
  const frames=[0,1,2,3,3].map((i,j)=>({backgroundPositionX:i*100/3+'%',opacity:j===4?0:1,
   offset:[0,.18,.37,.74,1][j],easing:j<3?'steps(1,end)':'linear'}))
  const motion=el.animate(frames,{duration:ms,fill:'both'})
  motion.onfinish=motion.oncancel=()=>el.remove()
 }
 function strike(source,target,duration){
  const b=seat(target)
  if(!b||!seat(source))return
  show(b,'slash',Math.max(100,duration*1.85),1.8)
 }
 function burst(id,heal){show(seat(id),heal?'wave':'sparks',option.fast?95:280)}
 function arrive(f){
  let hold=0
  for(const ev of f.events){
   if(ev.type!=='minionSummoned')continue
   const unit=seat(ev.uid)
   if(!unit)continue
   const legend=G.byId[unit.dataset.card]?.rarity==='legendary'
   unit.classList.add(legend?'crowned':'arriving')
   if(still())continue
   const duration=option.fast?105:legend?780:340
   hold=Math.max(hold,duration)
   show(unit,legend?'wings':'wave',duration,legend?2.3:1.65)
  }
  return hold
 }
 function cast(f,card){
  if(f.action.type==='tide')show(game.querySelector('.'+(f.action.mode==='flood'?'enemyline':'allyline')),'wave',option.fast?110:320,1)
  if(card?.type==='spell'&&card.rarity==='legendary')show(seat(f.action.uid)||seat('enemy'),'wings',option.fast?105:470,2)
 }
 function reveal(node,rarity){
  if(rarity==='common')return
  show(node.parentElement,rarity==='legendary'?'wings':rarity==='epic'?'wave':'sparks',
   (rarity==='legendary'?1000:480)*(option.fast ? .5 : 1),rarity==='legendary'?1.95:1.35)
 }
 return {strike,burst,arrive,cast,reveal}
})()
