/* Read-only R15 presentation. All miniatures derive from the actual final state. */
(function(root,factory){const api=factory();if(root)root.CardContentR15=api;if(typeof module!=='undefined')module.exports=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const sideName=s=>s==='player'?'我方':'敵方';
  function conclusions(g,p,a,t,decision){
    const own=p.units.find(x=>x.uid===a.uid),enemy=p.units.find(x=>x.uid===t.uid);
    const status=u=>sideName(u.side)+u.name+(u.stays?'剩 '+u.after+' 血':'退場');
    if(decision)return [status(enemy)+'；'+status(own),`敵潮 ${g.enemy.tide}→${p.enemyTideAfter}→${decision.nextTide}/6（擊倒＋${p.enemyTideAfter-g.enemy.tide}，下輪＋${decision.nextTide-p.enemyTideAfter}）`,`${decision.heal?'下輪茉恩回復 '+decision.heal+' 血':decision.canHeal?'下輪已滿血，不回復':'下輪不追加治療'}；${decision.counter?'反攻我方'+decision.target+' '+decision.damage+' 傷':'沒有反攻'}${decision.canHeal?'；治療耗敵潮 2 格':decision.counter?'；英雄另受 2 傷':''}`];
    return[status(enemy),status(own),`我方潮 ${p.tideBefore} → ${p.tideAfter}/6${p.tideAfter===6?' · 裂潮就緒':''}`];
  }
  function boardModel(g,definition){
    return ['enemy','player'].map(side=>{
      const slotOf=(c,i)=>/^content-(player|enemy)-\d+$/.test(c.uid)?Number(c.uid.split('-').at(-1)):(c._r80Slot??i);
      const count=Math.max(definition?.[side]?.length||0,...g[side].field.map((c,i)=>slotOf(c,i)+1),1);
      return{side,label:sideName(side),hp:Math.max(0,g[side].hp),slots:Array.from({length:count},(_,i)=>g[side].field.find((c,j)=>slotOf(c,j)===i)||null)};
    });
  }
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  function result(g,win,pool){
    document.getElementById('r15FinalBoard')?.remove();
    const C=globalThis.CardTideContent,d=C.get(g.content.id),sheet=document.querySelector('#contentResult .content-sheet');
    const board=node('section','r15-final-board');board.id='r15FinalBoard';board.setAttribute('aria-label','最終盤面，敵我原位，空位留空');
    board.append(node('h3','','最終盤面 · 敵我原位'));
    for(const row of boardModel(g,d)){
      const lane=node('div','r15-final-lane');lane.dataset.side=row.side;lane.append(node('strong','r15-side-label',row.label+' · 英雄 '+row.hp+' 血'));
      const slots=node('div','r15-final-slots');slots.style.setProperty('--slots',row.slots.length);
      row.slots.forEach((card,i)=>{
        const cell=node('figure','r15-final-unit');cell.dataset.slot=i;cell.dataset.side=row.side;
        if(card){cell.dataset.uid=card.uid;const img=node('img');img.src=pool.find(c=>c.id===card.id)?.image||document.querySelector(`[data-uid="${card.uid}"] .art img`)?.src;img.alt=card.name;const caption=node('figcaption');caption.append(node('strong','',row.label+card.name),node('b','',`攻 ${card.attack} · 血 ${card.health}`));if(card.shield)caption.append(node('small','','聖盾'));cell.append(img,caption);}
        else{cell.dataset.empty='true';cell.append(node('span','','空位'));}
        slots.append(cell);
      });lane.append(slots);board.append(lane);
    }
    document.getElementById('r12ResultReceipt').after(board);
    document.getElementById('contentResultRetry').textContent='再玩一次';
    const button=document.getElementById('r13ViewBoard');if(button)button.textContent='放大最終盤面';
    // Every surviving unit is explicitly accounted for, including the passive spell squire.
    const receipt=document.getElementById('r12ResultReceipt');
    for(const side of ['enemy','player'])for(const card of g[side].field){if(!receipt.textContent.includes(card.name)){const line=node('p','r15-survivor',`${sideName(side)}${card.name}：存活 ${card.health} 血（攻 ${card.attack}）。`);receipt.append(line);}}
    if(C.isPuzzle(g.content.id))for(const side of ['enemy','player'])for(const card of g[side].field){const recap=document.getElementById('contentRecap');if(![...recap.querySelectorAll('img')].some(i=>i.alt===card.name)){const fig=node('figure');fig.dataset.side=side;const img=node('img');img.src=pool.find(x=>x.id===card.id)?.image;img.alt=card.name;const caption=node('figcaption');caption.append(node('strong','',sideName(side)+'・'+card.name),document.createTextNode('最終存活 '+card.health+' 血'));fig.append(img,caption);recap.append(fig);}}
    sheet.dataset.r15='true';
  }
  function chain(g,container){
    const casts=g.content.twinCasts.length,state=g.forecast.reversed?'reversed':casts?'first':'ready';
    container.dataset.chainState=state;container.dataset.castCount=casts;
    const track=node('div','r15-chain-track');track.setAttribute('aria-label',state==='reversed'?'雙潮已反轉':casts?'首潮完成，次潮待補':'雙潮未施放');
    for(let i=0;i<2;i++){const anchor=node('div','r15-tide-anchor');anchor.dataset.done=String(i<casts);const icon=node('img');icon.src=g.forecast.directions[i]==='ebb'?'../../assets/art/r75/icon-shield.webp':'../../assets/art/r79/icon-wave.webp?v=r79-icon';icon.alt='';anchor.append(icon,node('b','',g.forecast.directions[i]==='ebb'?'退潮':'漲潮'),node('small','',i<casts?'已施放':'第 '+(i+1)+' 潮'));track.append(anchor);if(i===0){const link=node('div','r15-copper-chain');link.setAttribute('aria-hidden','true');for(let n=0;n<5;n++)link.append(node('i'));track.append(link);}}
    const label=node('strong','r16-chain-label',casts===2?'雙潮完成':state==='reversed'?'⇄ 反轉已用':state==='first'?'首潮完成':'未施潮');track.prepend(label);
    track.querySelectorAll('.r15-tide-anchor').forEach((e,i)=>e.dataset.mode=g.forecast.directions[i]);
    container.prepend(track);
  }
  return{conclusions,boardModel,result,chain};
});
