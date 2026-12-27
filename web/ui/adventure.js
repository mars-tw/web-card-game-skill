'use strict'
function course(){
 temp={core:p.core.slice(),style:p.style,region:p.region,challenge:false}
 go('course')
}
function launchRun(){
 G.draft(p,temp.core,temp.style,temp.region,temp.challenge);commit();journey()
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
 const slots=Array.from({length:n},(_,i)=>d[i]?cardBtn(G.byId[d[i]],()=>{d.splice(i,1);render(true)},'−'):'<div class="space">＋</div>').join('')
 const next=()=>{G.own(p,d,n);if(edit){p.deck=d.slice();p.touched=true;commit();collection()}else{temp.style=G.suggest(d);go('styles')}}
 return nav(edit?'edit':'draft',edit?collection:()=>go('course'),d.length+' / '+n)+
  '<div class="slots '+(edit?'strip':'')+'">'+slots+'</div>'+
  '<section class="flow"><div class="split">'+byKey('clear',()=>{d.splice(0);render()},'link')+'<small>'+t(edit?'deck':'core')+'</small>'+
  byKey('suggest',()=>{d.splice(0,20,...(edit?G.fresh().deck:G.fresh().core));render()},'link')+'</div>'+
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
function drawRoute(r){
 const ocean=r.region==='sea', names=ocean?'sea':'step'
 const route=ocean?['op_scarra','op_magister_vey','op_ser_halden','op_isold','op_moen']:Object.keys(B.opponents)
 const op=r.enemy||route[r.stage-1]
 const track=[1,2,'relic',3,'forge',4,5]
 const i=track.indexOf(r.stage)
 const title=t(names+r.stage)
 const alt=ocean?'op_scarra':'op_magister_vey'
 let body=tile(ocean?2:3)+'<div class="track">'+track.map((v,j)=>'<span class="'+(j===i?'current':j<i?'passed':'')+'">'+(typeof v==='string'?icon(v==='relic'?'compass':'lantern'):v)+'</span>').join('')+'</div>'+
 '<div class="split"><small>'+t(ocean?'sea':'bay')+' · '+t(r.style)+(r.challenge?' · '+t('challenge'):'')+'</small>'+(r.relic?'<small>'+t(r.relic)+'</small>':'')+'</div><h2>'+title+'</h2>'
 if(r.stage===2)body+='<p>'+t('routeHint')+'</p>'
 body+=(r.stage===2?[route[1],alt]:[op]).map(id=>btn(art(G.byId[B.opponents[id].hero])+'<div><h3>'+t(id)+'</h3><span>'+t('tip_'+id)+'</span></div>',()=>{if(r.stage===2){r.enemy=id;commit();render(true)}},'choice '+(id===op?'active':''))).join('')
 const adView=C.sync?null:p.adView
 if(adView?.tideBlessing===true)body+='<p>'+glyph('life')+'　'+t('blessingReady')+'</p>'
 return page('map',body+row(byKey('checkDeck',()=>showDeck(r.deck),'link'),byKey('abandon',abandon,'link')),byKey('fight',()=>{G.begin(r,B,adView);commit();journey()},'gold'))
}
function abandon(){
 ask(t('abandon'),t('keep'),()=>{G.closeRun(p);commit();home()})
}
function victory(r){
 const fin=r.phase==='complete',q=r.results.at(-1)
 warm(...r.choices.map(id=>'cards/'+id+'.webp'))
 return page(fin?'complete':'win','<div class="winart"></div>'+Banter.quote(q.enemy,true,q.turns+q.hp,'after')+'<div class="stars" role="img" aria-label="'+q.stars+' / 3">'+[1,2,3].map(i=>glyph(i<=q.stars?'star':'star-off')).join('')+'</div><h2>'+t('step',q.stage)+' · '+t(q.enemy)+'</h2>'+
 line(hearts(q.hp)+'　 ·　'+t('turn')+' '+q.turns,'+'+coins(q.coins))+
 line(t('map')+'　'+r.stage+' / 5','+'+coins(r.results.reduce((a,b)=>a+b.coins,0)))+
 (fin?line(t('prize'),'× 1'):'<p>'+t('healed')+'</p>'),
 byKey(fin?'prize':'swap',()=>{if(fin){G.closeRun(p);commit();go('pack')}else{G.rewards(r);commit();journey()}},'gold'))
}
function defeat(r){
 const revive=r.retryUsed&&!r.reviveUsed
 return page('lose','<div class="defeatArt">'+art(G.byId[B.opponents[r.battle.enemyId].hero])+'</div>'+Banter.quote(r.battle.enemyId,false,r.battle.turnCount+r.battle.enemy.hp,'under')+'<h2>'+t(r.battle.enemyId)+' · '+hearts(r.battle.enemy.hp)+'</h2><p>'+t('keep')+'</p>'+
 (!r.retryUsed?byKey('retry',()=>{G.retry(r,B);commit();journey()},'gold wide'):revive?'<p>'+t('revival')+'</p>'+adButton('revive')+
 btn(t('revive')+' · '+tokens(1),()=>buy('revive'),'wide',!p.tokens)+
 (!canWatch()?btn(t('revive')+' · '+coins(100),()=>ask(t('revive'),coins(100)+'　'+t('revival'),()=>{G.revive(p,B,'gold');commit();journey()}),'wide',p.coins<100):''):''),
 byKey('abandon',abandon))
}
function swapScreen(r){
 const reward=temp.reward
 const body='<p>'+t(reward?'swapOut':'swapDesc')+'</p><div class="offers">'+list(r.choices,id=>cardBtn(G.byId[id],()=>pop(t('swap'),info(G.byId[id]),byKey('pick',()=>{temp.reward=id;render()},'gold')),'',id===reward?'active':''))+'</div>'+
 (!reward?'<div class="offernotes">'+r.choices.map(id=>'<section><h3>'+esc(nameOf(G.byId[id]))+'</h3>'+esc(descOf(G.byId[id]))+'</section>').join('')+'</div>':list(r.deck,(id,j)=>cardBtn(G.byId[id],()=>ask(t('replacement'),info(G.byId[id])+'↓'+info(G.byId[reward]),()=>{G.swap(r,reward,j);commit();journey()}),j<4?t('core'):'','',!G.targets(r.deck,reward).includes(j))))
 return page('swap',body,row(byKey('checkDeck',()=>showDeck(r.deck)),byKey('skip',()=>ask(t('skip'),t('swapSkip'),()=>{G.swap(r,null);commit();journey()}))))
}
function eventsView(r){
 const relic=r.phase==='relic'
 const content=relic?['compass','shell','lantern'].map(id=>btn((id==='shell'?honour(2,'icon'):icon(id))+'<div><h3>'+t(id)+'</h3>'+t(id+'Desc')+'</div>',()=>ask(t(id),t(id+'Desc'),()=>{G.relic(r,id);score.cue('relic');commit();journey()}),'choice',false,'data-relic="'+id+'"')).join(''):
 list(r.core,(id,i)=>cardBtn(G.byId[id],()=>{
  const take=k=>{G.upgrade(r,i,k);commit();score.cue('forge');journey()}
  pop(t('forge'),info(G.byId[id])+'<p>'+t('openingDesc')+'</p>',byKey('cost',()=>take('cost'),'',G.byId[id].cost<2)+byKey('opening',()=>take('opening'),'gold'))
 },t('core')))
 return page(r.phase,tile(relic?0:1)+'<p>'+t(relic?'relicText':'forgeDesc')+'</p>'+content,byKey('checkDeck',()=>showDeck(r.deck)))
}
Object.assign(views,{
 course:()=>page('course','<p>'+t('length')+'</p>'+['home','sea'].map((id,i)=>{
 const locked=i&&!p.unlocked.includes('sea')
 return btn(tile(i?2:3)+'<h2>'+t(i?'sea':'bay')+'</h2><p>'+t(locked?'freeSea':i?'seaText':'bayText')+'</p>',()=>{if(locked)return shop();temp.region=id;go('draft')},'route')
 }).join('')),
 styles:stylesView,draft:()=>draftScreen(false),editor:()=>draftScreen(true),
 run(){const r=p.run;return ({map:drawRoute,victory,complete:victory,defeat,swap:swapScreen,relic:eventsView,forge:eventsView})[r.phase](r)}
})
