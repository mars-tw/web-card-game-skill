'use strict'
const modes=['fair','boss','endless']
const weekIndex=()=>Math.floor((Date.now()-345600000)/604800000)
function saveMatch(){if(match)keep('tide.match',JSON.stringify(match))}
function forgetMatch(){match=duel=null;localStorage.removeItem('tide.match')}
function resumeMatch(){if(!match)return;duel=match.battle;rankMode=match.mode;go(duel.over?'result':'duel')}
function localStage(mode,advance=false,repeat=false){
 const stage=advance?match.stage+1:1
 const week=advance||repeat&&mode==='endless'?match.week:weekIndex()
 const deck=advance?match.options.deck:(mode==='endless'&&!temp.custom?B.defaultDeck(p.style):p.deck)
 const style=advance?match.options.style:mode==='endless'&&!temp.custom?p.style:G.styles.includes(p.deckStyle)?p.deckStyle:p.style
 const options=repeat&&match.week===week?{...match.options}:{mode,stage,style,deck,...(mode==='boss'?{voyage:true}:{}),seed:1328+stage+week*47,set:1+Math.abs(week%2)}
 if(mode==='boss')options.enemy=['op_moen','op_isold','op_rune','op_magister_vey'][Math.abs(week%4)]
 const battle=B.create(options)
 match={mode,stage:options.stage,week,options,battle}
 saveMatch();resumeMatch()
}
function recordMatch(){
 if(match.daily)return recordDaily(match.battle)
 const s=match.battle,records=G.practiceRecords()
 const key=s.mode==='endless'?'endless':s.mode+match.week
 if(s.mode==='boss'){
  const old=records[key]
  if(!old||s.win&&!old.win||s.win&&old.win&&s.turnCount<old.turns||!s.win&&!old.win&&s.damage>old.damage)records[key]={win:s.win,turns:s.turnCount,damage:s.damage}
 }else records[key]=Math.max(records[key]||0,s.win?s.stage:s.stage-1)
 keep('tide.practice',JSON.stringify(records))
}
function finishMatch(){recordMatch();go('result')}
function openBoard(id){rankMode=id;go('board')}
function localRecordLabel(mode,week=weekIndex()){
 const value=G.practiceRecords()[mode==='endless'?'endless':mode+week]
 return !value?'—':mode==='boss'?(value.win?t('turn')+' '+value.turns:t('dealt',value.damage)):value
}
views.rank=()=>page('rank',(match?byKey('resume',resumeMatch,'wide gold'):'')+dailyOffer()+modes.map((m,i)=>btn(icon(['shield','battle','voyage'][i])+'<div><h3>'+t(m)+'</h3>'+t(m+'Desc')+'</div>',()=>openBoard(m),'choice',false,'data-mode="'+m+'"')).join('')+'<p>'+t('soloNote')+'</p>',byKey('edit',()=>{temp={deck:p.deck.slice()};go('editor')}))
views.board=()=>{
 const mode=rankMode
 const choose=mode==='endless'?row(byKey('preset',()=>{temp.custom=false;render()},temp.custom?'':'active'),byKey('deck',()=>{temp.custom=true;render()},temp.custom?'active':'')):''
 const start=()=>localStage(mode)
 return page(mode,'<p>'+t(mode+'Desc')+'</p>'+choose+line(t('best'),localRecordLabel(mode))+
 (mode==='fair'?'':byKey('checkDeck',()=>showDeck(mode==='endless'&&!temp.custom?B.defaultDeck(p.style):p.deck,false),'wide')),
 byKey('practice',()=>match&&!match.battle.over?ask(t('another'),t('resetSolo'),start):start(),'gold'),()=>go('rank'))
}
views.result=()=>{
 if(match.daily)return dailyResult(match.battle)
 const s=match.battle,more=s.win&&(s.mode==='endless'||s.mode==='fair'&&s.stage<3)
 return page(s.win?'win':'lose','<h2>'+t(s.mode)+'</h2><p>'+t('step',s.stage)+'</p>'+Banter.quote(s.enemyId,s.win,s.turnCount+s.enemy.hp)+line(t('turn'),s.turnCount)+
 line(t('best'),localRecordLabel(s.mode,match.week))+(more?byKey('next',()=>localStage(s.mode,true),'gold wide'):'')+
 byKey('another',()=>localStage(s.mode,false,true),'wide'),byKey('rank',()=>go('rank')),()=>go('rank'))
}

// The deal belongs to the local calendar date. A resumed match cannot collect a newer reward.
function dailyOffer(){
 const today=TideGuild.dayNumber(),o=TideGuild.daily(G,B,today)
 const tag=p.daily?.day===today?t('dailyPaid'):t(o.style)+' · '+t(o.enemy)+'　+'+coins(35)
 return btn('<strong>'+t('tideDaily')+'</strong><small>'+tag+'</small>',()=>go('dailyBoard'),'dailyOffer',false,'data-key="tideDaily"')
}
views.dailyBoard=()=>{
 const day=TideGuild.dayNumber(),o=TideGuild.daily(G,B,day),paid=p.daily?.day===day
 const begin=()=>{
  if(day!==TideGuild.dayNumber())return render()
  match={mode:'boss',daily:day,stage:1,week:weekIndex(),options:o,battle:B.create(o)}
  saveMatch();resumeMatch()
 }
 return page('tideDaily','<div class="dailyView">'+art(G.byId[B.opponents[o.enemy].hero])+
  '<h2>'+t(o.enemy)+'</h2><b>'+t(o.style)+'</b><p>'+t('dailyRule',t(o.enemy))+'</p></div>'+
  (paid?line(t('dailyPaid'),t('turn')+' '+p.daily.best):'')+
  '<p>'+t('tip_'+o.enemy)+'</p>'+list(o.deck,id=>cardBtn(G.byId[id],()=>pop(t('cards'),info(G.byId[id]),byKey('close',hide)))),
  byKey('dailyGo',()=>match&&!match.battle.over?ask(t('another'),t('resetSolo'),begin):begin(),'gold'),()=>go('rank'))
}
function recordDaily(s){
 if(!s.win||!s.over||match.daily!==TideGuild.dayNumber())return
 const expected=TideGuild.daily(G,B,match.daily)
 if(s.mode!=='boss'||s.enemyId!==expected.enemy||match.options.seed!==expected.seed||!s.voyage||
   match.options.style!==expected.style||JSON.stringify(match.options.deck)!==JSON.stringify(expected.deck))return
 const reward=TideGuild.claim(p,match.daily,s.turnCount)
 commit()
 if(reward)match.payout=reward
}
function dailyResult(s){
 const old=match.daily!==TideGuild.dayNumber()
 return page(s.win?'win':'lose','<h2>'+t('tideDaily')+'</h2>'+
  Banter.quote(s.enemyId,s.win,s.turnCount+s.enemy.hp)+line(t(s.enemyId),t('turn')+' '+s.turnCount)+
  (old?'<p>'+t('dailyOver')+'</p>':s.win&&p.daily?.day===match.daily?line(t('dailyPaid'),match.payout?'+'+coins(match.payout):coins()):'<p>'+t('tip_'+s.enemyId)+'</p>')+
  byKey(old?'tideDaily':'another',()=>go('dailyBoard'),'gold wide'),byKey('rank',()=>go('rank')),()=>go('rank'))
}
