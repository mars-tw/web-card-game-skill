'use strict'
const ownedCards=()=>G.pool.filter(c=>G.count(p,c.id)).sort((a,b)=>a.cost-b.cost)
function collection(){temp={all:false,query:''};go('cards')}
function showCard(c){
 const all=['','#foil','#tide'].map(suffix=>{
  const key=c.id+suffix,n=p.collection[key]||0
  const reserve=G.reserveCopies(p,c.id)
  if(!n)return ''
  return row((suffix?t(suffix==='#foil'?'foil':'tideCard'):t(c.rarity))+' × '+n,n>=2&&G.count(p,c.id)>reserve?
  btn(t('recycle')+' +'+coins(DISMANTLE_VALUE[c.rarity]),()=>ask(t('recycle'),esc(nameOf(c))+'　+'+coins(DISMANTLE_VALUE[c.rarity]),()=>{G.recycle(p,key);commit();render(true)})):'')
 }).join('')
 pop(t('cards'),info(c)+all,byKey('close',hide))
}
// 分解一張卡或切換清單會重畫，搜尋的字要留著。
const sifted=c=>!(nameOf(c)+' '+descOf(c)).toLowerCase().includes((temp.query||'').trim().toLowerCase())
views.cards=()=>page('cards',guildCollection()+'<input type="search" id="filter" placeholder="'+t('filter')+'" value="'+esc(temp.query)+'">'+list(temp.shelf==='beacon'?guildCards():temp.all?G.pool:ownedCards(),c=>cardBtn(c,()=>showCard(c),'×'+G.count(p,c.id),(G.count(p,c.id)?'':'locked')+(sifted(c)?' sifted':''))),byKey('edit',()=>{temp={deck:p.deck.slice()};go('editor')},'gold'))
game.addEventListener('input',e=>{
 const f=e.target
 if(f.id==='filter'){temp.query=f.value;game.querySelectorAll('[data-card]').forEach(el=>el.classList.toggle('sifted',sifted(G.byId[el.dataset.card])))}
 if(f.id==='vol'||f.id==='sfxVol'){
  const key=f.id==='vol'?'music':'sfx'
  option[key]=Number(f.value);saveOpt()
  const volume=score.levels(option)
  score.volume(volume.music,volume.sfx)
  f.labels[0].querySelector('strong').textContent=Math.round(volume[key]*100)+'%'
 }
})
game.addEventListener('change',e=>{if(e.target.id==='sfxVol'){score.unlock();score.cue('ui_confirm')}})
game.addEventListener('animationstart',e=>{
 if(e.animationName==='turnup'&&e.target.matches('.opening.fresh .card')){
  const card=G.byId[e.target.closest('[data-card]')?.dataset.card]
  if(card){score.reveal(card.rarity);TideFX.reveal(e.target,card.rarity)}
 }
})
views.pack=()=>{
 // 剛開的這一包才演撕開、抽牌、翻面。動畫只蓋在上面，牌從一開始就能點，之後回來看也不會重演。
 const fresh=temp.unseal;temp.unseal=false
 if(p.lastPack)return page('pack','<div class="opening'+(fresh?' fresh':'')+(option.fast?' quick':'')+'">'+list(p.lastPack,x=>cardBtn(G.byId[x.id],()=>showCard(G.byId[x.id]),x.fresh?t('new'):x.variant?t(x.variant==='#foil'?'foil':'tideCard'):'',x.variant.slice(1)))+'</div>',byKey('done',()=>{p.lastPack=null;commit();render()},'gold'))+(fresh?'<div class="unseal'+(option.fast?' quick':'')+'" aria-hidden="true"><div class="packet"><i class="halo"></i>'+[0,1,2,3,4].map(i=>'<i class="backArt fan" style="--i:'+(i-2)+'"></i>').join('')+'<i class="sack torn"></i><i class="seal"></i><i class="burst"></i><i class="ripWave"></i></div></div>':'')
 const free=p.packs.length>0||p.freePack
 const price=p.packs.length?t('prize')+' × '+p.packs.length:p.freePack?t('free'):coins(100)
 const open=()=>{
  G.pack(p);commit();score.cue('pack');temp.unseal=true;render()
  if(option.motion||window.matchMedia('(prefers-reduced-motion: reduce)').matches)
   score.reveal(G.byId[p.lastPack.at(-1).id].rarity)
 }
 return page('pack','<div class="packet"><i class="halo"></i><i class="backArt"></i><i class="sack"></i></div><h2>'+price+'</h2><p>'+t('odds')+'</p>'+line(t('sureRare'),t('packsOpened',p.pity.rare,20))+line(t('sureHero'),t('packsOpened',p.pity.hero,35)),byKey('openingPack',()=>free?open():ask(t('openingPack'),price,open),'gold',!free&&p.coins<100))
}
function languageChoices(){
 const automatic=option.followDevice===true
 const follow=['跟著裝置','跟随设备','Device language','端末に合わせる','기기 설정'][locales.indexOf(p.language)]
 function setLanguage(lang){
  option.followDevice=lang==='auto'
  p.language=option.followDevice?window.TideDeviceLocale(navigator.language):lang
  saveOpt();commit();render(true)
 }
 const button=(name,lang,selected,attr)=>btn(name,()=>setLanguage(lang),selected?'active':'',false,attr+' aria-pressed="'+selected+'"')
 return button(follow,'auto',automatic,'data-follow-device')+
   langs.map((s,i)=>button(s,locales[i],!automatic&&p.language===locales[i],'lang="'+locales[i]+'"')).join('')
}
function saveOpt(){keep('tide-options',JSON.stringify(option))}
views.settings=()=>{
 const levels=score.levels(option)
 const slider=(key,id)=>'<label class="split" for="'+id+'">'+t(key)+'<strong>'+Math.round(levels[key]*100)+'%</strong></label><input id="'+id+'" type="range" min="0" max="1" step=".05" value="'+levels[key]+'">'
 const check=k=>btn(t(k)+'　'+t(option[k]?'on':'off'),()=>{option[k]=!option[k];saveOpt();render(true)},'wide')
 const links=row(byKey('support',()=>{location.href='support.html?lang='+p.language}),byKey('privacy',()=>{location.href='privacy.html?lang='+p.language}))
 const consent=N.available()?btn(t('privacy')+' · '+t('settings'),async()=>{if(!await N.privacy())notice(t('adChoiceNone'))},'wide'):''
 return page('settings','<h2>'+t('language')+'</h2><div class="row wrap">'+languageChoices()+'</div>'+slider('music','vol')+slider('sfx','sfxVol')+check('motion')+check('fast')+btn(t('quickTap')+'　'+t(option.quickTap?'on':'off'),()=>{option.quickTap=!option.quickTap;saveOpt();render(true)},'wide',false,'data-key="quickTap" aria-pressed="'+!!option.quickTap+'"')+'<p class="quickHelp">'+t('quickHelp')+'</p>'+btn(t('banter')+'　'+t(Banter.on()?'on':'off'),()=>{option.banter=!Banter.on();saveOpt();render(true)},'wide',false,'data-key="banter"')+byKey('account',()=>go('account'),'wide')+links+consent)
}
function summaryOf(o,updated){
 if(!o)return t('empty')
 const stamp=updated||o.updated||o.history?.[0]?.ended||o.run?.started
 const saved=stamp?new Date(stamp).toLocaleString(p.language):''
 return '<small>'+esc(saved)+'</small>'+line(t('cards')+' '+G.total(o)+' · '+coins(o.coins),o.run?t('step',o.run.stage):t('home'))
}
'use strict'
// Device-only mode uses the same collection and battle records as the network client.
const localCopy=key=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
function transfer(text){
 const raw=JSON.parse(text)
 const older=raw.schema==='card-save-r32'
 const next=older?G.legacyImport(raw,p):G.checked(raw)
 for(const k of ['tokens','awards','equipped','revivals','adView'])next[k]=p[k]
 next.unlocked=p.unlocked.slice()
 next.freeUsed=p.freeUsed
 next.language=p.language
 if(p.daily&&!(next.daily?.day>p.daily.day))next.daily={...p.daily}
 G.beaconGift(next)
 next.proofs=[]
 G.checked(next)
 ask(t('restore'),summaryOf(next)+'<br>'+t(older&&next.legacy.r32Merged?'keepCurrent':'replace'),()=>{
  if(rescued!==null)commit()
  if(!keep('tide.backup',JSON.stringify(p)))return
  G.save(next);p=next;if(!older||!next.legacy.r32Merged)forgetMatch();home();offerCarry()
 })
}
function backupDialog(read){
 const key=read?'imp':'exp'
 const label=t(key)
 pop(label,'<p>'+t(read?'pasteHint':'copyHint')+'</p><textarea id="transfer" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="3500000" class="saveText" aria-label="'+label+'" '+(read?'':'readonly')+'></textarea>',
 byKey('cancel',hide)+byKey(read?'imp':'selectText',()=>{
  const f=sheet.querySelector('#transfer')
  if(!read){f.focus();f.select();return}
  try{transfer(f.value.trim())}catch{pop(t('corrupt'),'',byKey('close',hide))}
 },'gold'))
 const area=sheet.querySelector('#transfer')
 if(!read)area.value=JSON.stringify(p)
}
views.account=()=>page('account','<h2>'+t('local')+'</h2>'+summaryOf(p)+'<p>'+t('privacyBody')+'</p>'+
 row(byKey('exp',()=>backupDialog(false)),byKey('imp',()=>backupDialog(true)))+
 byKey('restore',()=>transfer(localStorage.getItem('tide.backup')),'wide',!localCopy('tide.backup'))+
 byKey('support',()=>{location.href='support.html?lang='+p.language},'wide'))
