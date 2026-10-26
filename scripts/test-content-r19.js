const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../templates/card-battle/tide-puzzles'),Core=require('../templates/card-battle/core'),R=require('../templates/card-battle/content-r18'),R16=require('../templates/card-battle/content-r16'),R17=require('../templates/card-battle/content-r17'),S=require('../templates/card-battle/tide-session');
const v={};vm.createContext(v);vm.runInContext(fs.readFileSync('templates/card-battle/cards.js','utf8')+';this.pool=CARD_POOL',v);const pool=JSON.parse(JSON.stringify(v.pool));global.CardTideContent=C;let checks=0;
function check(value,message){assert.ok(value,message);checks++;}
const setup=id=>C.setup({player:{side:'player'},enemy:{side:'enemy'}},id,pool);
{
 const g=setup('moen');check(!R.causality(g,true).includes('餘波')&&R.causality(g,true).includes('聖盾防線'),'first Moen completion never borrows return-form hero damage');
 g.content.returning=true;check(R.causality(g,true).includes('尚未發生'),'early Moen win does not invent return judgment');
 Object.assign(g.content,{returnResolved:true,returnHeal:true,r16TideSpent:2});check(R.causality(g,true).includes('消耗敵潮 2 格')&&!R.causality(g,true).includes('擊倒敵騎士'),'healed completion only claims actual public cost');
}
{
 const g=setup('moen');Object.assign(g.content,{returning:true,returnResolved:true,returnHeal:false,r18Choice:'prevented'});
 check(R.settlement(g).damageLabel==='餘波待命：將 −2','prevented anticipation names pending damage rather than safety');
 check(g.player.hp===20,'render model never applies damage');g.content.r16HeroCost=2;g.content.r18HeroImpact={before:20,after:18,amount:2,source:'回潮反攻餘波'};g.player.hp=18;
 check(R.settlement(g).damageLabel==='反攻 −2（20→18）','impact and result use actual historical receipt');
 check(!R.settlement(g).damageLabel.includes('英雄保全'),'no safety label on prevented route');
}
for(const d of C.PUZZLES){
 const g=setup(d.id),before=R.objectives(g);check(before.some(x=>!x.ok),d.id+' starts with unmet actual objectives');
 for(const step of d.solution){const [a,b,c]=step.split(':');let result;
  if(a==='attack')result=Core.resolveAttack(g,{attackerSide:'player',attackerUid:'content-player-'+b,defenderUid:'content-enemy-'+c},()=>.5);
  if(a==='face')result=Core.resolveHeroAttack(g,{attackerSide:'player',attackerUid:'content-player-'+b,defenderSide:'enemy'},()=>.5);
  if(a==='flood'||a==='ebb')result=Core.tidebreak(g,{side:'player',mode:a},()=>.5);
  if(a==='spell')result=Core.playCard(g,{side:'player',cardUid:'content-hand-'+b,targetUid:'content-enemy-'+c},()=>.5);
  check(result?.ok,d.id+' real action '+step);R16.record(g,result);
  if(g.enemy.hp>0)check(S.decode(S.encode(g),pool),d.id+' in-progress save');
 }
 check(C.outcome(g)==='completed'&&R.objectives(g).every(x=>x.ok),d.id+' completion checklist agrees with actual Core');
 const first=R17.feedback(g);g.content.r16Retries=1;const second=R17.feedback(g);check(first[2]!==second[2]&&!first.join('').includes(R17.hints[d.id])&&!second.join('').includes(R17.hints[d.id]),d.id+' distinct failures never automatically disclose solution');
}
{
 const g=setup('twinforecast');const result=Core.tidebreak(g,{side:'player',mode:'flood'},()=>.5);R16.record(g,result);
 check(g.content.r19HeroHistory[0].from===9&&g.content.r19HeroHistory[0].to===7&&g.content.r19HeroHistory[0].source==='施潮','persistent damage history records actual tide 9 to 7');
 const decoded=S.decode(S.encode(g),pool);check(decoded.content.r19HeroHistory[0].to===7,'damage history survives checkpoint');
 decoded.content.r19HeroHistory[0].to=-1;check(!S.decode(S.encode(decoded),pool),'invalid negative history rejected');
}
check(require('../package').version==='0.31.0','release version 0.31.0');
console.log('VERIFIED R19 rules',checks);
