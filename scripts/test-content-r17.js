const fs=require('node:fs'),assert=require('node:assert/strict'),R=require('../templates/card-battle/content-r17'),C=require('../templates/card-battle/tide-puzzles');
global.CardTideContent=C;
let checks=0;function check(v,m){assert.ok(v,m);checks++;}
for(const d of C.PUZZLES){const g={content:{id:d.id,r13Steps:['交換','施潮']},player:{field:[],tide:0},enemy:{hp:1,field:[{name:'獅鷲騎士',health:2}]}};const lines=R.feedback(g);check(lines.length===3&&lines[0].includes('第 2 步'),d.id+' step');check(lines[1].includes('獅鷲 2 血'),d.id+' real survivor');check(!lines[2].includes(R.hints[d.id])&&lines[2].includes('觀察提示'),d.id+' failure offers opt-in observation rather than automatic solution');}
check(require('../package.json').version==='0.31.0','version');
for(const ext of ['js','css'])check(fs.readFileSync('sw.js','utf8').includes('content-r17.'+ext+'?v=card-battle-content-r19-v1'),'offline '+ext);
check(fs.readFileSync('scripts/test-r67-visual-gates.py','utf8').includes("ROOT / '.audit-tmp' / 'r67' / 'visual-assets.json'"),'validation output is untracked');
const vm=require('node:vm'),Core=require('../templates/card-battle/core'),R16=require('../templates/card-battle/content-r16');
const context={};vm.createContext(context);vm.runInContext(fs.readFileSync('templates/card-battle/cards.js','utf8')+';this.pool=CARD_POOL',context);
const moen=C.setup({player:{side:'player'},enemy:{side:'enemy'}},'moen',JSON.parse(JSON.stringify(context.pool)));
moen.turn='enemy';moen.enemy.tide=6;const ebb=Core.tidebreak(moen,{side:'enemy',mode:'ebb'},()=>.5);check(ebb.ok,'actual enemy ebb resolves from a full-tide enemy-turn fixture');R16.record(moen,ebb);
check(moen.enemy.hp===7&&moen.content.r16Round.lines.some(x=>x.uid==='enemy'&&x.from===4&&x.to===7&&x.source==='退潮'),'summary records actual healing from four to seven');
check(moen.content.r16Round.lines.some(x=>x.shield&&x.side==='enemy'&&x.uid==='content-enemy-0'),'summary retains the actual shield recipient');
console.log('VERIFIED R17 rules',checks);
