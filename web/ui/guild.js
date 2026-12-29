'use strict'
// The offline client can show borrowed challenge decks. Only owned cards can be saved.
const guildCards=()=>G.pool.filter(c=>c.faction==='beacon')
// A returning captain can sail with the last legal build. Custom routes stay on the existing secondary action.
const returningCaptain=()=>!C.sync&&!p.carry&&!!(p.history.length||p.clears||p.stats.wins||p.stats.losses||p.firstSail)
function startVoyage(){
 if(p.run)return journey()
 if(C.sync||p.carry)return course()
 const returning=returningCaptain()
 const core=returning?p.core.slice():['wolf','footman','beacon02','beacon01']
 if(!core.every(id=>G.count(p,id)))return course()
 const region=returning&&p.region==='sea'&&p.unlocked.includes('sea')?'sea':'home'
 const r=G.draft(p,core,returning?p.style:'aggro',region,false,true)
 if(!returning){r.lesson=true;p.firstSail=true}
 G.begin(r,B,p.adView)
 commit();journey()
}
function voyageTip(s){
 const r=p.run
 if(!r?.lesson||r.stage>3||s.turnCount>1)return ''
 if(r.stage===1){
  const moves=B.actions(s)
  if(moves.some(a=>a.type==='play'))return t('learnPlay')
  return moves.some(a=>a.type==='mulligan')?t('learnDraw'):t('end')
 }
 return t(r.stage===2?'learnSwap':'learnBuild')
}
function curve(ids){
 const minions=ids.filter(id=>G.byId[id].type==='minion').length
 const early=ids.filter(id=>G.byId[id].cost<=2).length
 return t('deckMix',minions,ids.length-minions,early)
}
function voyageCoach(r,screen){
 if(!r)return ''
 if(!r.lesson||r.stage>3)return ''
 let text=''
 if(screen==='victory')text=t(['learnChoose','learnRelic','learnBuild'][r.stage-1])
 if(screen==='map'&&r.stage>1)text=t(r.stage===2?'learnSwap':'learnBuild')
 if(screen==='swap'){
  const cost=r.deck.filter(id=>G.byId[id].cost<=2).length
  text=t(cost<8?'learnLight':'learnHeavy',cost)
 }
 if(screen==='forge')text=t('learnForge')
 if(!text)return ''
 const button=screen==='victory'&&r.stage===3?
  byKey('buildNow',()=>guildWorkshop(r),'wide'):''
 return '<aside class="lesson"><b>'+t('step',r.stage)+'</b> '+esc(text)+button+'</aside>'
}
function guildWorkshop(r){
 const choose=style=>{
  const ids=TideGuild.recommend(G,p,style,20)
  const save=()=>{G.own(p,ids);p.deck=ids.slice();p.deckStyle=style;p.touched=true;commit();render(true);notice(t('saved'))}
  pop(t(style),'<p>'+t('learnSave')+'</p><strong>'+curve(ids)+'</strong>'+
   list(ids,id=>cardBtn(G.byId[id],()=>pop(t('more'),info(G.byId[id]),byKey('back',()=>choose(style)),()=>choose(style)))),
   byKey('back',()=>guildWorkshop(r))+byKey('save',save,'gold'))
 }
 pop(t('buildNow'),'<p>'+t('learnSave')+'</p>'+G.styles.map(style=>
  btn('<b>'+t(style)+'</b><small>'+curve(TideGuild.recommend(G,p,style,20))+'</small>',()=>choose(style),'kit wide',false,'data-build="'+style+'"')).join(''),byKey('close',hide))
}
function voyageSuggest(edit,d){
 const style=temp.plan|| (edit?p.deckStyle:temp.style)||p.style
 const choices=G.styles.map(s=>btn(t(s),()=>{
  const ids=TideGuild.recommend(G,p,s,edit?20:4)
  d.splice(0,d.length,...ids);temp.plan=s
  if(!edit)temp.style=s
  render(true)
 },'plan'+(s===style?' active':''),false,'data-plan="'+s+'" aria-pressed="'+(s===style)+'"')).join('')
 return '<div class="deckPlans"><b>'+t('oneTap')+'</b><div>'+choices+'</div><small>'+curve(d)+'</small></div>'
}
function guildCollection(){
 const all=guildCards(),found=all.filter(c=>G.count(p,c.id)>0).length
 const progress=(title,value,total)=>'<section><b>'+title+'</b><span>'+value+' / '+total+'</span><progress max="'+total+'" value="'+value+'"></progress></section>'
 const buttons=['owned','all','beacon'].map(k=>btn(t(k),()=>{
  temp.shelf=k;temp.all=k!=='owned';render()
 },(temp.shelf||'owned')===k?'active':'',false,'data-key="'+k+'"')).join('')
 return '<div class="shelves">'+progress(t('cards'),G.total(p),G.pool.length)+progress(t('beacon'),found,all.length)+'</div>'+
 '<div class="shelfTabs">'+buttons+'</div>'+(temp.shelf==='beacon'?'<p class="guildIntro">'+t('guildIntro')+'</p>':'')
}
function harborCalls(){
 const counts=guildCards().filter(c=>G.count(p,c.id)).length
 const quick=!p.run&&returningCaptain()
 const sub=quick?t(p.style)+' · '+t(p.region==='sea'&&p.unlocked.includes('sea')?'sea':'bay'):p.run?t(p.run.style)+' · '+t('step',p.run.stage):t('beacon')
 const strip=quick?p.core.slice(0,3):p.run?p.run.core.slice(0,3):['beacon01','beacon08','beacon40']
 const sample=strip.map(id=>art(G.byId[id])).join('')
 const badge=p.run||quick?'':('<span>'+counts+' / '+guildCards().length+'</span>')
 const secondary=p.carry?byKey('carry',openCarry,'link carry'):quick?byKey('course',course,'link'):byKey('trial',trial,'link')
 return '<div class="calls"><div class="guildCaption"><div aria-hidden="true">'+sample+'</div><b>'+esc(sub)+'</b>'+badge+'</div>'+
  byKey(p.run?'resume':'sail',startVoyage,'gold heroAction')+secondary+'</div>'
}
