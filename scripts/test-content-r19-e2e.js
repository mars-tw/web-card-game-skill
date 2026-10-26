/* R19 real UI acceptance. The test API only observes; no injected game/progress. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require('./playwright-silent'),{serve}=require('./capture-r73-mobile'),H=require('./content-r2-helpers'),C=require('../templates/card-battle/tide-puzzles');
const O=path.resolve(__dirname,'../docs/content/r19');fs.mkdirSync(O,{recursive:true});let checks=0;const errors=[],geometry=[],captures=[];
function check(v,m){assert.ok(v,m);checks++;console.log('PASS',m);}
const data=p=>p.evaluate(()=>JSON.parse(JSON.stringify(window.__test.game(),(k,v)=>k==='opp'?undefined:v)));
async function shot(p,name,frozen=false){
 const file=path.join(O,'phone-'+name+'.png');
 if(frozen){const c=await p.context().newCDPSession(p),r=await c.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(file,Buffer.from(r.data,'base64'));await c.detach();}
 else{
  await p.waitForTimeout(200);
  await p.evaluate(()=>Promise.all([...document.images].filter(i=>i.getClientRects().length).map(i=>i.decode().catch(()=>{}))));
  if(name.startsWith('twin-')&&!await p.locator('#contentResult').isVisible()){
   await p.waitForFunction(()=>document.getElementById('contentBar').getBoundingClientRect().bottom<=document.getElementById('enemyHero').closest('.hero-row').getBoundingClientRect().top+1);
   check(await p.evaluate(()=>document.getElementById('contentBar').getBoundingClientRect().bottom<=document.getElementById('enemyHero').closest('.hero-row').getBoundingClientRect().top+1),name+' full header reserves space above enemy identity');
  }
  await p.screenshot({path:file});
 }
 captures.push({path:path.relative(path.resolve(__dirname,'..'),file).replaceAll('\\','/'),viewport:p.viewportSize(),sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')});
}
async function wrong(p,id){
 if(id==='fallen')await H.face(p,0);else if(id==='shield'||id==='spell')await H.cast(p,'flood');else if(id==='shelter')await H.attack(p,0,0);else if(id==='taunt'){await H.attack(p,0,0);await H.cast(p,'flood');}else{await H.attack(p,1,0);await H.attack(p,0,1);await H.cast(p,'flood');}
 if(!await p.locator('#contentResult').isVisible()){await p.locator('#contentHelp').click();await p.locator('#contentAbandon').click();}
 await p.locator('#contentResult[data-outcome=failed]').waitFor();
}
async function result(p,label){
 check(await p.locator('#contentResult[data-outcome=completed]').isVisible(),label+' completes');
 check(await p.locator('.r19-objectives [data-met=false]').count()===0&&await p.locator('.r19-objectives [data-met=true]').count()>=1,label+' exact successful checklist');
 check(await p.locator('.r19-cause').isVisible(),label+' first screen causal sentence');
 check(await H.resultFits(p),label+' first screen and disclosed receipts fit');
}
async function entry(p){if(!await p.locator('#contentPanel').isVisible())await p.locator(await p.locator('#contentResult').isVisible()?'#contentResultMenu':'#contentMenu').click();await p.locator('[data-content-tab=forecast]').click();await p.locator('#contentTwin').click();await p.locator('#contentStart').click();await H.idle(p);}
async function previewState(p){return p.evaluate(()=>({text:document.getElementById('r16TideResult').textContent,marks:[...document.querySelectorAll('.r17-projection')].map(e=>({owner:e.closest('[data-uid]')?.dataset.uid||'enemyHero',mode:e.dataset.mode,text:e.textContent,title:e.title})),hp:window.__test.game().enemy.hp,directions:window.__test.game().forecast.directions}));}
async function targetGeometry(p,label){
 const r=await p.evaluate(()=>{const rect=e=>e.getBoundingClientRect().toJSON(),summary=document.getElementById('r16TideResult'),s=summary&&rect(summary);const obstacles=[...document.querySelectorAll('#moenStage,#moenTideMeter,.hero-row,.battlefield .card')].filter(e=>e.getClientRects().length).map(rect);return{summary:s,obstacles,marks:[...document.querySelectorAll('.r17-projection')].filter(e=>e.getClientRects().length).map(rect)};});
 const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
 check(!r.summary||r.obstacles.every(x=>overlap(r.summary,x)<=1),label+' summary clears cards heroes and Moen');geometry.push({label,...r});
}
async function firstMoen(p){await H.select(p,'moen');await H.nextTurn(p);await H.attack(p,0,0);await H.attack(p,2,0);await H.attack(p,1,0);await H.cast(p,'flood');await H.face(p,3);await H.nextTurn(p);await H.face(p,1);check(await p.locator('#contentResult[data-outcome=completed]').isVisible(),'first Moen earned normally');}
(async()=>{const s=await serve(),browser=await chromium.launch({headless:true,args:['--mute-audio']});try{
 const base=`http://127.0.0.1:${s.address().port}`,ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'}),p=await ctx.newPage();
 p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{localStorage.setItem('cb_guide_done_v1','1');localStorage.setItem('card_audio_muted_v1','1');});await p.goto(base+'/templates/card-battle/index.html?content=1');await p.clock.install();
 const ledger=await p.evaluate(()=>localStorage.getItem('card_stats_v1'));
 if(!process.argv.includes('--moen-only')&&!process.argv.includes('--forecast-only'))for(const d of C.PUZZLES){
  await H.select(p,d.id);await H.idle(p);
  const question=await p.evaluate(id=>CardContentR11.questions[id],d.id);
  check(!(await p.locator('.r75-tide-channel').innerText()).includes(question),d.id+' playing has no central question');
  check(await p.locator('.r18-goal').evaluate(e=>e.getBoundingClientRect().height<=18),d.id+' one-line main objective');
  const icons=await p.locator('.battlefield .taunt-crest').evaluateAll(es=>es.map(e=>{const i=e.querySelector('img').getBoundingClientRect();return{uid:e.closest('[data-uid]').dataset.uid,text:e.textContent,width:i.width,height:i.height};}));
  const g=await data(p),expected=[...g.player.field,...g.enemy.field].filter(c=>(c.keywords||[]).includes('taunt'));
  check(icons.length===expected.length&&icons.every(i=>expected.some(c=>c.uid===i.uid)&&i.width>=24&&i.height>=24&&i.text.includes('嘲諷')),d.id+' real taunt only, 24px with readable name');
  await shot(p,`puzzle-${d.id}-playing`);
  if(d.id==='taunt'){await p.locator('#enemyField .card-info-btn').click();check((await p.locator('#cardDetail').textContent()).includes('嘲諷'),'detail uses same taunt keyword');await shot(p,'puzzle-taunt-detail');await p.locator('#cardDetailClose').click();}
  await p.locator('#contentHelp').click();await p.locator('#contentReveal').click();check((await p.locator('#contentHint').textContent()).includes(question),d.id+' hint has identical removed question');await shot(p,`puzzle-${d.id}-hint`);await p.locator('#contentClose').click();
  await wrong(p,d.id);check(!(await p.locator('#r16Outcome').textContent()).includes('士兵打弓箭手'),d.id+' failure has no unsolicited sequence');check(await p.locator('.r19-objectives [data-met=false]').count()>0,d.id+' failed goal explicitly marked');await shot(p,`puzzle-${d.id}-failed-first`);
  if(d.id==='cross'){
   const first=await p.locator('.r17-feedback-line').last().textContent();await p.locator('#r16Details summary').first().click();
   check(await p.locator('.r19-hint[open]').count()===0,'failure hints are both closed');
   await p.locator('.r19-hint').filter({hasText:'觀察提示'}).locator('summary').click();check(!(await p.locator('#contentResult').innerText()).includes('士兵打弓箭手'),'observation leaves solution hidden');await p.locator('.r17-recap-body').evaluate(e=>e.scrollTop=0);await shot(p,'puzzle-cross-failure-observation');
   await p.locator('.r19-hint').filter({hasText:'完整解法'}).locator('summary').click();check((await p.locator('#contentResult').innerText()).includes('騎士打獅鷲'),'full solution only appears on explicit action');await p.locator('.r17-recap-body').evaluate(e=>e.scrollTop=0);await shot(p,'puzzle-cross-failure-solution');await p.locator('#r16Details>summary').click();
   await p.locator('#contentResultRetry').click();await H.idle(p);await wrong(p,d.id);check((await p.locator('.r17-feedback-line').last().textContent())!==first,'second failure offers distinct opt-in help');await shot(p,'puzzle-cross-failed-second');
  }
  await p.locator('#contentResultRetry').click();await H.idle(p);await p.reload();await p.waitForFunction(id=>window.__test?.game().content?.id===id,d.id);
  check((await data(p)).content.r16Retries>=1,d.id+' retry checkpoint persists');await H.playPuzzle(p,d);await result(p,d.id);await shot(p,`puzzle-${d.id}-completed`);
  check(await p.evaluate(id=>JSON.parse(localStorage.getItem('card_tide_content_r1')).completed.includes(id),d.id),d.id+' completion saved');
 }
 if(!process.argv.includes('--moen-only')){
  await entry(p);const original=await previewState(p);check(!/：潮 |／直 |／換 /.test(original.text)&&original.text.includes('本回合施潮'),'preview uses plain language and explicit time');await shot(p,'twin-before');
  const future=await p.locator('[data-round="1"]').boundingBox();await p.mouse.move(future.x+future.width/2,future.y+future.height/2);await p.mouse.down();
  check((await previewState(p)).text.includes('下回合施潮'),'held future preview explicitly names next turn');await shot(p,'twin-next-preview');await p.mouse.move(future.x-12,future.y-12);await p.mouse.up();
  check(JSON.stringify(await previewState(p))===JSON.stringify(original),'cancelled future preview restores current turn and all target marks');
  await p.locator('[data-round="0"]').click();const reversed=await previewState(p);check(reversed.marks.filter(m=>m.mode==='ebb').length===2&&reversed.text!==original.text,'reverse changes numbers and actual recipients');await shot(p,'twin-reversed');
  await p.locator('#forecastUndo').click();check(JSON.stringify(await previewState(p))===JSON.stringify(original),'undo restores all text values target marks and board together');await shot(p,'twin-undone');
  await p.locator('[data-round="0"]').click();await p.locator('#forecastClose').click();await H.cast(p,'ebb');await H.attack(p,0,0);await H.attack(p,1,0);await shot(p,'twin-first');
  await H.nextTurn(p);await H.cast(p,'flood');await targetGeometry(p,'second tide');await H.face(p,1);await H.face(p,0);await shot(p,'twin-second');
  check((await p.locator('#r16TideResult').textContent()).includes('直接攻擊'),'actual summary names direct attack');
  const history=(await data(p)).content.r19HeroHistory;await p.reload();await p.waitForFunction(()=>window.__test?.game().content?.id==='twinforecast');check(JSON.stringify((await data(p)).content.r19HeroHistory)===JSON.stringify(history),'complete damage provenance survives reload');
  await H.nextTurn(p);await p.locator('#contentHelp').click();check((await p.locator('#forecastRounds button').last().textContent()).includes('自由選潮'),'actual third round displays free tide');await shot(p,'twin-third-free');await p.locator('#forecastClose').click();
  const finisher=p.locator('#playerField [data-uid="content-player-1"]');await finisher.click();await shot(p,'twin-third-playing');
  const choiceBefore=await data(p);if(await p.locator('#moreActionsBtn').isVisible())await p.locator('#moreActionsBtn').click();await p.locator('#tideChartBtn').click();
  check(await p.locator('#chooseFlood').isEnabled()&&await p.locator('#chooseEbb').isEnabled(),'third turn genuinely permits either tide direction');
  await p.locator('#chooseEbb').click();check(await p.locator('#chooseEbb').getAttribute('aria-pressed')==='true','third turn actual ebb selection');await shot(p,'twin-third-choice-ebb');
  await p.locator('#chooseFlood').click();check(await p.locator('#chooseFlood').getAttribute('aria-pressed')==='true'&&await p.locator('#tideChartCast').isDisabled(),'third turn actual flood selection, insufficient energy cannot cast');await shot(p,'twin-third-choice-flood');await p.locator('#tideChartClose').click();
  const choiceAfter=await data(p);check(choiceAfter.player.tide===choiceBefore.player.tide&&choiceAfter.enemy.hp===choiceBefore.enemy.hp,'free preview choice never invents free energy or damage');
  if(choiceAfter.selected!=='content-player-1')await finisher.click();await p.locator('#enemyHero').click();await H.idle(p);await result(p,'twin');
  const end=await data(p),hits=end.content.r19HeroHistory.filter(x=>x.side==='enemy');check(hits[0].from===9&&hits.at(-1).to===0&&hits.every((x,i)=>i===0||x.from===hits[i-1].to),'every hero damage segment reconciles opening to zero');
  check((await p.locator('.r19-damage-ledger').textContent()).includes('9→0')&&(await p.locator('.r19-damage-ledger').textContent()).includes('直接攻擊'),'complete screen contains opening total and final damage source');await shot(p,'twin-completed');
 }
 if(!process.argv.includes('--forecast-only')){
  await firstMoen(p);
  for(const branch of ['triggered','prevented']){
   await H.select(p,'moen');await H.nextTurn(p);await H.attack(p,0,0);await H.attack(p,2,0);await p.locator('#playerField [data-uid="content-player-1"]').click();
   check((await p.locator('#contentBarGoal').textContent())==='選擇路線：讓牠治療／阻止治療','route instruction exactly matches named actions');
   check(!(await p.locator('#exchangePreview').textContent()).includes('取消')&&await p.locator('#exchangePreview').evaluate(e=>!getComputedStyle(e,'::before').content.includes('取消')),'no cancel route remains, including CSS generated copy');
   const buttons=await p.locator('.r18-route').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return{width:r.width,height:r.height,hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};}));check(buttons.length===2&&buttons.every(b=>b.width>=44&&b.height>=44&&b.hit),'both route targets are >=44px and unobstructed');geometry.push({label:branch+' buttons',buttons});
   await shot(p,'moen-'+branch+'-decision');
   const choice=p.locator('.r18-route[data-branch="'+branch+'"]'),rect=await choice.boundingBox();await p.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await p.mouse.down();
   check(await choice.evaluate(e=>getComputedStyle(e).outlineWidth==='3px'),'route has an actual pressed state '+branch);await shot(p,'moen-'+branch+'-pressed');await p.mouse.up();await H.idle(p);
   if(branch==='triggered'){await H.face(p,3);await H.nextTurn(p);}
   else{
    await p.clock.pauseAt(await p.evaluate(()=>Date.now()+10));await p.locator('#endTurnBtn').click();await p.clock.runFor(701);
    check((await data(p)).player.hp===20&&(await p.locator('.r18-hero-cost').textContent())==='餘波待命：將 −2','anticipation has pending label and unchanged 20 HP');check(!(await p.locator('body').innerText()).includes('英雄保全'),'no false safety label at anticipation');await shot(p,'moen-prevented-anticipation',true);
    await p.clock.runFor(179);check((await data(p)).player.hp===18&&(await p.locator('.r18-hero-cost').textContent())==='反攻 −2（20→18）','impact applies and labels exact two damage');check(!(await p.locator('body').innerText()).includes('英雄保全'),'no false safety at impact');await shot(p,'moen-prevented-impact',true);
    await p.clock.runFor(181);await shot(p,'moen-prevented-recovery',true);await p.clock.resume();await p.waitForFunction(()=>window.__test.game().turn==='player');await H.idle(p);
   }
   const resolved=await data(p);check(resolved.player.hp===(branch==='triggered'?20:18)&&resolved.player.field.find(c=>c.id==='knight').health===(branch==='triggered'?1:4),'distinct actual protected resource '+branch);
   await p.reload();await p.waitForFunction(()=>window.__test?.game().content?.returnResolved);check((await data(p)).player.hp===resolved.player.hp&&(await data(p)).enemy.tide===resolved.enemy.tide,'reload never repeats wave cost or heal spend '+branch);await shot(p,'moen-'+branch+'-reloaded');
   if(branch==='prevented')await H.cast(p,'flood');await H.face(p,1);await H.face(p,3);await result(p,'moen '+branch);
   if(branch==='prevented')check(!(await p.locator('#contentResult').innerText()).includes('英雄保全'),'completed prevented route never claims safety');else check((await p.locator('#r16Outcome').textContent()).includes('茉恩追加回復 2 血'),'healing has exact subject');await shot(p,'moen-'+branch+'-completed');
  }
 }
 check(await p.evaluate(x=>localStorage.getItem('card_stats_v1')===x,ledger),'study never alters normal battle ledger');
 const audio=await p.evaluate(()=>window.__test.audio());check(audio.muted&&!audio.unlocked&&audio.volume>=0&&audio.volume<=1,'actual Web Audio game state stays muted and locked, inspected without playback');check(await p.evaluate(()=>[...document.querySelectorAll('audio,video')].every(e=>e.paused||e.muted)),'media audio state verified in code, launch stays muted');check(!errors.length,'zero browser errors');await ctx.close();
 if(!process.argv.includes('--moen-only'))for(const [w,h,dpr]of [[430,932,3],[1032,1376,2]]){
  const c=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:true,serviceWorkers:'block'}),q=await c.newPage();await q.addInitScript(()=>{localStorage.setItem('cb_guide_done_v1','1');localStorage.setItem('card_audio_muted_v1','1');});await q.goto(base+'/templates/card-battle/index.html?content=1');await entry(q);await q.locator('#forecastClose').click();await H.cast(q,'flood');await H.attack(q,1,0);await H.face(q,0);await q.screenshot({path:path.resolve(__dirname,`../docs/store/screenshots/content-r19-twin-${w*dpr}x${h*dpr}.png`)});await c.close();
 }
 fs.writeFileSync(path.join(O,'acceptance-r19.json'),JSON.stringify({status:'VERIFIED',checks,errors,geometry,captures,audio},null,2));console.log('VERIFIED R19 browser',checks);
 }finally{await browser.close();await new Promise(r=>s.close(r));}
})().catch(e=>{fs.writeFileSync(path.join(O,'failure-r19.txt'),e.stack);console.error(e);process.exitCode=1;});
