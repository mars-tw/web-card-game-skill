const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const R=require('../templates/card-battle/content-r18'),R16=require('../templates/card-battle/content-r16'),Core=require('../templates/card-battle/core'),C=require('../templates/card-battle/tide-puzzles'),S=require('../templates/card-battle/tide-session');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('templates/card-battle/cards.js','utf8')+';this.pool=CARD_POOL',ctx);const pool=JSON.parse(JSON.stringify(ctx.pool));let checks=0;
const check=(v,m)=>{assert.ok(v,m);checks++;console.log('PASS',m);};
for(const branch of ['triggered','prevented']){
 const g=C.setup({player:{side:'player'},enemy:{side:'enemy'}},'moen',pool);Object.assign(g.content,{returning:true,returnResolved:true,returnHeal:branch==='triggered',r18Choice:branch});g.enemy.tide=branch==='triggered'?0:1;
 const knight=g.player.field[1];g.player.field=[knight];g.enemy.field[0].shield=false;g.enemy.field[0].health=2;g.enemy.field[0].canAttack=true;
 const preview=R.settlement(g,branch);check(preview.heroAfter===(branch==='triggered'?20:18),'exact predecision hero '+branch);check(preview.knightHp===(branch==='triggered'?1:4),'different predecision unit benefit '+branch);
 if(branch==='prevented'){
  R.protect(g);check(knight.shield&&knight.health===4&&g.player.hp===20,'route shield is granted without premature damage');
  const hit=Core.resolveAttack(g,{attackerSide:'enemy',attackerUid:'content-enemy-0',defenderUid:knight.uid},()=>.5);R16.record(g,hit);
  check(knight.health===4&&!knight.shield&&g.player.hp===18,'active Core hit consumes shield and only then charges hero');
  check(hit.events.some(e=>e.type==='heroDamage'&&e.source==='回潮反攻餘波'&&e.amount===2),'hero damage event names exact source');
  const s=R.settlement(g);check(s.damageLabel==='反攻 −2（20→18）'&&s.damageSource==='回潮反攻餘波'&&s.knightHp===4,'all surface labels read the same actual settlement');
  R.protect(g);R16.record(g,hit);check(g.player.hp===18&&!knight.shield,'repeated callbacks cannot repeat either shield or damage');
  const reloaded=S.decode(S.encode(g),pool);check(reloaded&&R.settlement(reloaded).damageLabel===s.damageLabel&&reloaded.player.field[0].health===4,'save codec retains same settlement and unit result');
  g.player.tide=6;const ebb=Core.tidebreak(g,{side:'player',mode:'ebb'},()=>.5);check(ebb.ok&&g.player.hp===20&&R.settlement(g).damageLabel==='反攻 −2（20→18）','later legitimate healing cannot rewrite the historical impact receipt');
  delete g.content.r18HeroImpact;const legacy=S.decode(S.encode(g),pool),old=R.settlement(legacy);check(old.heroBefore===null&&old.heroAfter===20&&old.damageLabel==='反攻 −2（舊紀錄）','legacy missing impact history never invents impossible 22 to 20 damage after healing');
 }
}
{
 const g=C.setup({player:{side:'player'},enemy:{side:'enemy'}},'moen',pool);g.player.field=[g.player.field[1]];g.player.field[0].canAttack=true;g.player.field[0].shield=true;g.enemy.field[0].shield=false;g.enemy.field[0].health=2;
 const preview=R.settlement(g,'triggered');const hit=Core.resolveAttack(g,{attackerSide:'player',attackerUid:'content-player-1',defenderUid:'content-enemy-0'},()=>.5);
 check(hit.ok&&g.player.field[0].health===preview.knightHp&&preview.knightHp===4,'an earlier real shield is included in route preview rather than inventing three damage');
 check(preview.detail.includes('消耗聖盾')&&preview.healLabel==='茉恩追加回復 2 血','route copy and legacy heal terminology use the same settlement');
}
{
 const g=C.setup({player:{side:'player'},enemy:{side:'enemy'}},'moen',pool);Object.assign(g.content,{returning:true,enemyEbbUsed:true,r18Choice:'prevented'});g.player.field=[g.player.field[1]];g.player.field[0].canAttack=true;g.enemy.field[0].shield=false;g.enemy.field[0].health=2;
 check(require('../templates/card-battle/content-r11').moenModel(g).upcoming.includes('聖盾擋下'),'selected prevention meter includes the planned shield before turn resolution');
 const hit=Core.resolveAttack(g,{attackerSide:'player',attackerUid:'content-player-1',defenderUid:'content-enemy-0'},()=>.5);R16.record(g,hit);
 check(hit.ok&&g.content.r18Choice==='triggered'&&g.player.hp===20,'changing plan through a real lethal exchange clears the stale prevention instruction without premature hero cost');
}
for(const d of C.PUZZLES)check(R.goals[d.id]&&!R.goals[d.id].includes('。'),'six one-line objectives '+d.id);
check(require('../package.json').version==='0.31.0','version 0.31.0');
const sw=fs.readFileSync('sw.js','utf8');check(['js','css'].every(ext=>sw.includes('content-r18.'+ext+'?v=card-battle-content-r19-v1')),'new UI is offline precached');
const silent=fs.readFileSync('scripts/playwright-silent.js','utf8');check(silent.includes('headless:true')&&silent.includes('--mute-audio'),'all local browser launch options force silent headless');
console.log('VERIFIED R18 rules',checks);
