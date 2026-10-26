/* R18: one settlement model drives decisions, impact receipts and final results. */
(function(root,factory){const api=factory();if(root)root.CardContentR18=api;if(typeof module!=='undefined')module.exports=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const goals={fallen:'本回合擊敗敵英雄',shield:'清空敵陣並擊敗敵英雄',shelter:'消滅狼，弓箭手存活',taunt:'清空敵陣並擊敗敵英雄',spell:'清空敵陣並擊敗敵英雄',cross:'清空敵陣、擊敗英雄，騎士存活',undertow:'清空敵陣，騎士至少 4 血'};
  function settlement(g,branch){
    const projected=!!branch,prevented=branch?branch==='prevented':!g.content.returnHeal;
    const cost=projected?(prevented?2:0):(g.content.r16HeroCost||0),hp=projected?g.player.hp-cost:g.player.hp,impact=projected?{before:g.player.hp,after:hp}:g.content.r18HeroImpact;
    const knight=g.player.field.find(c=>c.id==='knight'),protectedKnight=!!g.content.r18ProtectKnight;
    const knightHp=projected?(prevented?knight?.health||0:Math.max(0,(knight?.health||0)-(knight?.shield?0:3))):knight?.health||0;
    return {branch:prevented?'prevented':'triggered',title:prevented?'阻止治療':'交換：讓牠治療',heroBefore:impact?.before??null,heroAfter:hp,cost,
      damageSource:cost?'回潮反攻餘波':prevented?'反攻餘波待命中':'無傷害',damageLabel:cost?(impact?`反攻 −${cost}（${impact.before}→${impact.after}）`:`反攻 −${cost}（舊紀錄）`):prevented?'餘波待命：將 −2':'英雄保全（生命 '+hp+'）',
      healLabel:prevented?'治療已阻止':projected?'茉恩追加回復 2 血':g.content.returnHealAmount?'茉恩追加回復 '+g.content.returnHealAmount+' 血':g.content.returnHealAmount===0?'茉恩已滿血，未回復':'茉恩治療結果未記錄',tide:projected?(prevented?2:0):g.enemy.tide,
      knightHp,counterDamage:g.content.counterDamage||0,
      benefit:prevented?`收益：護住騎士，保留 ${knightHp} 血`:`收益：英雄保全，維持 ${g.player.hp} 血`,
      detail:!projected?'代價已依命中收據結算':prevented?`代價：英雄 −${cost}（反攻餘波）`:knight?.shield?`代價：消耗聖盾，騎士 ${knightHp} 血`:`代價：騎士剩 ${knightHp} 血`,protectedKnight};
  }
  function protect(g){
    if(g.content?.r18Choice!=='prevented'||g.content.returnHeal||g.content.r18ProtectKnight)return;
    const c=g.player.field.find(c=>c.id==='knight');if(!c)return;
    c.shield=true;g.content.r18ProtectKnight=true;
  }
  function decision(g,callbacks,a,target){
    const box=document.getElementById('exchangePreview');
    if(a?.id!=='knight'){box?.querySelector('.r17-branches')?.remove();return;}
    if(!box||g.content?.id!=='moen'||!g.content.returning||g.content.returnResolved||!g.content.enemyEbbUsed||g.player.field.some(c=>['footman','archer'].includes(c.id)))return;
    box.dataset.r18Decision='true';
    box.querySelectorAll('.r6-hp-preview').forEach(e=>e.remove());
    document.querySelectorAll('.r6-hp-preview,.r6-exchange-path').forEach(e=>e.remove());
    const old=box.querySelector('.r17-branches');old?.remove();
    const pair=node('div','r17-branches');pair.setAttribute('aria-label','選擇本次路線');
    for(const branch of ['triggered','prevented']){
      const s=settlement(g,branch),b=node('button','r18-route');b.type='button';b.dataset.branch=branch;
      b.append(node('strong','',s.title),node('span','r18-benefit',s.benefit),node('span','',s.detail),node('span','',`完成：英雄 ${s.heroAfter} 血 · 敵潮 ${s.tide}/6`));
      b.onclick=e=>{e.stopPropagation();g.content.r18Choice=branch;if(branch==='prevented'){callbacks.cancel();callbacks.refresh();}else callbacks.routeHeal(a,target);};pair.append(b);
    }
    box.querySelector('.r15-conclusions').replaceChildren(...['選擇路線：讓牠治療／阻止治療','讓牠治療：交換擊倒敵騎士，英雄免受餘波。','阻止治療：騎士獲盾，英雄在命中時承受 2 傷。'].map(t=>node('span','',t)));
    box.append(pair);
    // Keep native formula disclosure available, with two named primary actions.
    const actions=[...box.children].find(e=>e.tagName==='DIV'&&!e.className);
    if(actions){const detail=actions.querySelector('details');if(detail)box.querySelector('.r15-conclusions').after(detail);actions.remove();}
    document.getElementById('contentBarGoal').textContent='選擇路線：讓牠治療／阻止治療';
  }
  function live(g){
    document.querySelectorAll('.r18-settlement').forEach(e=>e.remove());
    document.body.dataset.r18Study=String(!!g.content);
    const help=document.getElementById('contentHelp');help?.removeAttribute('aria-label');
    if(!g.content||g.over)return;
    if(document.querySelector('#exchangePreview[data-r18-decision=true]'))document.getElementById('contentBarGoal').textContent='選擇路線：讓牠治療／阻止治療';
    if(goals[g.content.id]&&!g.selected){
      const goal=document.getElementById('contentBarGoal');
      const lesson=document.getElementById('r16Lesson')||node('span');lesson.id='r16Lesson';lesson.textContent='目標／提示';lesson.title=CardContentR16.lessons[g.content.id][1];help.replaceChildren(lesson);help.setAttribute('aria-label','目標／提示：'+lesson.title);
      if(!document.getElementById('r16TideResult')){const tide=node('span','r18-tide',(g.player.tide===6?'潮 6/6 · 可施放':`潮 ${g.player.tide}/6 · 差 ${6-g.player.tide} 格`)+' · '),lock=node('span','','不可結束回合');lock.id='endTurnLockReason';tide.append(lock);goal.replaceChildren(node('span','r18-goal',goals[g.content.id]),tide);}
    }
    if(g.content.id==='moen'&&g.content.returning&&g.content.returnResolved){
      const s=settlement(g),badge=node('span','r18-settlement r18-hero-cost',s.damageLabel);badge.dataset.source=s.damageSource;
      document.getElementById('playerHero').append(badge);
      const heal=node('b','r18-settlement r18-heal-state',s.healLabel);document.getElementById('moenStage')?.append(heal);
      if(g.content.r18ProtectKnight&&g.content.r16HeroCost)document.querySelectorAll('#playerField [data-uid="content-player-1"] .r7-shield-owner,#playerField [data-uid="content-player-1"] .r9-shield-count,#playerField [data-uid="content-player-1"] .r8-shield-icon,#playerField [data-uid="content-player-1"] .shield-ring').forEach(e=>e.remove());
    }
    if(g.content.r18Choice==='prevented'&&!g.content.returnResolved&&!g.selected){document.getElementById('contentBarGoal').textContent='阻止治療：結束回合。英雄承受反攻餘波 2 傷，騎士獲盾保留 4 血。';}
  }
  function result(g,win){
    if(g.content.id==='moen'&&g.content.returning&&g.content.returnResolved){
      const s=settlement(g),out=document.getElementById('r16Outcome');out.replaceChildren(node('strong','',s.title+' · '+(win?'完成':'未完成')));
      const metrics=node('div','r16-branch-metrics');metrics.append(node('strong','',s.damageLabel),node('strong','',s.healLabel));out.append(metrics,node('span','r18-result-values',`英雄 ${s.heroAfter} 血 · 敵潮 ${s.tide}/6 · 騎士 ${s.knightHp} 血`));
      const receipt=node('p','r18-settlement-copy',s.damageLabel+'；來源：'+s.damageSource+'。'+s.healLabel+'；騎士 '+s.knightHp+' 血。');document.getElementById('r12ResultReceipt').append(receipt);
      const text=document.getElementById('contentResultText');
      const summary=globalThis.CardContentR11.closingLine(g)+`${s.healLabel}；我方騎士：承受騎士反攻 ${s.counterDamage} 傷。${s.damageLabel}；來源：${s.damageSource}。英雄生命 ${s.heroAfter}，騎士${s.knightHp?'生命 '+s.knightHp:'已退場'}，敵潮 ${s.tide}/6。`;
      const warning=text.textContent.includes('進度未能儲存')?' 進度未能儲存，請檢查裝置空間。':'';
      text.textContent=summary+warning;document.querySelector('.r16-preserved-copy').textContent=text.textContent;
    }
    if(goals[g.content.id]){
      const label=document.querySelector('#r15FinalBoard [data-side=enemy] .r15-side-label');
      // A defeated puzzle hero and a cleared army are different facts.
      label?.append(node('span','r18-clear',g.enemy.field.length?'敵陣尚有 '+g.enemy.field.length+' 名':'敵陣已清空'));
      const start=globalThis.CardTideContent.get(g.content.id).enemyHp;
      label?.append(node('small','',`英雄 ${start}→${Math.max(0,g.enemy.hp)}（實際生命）`));
    }
    resultObjectives(g,win);
  }
  // Only read actual state/events. Failure hints never become automatic answers.
  function objectives(g){
    const C=globalThis.CardTideContent||(typeof require==='function'?require('./tide-puzzles'):null),d=C.get(g.content.id),rows=[];
    if(!['shelter','undertow'].includes(d.id))rows.push({text:'敵英雄歸零',ok:g.enemy.hp<=0});
    if(C.isPuzzle(d.id)&&d.id!=='fallen')rows.push({text:'敵陣清空',ok:g.enemy.field.length===0});
    if(d.survivor)rows.push({text:(d.survivor==='archer'?'弓箭手':'騎士')+(d.minSurvivorHp?'至少 '+d.minSurvivorHp+' 血':'存活'),ok:g.player.field.some(c=>c.id===d.survivor&&c.health>=(d.minSurvivorHp||1))});
    if(d.id==='twinforecast')rows.push({text:'前兩回合各施一潮',ok:(g.content.twinCasts||[]).length===2});
    if(d.id==='moen')rows.push({text:'看過茉恩退潮',ok:g.content.enemyEbbUsed});
    return rows;
  }
  function resultObjectives(g,win){
    const out=document.getElementById('r16Outcome'),list=node('div','r19-objectives');
    list.setAttribute('aria-label','逐項目標');
    for(const row of objectives(g)){const e=node('span','',(row.ok?'✓ ':'✕ ')+row.text);e.dataset.met=String(row.ok);list.append(e);}out.append(list);
    const d=globalThis.CardTideContent.get(g.content.id);
    out.querySelector('.r17-concept')?.remove();out.append(node('span','r19-cause',causality(g,win)));
    if(!win&&goals[d.id]){
      const drawer=document.querySelector('.r17-recap-body');
      for(const [label,text]of [['觀察提示',globalThis.CardContentR11.questions[d.id]],['完整解法',globalThis.CardContentR9.solutions[d.id]]]){
        const details=node('details','r19-hint');details.append(node('summary','',label),node('p','',text));drawer.prepend(details);
      }
    }
    if(d.id==='twinforecast'){
      const history=g.content.r19HeroHistory||[],start=d.enemyHp,final=Math.max(0,g.enemy.hp);
      const lines=history.filter(x=>x.side==='enemy').map(x=>`第 ${x.round} 回合 ${x.source} ${x.from}→${x.to}`);
      const receipt=node('span','r19-damage-ledger',`敵英雄 ${start}→${final}（實際生命）\n`+(lines.length?lines.join('；'):'舊紀錄：逐段傷害未保留'));
      out.append(receipt);
    }
  }
  function causality(g,win){
    const C=globalThis.CardTideContent||(typeof require==='function'?require('./tide-puzzles'):null),c=g.content;
    if(!win)return `最後一步：${c.r13Steps?.at(-1)||'尚未行動'} → 未達成：${objectives(g).filter(x=>!x.ok).map(x=>x.text).join('、')||'本回合目標'}。`;
    if(C.RECAP[c.id])return C.RECAP[c.id].line;
    const last=(c.r19HeroHistory||[]).filter(x=>x.side==='enemy').at(-1)?.source||'攻勢';
    if(c.id==='twinforecast')return `兩回合施潮完成 → ${last}收尾，騎士留場。`;
    if(c.id!=='moen')return C.get(c.id).lesson;
    if(!c.returning)return '拆開敵方聖盾防線 → 隨從反攻擊敗茉恩。';
    if(!c.returnResolved)return '搶在回潮判定前擊敗茉恩 → 追加治療尚未發生。';
    const s=settlement(g);
    if(c.returnHeal&&c.r18Choice==='triggered'&&!c.counterOccurred)return '交換擊倒敵騎士 → 英雄免受反攻餘波。';
    if(c.returnHeal)return `追加治療消耗敵潮 ${c.r16TideSpent??2} 格；英雄 ${s.heroAfter} 血，騎士 ${s.knightHp} 血。`;
    if(s.cost)return (c.r18ProtectKnight?'聖盾擋下反攻 → 騎士留場，':'敵騎士反攻 → ')+`英雄承受餘波 ${s.cost} 傷。`;
    return `治療已阻止 → ${last}收尾，沒有反攻餘波。`;
  }
  function forecast(g){
    if(!g.forecast)return;
    document.querySelectorAll('#forecastRounds button').forEach((b,i)=>{
      const mode=g.forecast.directions[i],past=i<g.turnCount-1,free=g.forecast.linked&&i===2,cast=g.content?.twinCasts?.find(c=>c.round===i+1);
      const title=b.querySelector('strong'),value=b.querySelector('span'),small=b.querySelector('small');
      title.textContent=free?`第 ${i+1} 回合`:`第 ${i+1} 回合：${mode==='ebb'?'退潮':'漲潮'}`;
      value.textContent=free?'自由選潮':cast?'✓ 已生效':past?'已過':g.forecast.reversed&&mode!==g.forecast.original[i]?'⇄ 已反轉':'○ 預定';
      small.hidden=true;small.setAttribute('aria-hidden','true');
    });
  }
  function preview(g,mode){
    forecast(g);
    if(!g.forecast?.linked)return;
    const goal=document.getElementById('contentBarGoal');document.getElementById('r16TideResult')?.remove();
    const summary=node('div');summary.id='r16TideResult';summary.setAttribute('aria-label','本潮預告');
    const names=a=>a.map(c=>(c.id==='knight'?'騎士':c.id==='archer'?'弓箭手':c.name)+' '+c.health+'→'+(mode==='flood'&&!c.shield?Math.max(0,c.health-1):c.health)).join('；');
    const when=Number(document.getElementById('forecastCompare').querySelector('[data-forecast-round]')?.dataset.forecastRound||g.turnCount),time=when===g.turnCount?'本回合':when===g.turnCount+1?'下回合':`第 ${when} 回合`;
    summary.append(node('span','',`${time}施潮 · 敵英雄 ${g.enemy.hp}→${mode==='flood'?Math.max(0,g.enemy.hp-2):g.enemy.hp}`),node('span','',`敵軍：${mode==='flood'?'漲潮傷害':'退潮不傷敵'} ${names(g.enemy.field)}`),node('span','',`我軍：${mode==='ebb'?'退潮授盾':'漲潮不傷我'} `+g.player.field.map(c=>(c.id==='knight'?'騎士':'弓箭手')+` ${c.health}→${c.health}`+(mode==='ebb'?'＋盾':'')).join('；')));
    goal.replaceChildren(summary);
  }
  return{goals,settlement,protect,decision,live,result,forecast,preview,objectives,causality};
});
