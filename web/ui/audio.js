'use strict'
// 所有橋接都留在介面層。音訊失敗或靜音不影響對局、存檔或獎勵。
const score=(()=>{
 let sound,scene='',route='',coins,tokens
 try{sound=new AudioDirector('assets/audio/tide')}catch{}
 const play=(name,delay=0,peak,mix)=>sound?.play(name,delay,peak,mix)
 // 用音庫原音的起音、速度、尾韻配出三種出場聲。由同一個音效軌處理靜音、中斷與限幅。
 const flourish={
  rare:{clip:'reveal_rare',rate:1.23,gain:-5,limit:.54},
  epic:{clip:'relic',rate:.86,gain:-4,limit:.76},
  legendary:{clip:'reveal_hero',rate:.94,gain:-3,limit:1.26}
 }
 function appear(rarity,duration){
  const mix=flourish[rarity]
  if(mix)play(mix.clip,0,duration*.00037,duration<150?{...mix,limit:.24}:mix)
 }
 function chain(n){
  play('card_flip',.05,null,{rate:1+Math.min(n,6)*.075,gain:-3,limit:.115})
 }
 const spell={
  firebolt:'fire',emberVolley:'fire',flameBurst:'fire',meteor:'fire',
  frost:'frost',iceNeedle:'frost',mirrorRime:'frost',lightning:'thunder',thunderClap:'thunder',
  heal:'heal',holyGlimmer:'heal',shieldUp:'shield_up',arcaneVeil:'shield_up',
  arcaneInfusion:'buff',polymorph:'silence',forbiddenHex:'silence',silenceOne:'silence',tidebinderHex:'silence'
 }
 const clamp=n=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):.45
 function levels(options){
  return {music:clamp(options.music??options.volume),sfx:clamp(options.sfx??options.volume)}
 }
 function select(name){
  if(name===scene)return
  scene=name
  sound?.select('music',name==='lose'?'':name)
  sound?.select('ambience',name==='boss'?'amb_storm':name==='duel'?'amb_deck':'amb_harbor')
  if(name==='boss')play('boss_in')
 }
 function screen(view,p,duel,match){
  const run=view==='run'?p.run:null
  const win=run?.phase==='victory'||run?.phase==='complete'||(view==='result'&&match?.battle?.win)
  const next=run?.phase==='map'?run.id+'-'+run.stage:''
  if(next&&next!==route)play('sail')
  route=next
  if(p.coins>coins||p.tokens>tokens)play('coin',win ? .32 : 0)
  coins=p.coins;tokens=p.tokens
  if(view==='duel'){
   if(duel.revived&&scene==='lose')play('revive')
   select(duel.stage===5||duel.mode==='boss'?'boss':'duel')
  }else if(win)select('win')
  else if(run?.phase==='defeat'||view==='result')select('lose')
  else select('menu')
 }
 function cue(id){
  if(id==='win'||id==='lose')select(id)
  play(({pack:'pack_tear',attack:'swing',pick:'ui_tap'})[id]||id)
 }
 function button(b){
  const key=b.dataset.key
  if(['close','home','back','cancel','leave'].includes(key)||b.classList.contains('nav'))play('ui_back')
  else if(key==='retry')play('revive')
  else if(b.dataset.card)play('card_pick')
  else if(b.classList.contains('gold')||['ok','save','exchange','watch'].includes(key))play('ui_confirm')
  else play('ui_tap')
 }
 function action({action:a,events,side,state},card,lead=0){
  if(a.type==='attack')play('swing')
  if(a.type==='play'){
   play('card_play')
   if(events.some(e=>e.type==='spellCast'))play(spell[card?.id]||'spell_cast',.045)
  }
  if(a.type==='mulligan'){play('card_return');play('card_draw',.14)}
  if(a.type==='tide')play(a.mode==='flood'?'tide_flood':'tide_ebb',0,lead/1000)
  if(a.type==='end'){
   if(side==='player')play('turn_end')
   if(!state.over)play(side==='player'?'turn_foe':'turn_mine',.08)
  }
 }
 function land({events}){
  const has=type=>events.some(e=>e.type===type)
  // 同一擊只播一次命中、一次破盾或倒下，群攻不疊五份。
  const damage=Math.max(0,...events.filter(e=>e.type==='damage').map(e=>e.amount))
  if(has('heroDamage'))play('hit_hull')
  else if(damage)play(damage>=4?'hit_heavy':'hit_light')
  else if(!has('spellCast')&&events.some(e=>e.type==='heroHeal'&&e.amount>0))play('heal')
  else if(!has('spellCast')&&has('shieldGain'))play('shield_up')
  if(has('shieldBreak'))play('shield_break')
  else if(has('dying'))play('death',.15)
  if(has('minionSummoned'))play('summon')
  let draws=0
  for(const e of events){
   if(e.type==='draw')play('card_draw',.11*draws++)
   if(e.type!=='tideGain'||e.side!=='player')continue
   for(let i=0;i<e.amount;i++){
    const step=e.tide-e.amount+1+i
    play('tide_step'+step,.09*i)
    if(step===6)play('tide_full',.09*i+.25)
   }
  }
 }
 function reveal(rarity){
  play('card_flip')
  if(rarity==='legendary')play('reveal_hero',.08)
  else if(rarity==='epic'||rarity==='rare')play('reveal_rare',.08)
 }
 return {cue,button,screen,action,land,reveal,levels,appear,chain,
  volume(music,sfx=music){sound?.volume(clamp(music),clamp(sfx))},
  unlock(){sound?.unlock()},
  active(on){if(on)sound?.adEnd();else sound?.adBegin()},
  foreground(on){sound?.foreground(on)}
 }
})()
