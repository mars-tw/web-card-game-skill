/* R81 核心手感前後對照：headless 擷取同一組畫面（港口、自由對戰手牌、出牌回饋、敵方回合、勝利、失敗）。
 * 用法：node scripts/capture-r81.js before|after
 * 只用 headless Chromium（scripts/playwright-silent），不開視窗、不改遊戲狀態以外的任何檔案。 */
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('./playwright-silent'), { serve } = require('./capture-r73-mobile');
const R = path.resolve(__dirname, '..');
const phase = process.argv[2] === 'after' ? 'after' : 'before';
const OUT = process.env.R81_OUT ? path.resolve(process.env.R81_OUT) : path.join(R, 'docs/evidence/r81', phase);
fs.mkdirSync(OUT, { recursive: true });
const VIEWS = [[390, 844, 'phone'], [1280, 800, 'desktop']];
(async () => {
  const s = await serve(), b = await chromium.launch({ headless: true });
  const errors = [], files = [];
  try {
    for (const [w, h, tag] of VIEWS) {
      const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 600, isMobile: w < 600, serviceWorkers: 'block' });
      await c.addInitScript(() => { try { localStorage.setItem('card_battle_guide_seen_v1', '1'); localStorage.setItem('card_guide_seen_v1', '1'); } catch (e) {} });
      const p = await c.newPage();
      p.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
      const base = `http://127.0.0.1:${s.address().port}`;
      const take = async (name, target) => { await p.waitForTimeout(250); const dest = path.join(OUT, `${name}-${tag}.png`); await (target || p).screenshot({ path: dest }); files.push(`docs/evidence/r81/${phase}/${path.basename(dest)}`); };
      await p.goto(`${base}/templates/harbor.html`); await p.waitForTimeout(800); await take('01-harbor');
      await p.goto(`${base}/templates/card-battle/index.html`);
      await p.waitForFunction(() => window.__test && window.__test.game && window.__test.game());
      await p.evaluate(() => { window.__test.skipGuide && window.__test.skipGuide(); window.__test.hideIntro && window.__test.hideIntro(); });
      await p.evaluate(() => { const g = window.__test.game(); g.mulliganAvailable = false; });
      await p.evaluate(() => { const t = window.__test; t.setup(['knight', 'archer'], ['golem', 'wolf']); const g = t.game(); g.player.hand = []; ['wolf', 'firebolt', 'golem', 'dragon', 'cleric'].forEach(id => t.giveCard(id)); });
      await p.waitForTimeout(500);
      const drawer = p.locator('#handDrawerToggle');
      if (await drawer.isVisible() && await drawer.getAttribute('aria-expanded') !== 'true') await drawer.click();
      await p.waitForTimeout(400); await take('02-hand');
      // 出牌：選一張隨從手牌，觸控需確認
      const handCard = p.locator('#playerHand .card').first();
      await handCard.click({ position: { x: 20, y: 40 } });
      await p.waitForTimeout(250); await take('03-select');
      if (await p.locator('#handConfirmBtn').isVisible()) await p.locator('#handConfirmBtn').click();
      await p.waitForTimeout(120); await take('04-play-feedback');
      await p.waitForTimeout(700);
      // 攻擊：我方騎士打敵方狼
      const atk = await p.evaluate(() => { const g = window.__test.game(); return { a: g.player.field[0].uid, d: g.enemy.field[0].uid }; });
      await p.locator(`#playerField [data-uid="${atk.a}"]`).click();
      await p.waitForTimeout(250); await take('05-attack-target');
      await p.locator(`#enemyField [data-uid="${atk.d}"]`).click();
      const confirm = p.locator('.target-action-popover .confirm');
      if (await confirm.isVisible().catch(() => false)) await confirm.click();
      await p.waitForTimeout(160); await take('06-attack-impact');
      await p.waitForTimeout(900);
      // 結束回合 → 敵方回合橫幅
      await p.evaluate(() => window.__test.endTurn());
      await p.waitForTimeout(350); await take('07-enemy-turn');
      await p.waitForFunction(() => window.__test.game().turn === 'player', null, { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(600); await take('08-turn-return');
      await p.evaluate(() => window.__test.finishGame(true));
      await p.waitForTimeout(1600); await take('09-victory');
      await p.evaluate(() => window.__newGame && window.__newGame());
      await p.waitForTimeout(500);
      await p.evaluate(() => { window.__test.hideIntro && window.__test.hideIntro(); window.__test.finishGame(false); });
      await p.waitForTimeout(1600); await take('10-defeat');
      await c.close();
    }
  } finally { await b.close(); await new Promise(r => s.close(r)); }
  fs.writeFileSync(path.join(OUT, 'capture.json'), JSON.stringify({ phase, files, errors, method: 'headless Chromium, deviceScaleFactor 1, service worker blocked; deterministic fixture via window.__test (knight+archer vs golem+wolf).' }, null, 2));
  console.log(`R81 ${phase}: ${files.length} shots, ${errors.length} page errors`);
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
})().catch(e => { console.error(e); process.exitCode = 1; });
