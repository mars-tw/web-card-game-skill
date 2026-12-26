/* 逐格姿勢播放。
 * 每個可上場角色有一張五格圖集，每格都是另外繪製的姿勢；播放器只換格，不對單張圖做位移、旋轉或縮放。
 * 傷害由 impact 回呼結算，整次攻擊只會呼叫一次：正常在命中格，圖檔缺漏或中途出錯時在收尾補上。 */
(function(root,factory){
  const node=typeof module!=='undefined'&&module.exports;
  const api=factory(node?require('./cards.js'):root);
  if(node)module.exports=api;else root.CardPosePlayer=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Cards){
  'use strict';
  const PHASES=['anticipation','impact','recovery','hurt','death'];
  const FORMS=['skeleton','reborn','attendant','sheep']; // 對局中才會出現的衍生隨從與變形
  const ids=Object.freeze([...Cards.CARD_POOL.filter(c=>c.type==='minion').map(c=>c.id),...FORMS]);
  const known=new Set(ids);
  // 毫秒。低動態模式只留靜止的命中畫面，停久一點讓攻守雙方看得清楚。
  const TEMPO=Object.freeze({
    normal:{anticipation:150,impact:210,recovery:120,death:240},
    fast:{anticipation:0,impact:110,recovery:0,death:60},
    still:{anticipation:0,impact:460,recovery:0,death:260},
  });
  function key(card){
    if(!card)return null;
    const id=card.form==='sheep'?'sheep':card.id==='token'?card.form:card.id;
    return known.has(id)?id:null;
  }
  const src=id=>'assets/poses/'+id+'.webp';
  const column=phase=>PHASES.indexOf(phase);
  const tempo=option=>option?.fast?TEMPO.fast:option?.motion?TEMPO.still:TEMPO.normal;
  // show(phase) 畫出攻擊者的某一格；impact() 結算一次；wait(ms) 等待。
  async function attack({show,impact,wait,time}){
    let done=false;
    const strike=()=>{if(done)return false;done=true;impact();return true};
    try{
      if(time.anticipation){show('anticipation');await wait(time.anticipation)}
      show('impact');strike();await wait(time.impact);
      if(time.recovery){show('recovery');await wait(time.recovery)}
    }finally{strike()}
    return done;
  }
  return Object.freeze({PHASES,FORMS,ids,TEMPO,key,src,column,tempo,attack});
});
