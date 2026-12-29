'use strict'
const deviceLanguage=()=>window.TideDeviceLocale(navigator.language)
document.documentElement.lang=deviceLanguage()
try{
 const original=localStorage.getItem(G.LOCAL)
 if(!original){
  const data=N.legacy()
  if(Object.keys(data).length)keep('tide.legacy',JSON.stringify(data))
 }
 p=G.checked(G.read())
 if(!C.sync)G.beaconGift(p)
 // Legacy profiles keep their saved choice until the player requests automatic updates.
 if(!original&&!p.touched){ option.followDevice=true;saveOpt() }
 if(option.followDevice===true)p.language=deviceLanguage()
 let challengeLost=false
 try{
  match=G.restoreMatch(JSON.parse(localStorage.getItem('tide.match')||'null'),B)
  // 最後一擊的動畫演到一半就被關掉，成績也要記到。
  if(match?.battle.over)recordMatch()
 }catch{
  // Keep the original checkpoint until the player starts another challenge.
  match=null;challengeLost=true
 }
 const renewed=G.renew(p,B)
 if(p.run?.battle&&p.run.phase==='battle'&&p.run.battle.over)G.settle(p)
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches&&option.motion===undefined)option.motion=true
 const levels=score.levels(option)
 score.volume(levels.music,levels.sfx)
 commit();render()
 if(renewed)notice(t('renewed'))
 else if(challengeLost)notice(t('challengeLost'))
 offerCarry()
 if(unsaved)storageFull()
 if(N.available()&&C.current().id)C.wallet().then(w=>{wallet=w}).catch(()=>{})
}catch(error){
 // 讀不出來也要留一條路走，不能只丟一行字。
 fatal=true;match=null;p=G.fresh();p.language=deviceLanguage()
 try{brokenSave=localStorage.getItem(G.LOCAL)||(Object.keys(N.legacy()).length?JSON.stringify(N.legacy()):'')}catch{}
 go('rescue')
 console.warn('Tiderend load',error.message)
}
