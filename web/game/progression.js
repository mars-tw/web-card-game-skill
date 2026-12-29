/* Persistent local game model. No DOM, no network. All changes commit as one profile. */
(function(root,factory){
 const node=typeof module!=='undefined' && module.exports
 const g=factory(node?require('../templates/card-battle/cards.js'):root,node?require('../templates/card-battle/core.js'):root.CardCore,node?require('./voyage-rules.js'):root.TideVoyage)
 if(node)module.exports=g;else root.TideProgress=g
})(globalThis,function(C,Core,V){
'use strict'
const pool=C.CARD_POOL,byId=Object.fromEntries(pool.map(c=>[c.id,c]))
const styles=['aggro','spell','guard','death','control']
const keys=['footman','archer','wolf','cleric','firebolt','heal','shieldUp','mooncat','frontScout','groveHerbalist']
const starter=Object.fromEntries(keys.map(id=>[id,2]))
const costs={back:3,art:9,revive:1,gold:1,sea:12}
const faces=['footman','archer','wolf','cleric','frontScout','mooncat']
// 借牌清單跟著戰鬥規則版本走，舊通關憑證才能用原本的 16 張重新核對。
const FIRST_RULES='tiderend-battle-1'
const firstSeeds={
 aggro:'emberpup wolf alleySkirmisher sparkSquire frontScout packHowler dawnRider firebolt emberVolley battleDrummer thunderRoc',
 spell:'frenzyCub arcaneApprentice arcaneWeaver arcaneInfusion frostChanneler firebolt emberVolley flameBurst heroMagisterVey highArchivist lightning',
 guard:'footman knight guardian paladin frostboundTyrant shieldUp arcaneInfusion dawnRider heroSerHalden battleDrummer',
 death:'graveScribe lich duskwrightBat knight firebolt shieldUp phoenix ladyAshenBell countessLongNight dawnRider emberpup',
 control:'silenceOne scoutInterrogator frostReaver arcaneInfusion ragingBrute frostBiter heroIsoldLongdusk knight heroRuneFrostfang captainGreywake mooncat'
}
const seeds={
 aggro:'mage firebolt wolf runicScrivener frontScout sparkSquire toxinViper duskwrightBat frostReaver emberpup emberVolley heroScarra',
 spell:'frenzyCub arcaneWeaver arcaneApprentice toxinViper heroMagisterVey frostfangDire frost knight mage wolf meteor',
 guard:'footman heroRuneFrostfang griffin watchtowerBowman knight heroSerHalden paladin battleDrummer frostboundTyrant',
 death:'emberpup ladyAshenBell duskwrightBat graveScribe archer dawnRider lich shieldUp countessLongNight phoenix toxinViper',
 control:'captainGreywake packHowler heroIsoldLongdusk mage runicScrivener silenceOne novicePage wolf frostReaver'
}
const fail=k=>{throw Object.assign(new Error(k),{code:k})}
const uid=()=>globalThis.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,s=>(s==='x'?Math.floor(Math.random()*16):8+Math.floor(Math.random()*4)).toString(16))
const qty=n=>Number.isSafeInteger(n)&&n>=0?n:0
const copy=o=>JSON.parse(JSON.stringify(o))
const count=(p,id)=>['','#foil','#tide'].reduce((s,x)=>s+qty(p.collection[id+x]),0)
const total=p=>pool.filter(c=>count(p,c.id)).length
const max=id=>byId[id]?.rarity==='legendary'?1:2
const canAdd=(arr,id)=>!!byId[id]&&arr.filter(v=>v===id).length<max(id)
function validate(arr,n=20){if(!Array.isArray(arr)||arr.length!==n||arr.some((x,j)=>!Object.hasOwn(byId,x)||!canAdd(arr.slice(0,j),x)))fail('BAD_DECK')}
// 舊版分解重複卡時不會檢查牌組，存下來的牌組可能比手上的卡還多。留下還有的，缺的用基本牌補滿 20 張。
function mend(p,ids){
 const d=[]
 for(const id of [...ids,...keys,...keys])if(d.length<20&&canAdd(d,id)&&count(p,id)>d.filter(x=>x===id).length)d.push(id)
 own(p,d);return d
}
function own(p,arr,n=20){validate(arr,n); if(arr.some(id=>arr.filter(x=>x===id).length>count(p,id)))fail('BAD_DECK');return true}
function fresh(){
 return {version:2,touched:false,coins:0,tokens:0,stats:{wins:0,losses:0,packsOpened:0},collection:{...starter},deck:keys.flatMap(x=>[x,x]),core:['wolf','firebolt','footman','shieldUp'],style:'aggro',pity:{rare:0,hero:0},freePack:true,packs:[],lastPack:null,clears:0,clearIds:[],proofs:[],freeUsed:0,revivals:{},claimed:[],unlocked:[],history:[],awards:[],best:{},trial:false,equipped:{back:false,art:false},run:null,carry:null,legacy:{},region:'home',language:'zh-Hant'}
}
// A one-time welcome gift, independent of the player's free pack, deck and balances.
function beaconGift(p){
 const ids=['beacon01','beacon02','beacon03','beacon04']
 if(p.beaconGift || ids.some(id=>!byId[id] || qty(p.collection[id])===Number.MAX_SAFE_INTEGER))return false
 for(const id of ids)p.collection[id]=qty(p.collection[id])+1
 p.beaconGift=true
 return true
}
// Only the six keys produced by the R32 transfer page are portable. Never trust its device bag as a profile.
function legacyDevice(device){
 if(device==null)return {}
 if(typeof device!=='object'||Array.isArray(device))fail('INVALID_SAVE')
 const fields={}
 for(const [key,cap] of [['card_pack_pity_v1',19],['card_pack_hero_pity_v1',34],['card_tide_trial_v1',1]]){
  if(!Object.hasOwn(device,key))continue
  const value=device[key]
  if(!['string','number'].includes(typeof value)||!/^(?:0|[1-9][0-9]?)$/.test(String(value))||Number(value)>cap)fail('INVALID_SAVE')
  fields[key]=String(value)
 }
 const record=key=>{
  const raw=device[key]
  if(typeof raw!=='string'||raw.length>32768)fail('INVALID_SAVE')
  let item
  try{item=JSON.parse(raw)}catch{fail('INVALID_SAVE')}
  if(!item||typeof item!=='object'||Array.isArray(item))fail('INVALID_SAVE')
  return item
 }
 if(Object.hasOwn(device,'card_star_challenges_v1')){
  const item=record('card_star_challenges_v1')
  if(item.version!==Core.STARS_VERSION||!item.best||typeof item.best!=='object'||Array.isArray(item.best)||Object.keys(item.best).length>256)fail('INVALID_SAVE')
  for(const [key,n] of Object.entries(item.best))if(!/^[a-z0-9_]{1,72}:(easy|normal|hard)$/.test(key)||qty(n)!==n||n>3)fail('INVALID_SAVE')
  fields.card_star_challenges_v1=JSON.stringify(Core.migrateStarRecord(item))
 }
 if(Object.hasOwn(device,'card_chronicle_v1')){
  const item=record('card_chronicle_v1'),claims=item.claimed??item.claimedChapters
  if(!Array.isArray(claims)||claims.length>256||claims.some(k=>typeof k!=='string'||k.length>100))fail('INVALID_SAVE')
  fields.card_chronicle_v1=JSON.stringify(Core.migrateChronicle(item))
 }
 if(Object.hasOwn(device,'card_win_streak_v1')){
  const {current,best}=record('card_win_streak_v1')
  if(qty(current)!==current||qty(best)!==best||current>best||best>1000000)fail('INVALID_SAVE')
  fields.card_win_streak_v1=JSON.stringify({current,best})
 }
 return fields
}
function fromLegacy(bundle,device=legacyDevice(bundle?.device)){
 if(bundle.schema!=='card-save-r32'||!bundle.stats||!bundle.deck||!bundle.collection||Array.isArray(bundle.collection))fail('INVALID_SAVE')
 const p=fresh(),s=bundle.stats
 for(const [k,v] of Object.entries(bundle.collection)){
   if(!Object.hasOwn(byId,k.split('#')[0])||!/^([a-zA-Z0-9]+)(#tide|#foil)?$/.test(k)||qty(v)!==v)fail('INVALID_SAVE')
 }
 const built=Array.isArray(bundle.deck.cards)?bundle.deck.cards:[]
 if(built.some(id=>!Object.hasOwn(byId,id)))fail('BAD_DECK')
 for(const [id,n]of Object.entries(bundle.collection))p.collection[id]=n
 // Keep the starter guarantee for old unbuilt and incomplete saves.
 for(const id of keys)p.collection[id]+=Math.max(0,2-count(p,id))
 if(built.length)p.deck=mend(p,built)
 if(s.coins!=null&&qty(s.coins)!==s.coins)fail('INVALID_SAVE')
 p.coins=qty(s.coins)
 for(const k of ['wins','losses','packsOpened'])p.stats[k]=qty(s[k])
 p.freePack=p.stats.packsOpened===0
 p.pity.rare=qty(Number(device.card_pack_pity_v1));p.pity.hero=qty(Number(device.card_pack_hero_pity_v1))
 p.trial=device.card_tide_trial_v1==='1'
 p.legacy=copy({stats:s,goals:bundle.goals||{},quests:bundle.quests||{},voyage:bundle.voyage||null,content:bundle.tideContent,practice:bundle.tidePractice,checkpoint:bundle.tideSession,records:Object.fromEntries(Object.entries(device).filter(([k])=>/^card_(chronicle|star|win_streak|tide_trial|tide_content|tide_session|voyage|pack_pity|pack_hero_pity)/.test(k)))})
 p.carry=carryFrom(p.legacy.checkpoint)
 p.touched=true
 return p
}
// An older save can add cards once. It cannot replace an active voyage, deck or consumable balances.
function legacyImport(bundle,current){
 const incoming=fromLegacy(bundle)
 if(!current.touched&&!current.run&&!current.history.length&&!current.stats.packsOpened&&!current.daily&&!current.coins)return incoming
 const next=copy(current)
 const known=next.legacy||{}
 if(!known.r32Merged&&!known.stats){
  for(const [id,n] of Object.entries(bundle.collection))next.collection[id]=Math.max(qty(next.collection[id]),n)
 }
 next.legacy={...incoming.legacy,...known,records:{...incoming.legacy.records,...known.records},r32Merged:true}
 next.trial=!!(next.trial||incoming.trial)
 return checked(next)
}
// 舊引擎的半局用另一套卡牌編號、潮能與亂數，盤面不能直接換算。
// 只取出對手、牌組和當時比分，交給玩家決定重打或結案。
const stations=['gate','trail','echo','frost','dusk']
const foes=['op_ser_halden','op_scarra','op_magister_vey','op_rune','op_isold','op_moen']
function carryFrom(raw){
 if(raw==null||raw==='')return null
 let game
 try{const data=typeof raw==='string'?JSON.parse(raw):raw;if(data?.version===1)game=data.game}catch{}
 if(!game?.player||!game.enemy)return {kind:'unreadable'}
 if(game.over)return null
 if(game.tideTrial)return {kind:'trial'}
 if(game.content||game.forecast)return {kind:'lesson'}
 let deck=game.playerDeckIds
 try{validate(deck);deck=deck.slice()}catch{deck=null}
 const style=suggest(deck||keys.slice(0,4))
 const station=stations.indexOf(game.voyageStage)
 return {kind:'battle',enemy:foes.includes(game.opponentId)?game.opponentId:foes[Math.max(0,station)],
  stage:station>=0?station+1:({easy:1,normal:3,hard:5})[game.difficulty]||1,
  deck:deck||build(['wolf','firebolt','footman','shieldUp'],style),style,
  turn:qty(game.turnCount),hp:qty(game.player.hp),enemyHp:qty(game.enemy.hp),battle:null}
}
// 免費重打：35 血、5 張起手，次數不限，敗場不計。
function carryBattle(p,B){
 const c=p.carry
 if(c?.kind!=='battle')fail('BAD_PHASE')
 if(c.battle&&!c.battle.over&&B.supports(c.battle.rulesVersion))return c.battle
 c.battle=B.create({mode:'adventure',style:c.style,stage:c.stage,enemy:c.enemy,deck:c.deck.slice(),retry:true,
  relic:c.stage>=3?'compass':null,upgrade:c.stage>=4?{slot:0,kind:'opening'}:null,seed:Math.floor(Math.random()*2147483646)+1})
 return c.battle
}
const CARRY_GOLD=25
function carryClose(p){
 const c=p.carry
 if(!c)fail('BAD_PHASE')
 const won=!!(c.battle?.over&&c.battle.win)
 // 練習與試航在舊版沒有獎勵，沒有東西可補。
 const coins=won?qty(c.battle.coins):['battle','unreadable'].includes(c.kind)?CARRY_GOLD:0
 if(won)p.stats.wins++
 p.coins+=coins;p.carry=null;p.touched=true
 p.legacy.carried={kind:c.kind,won,coins,at:Date.now()}
 return coins
}
// 裝置上的對局若用了已不支援的規則，只重打那一戰，先前各戰的結果與金幣都留著。
function renew(p,B){
 const r=p.run,old=r?.battle
 if(!old||!['battle','defeat'].includes(r.phase)||B.supports(old.rulesVersion))return false
 if(old.revived&&r.reviveMethod==='gold'){p.coins+=100;r.reviveUsed=false;delete r.reviveMethod;delete p.revivals[r.id]}
 r.battle=null;r.options=null
 if(old.retry){r.phase='retry';begin(r,B)}else r.phase='map'
 return true
}
const LOCAL='tiderend.profile.v2'
function save(p,store=localStorage){
 if(p.version!==2||qty(p.coins)!==p.coins||qty(p.tokens)!==p.tokens)fail('INVALID_SAVE')
 // A second client may have upgraded this slot since the last read.
 let previous
 try{previous=store.getItem(LOCAL)}catch{fail('STORAGE')}
 if(previous!=null){
   let saved
   try{saved=JSON.parse(previous)}catch{fail('INVALID_SAVE')}
   if(saved?.version!==p.version)fail('INVALID_SAVE')
 }
 const raw=JSON.stringify(p)
 try{store.setItem(LOCAL,raw);if(store.getItem(LOCAL)!==raw)fail('STORAGE')}catch{fail('STORAGE')}
}
// 存檔可以貼文字匯入，裡面的字會直接寫進畫面。文字一律不准帶標籤、引號或反斜線，對局數字只收數字。
const unsafe=/[<>"'`&\\]/
const plain=v=>typeof v==='string'?!unsafe.test(v):v===null||typeof v!=='object'||Object.keys(v).every(k=>k!=='__proto__'&&!unsafe.test(k)&&plain(v[k]))
const numbers=(o,list)=>!!o&&list.split(' ').every(k=>Number.isFinite(o[k]))
function board(s,stage){
 if(!Array.isArray(s?.history)||s.stage!==stage||s.mode!=='adventure'||!s.player||!s.enemy)fail('INVALID_SAVE')
 if(!foes.includes(s.enemyId)||!styles.includes(s.style)||!numbers(s,'turnCount stars coins damage'))fail('INVALID_SAVE')
 for(const side of [s.player,s.enemy])if(!numbers(side,'hp maxHp mana manaMax tide'))fail('INVALID_SAVE')
 for(const side of [s.player,s.enemy])for(const cards of [side.field,side.hand,side.deck]){
  if(!Array.isArray(cards)||cards.some(c=>!c||(!Object.hasOwn(byId,c.id)&&c.id!=='token')||!/^[a-z0-9_:-]+$/i.test(c.uid)||!Number.isFinite(c.cost)||c.type==='minion'&&!numbers(c,'attack health')))fail('INVALID_SAVE')
 }
}
// Challenge checkpoints are separate from the collection. Rebuild from their own rules
// and commands so a partial board cannot invalidate the main save or award a false best.
function restoreMatch(record,B){
 if(record==null)return null
 const {mode,stage,options,battle}=record
 if(!['fair','boss','endless'].includes(mode)||!Number.isSafeInteger(stage)||stage<1||options?.mode!==mode||
    options.stage!==stage||!B.supports(battle?.rulesVersion)||!Array.isArray(battle.history)||
    (mode==='boss'&&stage!==1)||(record.week!==undefined&&!Number.isSafeInteger(record.week)))fail('INVALID_MATCH')
 const replayed=B.replay({...options,rules:battle.rulesVersion},battle.history)
 return {...record,battle:replayed}
}
function practiceRecords(store=localStorage){
 let raw
 try{raw=JSON.parse(store.getItem('tide.practice'))}catch{return {}}
 if(!raw||Array.isArray(raw)||typeof raw!=='object')return {}
 const valid={}
 for(const [k,v] of Object.entries(raw)){
  if(!/^(?:fair|boss|endless)(?:-?\d+)?$/.test(k))continue
  if(k.startsWith('boss')&&typeof v?.win==='boolean'&&numbers(v,'turns damage')){
   valid[k]={win:v.win,turns:v.turns,damage:v.damage}
  }else if(Number.isSafeInteger(v)&&v>=0)valid[k]=v
 }
 return valid
}
function checked(save){
 if(!save||save.version!==2||!save.stats||!save.collection||!save.equipped||qty(save.coins)!==save.coins||qty(save.tokens)!==save.tokens)fail('INVALID_SAVE')
 if(save.daily!=null&&['day','best'].some(k=>qty(save.daily[k])!==save.daily[k]))fail('INVALID_SAVE')
 if(save.beaconGift!=null&&typeof save.beaconGift!=='boolean')fail('INVALID_SAVE')
 if(save.deckStyle!=null&&!styles.includes(save.deckStyle))fail('INVALID_SAVE')
 for(const [key,n] of Object.entries(save.collection))if(!Object.hasOwn(byId,key.split('#')[0])||!/^[A-Za-z0-9]+(#tide|#foil)?$/.test(key)||qty(n)!==n)fail('INVALID_SAVE')
 own(save,save.deck);own(save,save.core,4)
 if(!save.pity||['rare','hero'].some(k=>qty(save.pity[k])!==save.pity[k])||['wins','losses','packsOpened'].some(k=>qty(save.stats[k])!==save.stats[k]))fail('INVALID_SAVE')
 if(!styles.includes(save.style)||!['zh-Hant','zh-Hans','en','ja','ko'].includes(save.language))fail('INVALID_SAVE')
 if(!['packs','proofs','unlocked','history','awards','clearIds'].every(k=>Array.isArray(save[k])))fail('INVALID_SAVE')
 if(save.lastPack&&(!Array.isArray(save.lastPack)||save.lastPack.length!==5||save.lastPack.some(c=>!Object.hasOwn(byId,c.id)||!['','#foil','#tide'].includes(c.variant))))fail('INVALID_SAVE')
 if(save.run){
  const r=save.run;validate(r.deck)
  if(!['battle','map','victory','defeat','swap','forge','relic','complete'].includes(r.phase)||!Number.isInteger(r.stage)||r.stage<1||r.stage>5||!styles.includes(r.style))fail('INVALID_SAVE')
  if(!Array.isArray(r.events)||!Array.isArray(r.results)||!Array.isArray(r.proofs)||!['home','sea'].includes(r.region))fail('INVALID_SAVE')
  if(['victory','complete','swap','forge','relic'].includes(r.phase)&&r.results.length!==r.stage)fail('INVALID_SAVE')
  if(r.results.some(x=>!numbers(x,'stage hp stars coins turns')||!foes.includes(x.enemy)))fail('INVALID_SAVE')
  if(r.enemy&&!['op_magister_vey','op_scarra'].includes(r.enemy))fail('INVALID_SAVE')
  if(r.voyage!=null&&typeof r.voyage!=='boolean')fail('INVALID_SAVE')
  if(r.voyage){
   if(typeof r.id!=='string'||!r.id.length||!V.distinct(r.treasures)||r.treasures.includes('compass')||
      r.treasures.length>Math.floor(r.results.length/2)||r.treasures.length>2||
      r.relic!=null&&(!V.isItem(r.relic)||r.treasures.includes(r.relic))||
      r.passage!=null&&!V.paths(r.stage).includes(r.passage))fail('INVALID_SAVE')
   const found=[]
   for(const x of r.results){
    if(x.passage!=null&&!V.paths(x.stage).includes(x.passage))fail('INVALID_SAVE')
    if(V.bounty(x.passage)){
     const before={id:r.id,relic:x.stage===2?null:r.relic,treasures:found}
     if(x.treasure!==V.finds(before,x.stage)[0])fail('INVALID_SAVE')
     found.push(x.treasure)
    }else if(x.treasure!=null)fail('INVALID_SAVE')
   }
   if(found.length!==r.treasures.length||found.some((id,i)=>r.treasures[i]!==id))fail('INVALID_SAVE')
   if(['battle','defeat'].includes(r.phase)){
    const s=r.battle
    const items=[r.relic,...r.treasures].filter(Boolean)
    if(!s?.voyage||!V.distinct(s.relics)||!V.distinct(s.voyage.used)||
       items.length!==s.relics.length||items.some((id,i)=>s.relics[i]!==id)||
       s.voyage.used.some(id=>!s.relics.includes(id))||s.voyage.path!==(r.passage??null))fail('INVALID_SAVE')
   }
  }
  if(!r.core.every((id,i)=>id===r.deck[i])||r.core.length!==4||!Array.isArray(r.choices)||r.choices.some(id=>!Object.hasOwn(byId,id)))fail('INVALID_SAVE')
  if(['battle','defeat'].includes(r.phase)){if(!r.options)fail('INVALID_SAVE');board(r.battle,r.stage)}
 }
 if(save.carry!=null){
  const c=save.carry
  if(!['battle','trial','lesson','unreadable'].includes(c.kind))fail('INVALID_SAVE')
  if(c.kind==='battle'){
   validate(c.deck)
   if(!styles.includes(c.style)||!foes.includes(c.enemy)||!Number.isInteger(c.stage)||c.stage<1||c.stage>5)fail('INVALID_SAVE')
   if(c.battle)board(c.battle,c.stage)
  }
 }
 if(!plain({...save,legacy:null}))fail('INVALID_SAVE')
 return save
}
function read(store=localStorage){
 const current=store.getItem(LOCAL)
 if(current){const p=JSON.parse(current);if(p.version!==2||!p.stats||!p.collection)fail('INVALID_SAVE')
  // 早一版的 1.1.0 只存下舊對局原文，這裡補上接續選項。
  if(p.carry===undefined)p.carry=p.legacy?.carried?null:carryFrom(p.legacy?.checkpoint)
  return p}
 const get=k=>JSON.parse(store.getItem(k)||'null')
 if(!get('card_stats_v1')&&!get('cardpack_collection_v2')&&!get('card_deck_v1'))return fresh()
 const raw={}
 for(let n=0;n<store.length;n++){let k=store.key(n);if(k&&/^card_/.test(k))raw[k]=store.getItem(k)}
 const data={schema:'card-save-r32',stats:get('card_stats_v1')||{},collection:get('cardpack_collection_v2')||{},deck:get('card_deck_v1')||{cards:[]},goals:get('card_goals_v1'),quests:get('card_quests_v1'),voyage:get('card_voyage_v1'),tideContent:get('card_tide_content_r1'),tidePractice:get('card_tide_practice_r16'),tideSession:raw.card_tide_session_v1}
 let p=fromLegacy(data,raw)
 checked(p)
 // 升級當下手機空間剛好滿了，進度已經讀到，先讓玩家進遊戲，由畫面提醒再存一次。
 try{save(p,store)}catch(e){if(e.code!=='STORAGE')throw e}
 return p
}
function score(c,s){
 let k=c.keywords||[],has=(...t)=>t.some(a=>k.includes(a))
 if(c.faction==='beacon'){
  const effect=Core.SPELL_EFFECTS[c.effect]
  if(s==='guard'&&(effect.shield||effect.shieldAll||effect.trait==='taunt'))return 4
  if(s==='control'&&(effect.freeze||effect.silence||effect.sheep||effect.freezeAll))return 5
 }
 if(s==='spell')return c.type==='spell'?3:has('spellpower','resonance')?2:0
 if(s==='aggro')return has('charge','bloodtrail')?4:c.axis==='aggro'&&c.type==='minion'?1:0
 if(s==='guard')return has('divineshield','shieldwall')||c.effect==='giveShield'?4:has('taunt')?2:0
 if(s==='death')return has('deathrattle')?5:0
 if(s==='control')return has('chillbind','silence')||c.effect==='polymorph'?5:0
 return 0
}
function suggest(core){
 const tally=s=>core.reduce((v,id)=>v+score(byId[id],s),0)
 return styles.slice().sort((a,b)=>tally(b)-tally(a))[0]
}
function build(core,s,rules){
 validate(core,4);if(!styles.includes(s))fail('BAD_STYLE')
 const d=core.slice(), seed=(rules===FIRST_RULES?firstSeeds:seeds)[s].split(' ')
 for(const id of [...seed,...seed,...keys])if(d.length<20&&canAdd(d,id))d.push(id)
 validate(d);return d
}
function draft(p,core,style,region='home',challenge=false,voyage=false){
 own(p,core,4)
 if(p.run)fail('ACTIVE_RUN')
 if(!['home','sea'].includes(region)||region==='sea'&&!p.unlocked.includes('sea'))fail('LOCKED')
 p.style=style;p.core=core.slice();p.region=region
 p.run={id:uid(),stage:1,mode:'adventure',phase:'map',region,style,deck:build(core,style),core:core.slice(),relic:null,upgrade:null,challenge:!!challenge,retryUsed:false,reviveUsed:false,events:[],choices:[],results:[],proofs:[],enemy:null,started:Date.now()}
 if(voyage)Object.assign(p.run,{voyage:true,treasures:[],passage:null})
 p.touched=true
 return p.run
}
function targets(d,id){return d.map((c,j)=>j>=4&&c!==id&&canAdd(d,id)?j:-1).filter(j=>j>=4)}
function offer(r,rng){
 let offer=[]
 const viable=pool.filter(c=>targets(r.deck,c.id).length)
 for(let n=0;n<3;n++){
   let subset=viable.filter(c=>!offer.includes(c.id)&&(!n?score(c,r.style)>0:true))
   if(!subset.length)subset=viable.filter(c=>!offer.includes(c.id))
   offer.push(subset[Math.floor(rng()*subset.length)].id)
 }
 return offer
}
function passage(r,id){
 if(!r.voyage||r.phase!=='map'||!V.paths(r.stage).includes(id))fail('BAD_PHASE')
 r.passage=id
}
function config(r){
 if(!r||!['map','retry'].includes(r.phase))fail('BAD_PHASE')
 let options={mode:'adventure',style:r.style,stage:r.stage,region:r.region,relic:r.relic,upgrade:r.upgrade,deck:r.deck.slice(),challenge:r.challenge,retry:r.phase==='retry',seed:Math.floor(Math.random()*2147483646)+1}
 if(r.stage===2 && r.enemy)options.enemy=r.enemy
 if(r.voyage){
  options.voyage=true
  options.passage=r.passage??V.paths(r.stage)[0]??null
  options.treasures=r.treasures.slice()
  if(options.retry&&r.rescueSlot!=null)options.rescueSlot=r.rescueSlot
 }
 return options
}
function begin(r,B,adView){
 const opts=config(r)
 // 只有從地圖開戰才使用。開局成功才消耗，跟本場盤面一起存下，重開不再加。
 if(!opts.retry&&adView?.tideBlessing===true)opts.tideBlessing=true
 r.battle=B.create(opts)
 if(r.voyage)r.passage=opts.passage
 if(opts.tideBlessing)delete adView.tideBlessing
 // 通關憑證要記下開局用的規則，之後規則改版仍能照原樣重播。
 opts.rules=r.battle.rulesVersion
 r.options=opts;r.phase='battle';return r.battle
}
function settle(p,rng=Math.random){
 let r=p.run,s=r?.battle
 if(!s?.over||r.phase!=='battle'||s.mode!=='adventure'||r.results.length+1!==r.stage||s.stage!==r.stage)return false
 if(!s.win){r.phase='defeat';p.stats.losses++;return true}
 const coins=qty(s.coins)
 p.coins+=coins;p.stats.wins++
 const result={stage:r.stage,hp:s.player.hp,stars:s.stars,coins,turns:s.turnCount,bonus:!!s.bonus,tide:!!s.tideUsed,enemy:s.enemyId}
 if(r.voyage){
  result.passage=r.passage
  result.extraGold=V.prize(s)
  if(V.bounty(r.passage)){
   result.treasure=V.finds(r,r.stage)[0]
   r.treasures.push(result.treasure)
  }
 }
 r.results.push(result)
 r.proofs.push({options:r.options,history:s.history})
 r.battle=null
 r.phase='victory'
 if(r.stage===5){
  if(!p.clearIds.includes(r.id)){
   p.clearIds.push(r.id);p.clears=p.clearIds.length
   p.proofs.push({id:r.id,battles:r.proofs})
   p.packs.push(r.id)
  }
  r.phase='complete'
 }else r.choices=offer(r,rng)
 return true
}
// Pick among the three earned offers only. Keep the four locked cards and a playable opening curve.
function swapPlan(r){
 if(!r||r.phase!=='victory'||!r.choices?.length)return null
 const early=r.deck.filter(id=>byId[id].cost<=2).length
 const bodies=r.deck.filter(id=>byId[id].type==='minion').length
 const goal=r.style==='aggro'?9:7
 const penalty=(cheap,units)=>Math.max(0,goal-cheap)*3+Math.max(0,9-units)*4
 let best=null,top=-Infinity
 for(const id of r.choices){
  const add=byId[id]
  if(!add)continue
  for(const slot of targets(r.deck,id)){
   const remove=byId[r.deck[slot]]
   const cheap=early-Number(remove.cost<=2)+Number(add.cost<=2)
   const units=bodies-Number(remove.type==='minion')+Number(add.type==='minion')
   if(cheap<Math.min(early,6)||units<Math.min(bodies,8))continue
   const style=score(add,r.style)-score(remove,r.style)
   const utility=style*2+penalty(early,bodies)-penalty(cheap,units)
    +Number(r.deck.filter(x=>x===remove.id).length>1)-Math.abs(add.cost-remove.cost)*.25
   if(utility>top){
    top=utility
    best={id,slot,out:r.deck[slot],style,early:cheap}
   }
  }
 }
 return best
}
function rewards(r){if(r.phase!=='victory')fail('BAD_PHASE');r.phase='swap'}
function next(r){
 r.phase='map';r.stage++;r.options=null;r.choices=[];r.enemy=null
 if(r.voyage){r.passage=V.paths(r.stage)[0]??null;delete r.rescueSlot}
}
function swap(r,id,slot){
 if(r.phase!=='swap')fail('BAD_PHASE')
 if(id!==null){
   if(!r.choices.includes(id)||!targets(r.deck,id).includes(slot))fail('BAD_SWAP')
   r.deck[slot]=id
 }
 validate(r.deck)
 r.events.push({after:r.stage,swap:id,slot})
 r.choices=[]
 if(r.stage===2)r.phase='relic'
 else if(r.stage===3)r.phase='forge'
 else next(r)
}
function relic(r,id){
 if(r.phase!=='relic'||r.relic||!V.offerings(r).includes(id))fail('BAD_PHASE')
 r.relic=id;next(r)
}
function upgrade(r,slot,kind){
 if(r.phase!=='forge'||!Number.isInteger(slot)||slot<0||slot>3||r.upgrade||!['cost','opening'].includes(kind)||kind==='cost'&&byId[r.deck[slot]].cost<2)fail('BAD_PHASE')
 r.upgrade={slot,kind};next(r)
}
function retry(r,B,slot=null){
 if(r.phase!=='defeat'||r.retryUsed)fail('BAD_PHASE')
 if(slot!==null){
  if(!r.voyage||!Number.isInteger(slot)||slot<0||slot>=r.deck.length)fail('BAD_PHASE')
  r.rescueSlot=slot
 }
 r.retryUsed=true;r.phase='retry';return begin(r,B)
}
function revive(p,B,method){
 let r=p.run
 if(!r||r.phase!=='defeat'||!r.retryUsed||r.reviveUsed||!['gold','token'].includes(method))fail('BAD_PHASE')
 if(method==='gold'&&p.coins<100)fail('INSUFFICIENT')
 const battle=copy(r.battle)
 if(!B.revive(battle).ok)fail('BAD_PHASE')
 if(method==='gold')p.coins-=100
 r.battle=battle;r.reviveUsed=true;r.reviveMethod=method;p.revivals[r.id]=method;r.phase='battle'
}
function closeRun(p){
 const r=p.run;if(!r)return
 p.history.unshift({id:r.id,stage:r.stage,region:r.region,style:r.style,won:r.phase==='complete',results:r.results,ended:Date.now()})
 p.history.length=Math.min(30,p.history.length)
 p.run=null
}
function pack(p,rng=Math.random){
 const reward=p.packs[0],free=!reward&&p.freePack
 if(!reward&&!free&&p.coins<100)fail('INSUFFICIENT')
 let out=[],ranks=['common','rare','epic','legendary']
 const random=list=>list[Math.floor(rng()*list.length)]
 for(let n=0;n<5;n++){
   let f=rng()*100,rr=f<62?'common':f<88?'rare':f<98?'epic':'legendary'
   let c=rr==='legendary'&&rng()<.28?byId[random(C.HERO_SET_IDS)]:random(pool.filter(x=>x.rarity===rr))
   out.push(c)
 }
 if(p.pity.rare>=19&&out.every(c=>c.rarity==='common'))out[4]=random(pool.filter(c=>c.rarity==='rare'))
 if(p.pity.hero>=34&&!out.some(c=>c.heroTag)){
   let missing=C.HERO_SET_IDS.filter(id=>!count(p,id))
   out[0]=byId[random(missing.length?missing:C.HERO_SET_IDS)]
 }
 p.pity.rare=out.some(c=>c.rarity!=='common')?0:p.pity.rare+1
 p.pity.hero=out.some(c=>c.heroTag)?0:p.pity.hero+1
 if(reward)p.packs.shift();else if(free)p.freePack=false;else p.coins-=100
 p.stats.packsOpened++;p.touched=true
 p.lastPack=out.sort((a,b)=>ranks.indexOf(a.rarity)-ranks.indexOf(b.rarity)).map(c=>{
   const variant=rng()<.03?'#tide':rng()<.08?'#foil':''
   const key=c.id+variant
   const fresh=!count(p,c.id)
   p.collection[key]=qty(p.collection[key])+1
   return {id:c.id,variant,fresh}
 })
 return p.lastPack
}
function reserveCopies(p,id){
 const used=deck=>deck?.filter(x=>x===id).length||0
 return Math.max(used(p.deck),used(p.core),used(p.run?.core),...p.proofs.map(x=>used(x.battles?.[0]?.options?.deck?.slice(0,4))))
}
function recycle(p,key){
 const id=key.split('#')[0]
 if(!Object.hasOwn(byId,id)||qty(p.collection[key])<2||count(p,id)<=reserveCopies(p,id))fail('BAD_DECK')
 p.collection[key]--;p.coins+=C.DISMANTLE_VALUE[byId[id].rarity]
}
function updateProfile(save){const p=Object.assign(fresh(),save); p.stats=Object.assign(fresh().stats,p.stats);return p}
return {fresh,beaconGift,checked,restoreMatch,practiceRecords,read,save,fromLegacy,legacyImport,updateProfile,uid,copy,qty,count,total,max,canAdd,own,validate,styles,seeds,keys,faces,byId,pool,costs,score,suggest,build,draft,targets,passage,config,begin,settle,rewards,swapPlan,swap,relic,upgrade,retry,revive,renew,carryFrom,carryBattle,carryClose,CARRY_GOLD,closeRun,pack,recycle,reserveCopies,LOCAL}
})
