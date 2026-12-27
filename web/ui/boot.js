'use strict'
const deviceLanguage=()=>{const lang=navigator.language||'';return /^zh-(Hans|CN|SG)/i.test(lang)?'zh-Hans':/^ja|^ko|^en/.test(lang)?lang.slice(0,2):'zh-Hant'}
try{
 const original=localStorage.getItem(G.LOCAL)
 if(!original){
  const data=N.legacy()
  if(Object.keys(data).length)keep('tide.legacy',JSON.stringify(data))
 }
 p=G.checked(G.read())
 if(!original&&!p.touched)p.language=deviceLanguage()
 try{match=JSON.parse(localStorage.getItem('tide.match')||'null')}catch{localStorage.removeItem('tide.match')}
 if(match&&!B.supports(match.battle?.rulesVersion)){match=null;localStorage.removeItem('tide.match')}
 // 最後一擊的動畫演到一半就被關掉，成績也要記到。
 if(match?.battle.over)recordMatch()
 const renewed=G.renew(p,B)
 if(p.run?.battle&&p.run.phase==='battle'&&p.run.battle.over)G.settle(p)
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches&&option.motion===undefined)option.motion=true
 const levels=score.levels(option)
 score.volume(levels.music,levels.sfx)
 commit();render()
 if(renewed)notice(t('renewed'))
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
