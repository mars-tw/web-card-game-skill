const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../templates/card-battle/tide-puzzles'),Core=require('../templates/card-battle/core'),S=require('../templates/card-battle/tide-session'),R=require('../templates/card-battle/content-r12'),R10=require('../templates/card-battle/content-r10'),R14=require('../templates/card-battle/content-r14');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('templates/card-battle/cards.js','utf8')+';this.pool=CARD_POOL',ctx);const pool=JSON.parse(JSON.stringify(ctx.pool));let checks=0;
const check=(v,m)=>{assert.ok(v,m);checks++;console.log('PASS',m);};
const setup=()=>C.setup({player:{side:'player'},enemy:{side:'enemy'}},'twinforecast',pool);
const run=(g,fn)=>{const r=fn();check(r.ok,'real Core action');R.record(g,r);return r;};
function next(g){Core.advanceTurn(g,{phase:'startEnemy'},()=>.5);Core.advanceTurn(g,{phase:'endEnemy'},()=>.5);g.turnCount++;R14.refill(g);}
const cast=(g,mode)=>run(g,()=>Core.tidebreak(g,{side:'player',mode},()=>.5));
const attack=(g,i)=>run(g,()=>Core.resolveAttack(g,{attackerSide:'player',attackerUid:'content-player-'+i,defenderUid:'content-enemy-0'},()=>.5));
const face=(g,i)=>run(g,()=>Core.resolveHeroAttack(g,{attackerSide:'player',attackerUid:'content-player-'+i,defenderSide:'enemy'},()=>.5));
for(const branch of ['flood','ebb']){
 const g=setup();check(C.valid(g)&&S.decode(S.encode(g),pool),'new scenario checkpoint accepted');
 if(branch==='ebb')check(C.reverse(g,0)&&g.forecast.directions.join()==='ebb,flood,flood','reversal couples first and second tides');
 check(!C.reverse(g,2),'free third tide cannot be reversed');
 cast(g,branch);
 if(branch==='flood'){attack(g,1);face(g,0);check(g.player.field[1].health===1&&g.enemy.hp===5,'flood gets immediate hero pressure at knight health cost');}
 else {attack(g,0);attack(g,1);check(g.player.field[1].health===4&&g.enemy.hp===9,'ebb keeps both allies but delays hero pressure');}
 const saved=S.decode(S.encode(g),pool);check(saved.content.twinCasts[0].mode===branch,'actual first tide receipt persists');
 next(g);check(g.player.tide===6&&g.content.anchorRefilled,'one real second-turn refill');check(R14.refill(g)===0,'refill cannot repeat');
 check(!C.reverse(g,0)&&!C.reverse(g,1),'both coupled tides locked after first turn');
 cast(g,branch==='flood'?'ebb':'flood');face(g,1);face(g,0);
 if(branch==='ebb'){check(g.enemy.hp===2&&C.outcome(g)===null,'ebb route pays one extra round');next(g);check(g.player.tide<6,'no third-turn refill');check(C.direction(g)===null,'third turn free tide');face(g,1);}
 check(C.outcome(g)==='completed'&&g.content.twinCasts.length===2,'both real tide paths complete');
 const p=C.complete(C.complete(null,'twinforecast'),'twinforecast');check(p.completed.length===1&&C.progress(JSON.stringify(p)).completed[0]==='twinforecast','new completion persisted and deduplicated');
}
let g=setup();check(C.reverse(g,1),'either linked control starts the same pair');R10.remember(g,1);check(R10.revert(g)&&g.forecast.directions.join()==='flood,ebb,flood'&&!g.forecast.reversed,'undo restores the complete pair and allowance');
g=setup();next(g);check(!g.content.anchorRefilled&&g.player.tide===6,'holding first tide never spends a refill');check(C.outcome(g)==='failed','missing first tide fails at the next turn before an invalid receipt can be made');next(g);check(C.outcome(g)==='failed','skipping mandatory tides is a real failure');
g=setup();g.content.twinCasts=[{round:2,mode:'ebb'}];check(!C.valid(g)&&S.decode(S.encode(g),pool)===null,'out-of-order forged tide receipts rejected');
g=setup();g.content.twinCasts=[null];check(!C.valid(g)&&S.decode(S.encode(g),pool)===null,'null saved tide receipt is rejected without throwing');
g=setup();g.forecast.directions[1]='flood';check(!C.valid(g)&&S.decode(S.encode(g),pool)===null,'broken coupled direction checkpoint rejected');
g=setup();g.player.field=g.player.field.filter(c=>c.id!=='knight');check(C.outcome(g)==='failed','lost knight is an actual objective failure');
const all=[...C.PUZZLES,...C.SPECIAL,...C.CHECKS].map(d=>d.id);check(C.progress({completed:all}).completed.length===all.length,'legacy nine completions do not displace the new tenth');
g=C.setup({player:{side:'player'},enemy:{side:'enemy'}},'moen',pool);g.content.returning=true;g.content.enemyEbbUsed=true;g.enemy.tide=0;g.enemy.field[0].health=2;g.player.field=g.player.field.filter(c=>c.id!=='footman');g.player.field.forEach(c=>c.canAttack=true);g.selected='content-player-1';
const stamp=S.encode(g),decision=R14.decision(Core,g);check(decision.nextTide===2&&decision.heal===2&&!decision.counter,'Moen selected lethal exchange predicts healing and no counter');check(S.encode(g)===stamp,'Moen branch projection never changes the actual board');g.selected=null;check(R14.decision(Core,g)===null,'no hypothetical action shown without actual selection');
g.enemy.field[0].health=4;g.selected='content-player-2';const keep=R14.decision(Core,g);check(keep.nextTide===1&&!keep.canHeal&&keep.counter&&keep.damage===3&&keep.remaining===1,'Moen selected nonlethal exchange predicts prevented heal and the real counter target');
check(require('../package').version==='0.31.0','R14 release version');console.log('VERIFIED R14',checks,'checks');
