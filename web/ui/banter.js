'use strict'
// 對手台詞。這一層只讀對局狀態：不改規則、不動對局亂數、不存檔，也不讓玩家等。
const Banter=(()=>{
 const SHOW=2600,PAUSE=350,IDLE=25000,LOW=.3
 const heard=new WeakMap(),next={}
 let current=null,clear=0,idle=0
 const on=()=>option.banter!==false
 // 試航在教操作，不插話。
 const speaks=s=>!!s&&s.mode!=='trial'&&on()
 const memory=s=>{if(!heard.has(s))heard.set(s,{opened:false,low:false,idleTurn:0,idles:0});return heard.get(s)}
 const words=(id,line)=>t(id+'_'+line)
 const speech=(id,line,cls='')=>'<div class="speech '+cls+'">'+esc(words(id,line))+'</div>'
 // 泡泡住在對手列下方的專屬空行，那一行沒有牌也沒有按鈕。
 function slot(s){
  if(!speaks(s))return ''
  const now=current&&current.owner===duel?current:null
  return '<div class="say" aria-live="polite"'+(now?' style="--tail:'+now.tail+'px">'+speech(duel.enemyId,now.line):'>')+'</div>'
 }
 function silence(){
  clearTimeout(clear);current=null
  const box=game.querySelector('.say');if(box)box.innerHTML=''
 }
 function say(s,line){
  const box=game.querySelector('.say')
  if(view!=='duel'||duel!==s||!box||!box.offsetWidth)return false
  clearTimeout(clear);current={owner:s,line,tail:24}
  box.innerHTML=speech(s.enemyId,line,'fresh')
  // 尾巴對準頭像；橫向手機沒有頭像，就對準名字。
  const who=[...game.querySelectorAll('.heroEnemy .art,.heroEnemy')].find(e=>e.offsetWidth)?.getBoundingClientRect(),b=box.firstChild.getBoundingClientRect()
  if(who)current.tail=Math.round(Math.max(12,Math.min(b.width-22,who.left+who.width/2-b.left-5)))
  box.style.setProperty('--tail',current.tail+'px')
  clear=setTimeout(silence,SHOW)
  return true
 }
 // 每次畫對戰畫面都會經過這裡。新開的一場才有開場白，接續的對局不重講。
 function enter(s){
  arm()
  if(!speaks(s)||s.over)return
  const m=memory(s)
  if(m.opened)return
  m.opened=true
  if(s.turnCount>1||s.history.length)return
  next[s.enemyId]=(next[s.enemyId]??Math.floor(Date.now()/1000)%3)%3+1
  const line='open'+next[s.enemyId]
  setTimeout(()=>say(s,line),PAUSE)
 }
 // 對手剩三成血以下時講一次。
 function watch(s){
  if(!speaks(s)||s.over||s.enemy.hp>Math.ceil(s.enemy.maxHp*LOW))return
  const m=memory(duel);if(m.low)return
  m.low=say(duel,'low')
 }
 // 玩家 25 秒沒動作才催，一回合最多一次、一場最多兩次。正在看說明時不催。
 function nudge(){
  const s=duel
  if(view!=='duel'||!speaks(s)||s.over)return
  if(busy||sheet.open||document.hidden)return arm()
  const m=memory(s)
  if(m.idleTurn===s.turnCount||m.idles>=2)return
  if(say(s,'idle')){m.idleTurn=s.turnCount;m.idles++}
 }
 function arm(){clearTimeout(idle);idle=setTimeout(nudge,IDLE)}
 for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{if(view==='duel')arm()})
 // 結算頁的一句話，留在頁面上慢慢看。用這場的數字挑句子，重新整理也不會換。
 function quote(id,won,n,cls=''){
  if(!on())return ''
  const face=cls==='under'?'':art(G.byId[B.opponents[id].hero])
  return '<div class="quote '+cls+'">'+face+speech(id,(won?'fall':'beat')+(1+Math.abs(n)%2))+'</div>'
 }
 return {on,speaks,slot,enter,watch,quote}
})()
