'use strict'
// 手勢只從引擎開放的動作選擇。手牌與場上兩列鎖定橫滑或出牌，途中不改牌、費用或存檔。
const CombatInput=(()=>{
 const copy={
  play:['拖到自己的甲板','拖到自己的甲板','Drag onto your deck','自分の甲板へ','내 갑판에 놓기'],
  spell:['拖到任一側甲板','拖到任一侧甲板','Drag onto either deck','どちらかの甲板へ','어느 갑판에나 놓기'],
  release:['放手出招','松手出招','Release to play','離して発動','놓아서 사용'],
  check:['放手看效果','松手看效果','Release to preview','離して確認','놓아서 확인'],
  return:['拖回原處取消','拖回原处取消','Drag back to cancel','戻してキャンセル','되돌리면 취소'],
  trial:['把士兵拖到弓箭手身上，再確認攻擊。','把士兵拖到弓箭手身上，再确认攻击。','Drag a soldier onto an archer and confirm.','兵士を弓兵までドラッグして確認しよう。','병사를 궁수에게 끌어다 놓고 확인하세요.'],
  push:['把漲潮推到敵方甲板。','把涨潮推到敌方甲板。','Drag Flood onto the enemy deck.','満潮を相手の甲板へドラッグ。','밀물을 적 갑판으로 끌어 놓으세요.'],
  chain:['連擊','连击','Combo','連撃','연속']
 }
 const text=key=>copy[key][Math.max(0,locales.indexOf(p.language))]
 const preview=s=>s.mode==='trial'||ranked(s)||!!s.puzzle
 const enemy='.enemyline,.heroEnemy', ally='.allyline'
 const active=d=>!busy&&!sheet.open&&view==='duel'&&duel===d.owner&&d.source.isConnected
 let drag=null,blockClick=false
 function zones(source){
  const mode=source.dataset.key,uid=source.dataset.unit,options=[]
  const card=uid&&cardIn(duel,uid)
  for(const a of B.actions(duel)){
   let selector,label
   if(a.type==='tide'&&mode===a.mode){
    selector=mode==='flood'?enemy:ally
    label=t(mode)
   }else if(uid&&a.uid===uid){
    if(a.target){
     const hero=a.target==='hero'
     selector='[data-unit="'+(hero?'enemy':CSS.escape(a.target))+'"]'
     label=hero?t(duel.enemyId):nameOf(cardIn(duel,a.target))
    }else{
     selector=card.type==='spell'?'.ranks':ally
     label=options.length?t('self'):nameOf(card)
    }
   }else continue
   for(const node of game.querySelectorAll(selector))options.push({node,a,label})
  }
  return options
 }
 function begin(d){
  if(!d.options.length)return
  d.source.classList.add('inGrip')
  for(const {node} of d.options)node.classList.add('dropZone')
  const w=d.source.querySelector('.card,.art'),image=document.createElement('div')
  image.className='heldCard'
  image.setAttribute('aria-hidden','true')
  if(w)image.append(w.cloneNode(true))
  else image.innerHTML=icon('wave')
  game.append(image);d.image=image
  const message=document.createElement('div'),panel=game.querySelector('.arena .brief,.arena .aimText')
  message.className='dropGuide'
  if(panel){
   const b=panel.getBoundingClientRect()
   Object.assign(message.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'})
  }
  d.message=message;game.append(message)
  const untargeted=d.options.every(o=>o.a.type==='play'&&!o.a.target)
  d.help=untargeted?text(d.source.querySelector('.pow')?'play':'spell'):t('target')
  score.cue('card_pick')
 }
 function find(d,x,y){
  const end=document.elementFromPoint(x,y)
  if(!end)return
  return d.options.find(({node})=>node.contains(end))
 }
 function aim(d,x,y){
  const hit=find(d,x,y)
  // 手指旁只顯示持有的牌，指尖保留給目標。拖牌是直接操控，角色出手由五格圖集負責。
  const px=Math.max(4,Math.min(innerWidth-60,x+(x>innerWidth*.5?-72:20)))
  const py=Math.max(4,Math.min(innerHeight-82,y-42))
  d.image.style.transform='translate('+px+'px,'+py+'px)'
  if(hit===d.hit&&d.message.textContent)return
  d.hit?.node.classList.remove('dropHere')
  d.hit=hit
  hit?.node.classList.add('dropHere')
  d.message.classList.toggle('lockedOn',!!hit)
  d.message.textContent=hit?hit.label+' · '+text(preview(d.owner)?'check':'release'):d.help+' · '+text('return')
 }
 function reset(d){
  drag=null
  d.source.classList.remove('inGrip')
  d.message?.remove();d.image?.remove()
  for(const {node} of d.options)node.classList.remove('dropZone','dropHere')
  if(d.source.hasPointerCapture?.(d.id))d.source.releasePointerCapture(d.id)
 }
 function cancel(){
  if(!drag)return
  blockClick=true
  if(drag.image)score.cue('card_return')
  reset(drag)
 }
 function move(e){
  const d=drag
  if(!d||e.pointerId!==d.id)return
  if(!active(d))return cancel()
  if(!d.moved){
   const dx=e.clientX-d.x,dy=e.clientY-d.y
   if(Math.hypot(dx,dy)<14)return
   d.moved=true
   // 一旦開始橫滑，之後即使斜著放開也不能出牌。
   if(d.row&&Math.abs(dx)>Math.abs(dy))d.pan=true
   else if(dy<0||d.source.classList.contains('power'))begin(d)
  }
  if(d.pan){d.row.scrollLeft=d.startLeft+d.x-e.clientX;return}
  if(d.image)aim(d,e.clientX,e.clientY)
 }
 function up(e){
  const d=drag
  if(!d||e.pointerId!==d.id)return
  if(!active(d))return cancel()
  move(e)
  if(!d.moved){reset(d);return}
  blockClick=true
  const hit=d.image&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>=25&&find(d,e.clientX,e.clientY)
  if(!hit)return cancel()
  reset(d)
  score.unlock()
  const time=performance.now()
  lastTap={x:e.clientX,y:e.clientY,t:time,acted:time}
  perform(()=>preview(d.owner)?inspectAction(hit.a):takeTurn(hit.a))
 }
 // 有些 WebView 會在放手後再派一次 click，甚至點到剛開的確認鍵。新的一次按下就解除阻擋。
 document.addEventListener('click',e=>{
  if(blockClick&&e.detail>0){e.preventDefault();e.stopImmediatePropagation()}
 },true)
 document.addEventListener('pointerdown',e=>{
  if(drag){cancel();return}
  if(!e.isPrimary){if(view==='duel')blockClick=true;return}
  blockClick=false
  if(e.button!==0||busy||view!=='duel'||sheet.open||duel?.over)return
  const row=e.target.closest('.hand,.ranks')
  const source=e.target.closest('.hand [data-unit],.ranks [data-unit],.resources .power:enabled')||row
  if(!source||!game.contains(source))return
  if(e.pointerType==='mouse'&&source.setPointerCapture)source.setPointerCapture(e.pointerId)
  drag={source,owner:duel,id:e.pointerId,row,startLeft:row?.scrollLeft,x:e.clientX,y:e.clientY,options:zones(source)}
 },true)
 document.addEventListener('pointermove',move,{passive:true})
 document.addEventListener('pointerup',up)
 for(const type of ['pointercancel','lostpointercapture']){
  document.addEventListener(type,e=>{
   if(drag?.id===e.pointerId&&(type==='pointercancel'||drag.source.contains(e.target)))cancel()
  })
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
 for(const type of ['blur','resize','pagehide'])window.addEventListener(type,cancel)
 function back(e){if(drag){e.preventDefault();e.stopImmediatePropagation();cancel()}}
 window.addEventListener('tide-back',back,true)
 window.addEventListener('keydown',e=>{if(e.key==='Escape')back(e)},true)
 return {text}
})()
