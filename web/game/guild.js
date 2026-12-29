// Pure deck selection. No localStorage reads, rerolls or hidden card grants.
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory()
 else root.TideGuild=factory()
})(globalThis,function(){
 'use strict'
 const focus={
  aggro:'wolf firebolt emberpup frontScout beacon02 beacon04 archer',
  spell:'beacon01 beacon02 firebolt arcaneApprentice wolf beacon03',
  guard:'shieldUp footman guardian cleric beacon03 beacon04',
  death:'graveScribe emberpup lich mooncat archer beacon01',
  control:'silenceOne frostReaver firebolt wolf heal beacon02 beacon01'
 }
 const plans={
  aggro:'wolf beacon02 sparkSquire emberpup',
  spell:'beacon03 beacon15 beacon29 frostChanneler',
  guard:'shieldUp footman beacon04 beacon21',
  death:'beacon14 beacon25 beacon31 beacon36',
  control:'frostReaver silenceOne beacon02 firebolt'
 }
 function recommend(G,p,style,size){
  if(!G.styles.includes(style)||![4,20].includes(size))throw Error('BAD_STYLE')
  const result=[],available=c=>G.count(p,c.id)>0
  const weight=c=>G.score(c,style)*3+(c.faction==='beacon'?2:0)-Math.abs(c.cost-3)
  const pool=G.pool.filter(available).sort((a,b)=>weight(b)-weight(a)).map(c=>c.id)
  const add=id=>{
   if(result.length>=size||!G.canAdd(result,id)||G.count(p,id)<=result.filter(v=>v===id).length)return
   result.push(id)
  }
  const starters=focus[style].split(' ')
  for(const id of starters)add(id)
  // Curves are targets. Fill using any legal owned copies if the collection is sparse.
  if(size===20){
   const units=pool.filter(id=>G.byId[id].type==='minion')
   for(const id of units.concat(units)){
    if(result.filter(k=>G.byId[k].type==='minion').length>=11)break
    if(G.byId[id].cost<=4)add(id)
   }
   for(const id of pool.filter(id=>G.byId[id].cost<=2)){
    if(result.filter(k=>G.byId[k].cost<=2).length>=7)break
    add(id)
   }
   for(const id of starters)add(id)
  }
  for(const id of pool.concat(pool))add(id)
  G.own(p,result,size)
  return result
 }
 function dayNumber(d=new Date()){
  return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()
 }
 function dayIndex(day){
  if(!Number.isSafeInteger(day)||day<10000101||day>99991231)throw Error('INVALID_DAY')
  const stamp=Date.UTC(Math.floor(day/10000),Math.floor(day/100)%100-1,day%100)
  if(Number(new Date(stamp).toISOString().slice(0,10).replaceAll('-',''))!==day)throw Error('INVALID_DAY')
  return stamp/86400000
 }
 // A low curve alone runs out of cards against walls and repeated summons.
 // The same twenty-card loan deck for both matchups keeps pressure after turn four.
 const breakers=('emberpup wolf beacon14 dawnRider emberpup alleySkirmisher alleySkirmisher beacon02 '+
  'firebolt beacon17 raptor packHowler packHowler dawnRider heroScarra paladin '+
  'stormGriffin highArchivist dragon bloodmoonQueen').split(' ')
 function daily(G,B,day){
  const n=dayIndex(day)
  const mod=m=>((n%m)+m)%m
  const style=G.styles[mod(5)],enemy=Object.keys(B.opponents)[mod(6)]
  // Keep the fast opening and add a way past shields or a board of returning minions.
  const counter=style==='aggro'&&['op_moen','op_isold'].includes(enemy)
  const deck=counter?breakers.slice():G.build(plans[style].split(' '),style)
  return {mode:'boss',voyage:true,style,enemy,stage:1,deck,seed:'lighthouse-'+day}
 }
 // Saved battles from before the counter deck keep their original cards and one daily claim.
 function matchesDailyDeck(G,expected,deck){
  if(JSON.stringify(deck)===JSON.stringify(expected.deck))return true
  return expected.style==='aggro'&&['op_moen','op_isold'].includes(expected.enemy)&&
    JSON.stringify(deck)===JSON.stringify(G.build(plans.aggro.split(' '),'aggro'))
 }
 function claim(p,day,turns,today=dayNumber()){
  if(day!==today||!Number.isSafeInteger(turns)||turns<1||p.daily?.day>today)return 0
  dayIndex(today)
  if(p.daily?.day===today){p.daily.best=Math.min(p.daily.best||turns,turns);return 0}
  p.daily={day,best:turns}
  p.coins+=35
  return 35
 }
 return Object.freeze({recommend,daily,matchesDailyDeck,claim,dayNumber})
})
