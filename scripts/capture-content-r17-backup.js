/* UI backup proof from the same frozen run's genuinely earned save, no fake wins. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium}=require('./playwright-silent'),{serve}=require('./capture-r73-mobile');
const C=require('../templates/card-battle/tide-puzzles');
const root=path.resolve(__dirname,'..'),out=path.join(root,'docs/content/r17');
let checks=0;
function check(value,label){assert.ok(value,label);checks++;console.log('PASS',label);}
async function shot(page,name){await page.screenshot({path:path.join(out,`phone-save-${name}.png`)});}
(async()=>{
 check(process.env.CARD_VERIFIED_COPY_ROOT===root,'backup proof executes only in the runner frozen copy');
 fs.mkdirSync(out,{recursive:true});
 const fixture=path.join(root,'docs/content/r16/practice-earned-save.txt');
 check(Number(process.env.CARD_VERIFIED_COPY_CREATED_AT)>0&&fs.statSync(fixture).mtimeMs/1000>=Number(process.env.CARD_VERIFIED_COPY_CREATED_AT),'earned fixture was produced after the current runtime was frozen');
 const code=fs.readFileSync(fixture,'utf8'),earned=JSON.parse(Buffer.from(code,'base64').toString('utf8'));
 check(C.PUZZLES.every(d=>earned.tideContent.completed.includes(d.id)),'fixture contains six normally earned puzzle completions');
 check(earned.tidePractice.lessons.cross.last===0&&earned.tidePractice.lessons.cross.clears===2,'fixture retains actual improved attempt history');
 const server=await serve(),browser=await chromium.launch({headless:true});
 const errors=[];let context;
 try{
  const base=`http://127.0.0.1:${server.address().port}`;
  context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block',permissions:[]});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('cb_guide_done_v1','1'));
  await page.goto(base+'/templates/card-pack/index.html');
  check(await page.evaluate(()=>!localStorage.getItem('card_tide_content_r1')),'new browser context begins without study progress');
  await page.locator('#saveImportText').fill(code);
  await page.locator('#importSaveBtn').scrollIntoViewIfNeeded();await shot(page,'import-ready');
  await Promise.all([page.waitForNavigation({waitUntil:'load'}),page.locator('#importSaveBtn').click()]);
  await page.locator('#importSaveBtn').waitFor({state:'visible'});
  const restored=await page.evaluate(()=>({content:JSON.parse(localStorage.getItem('card_tide_content_r1')),practice:JSON.parse(localStorage.getItem('card_tide_practice_r16'))}));
  assert.deepEqual(restored.content,earned.tideContent);assert.deepEqual(restored.practice,earned.tidePractice);checks+=2;
  await page.locator('#exportSaveBtn').click();
  const exported=await page.locator('#saveImportText').inputValue(),decoded=JSON.parse(Buffer.from(exported,'base64').toString('utf8'));
  assert.deepEqual(decoded.tideContent,earned.tideContent);assert.deepEqual(decoded.tidePractice,earned.tidePractice);checks+=2;
  check(decoded.stats.wins===earned.stats.wins&&decoded.stats.losses===earned.stats.losses,'UI backup never invents battle wins or losses');
  await page.locator('#saveImportText').scrollIntoViewIfNeeded();await shot(page,'exported');
  await page.reload();await page.locator('#exportSaveBtn').waitFor({state:'visible'});
  await page.goto(base+'/templates/card-battle/index.html?content=1');
  await page.locator('#contentPanel').waitFor({state:'visible'});
  check(await page.evaluate(()=>JSON.parse(localStorage.getItem('card_tide_content_r1')).completed.filter(id=>CardTideContent.PUZZLES.some(d=>d.id===id)).length===6),'six real completions survive imported reload');
  check((await page.locator('#contentProgress').textContent()).includes('6'),'normal study entry visibly reports imported progress');
  await shot(page,'imported-progress');
  check(!errors.length,'UI backup proof has no page errors');
  fs.writeFileSync(path.join(out,'backup-ui-proof.json'),JSON.stringify({status:'VERIFIED',checks,fixture,fixture_sha256:crypto.createHash('sha256').update(code).digest('hex'),script_sha256:crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex'),method:'Import an authentic save earned by this frozen run, use official UI export, reload and inspect normal study entry. No game state or completion injection.',errors},null,2));
  console.log('VERIFIED R17 UI backup',checks);
 }finally{if(context)await context.close();await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
