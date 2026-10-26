/* Twin anchors: one hand-authored forecast encounter, using the existing combat rules. */
(function(root,factory){const api=factory();if(root)root.CardContentR14=api;if(typeof module!=='undefined')module.exports=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const art='../../assets/art/content-r14/twin-anchor.webp';
  function record(g,result){
    if(g.content?.id==='twinforecast'&&result?.ok){g.content.twinTurnEnds||={};g.content.twinTurnEnds[g.turnCount]={enemyHp:g.enemy.hp,knightHp:g.player.field.find(c=>c.id==='knight')?.health??0};}
    if(g.content?.id!=='twinforecast'||!result?.ok||g.turnCount>2)return;
    const e=result.events?.find(e=>e.side==='player'&&['tidebreak','tideEbb'].includes(e.type));
    if(!e||g.turnCount!==g.content.twinCasts.length+1)return;
    g.content.twinCasts.push({round:g.turnCount,mode:e.type==='tideEbb'?'ebb':'flood',enemyHp:g.enemy.hp,knightHp:g.player.field.find(c=>c.id==='knight')?.health??0});
  }
  function refill(g){
    if(g.content?.id!=='twinforecast'||g.turn!=='player'||g.turnCount!==2||g.content.anchorRefilled||g.content.twinCasts[0]?.round!==1)return 0;
    const gain=6-g.player.tide;g.player.tide=6;g.content.anchorRefilled=true;return gain;
  }
  function decision(Core,g){
    if(g.content?.id!=='moen'||!g.content.returning||g.content.returnResolved||!g.content.enemyEbbUsed||!g.selected)return null;
    const knight=g.enemy.field.find(c=>c.id==='knight');if(!knight)return null;
    const copy=JSON.parse(JSON.stringify(g,(k,v)=>k==='opp'?undefined:v));copy.player.opp=copy.enemy;copy.enemy.opp=copy.player;
    if(!Core.resolveAttack(copy,{attackerSide:'player',attackerUid:g.selected,defenderUid:knight.uid},()=>.5).ok)return null;
    const tide=Math.min(6,copy.enemy.tide+1),heal=tide>=2?Math.min(2,copy.enemy.maxHp-copy.enemy.hp):0;
    const enemy=copy.enemy.field.find(c=>c.id==='knight'),target=copy.player.field.find(c=>(c.keywords||[]).includes('taunt'))||copy.player.field[0];
    const hp=target?.health??copy.player.hp,damage=enemy?(target?.shield?0:enemy.attack):0;
    return{exchangeTide:copy.enemy.tide,nextTide:tide,canHeal:tide>=2,heal,damage,target:target?.name||'英雄',remaining:Math.max(0,hp-damage),counter:!!enemy};
  }
  function render(g){
    document.body.dataset.twin=String(g.content?.id==='twinforecast');
    document.getElementById('twinStatus')?.remove();
    if(g.content?.id!=='twinforecast'||g.over)return;
    const img=document.getElementById('contentAnchor');if(img){img.src=art;img.alt='銅鏈相連的漲潮錨與護航錨';}
    const e=document.createElement('aside');e.id='twinStatus';
    const casts=g.content.twinCasts.length;
    const label=m=>m==='ebb'?'退潮':'漲潮';
    const image=document.createElement('img');image.src=art;image.alt='兩錨一鏈的雙潮錨插畫';e.append(image);
    const status=document.createElement('span');status.textContent=`雙潮 ${casts}/2・${g.forecast.reversed?'反轉已用':'可反轉一次'}。`+(casts===2?'雙潮完成；第3回合仍可收尾。':g.content.anchorRefilled?'補潮已用；本回合施次潮。':casts===1?'首潮完成；下回合補潮一次。':'前兩回合各施一潮；第3回合可收尾。');e.append(status);CardContentR15.chain(g,e);
    document.querySelector('.r75-tide-channel')?.append(e);
  }
  function result(g){
    if(g.content?.id!=='twinforecast')return;
    const e=document.getElementById('r12ResultReceipt');e.replaceChildren();
    const title=document.createElement('h3');title.textContent='兩潮實際航跡';e.append(title);
    for(const c of g.content.twinCasts){const p=document.createElement('p');p.textContent=`第 ${c.round} 潮・${c.mode==='ebb'?'退潮授盾':'漲潮命中'}（施潮當下）：敵英雄 ${Math.max(0,c.enemyHp)} 血；我方騎士 ${c.knightHp} 血。`;e.append(p);const end=g.content.twinTurnEnds?.[c.round];if(end){const line=document.createElement('p');line.textContent=`第 ${c.round} 回合操作後：敵英雄 ${Math.max(0,end.enemyHp)} 血；我方騎士 ${end.knightHp} 血。`;e.append(line);}}
    const p=document.createElement('p'),knight=g.player.field.find(c=>c.id==='knight');p.textContent=`最終：敵英雄 ${Math.max(0,g.enemy.hp)} 血；騎士${knight?'留場 '+knight.health+' 血':'退場'}；第 ${g.turnCount} 回合。`;e.append(p);
    const image=document.querySelector('#contentResult .content-result-art');image.src=art;image.alt='雙潮錨，兩種潮向以銅鏈相連';image.hidden=false;
  }
  return{art,record,refill,decision,render,result};
});
