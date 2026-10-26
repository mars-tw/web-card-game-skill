/* R16: explicit encounter rules, durable practice feedback, and read-only presentation. */
(function(root,factory){const api=factory();if(root)root.CardContentR16=api;if(typeof module!=='undefined')module.exports=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const KEY='card_tide_practice_r16';
  const lessons={fallen:['退場蓄潮','差一格滿潮：誰的退場能補上？'],shield:['傷害順序','聖盾只擋一次；哪筆傷害值得花？'],shelter:['保護交換','弓箭手要留場，交換前還缺什麼？'],taunt:['打開路線','誰擋住直擊路線？狼的出手機會只有一次。'],spell:['法術與潮傷','3 傷法術與 1 傷浪潮，如何接力？'],cross:['雙線分工','兩名敵人血量不同，別讓交換浪費傷害。'],undertow:['四血複驗','這次不是只求存活：騎士要留下 4 血。']};
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  function practice(raw){let v;try{v=typeof raw==='string'?JSON.parse(raw):raw;}catch{}const out={version:1,lessons:{}};for(const id of Object.keys(lessons)){const x=v?.lessons?.[id];if(!x)continue;const n=k=>Number.isInteger(x[k])&&x[k]>=0&&x[k]<=1000000?x[k]:0;out.lessons[id]={pending:n('pending'),last:x.last===null?null:n('last'),best:x.best===null?null:n('best'),clears:n('clears')};}return out;}
  function begin(raw,id){return practice(raw).lessons[id]?.pending||0;}
  function grade(retries){return retries===0?'一筆成潮':retries===1?'轉念成潮':'試浪成潮';}
  function finishPractice(raw,id,win){const p=practice(raw),old=p.lessons[id]||{pending:0,last:null,best:null,clears:0};const result={retries:old.pending,previous:old.last,grade:grade(old.pending)};p.lessons[id]=win?{pending:0,last:old.pending,best:old.best===null?old.pending:Math.min(old.best,old.pending),clears:old.clears+1}:{...old,pending:Math.min(1000000,old.pending+1)};return{progress:p,result};}
  function spendReturn(g){if(g.content?.returning&&g.content.returnHeal&&!g.content.r16TideSpent){const spent=Math.min(2,g.enemy.tide);g.enemy.tide-=spent;g.content.r16TideSpent=spent;}}
  function record(g,result){
    if(!g.content||!result?.ok)return;
    const ev=result.events||[],attack=ev.find(e=>e.type==='attack');
    if(g.content.id==='moen'&&g.content.r18Choice==='prevented'&&!g.content.returnResolved&&g.turn==='player'&&!g.enemy.field.some(c=>c.id==='knight'))g.content.r18Choice='triggered';
    if(g.content.id==='moen'&&g.content.returning&&g.content.returnResolved&&!g.content.returnHeal&&!g.content.r16CounterWave&&attack?.attackerSide==='enemy'){
      // Called by the UI at the actual Core impact, never at attack input.
      const before=g.player.hp,amount=Math.min(2,before);g.player.hp-=amount;g.content.r16CounterWave=true;g.content.r16HeroCost=amount;
      g.content.r18HeroImpact={before,after:g.player.hp,amount,source:'回潮反攻餘波'};
      ev.push({type:'heroDamage',attackerSide:'enemy',defenderSide:'player',amount,source:'回潮反攻餘波'});
    }
    const tide=ev.some(e=>e.type==='tidebreak')?'漲潮':ev.some(e=>e.type==='tideEbb')?'退潮':null;
    const source=tide|| (ev.some(e=>e.type==='spellCast')?'火焰箭':attack?(attack.attackerSide==='enemy'?'反攻':'交換'):'直擊');
    for(const e of ev.filter(e=>e.type==='heroDamage')){
      const side=e.defenderSide;
      if(!g[side])continue;
      const from=g[side].hp+e.amount,to=Math.max(0,g[side].hp);
      g.content.r19HeroHistory=[...(g.content.r19HeroHistory||[]),{side,round:g.turnCount,from,to,source:tide?'施潮':e.source==='回潮反攻餘波'?e.source:source==='直擊'?'直接攻擊':source}].slice(-64);
    }
    let round=g.content.r16Round;if(!round||round.round!==g.turnCount)round=g.content.r16Round={round:g.turnCount,lines:[],tide:false};
    if(tide)round.tide=true;
    for(const e of ev){
      if(e.type==='heroDamage'){const side=e.defenderSide;round.lines.push({uid:side,side,name:(side==='enemy'?'敵方':'我方')+'英雄',from:g[side].hp+e.amount,to:Math.max(0,g[side].hp),source:e.source==='回潮反攻餘波'?e.source:source});}
      if(e.type==='heroHeal'&&e.amount>0&&g[e.side]){const side=e.side;round.lines.push({uid:side,side,name:(side==='enemy'?'敵方':'我方')+'英雄',from:g[side].hp-e.amount,to:g[side].hp,source:e.source||tide||'治療'});}
      if(e.type==='damage'){const c=[...g.player.field,...g.enemy.field,result.attacker,result.defender,result.target].find(c=>c?.uid===e.uid);if(!c)continue;const side=g.player.field.some(c=>c.uid===e.uid)||e.uid.startsWith('content-player')||attack?.attackerUid===e.uid&&attack.attackerSide==='player'||attack?.defenderUid===e.uid&&attack.attackerSide==='enemy'||!attack&&tide==='漲潮'&&ev.find(x=>x.type==='tidebreak')?.side==='enemy'?'player':'enemy';round.lines.push({uid:e.uid,side,name:(side==='enemy'?'敵方':'我方')+c.name,from:c.health+e.amount,to:Math.max(0,c.health),source});}
      if(e.type==='shieldGain')round.lines.push({uid:e.uid,side:e.side,name:'友軍',source:tide||'授盾',shield:true});
    }
    round.lines=round.lines.slice(-16);
  }
  function live(g){
    document.querySelectorAll('.r16-impact,#r16TideResult,#r16Lesson,#r16MoenCost').forEach(e=>e.remove());
    if(!g.content||g.over)return;
    const lesson=lessons[g.content.id];if(lesson&&!g.selected){const e=node('span','',lesson[0]+' · '+lesson[1]);e.id='r16Lesson';document.getElementById('contentBarGoal').append(e);}
    if(g.content.id==='moen'&&g.content.returning){const e=node('span','','二式代價：治療耗敵潮 2 格；反攻另傷英雄 2 血。');e.id='r16MoenCost';document.getElementById('contentBarGoal').append(e);}
    const r=g.content.r16Round;if(!r||r.round!==g.turnCount||!r.tide)return;
    // Exact arithmetic belongs in its reserved summary, never over faces or card names.
    const status=node('div','');status.id='r16TideResult';status.setAttribute('aria-label','本潮結果');
    const damage=r.lines.filter(x=>!x.shield);
    for(const uid of [...new Set(damage.map(x=>x.uid))]){const list=damage.filter(x=>x.uid===uid),name=list[0].name.replace('敵方','敵').replace('我方','我').replace('鋼鐵騎士','騎士');status.append(node('span','',name+'：'+list.map(x=>`${x.source} ${x.from}→${x.to}`).join('，')));}
    if(!damage.length)status.append(node('span','','退潮授盾：友軍各得聖盾，英雄已滿血。'));
    const container=document.getElementById('twinStatus')||document.querySelector('.r75-tide-channel');container?.append(status);
  }
  function result(g,win){
    const sheet=document.querySelector('#contentResult .content-sheet'),receipt=document.getElementById('r12ResultReceipt');
    for(const e of sheet.querySelectorAll('#r16Details .content-result-art,#r16Details #contentRecap,#r16Details #r13ViewBoard'))sheet.append(e);
    document.getElementById('r16Details')?.remove();document.getElementById('r16Outcome')?.remove();
    sheet.dataset.r16='true';
    const details=node('details','');details.id='r16Details';details.append(node('summary','','復盤：步驟與完整收據'));
    receipt.before(details);details.append(receipt);
    const text=document.getElementById('contentResultText');text.before(node('p','r16-preserved-copy',text.textContent));details.append(sheet.querySelector('.r16-preserved-copy'));
    const recap=document.getElementById('contentRecap');recap.hidden=true;details.append(recap); // Legacy test/accessibility data remains, no duplicate visible units.
    const zoom=document.getElementById('r13ViewBoard');if(zoom)details.append(zoom);
    const outcome=node('p','');outcome.id='r16Outcome';
    if(!win){outcome.textContent='第 '+Math.max(1,(g.content.r13Steps||[]).length)+' 步後未達目標：'+text.textContent;}
    else if(g.content.id==='moen'&&g.content.returning&&g.content.returnResolved){outcome.textContent=(g.content.returnHeal?'穩守 · 治療耗潮，無反攻':'破陣 · 阻止治療，承受反攻')+`。英雄 ${g.player.hp} 血 · 敵潮 ${g.enemy.tide}/6。`;
      const b=node('div','r16-branch-metrics');b.append(node('strong','',`我方英雄 ${g.player.hp} 血`),node('strong','',`敵方餘潮 ${g.enemy.tide}/6`));outcome.append(b);
    }else{const p=g.content.r16Practice;outcome.textContent=p?`${grade(p.retries)} · 本次重試 ${p.retries} 次${p.previous===null?' · 首次完成':' · 上次 '+p.previous+' 次'}。`:g.content.id==='twinforecast'?'兩潮完成，騎士留場，航路已打開。':'退潮防線已突破。';}
    document.getElementById('contentResultName').after(outcome);
    text.hidden=true;
    const art=sheet.querySelector('.content-result-art');if(art)details.append(art);
    // A number and its unit form one indivisible badge at every viewport size.
    for(const label of sheet.querySelectorAll('.r15-side-label')){const lane=label.closest('[data-side]'),side=lane.dataset.side;label.replaceChildren(node('span','',side==='player'?'我方英雄':'敵方英雄'),node('b','r16-hp',Math.max(0,g[side].hp)+' 血'));}
  }
  return{KEY,lessons,practice,begin,grade,finishPractice,spendReturn,record,live,result};
});
