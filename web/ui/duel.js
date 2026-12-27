'use strict'
const fieldNames=['white-tide-citadel','thunderwild-pass','astral-conclave','frostfang-pass','longnight-necropolis','tidebreak-confluence']
const cardIn=(s,uid)=>[...s.player.field,...s.enemy.field,...s.player.hand].find(c=>c.uid===uid)
const labelFor=a=>t(a.mode||a.type)
// 手牌的說明和手牌上印的費用要一樣，提燈或法術減費時都算進去。
const infoIn=(s,c)=>info(c,s.player.hand.includes(c)?B.cost(s,c):c.cost)
const practiceOnly=s=>s.mode!=='adventure'&&s.mode!=='trial'&&!match?.stageId
const ranked=s=>!['adventure','trial'].includes(s.mode)&&!!match?.stageId
function trial(){
 duel=B.create({mode:'trial',stage:1,seed:17})
 go('duel')
 pop(t('trial'),'<p>'+t('trialDesc')+'</p>',byKey('skip',home)+byKey('next',hide,'gold'))
}
function pauseDuel(){
 const s=duel
 pop(t(s.mode),'<p>'+t(s.puzzle==='trial'?'trialDesc':s.puzzle||s.style+'Desc')+'</p>'+line(t('tide'),s.player.tide+'/6')+'<p>'+t('floodDesc')+'</p><p>'+t('ebbDesc')+'</p>',
 byKey('next',hide,'gold')+byKey(s.mode==='trial'?'home':'leave',home))
}
function meter(v){return '<div class="meter" aria-label="'+t('tide')+' '+v+'/6">'+[1,2,3,4,5,6].map(i=>'<i class="'+(i<=v?'lit':'')+'"></i>').join('')+'</div>'}
function inspectAction(a){
 const s=duel
 const c=cardIn(s,a.uid),d=cardIn(s,a.target)
 let subtitle=a.mode?t(a.mode+'Desc'):d?'<b>→ '+esc(nameOf(d))+'</b>':a.target==='hero'?'→ '+t(s.enemyId):''
 let preview=''
 if(a.type!=='end'&&a.type!=='mulligan'&&!ranked(s)){
 const f=B.preview(s,a)?.state
 if(f)preview='<div class="split"><span>'+t('me')+' '+hearts(s.player.hp+' → '+f.player.hp)+'</span><span>'+t('enemy')+' '+hearts(s.enemy.hp+' → '+f.enemy.hp)+'</span></div>'+line(t('tide'),s.player.tide+' → '+f.player.tide)
 }
 pop(labelFor(a),(c?infoIn(s,c):'')+'<p>'+subtitle+'</p>'+preview,byKey('cancel',()=>{chosen=null;render()})+byKey('ok',()=>takeTurn(a),'gold'))
}
function selectUnit(c){
 const moves=B.actions(duel)
 const a=chosen&&moves.find(a=>a.uid===chosen&&a.target===c.uid)
 if(a)return inspectAction(a)
 const possible=moves.filter(a=>a.uid===c.uid)
 if(!possible.length)return pop(t('more'),infoIn(duel,c),byKey('close',hide))
 if(!possible[0].target)return inspectAction(possible[0])
 if(chosen===c.uid&&possible.some(a=>!a.target))return inspectAction(possible.find(a=>!a.target))
 chosen=chosen===c.uid?null:c.uid;render()
}
const Pose=CardPosePlayer,poseCache=new Map()
const seat=uid=>uid?game.querySelector('[data-unit="'+CSS.escape(String(uid))+'"]'):null
// 先解碼場上、手牌與對手的圖集，出手時才不會先閃一格空白。
function warmPoses(s){
 for(const id of [...s.player.field,...s.enemy.field,...s.player.hand].map(Pose.key).concat(B.opponents[s.enemyId].hero))if(id&&!poseCache.has(id)){
  const image=new Image();image.src=Pose.src(id);poseCache.set(id,image);image.decode().catch(()=>{})
 }
}
function showPose(uid,phase){
 const el=seat(uid),id=el?.dataset.pose
 if(!id)return
 if(uid==='enemy'){Rival.react(phase==='death'||phase==='hurt'?'hurt':'angry');if(phase!=='death')return}
 let figure=el.querySelector('.pose')
 if(!figure){figure=document.createElement('i');figure.className='pose';figure.style.backgroundImage='url("'+Pose.src(id)+'")';el.append(figure)}
 figure.dataset.phase=phase
 // 沒有橫向捲動的隊列才放開裁切，讓武器與翅膀伸出框外。
 const line=el.closest('.ranks');if(line&&line.scrollWidth<=line.clientWidth+1)line.style.overflow='visible'
 figure.style.backgroundPosition=Pose.column(phase)*25+'% 0'
 el.classList.add('posing')
}
function clearPose(uid){
 const el=seat(uid);if(!el)return
 el.querySelector('.pose')?.remove();el.classList.remove('posing')
}
// 命中當下一次把整個動作的結果畫上去：受擊姿勢、傷害數字、破盾與剩餘生命。
function land(f,atk){
 score.land(f)
 const totals=new Map()
 for(const e of f.events){
  const who=e.uid||e.defenderSide||e.side
  if(e.type==='shieldBreak')totals.set(who,{...totals.get(who),block:true})
  if(['damage','heroDamage','heroHeal'].includes(e.type)&&e.amount){
   const x=totals.get(who)||{}
   if(e.type==='heroHeal')x.heal=(x.heal||0)+e.amount;else x.hit=(x.hit||0)+e.amount
   totals.set(who,x)
  }
 }
 for(const [who,x] of totals){
  const target=seat(who);if(!target)continue
  TideFX.burst(who,!x.hit&&!!x.heal)
  if((x.hit||x.block)&&who!==atk)showPose(who,'hurt')
  target.classList.add('hit')
  const mark=document.createElement('b')
  mark.className='impact'
  mark.innerHTML=[x.hit?'−'+x.hit:'',x.block?glyph('ward-break'):'',x.heal?'+'+x.heal:''].filter(Boolean).join(' ')
  target.append(mark)
  const left=cardIn(f.state,who),label=target.querySelector('.hp')
  if(label&&left)label.textContent=left.health
  const life=target.querySelector('.vital')
  if((who==='enemy'||who==='player')&&life)life.innerHTML=hearts(f.state[who].hp+'/'+f.state[who].maxHp)
 }
 game.dataset.landed=String(Number(game.dataset.landed||0)+1)
}
async function animateTurn(frames){
 const time=Pose.tempo(option)
 let previous
 for(const f of frames){
  const a=f.action,atk=a.type==='attack'?a.uid:f.side==='enemy'&&a.type!=='end'?'enemy':null
  const to=a.target==='hero'?(f.side==='player'?'enemy':'player'):a.target
  // spellCast 不保留牌名。上一幀手牌可以還原對手剛打出的法術。
  const played=a.type==='play'&&(previous?.[f.side].hand.find(c=>c.uid===a.uid)||G.byId[seat(a.uid)?.dataset.card])
  previous=f.state
  if(f.side==='enemy'&&played)notice(t('enemy')+' · '+nameOf(played))
  if(a.type==='tide')game.classList.add('surge')
  score.action(f,played,atk||to?time.anticipation:0)
  if(f.side==='enemy'&&a.type!=='end')Rival.react('angry')
  TideFX.cast(f,played)
  // 攻守標記不靠動態，低動態模式也看得出誰打誰。
  if(atk)seat(atk)?.classList.add('striker')
  if(to)seat(to)?.classList.add('struck')
  if(a.type==='end'){land(f,null);await wait(option.fast?24:90)}
  else{
   if(to)TideFX.strike(atk||a.uid,to,time.anticipation||time.impact/2)
   await Pose.attack({show:phase=>atk&&showPose(atk,phase),impact:()=>land(f,atk),wait,time:atk?time:{...time,anticipation:to?time.anticipation:0,recovery:0}})
  }
  const deaths=f.events.filter(e=>e.type==='dying').map(e=>e.uid).filter(seat)
  if(deaths.length||f.state.over&&f.state.enemy.hp<=0){
   deaths.forEach(uid=>showPose(uid,'death'))
   if(f.state.over&&f.state.enemy.hp<=0)showPose('enemy','death')
   await wait(time.death)
  }
  actions=[];game.innerHTML=battlefield(f.state);game.classList.remove('surge');Banter.watch(f.state)
  const hold=TideFX.arrive(f)
  if(hold)await wait(hold)
 }
}
async function takeTurn(a){
 const s=duel
 hide();chosen=null
 const res=B.step(s,a,true)
 if(!res.ok)throw Error('BAD_MOVE')
 if(s===p.carry?.battle)commit()
 else if(s.mode==='adventure'){p.updated=Date.now();commit()}
 else if(s.mode!=='trial')saveMatch()
 await animateTurn(res.frames)
 if(!s.over)return render()
 score.cue(s.win?'win':'lose')
 if(s===p.carry?.battle)return endCarry()
 if(s.mode==='adventure'){
  G.settle(p);commit()
  if(s.win&&s.stars)score.cue('quest')
  if(p.run.phase==='defeat'&&p.run.retryUsed&&N.available()){
   try{await C.guest();walletUpdate(await C.wallet());adFailed=false;commit()}catch{adFailed=true}
  }
  return journey()
 }
 if(s.mode==='trial'){
  if(s.win){p.trial=true;commit()}
  pop(t(s.win?'win':'lose'),'<p>'+t('trialDesc')+'</p>',byKey('home',home)+byKey(s.win?'sail':'retry',s.win?()=>p.run?journey():course():trial,'gold'),home)
  return
 }
 return finishMatch()
}
function battlefield(s){
 warmPoses(s)
 const legal=s.over?[]:B.actions(s),targets=chosen?legal.filter(a=>a.uid===chosen):[]
 const playable=uid=>legal.some(a=>a.uid===uid)
 const target=x=>targets.find(a=>a.target===x)
 const uidAttr=c=>'data-unit="'+esc(c.uid)+'" data-card="'+esc(c.id)+'" '+(Pose.key(c)?'data-pose="'+Pose.key(c)+'" ':'')+'aria-label="'+esc([nameOf(c),c.type==='minion'?t('attack')+' '+c.attack+' '+t('life')+' '+c.health:'',guards(c)?TideCards.keyword('taunt',p.language):'',c.shield?TideCards.keyword('divineshield',p.language):''].filter(Boolean).join(' · '))+'"'
 // 嘲諷是整圈石盾外框，聖盾是罩住全身的泡泡，角落再各放一個小圖示。
 const guards=c=>(c.keywords||[]).includes('taunt')
 const unit=c=>btn(art(c)+stats(c)+(guards(c)?'<i class="wall"></i>':'')+(c.shield?'<i class="bubble"></i>':'')+(guards(c)?'<i class="sign guard"></i>':'')+(c.shield?'<i class="sign ward"></i>':''),
 ()=>selectUnit(c),'unit '+(guards(c)?'guards ':'')+(target(c.uid)?'aim':chosen===c.uid?'select':playable(c.uid)?'ready':''),false,uidAttr(c))
 const hand=s.player.hand.map(c=>btn(face(c,'','',B.cost(s,c)),()=>selectUnit(c),'bare '+(chosen===c.uid?'select':playable(c.uid)?'ready':''),false,uidAttr(c))).join('')
 const enemyCard=G.byId[B.opponents[s.enemyId].hero]
 const faceEnemy=btn(Rival.portrait(enemyCard.id,Rival.mood(s))+'<div><b>'+t(s.enemyId)+'</b><strong class="vital">'+hearts(s.enemy.hp+'/'+s.enemy.maxHp)+'</strong></div>',()=>target('hero')?inspectAction(target('hero')):pop(t(s.enemyId),'<p>'+t('tip_'+s.enemyId)+'</p>',byKey('close',hide)),'heroEnemy '+(target('hero')?'aim':''),false,'data-unit="enemy" data-card="'+enemyCard.id+'" data-pose="'+enemyCard.id+'"')
 const tide=mode=>byKey(mode,()=>inspectAction({type:'tide',mode}),'power',!legal.some(a=>a.mode===mode))
 const title=s.puzzle?t(s.puzzle==='trial'?'trialDesc':s.puzzle):t(s.style)+' · '+t(s.style+'Desc')
 const current=chosen?cardIn(s,chosen):null
 const center=chosen?btn(esc(nameOf(current))+' · '+t('target')+(targets.some(a=>!a.target)?' / '+t('self'):'')+'　×',()=>{chosen=null;render()},'aimText'):
 btn(title,()=>pop(t('tide'),'<p>'+title+'</p><p>'+t('floodDesc')+'</p><p>'+t('ebbDesc')+'</p>'), 'brief')
 const h=ranked(s)?'':byKey('hint',()=>{const a=B.hint(s);if(a)inspectAction(a)},'hint')
 const redraw=legal.some(a=>a.type==='mulligan')?byKey('mulligan',()=>inspectAction({type:'mulligan'})):''
 const status=s.mode==='trial'?t('trial'):t('step',s.stage)+(ranked(s)?' · '+t('ranked'):practiceOnly(s)?' · '+t('practice'):'')
 game.style.setProperty('--field','url("'+new URL('assets/battlefields/'+fieldNames[Object.keys(B.opponents).indexOf(s.enemyId)]+'-high.webp',document.baseURI).href+'")')
 return '<div class="arena'+(Banter.speaks(s)?' talk':'')+'"><div class="adversary">'+btn(icon('settings'),pauseDuel,'nav',false,'aria-label="'+t('settings')+'"')+faceEnemy+'<div class="opbars">'+meter(s.enemy.tide)+'<small>'+crystals(s.enemy.mana+'/'+s.enemy.manaMax)+'　'+t('hand')+' '+s.enemy.hand.length+'</small></div></div>'+Banter.slot(s)+
 '<div class="ranks enemyline">'+s.enemy.field.map(unit).join('')+'</div>'+center+
 '<div class="ranks allyline">'+s.player.field.map(unit).join('')+'</div>'+
 '<div class="resources"><div data-unit="player"><b class="vital">'+hearts(s.player.hp+'/'+s.player.maxHp)+'</b><strong>'+crystals(s.player.mana+'/'+s.player.manaMax)+'</strong></div>'+
 '<div>'+meter(s.player.tide)+'<small>'+t('tide')+' '+s.player.tide+'/6</small></div>'+tide('flood')+tide('ebb')+'</div>'+
 '<div class="hand">'+hand+'</div><div class="orders"><small>'+status+'<br>'+t('turn')+' '+s.turnCount+'</small>'+redraw+h+byKey('end',()=>takeTurn({type:'end'}),'gold',s.over)+'</div></div>'+
 '<aside class="intel"><h2>'+t(s.mode)+'</h2><p>'+title+'</p><p>'+t('flood')+' · '+t('floodDesc')+'</p><p>'+t('ebb')+' · '+t('ebbDesc')+'</p>'+(current?infoIn(s,current):'<p>'+t('act')+'</p>')+'</aside>'
}
views.duel=()=>{Banter.enter(duel);return battlefield(duel)}
// A drag never commits a move. A valid drop opens the same cancellable preview as a tap.
let drag=null
game.addEventListener('pointerdown',e=>{
 const b=e.target.closest('[data-unit]')
 if(b&&!busy&&view==='duel'&&B.actions(duel).some(a=>a.uid===b.dataset.unit))drag={uid:b.dataset.unit,x:e.clientX,y:e.clientY}
})
game.addEventListener('pointercancel',()=>{drag=null})
document.addEventListener('pointerup',e=>{
 const d=drag;drag=null
 if(!d||busy||view!=='duel'||Math.hypot(d.x-e.clientX,d.y-e.clientY)<25)return
 const drop=document.elementFromPoint(e.clientX,e.clientY)
 const id=drop?.closest('[data-unit]')?.dataset.unit
 const a=B.actions(duel).find(a=>a.uid===d.uid&&(a.target?a.target===(id==='enemy'?'hero':id):!!drop?.closest('.allyline')))
 if(a)inspectAction(a)
 else score.cue('card_return')
})
