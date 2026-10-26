const C=require('../templates/card-battle/tide-puzzles');
async function idle(p){await p.waitForFunction(()=>window.__test&&!window.__test.game().pendingSpell&&document.querySelector('#contentRetry')?.disabled===false||!document.querySelector('#contentResult').hidden);await p.waitForTimeout(1400);}
async function select(p,id){
 if(!await p.locator('#contentPanel').isVisible())await p.locator((await p.locator('#contentResult').isVisible())?'#contentResultMenu':'#contentMenu').click();
 await p.locator(`[data-content-tab="${C.PUZZLES.some(x=>x.id===id)?'puzzles':id}"]`).click();
 if(C.PUZZLES.some(x=>x.id===id))await p.locator(`#contentPanel button[data-puzzle="${id}"]`).click();
 await p.locator('#contentStart').click();
}
async function attack(p,a,b){await p.locator(`#playerField [data-uid="content-player-${a}"]`).click();await p.locator(`#enemyField [data-uid="content-enemy-${b}"]`).click();await idle(p);}
async function face(p,a){await p.locator(`#playerField [data-uid="content-player-${a}"]`).click();await p.locator('#enemyHero').click();await idle(p);}
async function cast(p,mode){if(await p.locator('#moreActionsBtn').isVisible())await p.locator('#moreActionsBtn').click();await p.locator('#tideChartBtn').click();await p.locator(mode==='ebb'?'#chooseEbb':'#chooseFlood').click();await p.locator('#tideChartCast').click();await idle(p);}
async function spell(p,a,b){
 if(await p.locator('#handDrawerToggle').isVisible()&&!await p.locator('#playerHand').isVisible())await p.locator('#handDrawerToggle').click();
 const hand=p.locator(`#playerHand [data-uid="content-hand-${a}"]`);if(!await hand.isVisible()&&await p.locator('#handDrawerToggle').isVisible())await p.locator('#handDrawerToggle').click();
 await hand.click();if(await p.locator('#handConfirmBtn').isVisible())await p.locator('#handConfirmBtn').click();
 await p.locator(`#enemyField [data-uid="content-enemy-${b}"]`).click();await p.locator('#enemyField .target-action-popover .confirm').click();await idle(p);
}
async function nextTurn(p){const n=await p.evaluate(()=>window.__test.game().turnCount);await p.locator('#endTurnBtn').click();await p.waitForFunction(n=>window.__test.game().turnCount>n&&window.__test.game().turn==='player',n);await idle(p);}
async function playPuzzle(p,d){for(const step of d.solution){const [a,b,c]=step.split(':');if(a==='attack')await attack(p,b,c);if(a==='face')await face(p,b);if(a==='spell')await spell(p,b,c);if(a==='flood'||a==='ebb')await cast(p,a);}}

// The main layer must fit at once; every deferred paragraph/button must remain
// readable through the native disclosure. Keep the original sheet boundaries.
async function resultFits(p){
 const sheet=p.locator('#contentResult .content-sheet'),details=p.locator('#r16Details');
 const main=()=>sheet.evaluate(e=>{const r=e.getBoundingClientRect(),out=e.querySelector('#r16Outcome'),d=e.querySelector('#r16Details'),old=e.querySelector('#contentResultText'),copy=e.querySelector('.r16-preserved-copy');return r.top>=0&&r.bottom<=innerHeight&&e.scrollHeight<=e.clientHeight+1&&out.getClientRects().length>0&&!d.open&&copy.textContent===old.textContent&&[...e.querySelectorAll('h2,p,button,summary')].every(x=>{if(!x.getClientRects().length)return x.id==='contentResultText'||!!x.closest('#r16Details');const b=x.getBoundingClientRect();return b.top>=r.top&&b.bottom<=r.bottom&&b.left>=r.left&&b.right<=r.right;});});
 if(!await main())return false;
 const summary=details.locator(':scope > summary');await summary.click();
 let readable=await p.locator('#r12ResultReceipt').isVisible();
 const opened=[];
 for(const nested of await details.locator('details').all()){
  const control=nested.locator(':scope > summary');await control.scrollIntoViewIfNeeded();
  readable=readable&&await control.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
  if(!await nested.evaluate(e=>e.open)){await control.click();opened.push(nested);}
 }
 const parts=await details.locator('p,button').all();
 for(const part of parts){await part.scrollIntoViewIfNeeded();readable=readable&&await part.evaluate(x=>{const b=x.getBoundingClientRect();return b.height>0&&b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth;});}
 for(const nested of opened.reverse()){const control=nested.locator(':scope > summary');await control.scrollIntoViewIfNeeded();await control.click();}
 await summary.click();
 return parts.length>0&&readable&&await main();
}

module.exports={idle,select,attack,face,cast,spell,nextTurn,playPuzzle,resultFits};
