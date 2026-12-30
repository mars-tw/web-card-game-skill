'use strict'
// Only resolved, visible actions. Never retain hidden cards, deck contents or successful draws.
const TurnReview=(()=>{
 let owner=null,round=null,draws=[]
 const count=n=>n===1?t('oneMove'):t('moveCount',n)
 const unit=(state,uid)=>state?.player.field.find(c=>c.uid===uid)||state?.enemy.field.find(c=>c.uid===uid)
 function snapshot(card){
  return card?{id:card.id,form:card.form,health:card.health,shield:!!card.shield}:null
 }
 function name(c){return c?esc(nameOf(c)):''}
 function begin(battle){
  owner=battle;round=null;draws=[]
 }
 function record(f,previous,played){
  if(!duel||duel.mode==='trial')return
  if(owner!==duel)begin(duel)
  // An end action often draws for the other side. Only the owner sees the lost card.
  const messages=[]
  for(const e of f.events){
   if(e.type==='handBurn')messages.push(e.side==='player'?t('handBurn',nameOf(e.cardId)):t('enemyBurn'))
   if(e.type==='fatigue')messages.push(t('fatigue',t(e.side==='player'?'me':'enemy'),e.amount))
  }
  if(messages.length){
   draws.push(...messages)
   notice(messages.join(' · '))
   document.getElementById('message').classList.add('drawNotice')
  }
  if(f.side!=='enemy'||!previous)return
  // The opening draw resolves on the enemy end frame, after their final play.
  if(f.action.type==='end'){
   if(round)round.endHp=f.state.player.hp
   return
  }
  const a=f.action,card=snapshot(played||unit(previous,a.uid))
  const target=snapshot(unit(previous,a.target))
  const after=target&&snapshot(unit(f.state,a.target))
  const blocked=f.events.some(e=>e.type==='shieldBreak'&&e.uid===a.target)
  if(!round)round={number:previous.turnCount,start:previous.player.hp,steps:[]}
  round.endHp=f.state.player.hp
  round.steps.push({card,kind:a.mode||a.type,hero:a.target==='hero',target,after,blocked,
    beforeHp:previous.player.hp,hp:f.state.player.hp})
 }
 function active(){return owner===duel&&round?.steps.length?round:null}
 function stepTitle(s){
  const actor=name(s.card)
  const target=s.hero?esc(t('yourHero')):name(s.target)
  return (actor?actor+' · ':'')+esc(t(s.kind))+(target?' · '+target:'')
 }
 // The preview uses the rule engine's projected board. No simulated command is committed.
 function exchange(s,a,projection){
  const result=projection.state
  const rows=[]
  const uids=a.type==='attack'?[a.uid,a.target]:[a.target]
  for(const uid of uids){
   if(!uid||uid==='hero')continue
   const original=unit(s,uid)
   if(!original)continue
   const after=unit(result,uid)
   const broken=projection.events.some(e=>e.type==='shieldBreak'&&e.uid===uid)
   const side=s.player.field.includes(original)?'me':'enemy'
   const effects=[]
   if(!after)effects.push('<strong class="fall">'+esc(t('fallen'))+'</strong>')
   else{
    if(original.form!==after.form&&after.form)effects.push(name(after))
    if(broken)effects.push(glyph('ward-break',t('blockedHit'))+esc(t('blockedHit')))
    else if(!original.shield&&after.shield)effects.push(glyph('ward')+esc(TideCards.keyword('divineshield',p.language)))
    if(original.attack!==after.attack)effects.push(esc(t('attack'))+' '+original.attack+' '+t('changedTo')+' '+after.attack)
    if(original.health!==after.health)effects.push(hearts(original.health+' '+t('changedTo')+' '+after.health))
   }
   if(!effects.length)continue
   rows.push('<div class="exchangeUnit" data-side="'+side+'">'+art(original)+'<span><small>'+t(side)+'</small>'+name(original)+'</span><b>'+effects.join('<br>')+'</b></div>')
  }
  const heroes=['player','enemy'].filter(key=>s[key].hp!==result[key].hp)
  const life=heroes.map(key=>'<span>'+t(key==='player'?'me':'enemy')+' '+hearts(s[key].hp+' '+t('changedTo')+' '+Math.max(0,result[key].hp))+'</span>').join('')
  const hp=life?'<div class="split exchangeLife">'+life+'</div>':''
  const tide=s.player.tide===result.player.tide?'':line(t('tide'),s.player.tide+' '+t('changedTo')+' '+result.player.tide)
  const mana=s.player.mana===result.player.mana?'':line(t('mana'),crystals(s.player.mana+' '+t('changedTo')+' '+result.player.mana))
  return '<div class="exchange">'+rows.join('')+hp+mana+tide+'</div>'
 }
 function details(r){
  const rows=r.steps.map((s,j)=>{
   const life=s.beforeHp!==s.hp?hearts(s.beforeHp+' '+t('changedTo')+' '+s.hp):''
   const result=s.target?(!s.after?t('fallen'):s.blocked?t('blockedHit'):
    s.target.health!==s.after.health?hearts(s.target.health+' '+t('changedTo')+' '+s.after.health):''):''
   return '<li><span class="moveOrder">'+(j+1)+'</span>'+(s.card?art(s.card):icon('wave'))+
    '<div><b>'+stepTitle(s)+'</b>'+(result||life?'<small>'+[result,life].filter(Boolean).join(' · ')+'</small>':'')+'</div></li>'
  })
  return '<div class="moveSummary">'+line(t('turn')+' '+r.number+' · '+count(r.steps.length),hearts(r.start+' '+t('changedTo')+' '+r.endHp))+'</div><ol class="moveList">'+rows.join('')+'</ol>'
 }
 function panel(title){
  const r=active()
  const log=owner===duel&&draws.length?'<section class="drawLog">'+(r?'<b>'+t('drawLog')+'</b>':'')+draws.map(s=>'<p>'+esc(s)+'</p>').join('')+'</section>':''
  const show=()=>pop(t(r?'rivalTurn':log?'drawLog':'tide'),log+(r?details(r):'')+'<p>'+esc(title)+'</p><p>'+t('floodDesc')+'</p><p>'+t('ebbDesc')+'</p>',byKey('close',hide))
  if(!r&&log)return btn(esc(draws.at(-1)),show,'brief',false,'data-key="drawLog"')
  if(!r)return btn(esc(title),show,'brief')
  const last=r.steps.at(-1),hp=r.endHp-r.start
  const tip=hp?hearts(r.start+' '+t('changedTo')+' '+r.endHp):''
  const mark=last.card?art(last.card):icon('wave')
  const caption='<b>'+t('rivalTurn')+'<span class="fullCount"> · '+count(r.steps.length)+'</span></b><span class="lastMove">'+stepTitle(last)+'</span><span class="compactCount">'+count(r.steps.length)+'</span>'
  return btn(mark+'<span class="moveText">'+caption+'</span>'+ (tip?'<strong class="moveLoss">'+tip+'</strong>':'')+
   '<i class="moveArrow" aria-hidden="true"></i>',show,'brief recap',false,'data-key="reviewMoves" aria-label="'+esc(t('reviewMoves')+' · '+count(r.steps.length))+'"')
 }
 return {begin,record,panel,exchange}
})()

// Hold each horizontal row in place during redraws. Leave a new battle at its natural start.
const BattleRows=(()=>{
 let shown=null
 const selectors=['.hand','.allyline','.enemyline']
 function fit(){
  const panel=game.querySelector('.recap')
  if(!panel)return
  panel.classList.remove('short')
  const lines=panel.querySelectorAll('.moveText>b,.lastMove')
  if([...lines].some(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1))panel.classList.add('short')
 }
 window.addEventListener('resize',fit)
 function paint(html){
  const old=shown===duel&&duel?selectors.map(sel=>{
   const el=game.querySelector(sel)
   if(!el||el.scrollLeft<1)return null
   return {left:el.scrollLeft,atEnd:el.scrollWidth-el.clientWidth-el.scrollLeft<2}
  }):null
  game.innerHTML=html
  shown=duel
  fit()
  if(old)old.forEach((pos,i)=>{
   if(!pos)return
   const el=game.querySelector(selectors[i])
   if(el)el.scrollLeft=pos.atEnd?el.scrollWidth:pos.left
  })
 }
 return {paint}
})()
