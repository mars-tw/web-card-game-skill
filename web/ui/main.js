'use strict'
const G=TideProgress,B=TideBattle,C=TideCloud,N=TideNative,game=document.querySelector('#game'),sheet=document.querySelector('#sheet')
const locales=['zh-Hant','zh-Hans','en','ja','ko'], langs=['繁體中文','简体中文','English','日本語','한국어']
function readOptions(){
 try{const saved=JSON.parse(localStorage.getItem('tide-options')||'{}');return saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{}}catch{return {}}
}
let p=G.fresh(),view='home',busy=false,fatal=false,unsaved=false,temp={},actions=[],modal=null,noticeTimer,option=readOptions()
let wallet=null,duel=null,chosen=null,match=null,rankMode='fair',standings=null,adFailed=false
const esc=x=>String(x??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
const t=(key,...args)=>(TideLocale[key]?.[Math.max(0,locales.indexOf(p.language))]||key).replace(/\{(\d+)\}/g,(_,i)=>args[i])
const nameOf=c=>TideCards.name(c,p.language)
const descOf=c=>TideCards.desc(c,p.language)
const icon=n=>'<img class="icon" decoding="sync" src="assets/decor/icon-'+n+'.webp" alt="">'
// 對戰與卡牌共用的小圖示。每個圖示輪廓不同，不靠顏色也分得出來。
const glyph=(n,alt='')=>'<img class="glyph" decoding="sync" src="assets/ui/mark-'+n+'.webp" alt="'+alt+'">'
const hearts=n=>glyph('life',t('life'))+n
const crystals=n=>glyph('mana',t('mana'))+n
// 先把等一下會用到的圖載好，換頁時才不會先閃一塊空白。
const warmed=new Map()
const warm=(...files)=>files.forEach(f=>{if(!warmed.has(f)){const i=new Image();i.src='assets/'+f;warmed.set(f,i)}})
warm(...['life','mana','guard','ward','ward-break','tide','tide-off'].map(n=>'ui/mark-'+n+'.webp'),...['plate-attack','plate-cost','guard-frame','ward-shell'].map(n=>'ui/'+n+'.webp'))
window.addEventListener('load',()=>setTimeout(()=>warm('voyage/waters.png','decor/victory.webp','decor/defeat.webp','decor/harbor.webp','ui/pack.webp','ui/back.webp','ui/mark-star.webp','ui/mark-star-off.webp',...['battle','cards','coin','compass','lantern','settings','shield','voyage','wave'].map(n=>'decor/icon-'+n+'.webp')),400))
const coins=(n=p.coins)=>'<b class="currency">'+icon('coin')+n+'</b>'
const tokens=(n=p.tokens)=>'<b class="currency azure">'+icon('wave')+n+'</b>'
const wait=n=>new Promise(r=>setTimeout(r,n))
const btn=(label,fn,cls='',disabled=false,attrs='')=>'<button type="button" data-do="'+(actions.push(fn)-1)+'" class="'+cls+'" '+(disabled?'disabled ':'')+attrs+'>'+label+'</button>'
const byKey=(key,fn,cls='',disabled=false)=>btn(t(key),fn,cls,disabled,'data-key="'+key+'"')
const row=(...a)=>'<div class="row">'+a.join('')+'</div>'
const line=(k,x='')=>'<div class="split"><span>'+k+'</span><strong>'+x+'</strong></div>'
const tile=(i,cls='scene')=>'<div class="'+cls+'" style="background-image:url(assets/voyage/waters.png);background-size:200% 200%;background-position:'+(i%2*100)+'% '+(Math.floor(i/2)*100)+'%"></div>'
const nav=(key,fn=home,tail='')=>'<header>'+btn('‹',fn,'nav',false,'aria-label="'+t('back')+'"')+'<h1>'+t(key)+'</h1><aside>'+(tail||coins())+'</aside></header>'
const page=(key,body,foot='',fn=home,tail='')=>nav(key,fn,tail)+'<section class="flow">'+body+'</section>'+(foot?'<footer>'+foot+'</footer>':'')
const stats=c=>c.type==='minion'?'<span class="pow">'+c.attack+'</span><span class="hp">'+c.health+'</span>':''
function honour(n,cls='honour'){
 return '<span class="'+cls+'" style="background-image:url(assets/voyage/honours.png);background-size:300% 200%;background-position:'+n%3*50+'% '+Math.floor(n/3)*100+'%"></span>'
}
const wears=k=>p.equipped.rank&&p.awards.some(a=>a.kind===k)
function art(c,cls='',special=false){
 if(c.form==='sheep')return honour(0,'art '+cls)
 if(c.id==='token')return '<span class="art '+cls+'" style="background-image:url(assets/cards/token-'+(['skeleton','reborn','attendant'].includes(c.form)?c.form:'skeleton')+'.webp)"></span>'
 const index=G.faces.indexOf(c.id)
 const style=index>=0&&(p.equipped.art||special)?'url(assets/voyage/prism.png);background-size:300% 200%;background-position:'+index%3*50+'% '+Math.floor(index/3)*100+'%':'url(assets/cards/'+(G.byId[c.id]?c.id:'footman')+'.webp)'
 return '<span class="art '+cls+'" style="background-image:'+style+'"></span>'
}
function face(c,qty='',cls='',mana=c.cost){
 return '<div class="card '+c.rarity+' '+cls+'">'+art(c)+'<span class="cost">'+mana+'</span>'+(qty?'<em>'+qty+'</em>':'')+'<strong>'+esc(nameOf(c))+'</strong>'+stats(c)+'</div>'
}
function info(c,mana){
 const sign={taunt:'guard',divineshield:'ward'}
 const terms=(c.keywords||[]).map(k=>(sign[k]?glyph(sign[k]):'')+esc(TideCards.keyword(k,p.language))).join(' · ')
 return '<div class="detail">'+face(c,'','',mana)+'<div><small>'+t(c.rarity)+' · '+t(c.type)+(c.faction==='beacon'?' · '+t('beacon'):'')+'</small><h2>'+esc(nameOf(c))+'</h2><strong>'+terms+'</strong><p>'+esc(descOf(c))+'</p></div></div>'
}
const cardBtn=(c,fn,n='',cls='',dis=false)=>btn(face(c,n),fn,'bare '+cls,dis,'data-card="'+c.id+'"')
const list=(arr,f)=>'<div class="grid">'+arr.map(f).join('')+'</div>'
function notice(message){const o=document.querySelector('#message');o.textContent=message;o.className='show';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>o.className='',3100)}
function pop(title,body='',controls='',onclose=null){
 if(!modal)modal={start:actions.length,onclose}
 else modal.onclose=onclose
 sheet.innerHTML='<div class="split"><h2 id="heading">'+title+'</h2>'+btn('×',dismiss,'nav',false,'aria-label="'+t('close')+'"')+'</div>'+body+'<div class="row">'+controls+'</div>'
 if(!sheet.open)sheet.showModal();sheet.scrollTop=0
 changed()
}
function hide(){if(sheet.open)changed();sheet.close();sheet.innerHTML='';modal=null}
function dismiss(){const cb=modal?.onclose;hide();if(cb)cb()}
function ask(title,body,fn,key='ok'){pop(title,'<p>'+body+'</p>',byKey('cancel',dismiss)+byKey(key,()=>{hide();return fn()},'gold'))}
// 存得進去才回 true。存不進去先記著，這一步演完再請玩家清空間，進度還在記憶體裡。
function keep(key,value){try{localStorage.setItem(key,value);return true}catch{unsaved=true;return false}}
function commit(){
 if(fatal)throw Error('INVALID_SAVE')
 // 離線版沒有伺服器會來核對通關紀錄，一直留著只會讓存檔越玩越大，還害用過的核心卡不能分解。
 if(!C.sync)p.proofs=[]
 if(rescued!==null){if(replaceBroken(JSON.stringify(p)))rescued=null;else unsaved=true;return}
 try{G.save(p)}catch(e){if(e.code!=='STORAGE'||C.sync)throw e;unsaved=true}
}
let before=null
function storageFull(){
 const again=!!sheet.querySelector('[data-key=saveAgain]')
 if(!again)before=sheet.open?{html:sheet.innerHTML,onclose:modal.onclose}:null
 const back=()=>{if(!before)return;sheet.innerHTML=before.html;modal={start:actions.length,onclose:before.onclose};sheet.showModal()}
 unsaved=false
 pop(t('full'),'<p>'+t('fullHelp')+'</p>'+(again?'<p>'+t('fullStill')+'</p>':''),byKey('saveAgain',()=>{
  commit();saveMatch();saveOpt()
  if(!unsaved){hide();back();notice(t('saved'))}
 },'gold'),back)
}
function go(to){
 // Notices belong to the screen that earned them. Do not cover a fresh hand or collection.
 if(view!==to){
  clearTimeout(noticeTimer)
  const message=document.querySelector('#message')
  message.classList.remove('show')
  message.textContent=''
 }
 view=to;chosen=null;render()
}
let resumedOnline=false
function home(){
 duel=null;temp={};adFailed=false;go('home')
 if(resumedOnline){resumedOnline=false;setTimeout(reconnect,20)}
}
function reconnect(){}
function render(keep=false){
 const old=keep?game.querySelector('.flow')?.scrollTop||0:0
 hide();actions=[];document.documentElement.lang=p.language;document.title=t('title')
 document.body.className=(option.motion?'reduce ':'')+(p.equipped.back?'moon ':'')+(wears('frame')?'laurel ':'')+(wears('back')?'dragon ':'')
 game.className=view
 if(view!=='duel')game.style.removeProperty('--field')
 score.screen(view,p,duel,match)
 if(view==='duel')BattleRows.paint(views.duel())
 else game.innerHTML=views[view]()
 if(old&&game.querySelector('.flow'))game.querySelector('.flow').scrollTop=old
 // 同一頁的小更新（開關、挑牌）不算換頁，連續點照樣有效。
 if(!keep)changed()
}
function front(){
 const tab=(key,img,fn)=>btn(icon(img)+'<span>'+t(key)+'</span>',fn,'tab',false,'data-key="'+key+'"')
 return '<div class="sky"></div><div class="topbar">'+btn((wears('portrait')?honour(3):wears('badge')?honour(5):icon('compass'))+esc(C.current().name||t('guest')),()=>go('account'),'profile')+'<div class="purse">'+coins()+tokens()+'</div>'+btn(icon('settings'),()=>go('settings'),'gear',false,'data-key="settings" aria-label="'+t('settings')+'"')+'</div>'+
 '<div class="brand"><h1>'+t('title')+'</h1><div>T I D E R E N D</div></div>'+
 harborCalls()+'<nav>'+tab('cards','cards',collection)+tab('pack','lantern',()=>go('pack'))+tab('rank','battle',()=>go('rank'))+tab('shop','coin',shop)+'</nav>'
}
// 存檔讀不出來時的出口。原檔搬到一旁留著，不會被新的進度蓋掉。
let brokenSave='',rescued=null
// 先把原檔另外留一份，再用新進度蓋過去。空間放不下兩份時先蓋再留，還是留不成就把原檔放回去。
// 沒存成的話原檔原地不動，重開會再回到復原頁，不會變成一份空的新進度。
function replaceBroken(text){
 const put=(key,value)=>{try{localStorage.setItem(key,value);return localStorage.getItem(key)===value}catch{return false}}
 if(!rescued||put('tide.broken',rescued))return put(G.LOCAL,text)
 if(!put(G.LOCAL,text))return false
 if(put('tide.broken',rescued))return true
 put(G.LOCAL,rescued);return false
}
function adopt(save){
 rescued=localStorage.getItem(G.LOCAL)||''
 fatal=false;p=save;if(!C.sync)G.beaconGift(p);commit();home();offerCarry()
}
function lastBackup(){
 try{const save=G.checked(JSON.parse(localStorage.getItem('tide.backup')));return save}catch{return null}
}
function rescue(){
 const save=lastBackup()
 return '<header><span></span><h1>'+t('title')+'</h1><span></span></header><section class="flow"><h2>'+t('corrupt')+'</h2><p>'+t('brokenHelp')+'</p>'+
 btn(t('brokenCopy'),()=>{
  pop(t('brokenCopy'),'<textarea class="saveText" readonly aria-label="'+t('brokenCopy')+'"></textarea>',byKey('close',hide,'gold'))
  const box=sheet.querySelector('textarea');box.value=brokenSave;box.focus();box.select()
 },'wide',!brokenSave,'data-key="brokenCopy"')+
 byKey('restore',()=>adopt(save),'wide gold',!save)+
 byKey('startOver',()=>ask(t('startOver'),t('startOverAsk'),()=>{const fresh=G.fresh();fresh.language=p.language;adopt(fresh)}),'wide')+'</section>'
}
const views={home:front,rescue}
async function perform(fn){
 if(busy||!fn||fatal&&view!=='rescue')return
 busy=true
 const tid=setTimeout(()=>document.body.toggleAttribute('data-busy',true),540)
 try{const result=fn();if(result&&typeof result.then==='function')await result}catch(e){
  score.cue('ui_error')
  const key=e.code||e.message
  if(key==='STORAGE')unsaved=true
  else if(key==='CONFLICT')openConflict(e.data?.conflict)
  else notice(t(/INSUFFICIENT/.test(key)?'insufficient':/OFFLINE|TIMEOUT/.test(key)?'offline':'invalid'))
  console.warn('Tiderend',String(key).slice(0,55))
 }finally{busy=false;clearTimeout(tid);document.body.removeAttribute('data-busy');if(unsaved)storageFull()}
}
// 換頁或開關視窗之後，新按鈕常常就在剛才那一點上，連點的第二下會按到還沒看清楚的東西。
// 新畫面出現後 0.6 秒內，同一個位置再點一律不算；一直連點（每下隔不到 0.35 秒）就等手停下來。
const CALM=600,BURST=350
let lastTap=null,changedAt=-CALM
// 從畫面真的畫出來那一刻起算，手機比較慢的時候才擋得住。
function changed(){changedAt=performance.now();requestAnimationFrame(()=>{changedAt=performance.now()})}
// 剛開啟時不知道上一下點在哪（可能是從支援頁點「返回遊戲」），先等 0.6 秒。
const echo=(x,y,time)=>!lastTap?time-changedAt<CALM:changedAt>=lastTap.acted&&(time-changedAt<CALM||time-lastTap.t<BURST)&&Math.hypot(x-lastTap.x,y-lastTap.y)<44
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]'),t=Math.min(e.timeStamp,performance.now()),finger=e.isTrusted&&e.detail>0
 const again=finger&&echo(e.clientX,e.clientY,t)
 if(finger)lastTap={x:e.clientX,y:e.clientY,t,acted:again||busy?lastTap?.acted??-CALM:t}
 if(again||!b||b.disabled||busy||!b.isConnected)return
 score.unlock();score.button(b);perform(actions[b.dataset.do])
})
function back(){
 if(sheet.open)return dismiss()
 if(view==='duel')return pauseDuel()
 if(view==='dailyBoard')return go('rank')
 if(view==='run')return home()
 if(view==='rescue')return
 // 安卓在港口按返回鍵，照一般 App 的習慣退到桌面。
 if(view==='home')return N.leave?.()
 if(view==='draft'||view==='styles'||view==='editor'||view==='board')return game.querySelector('header button')?.click()
 home()
}
sheet.oncancel=e=>{e.preventDefault();if(!busy)dismiss()}
window.addEventListener('tide-back',()=>{if(!busy)back()})
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!busy&&!sheet.open)back()})
window.addEventListener('tide-active',e=>score.foreground(e.detail))
