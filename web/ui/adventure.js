'use strict'
function course(){
 temp={core:p.core.slice(),style:p.style,region:p.region,challenge:false}
 go('course')
}
function launchRun(){
 G.draft(p,temp.core,temp.style,temp.region,temp.challenge,!C.sync);commit();journey()
}
function journey(){
 if(G.renew(p,B)){commit();notice(t('renewed'))}
 const r=p.run
 if(!r)return home()
 if(r.phase==='battle'){duel=r.battle;if(duel.over){G.settle(p);commit();return journey()}return go('duel')}
 duel=null;temp={};go('run')
}
// 舊版停在半場的對局：說明為什麼要重打、保留了什麼，再由玩家選擇。
function openCarry(){
 const c=p.carry
 if(!c)return
 const kept='<p>'+t('carryKept')+'</p>',later=byKey('carryLater',dismiss)
 const claim=byKey('carryClaim',claimCarry,c.kind==='battle'?'':'gold')
 if(c.kind==='battle')return pop(t('carry'),'<p>'+t('carryBattle',c.turn,c.hp,esc(t(c.enemy)),c.enemyHp)+'</p><p>'+t('carryTerms')+'</p>'+kept,later+claim+byKey(c.battle&&!c.battle.over?'resume':'carryFight',fightCarry,'gold'))
 if(c.kind==='unreadable')return pop(t('carry'),'<p>'+t('carryUnread')+'</p>'+kept,later+claim)
 const settle=()=>{G.carryClose(p);commit();hide()}
 pop(t('carry'),'<p>'+t(c.kind==='trial'?'carryTrial':'carryLesson')+'</p>'+kept,byKey('close',()=>{settle();render()})+byKey(c.kind==='trial'?'trial':'rank',()=>{settle();return c.kind==='trial'?trial():go('rank')},'gold'))
}
// 重打那一戰打贏了，還沒看到結算就被關掉，回來要把那一戰結清。
const offerCarry=()=>{const s=p.carry?.battle;if(s?.over&&s.win)return endCarry();if(p.carry&&!s)openCarry()}
function fightCarry(){
 duel=G.carryBattle(p,B);commit();hide();go('duel')
}
function claimCarry(){
 const n=G.carryClose(p);commit();duel=null;home();notice(t('carryDone',n))
}
function endCarry(){
 const s=p.carry.battle
 const quote=Banter.quote(s.enemyId,s.win,s.turnCount+s.enemy.hp)
 if(s.win){const n=G.carryClose(p);commit();return pop(t('win'),quote+line(hearts(s.player.hp)+'　 ·　'+t('turn')+' '+s.turnCount,'+'+coins(n))+'<p>'+t('carryKept')+'</p>',byKey('home',home,'gold'),home)}
 pop(t('lose'),quote+'<p>'+t('carryAgain')+'</p>',byKey('home',home)+byKey('carryClaim',claimCarry)+byKey('carryFight',fightCarry,'gold'),home)
}
function pick(c){
 const d=view==='editor'?temp.deck:temp.core,n=view==='editor'?20:4
 const ok=d.length<n&&G.canAdd(d,c.id)&&G.count(p,c.id)>d.filter(x=>x===c.id).length
 pop(t('cards')+' · '+d.length+'/'+n,info(c),byKey('pick',()=>{d.push(c.id);render(true)},'gold',!ok))
}
function draftScreen(edit){
 const d=edit?temp.deck:temp.core,n=edit?20:4
 const slots=Array.from({length:n},(_,i)=>d[i]?btn(face(G.byId[d[i]])+'<small>'+t('v_remove')+'</small>',()=>{d.splice(i,1);render(true)},'bare',false,'data-card="'+d[i]+'"'):'<div class="space">'+(i+1)+'</div>').join('')
 const next=()=>{G.own(p,d,n);if(edit){p.deck=d.slice();p.deckStyle=temp.plan||G.suggest(d);p.touched=true;commit();collection()}else{temp.style=temp.plan||G.suggest(d);go('styles')}}
 return nav(edit?'edit':'draft',edit?collection:()=>go('course'),d.length+' / '+n)+
  '<div class="slots '+(edit?'strip':'')+'">'+slots+'</div>'+
  '<section class="flow"><div class="split">'+byKey('clear',()=>{d.splice(0);render()},'link')+'<small>'+t(edit?'deck':'core')+'</small>'+
  '</div>'+voyageCoach(null,'draft')+voyageSuggest(edit,d)+
  '<p>'+t(edit?'draftHint':'draftHelp')+'</p>'+list(ownedCards(),c=>cardBtn(c,()=>pick(c),'×'+G.count(p,c.id),d.includes(c.id)?'selected':''))+'</section>'+
  '<footer>'+byKey(edit?'save':'style',next,'gold',d.length!==n)+'</footer>'
}
function showDeck(d,lock=true){
 pop(t('checkDeck'),list(d,(id,i)=>cardBtn(G.byId[id],()=>pop(t('more'),info(G.byId[id]),byKey('back',()=>showDeck(d,lock))),i<4&&lock?t('core'):'')),byKey('close',dismiss))
}
function stylesView(){
 const s=G.suggest(temp.core),deck=G.build(temp.core,temp.style)
 return page('style','<p>'+t('styleHint')+'</p>'+G.styles.map((id,i)=>{
 const example=deck.filter(c=>G.score(G.byId[c],id)).map(c=>nameOf(G.byId[c]))[0]||''
 return btn(icon(['battle','wave','shield','lantern','compass'][i])+'<div><h3>'+t(id)+(id===s?'　<small>'+t('recommend')+'</small>':'')+'</h3><span>'+t(id+'Desc')+'</span>'+(id===temp.style?'<small>'+example+' · '+t('perRound')+'</small>':'')+'</div>',()=>{temp.style=id;render(true)},'choice '+(id===temp.style?'active':''),false,'data-style="'+id+'"')
 }).join('')+byKey('checkDeck',()=>showDeck(deck),'wide')+'<p>'+t('automatic')+'</p>'+
 btn('<b>'+t('challenge')+'　'+t(temp.challenge?'on':'off')+'</b>　'+t('challengeDesc'),()=>{temp.challenge=!temp.challenge;render(true)},'wide '+(temp.challenge?'active':'')),byKey('go',launchRun,'gold'),()=>go('draft'))
}
function relicGlyph(id){
 const type=['flint','quill','amber','bell','net','lantern'].includes(id)?'lantern':
  ['ivory','horn','cask','barnacle','sealskin','drum'].includes(id)?'shield':
  ['feather','sextant','veil','buoy','lens','atlas'].includes(id)?'cards':
  ['harpoon','mortar','oar','reef','keel'].includes(id)?'battle':
  ['whale','cog','trident','anvil'].includes(id)?'wave':id==='coffer'?'coin':'compass'
 return '<span class="relicGlyph">'+(id==='shell'?honour(2,'icon'):icon(type))+'</span>'
}
function voyageGear(ids,s){
 if(!ids.length)return ''
 const used=id=>s&&(s.voyage.used.includes(id)||id==='shell'&&s.shellUsed||id==='lantern'&&s.lanternUsed||
  ['compass','flint','sextant','barnacle'].includes(id))
 return ids.map(id=>'<div class="shipFind">'+relicGlyph(id)+'<div><h3>'+t(id)+(used(id)?' · '+t('v_used'):'')+'</h3>'+t(id+'Desc')+'</div></div>').join('')+
  '<p class="routeNote">'+t('v_terms')+'</p>'
}
function voyageIntel(s){
 if(!s.voyage)return ''
 const v=s.voyage
 return '<h3>'+t(s.enemyId)+'</h3><p>'+t('v_next')+' '+t('v_'+s.enemyId)+'</p>'+
  (v.last?'<p class="routeNote">'+t('v_fired',v.last)+'</p>':'')+
  (v.path?'<h3>'+t('v_'+v.path)+'</h3><p>'+t('v_'+v.path+'Desc')+'</p>':'')+voyageGear(s.relics,s)
}
function voyageWarning(s){
 return s.turn==='player'&&TideVoyage.danger(s)?t('v_warn_'+s.enemyId):''
}
function voyagePanel(s,title){
 const warning=voyageWarning(s)
 if(!warning)return TurnReview.panel(title)
 // Preserve TurnReview's original button and callback, so a warning never hides the log.
 const template=document.createElement('template')
 template.innerHTML=TurnReview.panel(t('v_next')+' '+t('v_'+s.enemyId))
 const b=template.content.firstElementChild
 b.classList.add('routeAlert')
 const recap=b.classList.contains('recap')
 b.innerHTML='<span class="warningLine">'+esc(warning)+'</span>'+(recap?'<small>'+esc(t('rivalTurn'))+'</small>':'')
 b.setAttribute('aria-label',warning+(recap?' · '+t('reviewMoves'):''))
 return b.outerHTML
}
function voyageFork(r){
 const paths=TideVoyage.paths(r.stage)
 if(!paths.length)return ''
 const treasure=TideVoyage.finds(r,r.stage)[0]
 const controls=paths.map(id=>{
  const risk=TideVoyage.bounty(id),on=id===(r.passage||paths[0])
  return btn('<b>'+t('v_'+id)+'</b>'+t('v_'+id+'Desc')+
    (risk?'<small>'+t('v_chest')+' · '+t(treasure)+' +'+coins(risk)+'</small>':''),
    ()=>{G.passage(r,id);commit();render(true)},on?'active':'',false,'data-passage="'+id+'" aria-pressed="'+on+'"')
 }).join('')
 return '<p class="routePrompt">'+t('v_tide'+r.stage)+'</p><div class="routeFork">'+controls+'</div>'+
  (TideVoyage.bounty(r.passage)?'<p class="routeNote">'+t(treasure)+' · '+t(treasure+'Desc')+'</p>':'')
}
function drawRoute(r){
 const ocean=r.region==='sea', names=ocean?'sea':'step'
 const route=ocean?['op_scarra','op_magister_vey','op_ser_halden','op_isold','op_moen']:Object.keys(B.opponents)
 const op=r.enemy||route[r.stage-1]
 const track=[1,2,'relic',3,'forge',4,5]
 const i=track.indexOf(r.stage)
 const title=t(names+r.stage)
 const alt=ocean?'op_scarra':'op_magister_vey'
 let body='<div class="chartHero">'+tile(ocean?2:3)+'<small>'+t(ocean?'sea':'bay')+' · '+t(r.style)+(r.challenge?' · '+t('challenge'):'')+'</small>'+
  '<h2>'+t('step',r.stage)+' · '+title+'</h2></div><div class="chartTrack">'+track.map((v,j)=>'<span class="'+(j===i?'current':j<i?'passed':'')+'">'+(typeof v==='string'?icon(v==='relic'?'compass':'lantern'):v)+'</span>').join('')+'</div>'+
  lastRefit(r)+voyageCoach(r,'map')
 if(r.stage===2)body+='<p class="routePrompt">'+t('routeHint')+'</p><div class="routeFork">'+
  [route[1],alt].map(id=>btn(art(G.byId[B.opponents[id].hero])+'<b>'+t(id)+'</b>',()=>{r.enemy=id;commit();render(true)},
   'rivalSelect '+(id===op?'active':''),false,'data-foe="'+id+'" aria-pressed="'+(id===op)+'"')).join('')+'</div>'
 const tactic=r.voyage?t('v_next')+' '+t('v_'+op):t('tip_'+op)
 body+='<div class="routeFoe">'+(r.stage===2?'':art(G.byId[B.opponents[op].hero]))+'<div>'+(r.stage===2?'':'<h3>'+t(op)+'</h3>')+'<p>'+tactic+'</p></div></div>'
 if(r.voyage)body+=voyageFork(r)
 const bag=[r.relic,...(r.voyage?r.treasures:[])].filter(Boolean)
 if(bag.length)body+=btn(icon('compass')+'<span><small>'+t('v_bag')+'</small>'+bag.map(id=>t(id)).join(' · ')+'</span>',
   ()=>pop(t('v_bag'),voyageGear(bag),byKey('close',hide)),'wide voyageBag')
 const adView=C.sync?null:p.adView
 if(adView?.tideBlessing===true)body+='<p>'+glyph('life')+'　'+t('blessingReady')+'</p>'
 return page('map',body+'<div class="row routeControls">'+byKey('checkDeck',()=>showDeck(r.deck),'link')+byKey('abandon',abandon,'link')+'</div>',byKey('fight',()=>{G.begin(r,B,adView);commit();journey()},'gold'))
}
function abandon(){
 ask(t('abandon'),t('keep'),()=>{G.closeRun(p);commit();home()})
}
function manaChange(from,to){
 const diff=G.byId[to].cost-G.byId[from].cost
 return t(diff>0?'swapMore':diff<0?'swapLess':'swapSame',Math.abs(diff))
}
function lastRefit(r){
 const action=r.events.find(event=>event.after===r.stage-1&&Object.hasOwn(event,'swap'))
 if(!action)return ''
 const from=r.proofs?.[action.after-1]?.options?.deck?.[action.slot]
 const text=action.swap===null?t('deckKept'):
  G.byId[from]&&G.byId[action.swap]?t('swapDone',nameOf(G.byId[action.swap]),manaChange(from,action.swap)):''
 return text?'<p class="refitReceipt" role="status">'+esc(text)+'</p>':''
}
function swapAdvice(r,plan,keep){
 const card=(caption,id)=>{
  const c=G.byId[id]
  return '<div>'+art(c)+'<div><small>'+t(caption)+' · '+crystals(c.cost)+'</small><strong>'+esc(nameOf(c))+'</strong></div></div>'
 }
 return '<aside class="swapAdvice">'+card('v_remove',plan.out)+card('v_in',plan.id)+
  '<p class="swapCost">'+esc(manaChange(plan.out,plan.id))+'<br>'+esc(t('swapFree',p.coins))+'</p>'+
  byKey('keepDeck',keep,'link')+'</aside>'
}
function victory(r){
 const fin=r.phase==='complete',q=r.results.at(-1)
 const plan=!fin&&r.stage===1?G.swapPlan(r):null
 const manual=()=>{if(fin){G.closeRun(p);commit();go('pack')}else{G.rewards(r);commit();journey()}}
 const keep=()=>{
  if(p.run!==r||r.phase!=='victory')return journey()
  G.rewards(r);G.swap(r,null,null);commit();journey()
 }
 const accept=()=>{
  if(p.run!==r||r.phase!=='victory'||r.deck[plan.slot]!==plan.out||!r.choices.includes(plan.id)||
     !G.targets(r.deck,plan.id).includes(plan.slot))return journey()
  G.rewards(r)
  G.swap(r,plan.id,plan.slot)
  commit();journey()
 }
 warm(...r.choices.map(id=>'cards/'+id+'.webp'))
 return page(fin?'complete':'win','<div class="winart"></div>'+Banter.quote(q.enemy,true,q.turns+q.hp,'after')+'<div class="stars" role="img" aria-label="'+q.stars+' / 3">'+[1,2,3].map(i=>glyph(i<=q.stars?'star':'star-off')).join('')+'</div><h2>'+t('step',q.stage)+' · '+t(q.enemy)+'</h2>'+
 line(hearts(q.hp)+'　 ·　'+t('turn')+' '+q.turns,'+'+coins(q.coins))+
 (q.extraGold?'<small>'+t('v_bonus',q.extraGold)+'</small>':'')+
 line(t('map')+'　'+r.stage+' / 5',t('voyageTotal')+' '+coins(r.results.reduce((a,b)=>a+b.coins,0)))+
 (q.treasure?'<p class="routePrompt">'+t('v_loot')+'</p>'+voyageGear([q.treasure]):'')+(plan?swapAdvice(r,plan,keep):voyageCoach(r,'victory'))+
 (fin?line(t('prize'),'× 1'):'<p>'+t('healed')+'</p>'),
 plan?row(btn(t('chooseMySwap'),manual,'',false,'data-key="swap"'),byKey('useSwap',accept,'gold')):byKey(fin?'prize':'swap',manual,'gold'))
}
function revivalPreview(s){
 return '<br><strong>'+t('v_afterRevive',Math.ceil(s.player.maxHp/2),s.player.maxHp,s.player.hand.length,s.player.field.length)+'</strong>'
}
function retryWithCard(r){
 const take=(id,j)=>pop(t('v_reserve'),info(G.byId[id])+'<p>'+t('openingDesc')+'</p>',
  byKey('back',()=>retryWithCard(r))+byKey('retry',()=>{G.retry(r,B,j);commit();journey()},'gold'))
 pop(t('v_reserve'),'<p>'+t('v_retryHelp')+'</p>'+list(r.deck,(id,j)=>cardBtn(G.byId[id],()=>take(id,j),j<4?t('core'):'')),byKey('cancel',hide))
}
function defeat(r){
 const revive=r.retryUsed&&!r.reviveUsed
 return page('lose','<div class="defeatArt">'+art(G.byId[B.opponents[r.battle.enemyId].hero])+'</div>'+Banter.quote(r.battle.enemyId,false,r.battle.turnCount+r.battle.enemy.hp,'under')+'<h2>'+t(r.battle.enemyId)+' · '+hearts(r.battle.enemy.hp)+'</h2><p>'+t('keep')+'</p>'+
 '<p class="routeNote">'+t('tip_'+r.battle.enemyId)+'</p>'+
 (!r.retryUsed?byKey('retry',()=>{G.retry(r,B);commit();journey()},'gold wide')+
 (r.voyage?byKey('v_reserve',()=>retryWithCard(r),'wide'):''):revive?'<p>'+t('revival')+revivalPreview(r.battle)+'</p><div class="row voyageCash">'+
 btn(t('revive')+' · '+tokens(1),()=>buy('revive'),'',!p.tokens)+
 btn(t('revive')+' · '+coins(100),()=>ask(t('revive'),coins(100)+'　'+t('revival')+revivalPreview(r.battle),()=>{G.revive(p,B,'gold');commit();journey()}),'',p.coins<100,'data-gold-revive')+'</div>'+adButton('revive'):''),
 byKey('abandon',abandon))
}
function swapScreen(r){
 const reward=temp.reward
 const replace=(id,j)=>pop(t('replacement'),'<div class="routeSwap"><h3>'+t('v_remove')+'</h3>'+info(G.byId[id])+'<h3>'+t('v_in')+'</h3>'+info(G.byId[reward])+'</div><p class="swapCost">'+esc(manaChange(id,reward))+' · '+esc(t('swapFree',p.coins))+'</p>',
  byKey('cancel',hide)+byKey('ok',()=>{G.swap(r,reward,j);commit();journey()},'gold'))
 const body=(!reward?voyageCoach(r,'swap'):'')+'<p>'+t(reward?'swapOut':'swapDesc')+'</p><div class="offers">'+list(r.choices,id=>cardBtn(G.byId[id],()=>pop(t('swap'),info(G.byId[id]),byKey('pick',()=>{temp.reward=id;render()},'gold')),'',id===reward?'active':''))+'</div>'+
 (!reward?'<div class="offernotes">'+r.choices.map(id=>'<section><h3>'+esc(nameOf(G.byId[id]))+'</h3>'+esc(descOf(G.byId[id]))+'</section>').join('')+'</div>':list(r.deck,(id,j)=>cardBtn(G.byId[id],()=>replace(id,j),j<4?t('core'):'','',!G.targets(r.deck,reward).includes(j))))
 return page('swap',body,row(byKey('checkDeck',()=>showDeck(r.deck)),byKey('skip',()=>ask(t('skip'),t('swapSkip'),()=>{G.swap(r,null);commit();journey()}))))
}
function eventsView(r){
 const relic=r.phase==='relic'
 const content=relic?TideVoyage.offerings(r).map(id=>btn(relicGlyph(id)+'<div><h3>'+t(id)+'</h3>'+t(id+'Desc')+'</div>',()=>ask(t(id),t(id+'Desc')+'<br>'+t('v_terms'),()=>{G.relic(r,id);score.cue('relic');commit();journey()}),'choice',false,'data-relic="'+id+'"')).join(''):
 list(r.core,(id,i)=>cardBtn(G.byId[id],()=>{
  const take=k=>{G.upgrade(r,i,k);commit();score.cue('forge');journey()}
  pop(t('forge'),info(G.byId[id])+'<p>'+t('openingDesc')+'</p>',byKey('cost',()=>take('cost'),'',G.byId[id].cost<2)+byKey('opening',()=>take('opening'),'gold'))
 },t('core')))
 return page(r.phase,tile(relic?0:1,'scene relicArt')+voyageCoach(r,r.phase)+'<p>'+t(relic?'v_shrine':'forgeDesc')+'</p>'+content,byKey('checkDeck',()=>showDeck(r.deck)))
}
Object.assign(views,{
 course:()=>page('course','<p>'+t('length')+'</p>'+['home','sea'].map((id,i)=>{
 const locked=i&&!p.unlocked.includes('sea')
 return btn(tile(i?2:3)+'<h2>'+t(i?'sea':'bay')+'</h2><p>'+t(locked?'freeSea':i?'seaText':'bayText')+'</p>',()=>{if(locked)return shop();temp.region=id;go('draft')},'route')
 }).join('')+byKey('trial',trial,'link wide')),
 styles:stylesView,draft:()=>draftScreen(false),editor:()=>draftScreen(true),
 run(){const r=p.run;return ({map:drawRoute,victory,complete:victory,defeat,swap:swapScreen,relic:eventsView,forge:eventsView})[r.phase](r)}
})