// 潮汐幣、每日次數、下場加成同時寫入。匯入存檔時三者都沿用本機紀錄。
const AD_LIMIT=12
const adDay=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()}
function adsLeft(){
 const seen=p.adView,today=adDay()
 if(!seen||!Number.isSafeInteger(seen.day)||!Number.isSafeInteger(seen.count)||seen.count<0)return AD_LIMIT
 // Setting the clock back must not open a new allowance.
 return seen.day>today?0:seen.day<today?AD_LIMIT:Math.max(0,AD_LIMIT-seen.count)
}
function canWatch(){return !adFailed&&N.available()&&adsLeft()>0}
function grantToken(){
 const left=adsLeft()
 if(!left)throw Error('AD_LIMIT')
 p.tokens++;p.adView={day:adDay(),count:AD_LIMIT-left+1,tideBlessing:true};p.touched=true
 commit()
}
function walletUpdate(){}
function adButton(){
 const ready=p.adView?.tideBlessing===true?'<p>'+glyph('life')+'　'+t('blessingReady')+'</p>':''
 if(!N.available()||adFailed)return ready+'<p>'+t('noAds')+'</p>'
 const left=adsLeft()
 return (ready||(left?'<p>'+t('blessingOffer')+'</p>':''))+(left?byKey('watch',async()=>{
  if(!canWatch()){render(true);return}
  let earned=false
  score.active(false)
  try{earned=await N.watch()}
  catch(e){
   if(!['REWARDED_AD_CANCELLED','BUSY'].includes(e?.code))adFailed=true
   render(true);notice(t(e?.code==='REWARDED_AD_CANCELLED'?'adClosed':'noAds'));return
  }finally{score.active(true);changed()}
  if(earned===true){grantToken();render(true);notice(t('adEarned'))}
 },'wide'):'')+'<p>'+t('daily',left)+'</p>'
}
function buy(item){
 const cost=G.costs[item],title=item==='gold'?coins(50):t(item==='back'?'cb':item)
 if(!cost||p.tokens<cost)return notice(t('insufficient'))
 ask(t('exchange'),title+' · '+tokens(cost)+(item==='revive'?revivalPreview(p.run.battle):''),()=>{
  if(p.tokens<cost)throw Error('INSUFFICIENT')
  if(item==='revive')G.revive(p,B,'token')
  else if(item==='gold')p.coins+=50
  else{
   if(!['back','art','sea'].includes(item)||p.unlocked.includes(item))throw Error('OWNED')
   p.unlocked.push(item)
   if(item!=='sea')p.equipped[item]=true
  }
  p.tokens-=cost;p.touched=true;commit()
  if(item==='revive')return journey()
  render(true);notice(t('saved'))
 },'exchange')
}
function shop(){adFailed=false;go('shop')}
views.shop=()=>{
 const right=k=>p.unlocked.includes(k)?k==='sea'?t('owned'):byKey(p.equipped[k]?'worn':'wear',()=>{p.equipped[k]=!p.equipped[k];commit();render(true)}):
 btn(tokens(G.costs[k]),()=>buy(k),'',p.tokens<G.costs[k],'data-buy="'+k+'"')
 const earned=Math.floor(p.clears/12)>p.freeUsed
 return page('shop',line(tokens(),coins())+adButton()+line(coins(50),right('gold'))+line('<i class="backArt moonwake"></i>'+t('cb'),right('back'))+
 '<img class="prism" src="assets/voyage/prism.png" alt="">'+line(t('art'),right('art'))+tile(2)+line(t('sea'),right('sea'))+'<p>'+t('freeSea')+'</p>'+
 (p.unlocked.includes('sea')?'':line(p.clears+' / '+(12*(1+p.freeUsed)),byKey('unlock',()=>ask(t('sea'),t('unlock'),()=>{
 if(!p.unlocked.includes('sea')&&Math.floor(p.clears/12)>p.freeUsed){
   p.unlocked.push('sea');p.freeUsed++;p.touched=true;commit()
 }
 render()
 }),'',!earned)))+
 p.history.slice(0,12).map(x=>line(t(x.style)+' · '+t('step',x.stage),x.won?t('complete'):t('keep'))).join(''),'',home,tokens())
}
