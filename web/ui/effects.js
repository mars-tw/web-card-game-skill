'use strict'
// 光影、連擊和聲音只讀已經結算的動作，不另算傷害、改動戰鬥存檔或抽取對局亂數。
const TideFX=(()=>{
 warm('ui/spray.webp')
 const rows={slash:0,sparks:1,wave:2,wings:3}
 const traits={
  rare:{film:'wave',duration:390,scale:1.8},
  epic:{film:'slash',duration:490,scale:2},
  legendary:{film:'wings',duration:680,scale:2.25}
 }
 const still=()=>option.motion||matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden
 const wet=new WeakMap()
 function deck(s){
  warm('ui/combat-deck.webp','ui/combat-flame.webp','ui/combat-splash.webp')
  const storm=s.stage===5||s.mode==='boss'||s.player.tide===6||s.enemy.tide===6
  const last=wet.get(duel),age=last?performance.now()-last.time:Infinity
  const sheen=age<1850&&!still()?'<i class="soaked" data-lane="'+last.lane+'" style="animation-delay:-'+age+'ms"></i>':''
  const layers='<i class="deckLamp"></i><i class="deckLamp starboard"></i><i class="deckFoam"></i><i class="deckFoam starboard"></i>'
  return '<div class="seaDeck" aria-hidden="true">'+(still()||option.fast?'':layers+(storm||sheen?'<i class="deckRain"></i>':'')+sheen)+'</div>'
 }
 function animate(el,frames,ms,delay=0){
  const motion=el.animate(frames,{duration:ms,delay,fill:'both'})
  motion.onfinish=motion.oncancel=()=>el.remove()
 }
 // 真實原畫切格。火焰 8×6、水花 4×4，其他取自舊版四列連續原畫。
 function show(node,kind,ms,scale=1.65,{style='',anchor=.5,level=.5,delay=0,size}={}){
  if(!node||still()||!Element.prototype.animate)return
  const b=node.getBoundingClientRect()
  if(!b.width||!b.height)return
  const el=document.createElement('i')
  el.className=('tideFilm '+kind+' '+style).trim()
  el.setAttribute('aria-hidden','true')
  const length=Math.min(size||Math.max(b.width,b.height)*scale,innerWidth*.95,innerHeight*.75)
  const x=Math.max(0,Math.min(innerWidth,b.x+b.width*anchor)),y=b.y+b.height*level
  el.style.cssText='width:'+length+'px;left:'+(x-length/2)+'px;top:'+(y-length/2)+'px'
  game.append(el)
  if(kind==='flame'||kind==='foam'){
   const cols=kind==='flame'?8:4,lines=kind==='flame'?6:4,total=cols*lines
   const frames=Array.from({length:total},(_,i)=>({
    backgroundPosition:(i%cols)*100/(cols-1)+'% '+Math.floor(i/cols)*100/(lines-1)+'%',
    easing:'steps(1,end)',opacity:Math.min(1,(i+1)/3,(total-i-1)/5)
   }))
   animate(el,frames,ms,delay)
  }else{
   el.style.backgroundPositionY=rows[kind]*100/3+'%'
   const frames=[0,1,2,3,3].map((i,j)=>({backgroundPositionX:i*100/3+'%',opacity:j===4?0:1,
    offset:[0,.18,.37,.74,1][j],easing:j<3?'steps(1,end)':'linear'}))
   animate(el,frames,ms,delay)
  }
 }
 function light(node){
  if(!node||still()||!node.animate||option.fast)return
  node.animate([{filter:'brightness(1.4)'},{filter:'brightness(1.14)',offset:.28},{filter:'brightness(1)'}],{duration:190})
 }
 function strike(source,target,duration){
  const b=seat(target)
  if(!b||!seat(source))return
  show(b,'slash',Math.max(100,duration*1.85),1.8)
 }
 function burst(id,heal){
  const node=seat(id)
  light(node?.querySelector('.art'))
  show(node,heal?'wave':'sparks',option.fast?95:230,1.28)
 }
 // comboCount 是舊卡引擎的出牌統計，可能包含對手上一輪。這裡只算本回合自己的有效出手。
 function chain(f){
  if(f.side!=='player'||!['attack','play','tide'].includes(f.action.type))return 0
  const history=f.state.history
  let n=0
  for(let i=history.length-1;i>=0;i--){
   if(!['attack','play','tide'].includes(history[i].type))break
   n++
  }
  return n>1?n:0
 }
 function caption(f,card){
  const n=chain(f),rarity=traits[card?.rarity]?card.rarity:''
  if(!rarity&&!n&&f.action.type!=='tide')return
  const panel=game.querySelector('.arena .brief,.arena .aimText')
  if(!panel)return
  const b=panel.getBoundingClientRect(),el=document.createElement('div')
  if(!b.height)return
  el.className='combatCaption '+rarity
  const label=card?nameOf(card):t(f.action.mode||f.action.type)
  el.innerHTML=(card?art(card):'')+(rarity?'<small>'+t(rarity)+'</small>':'')+'<b>'+esc(label)+'</b>'+
   (n?'<span class="comboCount">'+CombatInput.text('chain')+' '+n+'</span>':'')
  Object.assign(el.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'})
  game.append(el)
 }
 function fan(node,rarity,duration){
  const trait=traits[rarity]
  if(!trait)return
  score.appear(rarity,duration)
  show(node,trait.film,duration,trait.scale,{style:rarity})
  if(option.fast||still())return
  if(rarity==='epic')show(node,'wave',duration*.8,1.5,{style:rarity,delay:duration*.16})
  if(rarity==='legendary')show(node,'flame',duration,1.7,{level:.73})
 }
 function arrive(f,played){
  let hold=0
  for(const ev of f.events){
   if(ev.type!=='minionSummoned')continue
   const unit=seat(ev.uid)
   if(!unit)continue
   const lane=unit.closest('.ranks'),b=unit.getBoundingClientRect(),row=lane.getBoundingClientRect()
   if(b.right>row.right||b.left<row.left)lane.scrollLeft+=b.left-row.left-(row.width-b.width)/2
   const rarity=G.byId[unit.dataset.card]?.rarity,trait=traits[rarity]
   const duration=option.fast?105:still()?260:trait?.duration||240
   unit.classList.add(rarity==='legendary'?'crowned':trait?rarity+'Arrival':'arriving')
   hold=Math.max(hold,duration)
   light(lane)
   if(trait)fan(unit,rarity,duration)
   else show(unit,'foam',duration,1.32,{level:.72})
  }
  if(hold)caption(f,played)
  return hold
 }
 function timing(f,card,time){
  const kind=f.action.type
  if(kind==='attack')return time
  if(still()||option.fast)return {...time,anticipation:0,recovery:0}
  if(kind==='tide')return {...time,anticipation:f.action.mode==='flood'?310:205,impact:330,recovery:0}
  if(kind==='play'){
   const spell=card?.type==='spell',trait=traits[card?.rarity]
   const lead=spell&&trait?Math.round(trait.duration*.38):f.action.target?time.anticipation:72
   return {...time,anticipation:lead,impact:spell?(trait?trait.duration-lead:195):135,recovery:0}
  }
  return {...time,anticipation:0,recovery:0}
 }
 function surge(f,time){
  const attacking=f.action.mode==='flood'
  const lane=(f.side==='player')===attacking?'enemyline':'allyline'
  const node=game.querySelector('.'+lane)
  if(still()||!node)return
  const width=node.getBoundingClientRect().width
  const groups=option.fast?1:width>510?3:2
  for(let i=0;i<groups;i++){
   show(node,'wave',time.anticipation+time.impact,1,{
    style:'surge',anchor:(i+.5)/groups,level:.44,size:width/groups*1.45,delay:option.fast?0:i*30
   })
  }
  if(!option.fast)wet.set(duel,{time:performance.now(),lane})
 }
 function cast(f,card,time){
  const n=chain(f)
  if(n)score.chain(n)
  caption(f,card)
  if(f.action.type==='tide'){surge(f,time);return}
  if(!card)return
  const source=seat(f.action.uid)||seat('enemy')
  source?.classList.add('casting')
  if(card.type==='spell'){
   const trait=traits[card.rarity]
   if(trait)fan(source,card.rarity,time.anticipation+time.impact)
   else show(source,'wave',time.anticipation+time.impact,1.4)
   if(['firebolt','emberVolley','flameBurst','meteor'].includes(card.id)){
    show(seat(f.action.target)||game.querySelector(f.side==='player'?'.enemyline':'.allyline'),'flame',time.anticipation+time.impact,1.4)
   }
  }
 }
 function reveal(node,rarity){
  if(rarity==='common')return
  show(node.parentElement,rarity==='legendary'?'wings':rarity==='epic'?'wave':'sparks',
   (rarity==='legendary'?1000:480)*(option.fast ? .5 : 1),rarity==='legendary'?1.95:1.35)
 }
 return {strike,burst,arrive,cast,reveal,still,timing,deck}
})()
