/* Read-only R17 review repairs. Combat and save truth remain in Core. */
(function(root,factory){const api=factory();if(root)root.CardContentR17=api;if(typeof module!=='undefined')module.exports=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const short=n=>n.replace('鋼鐵騎士','騎士').replace('見習士兵','士兵').replace('獅鷲騎士','獅鷲').replace('迅捷狼','狼').replace('敵方','敵').replace('我方','我');
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const hints={fallen:'先讓士兵交換退場，補滿潮能，再漲潮。',shield:'先交換拆盾，再用漲潮打掉最後 1 血。',shelter:'先退潮授盾，再讓弓箭手交換。',taunt:'先漲潮清嘲諷，留下狼的直擊次數。',spell:'先用火焰箭打 3 傷，再漲潮收尾。',cross:'士兵打弓箭手、騎士打獅鷲：敵弓箭手與獅鷲各剩 1 血。',undertow:'先退潮擋下交換傷害，騎士留下 4 血。'};
  function feedback(g){
    const d=globalThis.CardTideContent?.get(g.content.id),steps=g.content.r13Steps||[];
    const remaining=g.enemy.field.map(c=>short(c.name)+` ${c.health} 血`+(c.shield?'＋聖盾':'')).join('、');
    const missing=d?.survivor&&!g.player.field.some(c=>c.id===d.survivor)?(d.survivor==='archer'?'弓箭手已退場':'我方騎士已退場'):'';
    const unmet=[g.enemy.field.length&&d?.id!=='fallen'?'敵陣需清空':'',g.enemy.hp>0&&!['shelter','undertow'].includes(d?.id)?'敵英雄需歸零':'',missing?d?.survivor==='archer'?'弓箭手需存活':'騎士需存活':''].filter(Boolean).join('、')||'本回合目標未完成';
    return [`第 ${Math.max(1,steps.length)} 步後未達目標：${unmet}`,`還剩：${[remaining,missing,g.enemy.hp>0&&d?.id!=='shelter'?`敵英雄 ${g.enemy.hp} 血`:''].filter(Boolean).join('；')||'須保留指定血量'}`,g.content.r16Retries>0?'再次未達目標；復盤內可分別展開觀察提示、完整解法。':'可直接重試；復盤內另有觀察提示。'];
  }
  function result(g,win){
    const out=document.getElementById('r16Outcome'),d=CardTideContent.get(g.content.id),details=document.getElementById('r16Details');
    details.querySelector('summary').textContent=`復盤：步驟與完整收據（${(g.content.r13Steps||[]).length} 步）`;
    const body=node('div','r17-recap-body');for(const child of [...details.children].slice(1))body.append(child);details.append(body);
    // The upward drawer needs real room inside the sheet. Anchor its disclosure
    // below the board, keeping the footer and every closed-state row stationary.
    document.querySelector('#contentResult .content-sheet footer').before(details);
    if(!win&&hints[d.id]){out.replaceChildren(...feedback(g).map(t=>node('span','r17-feedback-line',t)));}
    else if(win&&CardTideContent.isPuzzle(d.id)){
      out.textContent=out.textContent.replace(/上次 (\d+) 次/,'上次重試 $1 次');
      out.append(node('span','r17-concept',CardTideContent.RECAP[d.id]?.line||d.lesson));
    }
    const next=document.getElementById('contentNext');if(next&&next.textContent.startsWith('下一道')){const i=CardTideContent.PUZZLES.indexOf(d);next.textContent='下一道：'+(i===5?'保4血':CardTideContent.PUZZLES[i+1]?.name||'保4血');}
    const board=document.getElementById('r15FinalBoard');if(board&&!win)board.querySelector('h3').textContent='出錯當下 · 敵我原位';
  }
  function live(g){
    const status=document.getElementById('r16TideResult');
    const cost=document.getElementById('r16MoenCost');if(cost)cost.textContent='再次挑戰：治療耗敵潮 2 格；反攻另傷英雄 2 血。';
    if(document.getElementById('exchangePreview')){status?.remove();return;}
    if(status){
      // The top goal is measured by the existing ResizeObserver. It owns its
      // space; the summary can never be painted under a character or tide meter.
      const r=g.content.r16Round,groups=[['enemy','敵英雄'],['enemy','敵軍'],['player','我軍']];
      status.replaceChildren();
      for(const [side,label]of groups){const a=r.lines.filter(x=>x.side===side&&(label==='敵英雄'?x.uid==='enemy':label==='敵軍'?x.uid!=='enemy':true)&&!x.shield),uids=[...new Set(a.map(x=>x.uid))];
        const words=uids.map(uid=>{const list=a.filter(x=>x.uid===uid);return short(list[0].name).replace(/^敵英雄$/,'')+list.map(x=>`${x.source==='漲潮'?'施潮':x.source==='交換'?'隨從交換':x.source==='直擊'?'直接攻擊':x.source==='回潮反攻餘波'?'反攻餘波':x.source} ${x.from}→${x.to}`).join('／');});
        if(label!=='敵英雄')for(const cause of ['退潮','授盾']){const shields=new Set(r.lines.filter(x=>x.side===side&&x.shield&&(x.source==='退潮'?'退潮':'授盾')===cause).map(x=>x.uid));if(shields.size)words.push((cause==='退潮'?'退潮授盾':'授盾')+' '+shields.size+' 名');}
        status.append(node('span','',(label==='敵英雄'?'本回合':'')+label+'：'+(words.join('；')||'本潮無生命變動')+(label==='敵英雄'&&g.forecast?.linked?'（潮向鎖定）':'')));
      }
      const goal=document.getElementById('contentBarGoal');goal.replaceChildren(status);
      const wolf=g.player.field.find(c=>c.id==='wolf');
      if(g.content.id==='moen'&&g.content.returning&&!CardContentR9.returnCompleted(g)&&!g.enemy.field.length&&wolf&&!wolf.canAttack){goal.append(node('span','r17-next-action',CardContentR9.wolfInstruction(g)));CardContentR9.clear(g);}
    }
  }
  function preview(g,mode){
    document.querySelectorAll('.r17-projection').forEach(e=>e.remove());
    const targets=mode==='ebb'?g.player.field:g.enemy.field;
    for(const c of targets){const card=document.querySelector(`.battlefield [data-uid="${c.uid}"]`);if(!card)continue;
      const b=node('b','r17-projection',mode==='ebb'?'':c.shield?'破盾':'−1');b.dataset.mode=mode;
      b.title=b.getAttribute('aria-label')||`${c.name}：${mode==='ebb'?'將得聖盾':c.shield?'將破聖盾':`${c.health}→${Math.max(0,c.health-1)} 血`}`;b.setAttribute('aria-label',b.title);
      if(mode==='ebb'){const image=node('img');image.src='../../assets/art/r75/icon-shield.webp';image.alt='預告聖盾';b.prepend(image);}card.append(b);
    }
    if(mode==='flood'){const b=node('b','r17-projection r17-hero-preview',`−2 → ${Math.max(0,g.enemy.hp-2)}`);b.dataset.mode=mode;document.getElementById('enemyHp').closest('.hp-badge').append(b);}
    document.querySelectorAll('#forecastRounds button small').forEach(e=>{if(e.textContent.startsWith('已套用'))e.textContent=e.textContent.replace('已套用','預定');});
    if(g.forecast.linked){
      const heading=document.getElementById('forecastTitle');heading.replaceChildren(node('span','','雙潮錨'));
      CardContentR15.chain(g,heading);
      const track=heading.querySelector('.r15-chain-track');
      for(const [old,next]of [['r15-chain-track','r17-mini-track'],['r15-tide-anchor','r17-mini-anchor'],['r15-copper-chain','r17-mini-link'],['r16-chain-label','r17-mini-state']])for(const e of [track,...track.querySelectorAll('*')])if(e.classList.contains(old))e.classList.replace(old,next);
      heading.append(track);
    }
    globalThis.CardContentR18?.preview(g,mode);
  }
  function decision(g){
    const box=document.getElementById('exchangePreview');if(!box||!g.content?.returning||g.content.returnResolved||!g.content.enemyEbbUsed||g.player.field.some(c=>['footman','archer'].includes(c.id)))return;
    const pair=node('div','r17-branches');pair.setAttribute('aria-label','兩路完成預覽，依此練習解法');
    for(const [id,title,hp,tide]of [['triggered','讓治療發生',g.player.hp,0],['prevented','阻止治療',Math.max(0,g.player.hp-2),2]]){const cell=node('div');cell.dataset.branch=id;cell.append(node('strong','',title+'（完成後）'),node('span','',`英雄 ${hp} 血 · 敵潮 ${tide}/6`));pair.append(cell);}
    box.querySelector('.r15-conclusions').after(pair);
  }
  return{feedback,result,live,preview,decision,hints};
});
