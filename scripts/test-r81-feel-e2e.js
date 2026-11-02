/* R81 核心手感真瀏覽器守門（headless）：
 * 1. 12 個視口：右上設定鈕不蓋敵方血量／潮能；底部主要按鈕互不重疊；結束回合單行不溢出。
 * 2. 嘲諷徽記在場上不壓卡名、在手牌不疊圖；手牌規則摘要每個詞都完整落在卡內。
 * 3. 對手回合時按鈕寫「對手回合…」，回到我方時恢復「結束回合 ▶」。
 * 4. 勝負結算：背景鋪滿視口、手機標題 ≥40px、勝敗標題配色不同。 */
const { chromium } = require('./playwright-silent');
const { serve } = require('./capture-r73-mobile');
const VIEWPORTS = [[1920, 1080], [1440, 780], [1366, 768], [1366, 600], [1280, 640], [1024, 768], [820, 1180], [430, 932], [390, 844], [360, 640], [320, 568], [844, 390]];
let checks = 0, failed = 0;
const check = (ok, msg) => { checks++; if (ok) console.log('PASS ' + msg); else { failed++; console.error('FAIL ' + msg); } };

async function openBattle(b, base, w, h) {
  const touch = w < 900 || h < 500;
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${base}/templates/card-battle/index.html`);
  await p.waitForFunction(() => window.__test && window.__test.game && window.__test.game());
  await p.evaluate(() => { window.__test.skipGuide(); window.__test.hideIntro(); });
  await p.waitForTimeout(250);
  return { c, p, errors };
}

const geometry = () => {
  const R = (e) => e.getBoundingClientRect();
  const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const settings = R(document.getElementById('settingsToggleBtn'));
  const enemyRow = document.querySelector('.hero-row:not(.player-hero-row)');
  const covered = ['.hp-badge', '#enemyTide'].map((s) => Math.round(inter(settings, R(enemyRow.querySelector(s)))));
  const ids = ['mulliganBtn', 'endTurnBtn', 'tidebreakBtn', 'handDrawerToggle', 'moreActionsBtn'];
  const els = ids.map((i) => document.getElementById(i)).filter((e) => e && e.offsetParent && getComputedStyle(e).visibility !== 'hidden');
  const overlaps = [];
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) if (inter(R(els[i]), R(els[j])) > 1) overlaps.push(els[i].id + '×' + els[j].id);
  const et = document.getElementById('endTurnBtn');
  const lh = parseFloat(getComputedStyle(et).lineHeight) || parseFloat(getComputedStyle(et).fontSize) * 1.2;
  const textH = (() => { const r = document.createRange(); r.selectNodeContents(et); return r.getBoundingClientRect().height; })();
  return { covered, overlaps, endFits: et.scrollWidth <= et.clientWidth + 1, endLines: Math.round(textH / lh), mull: document.getElementById('mulliganBtn').style.display };
};

(async () => {
  const s = await serve(), b = await chromium.launch({ headless: true });
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    for (const [w, h] of VIEWPORTS) {
      const { c, p, errors } = await openBattle(b, base, w, h);
      const tag = `${w}x${h}`;
      for (const phase of ['首回合（含重抽）', '重抽後']) {
        if (phase === '重抽後') { await p.evaluate(() => { document.getElementById('mulliganBtn').style.display = 'none'; window.__rerenderBattle(); }); await p.waitForTimeout(80); }
        const g = await p.evaluate(geometry);
        check(g.covered.every((a) => a === 0), `${tag} ${phase} 設定鈕不蓋敵方血量／潮能 ${JSON.stringify(g.covered)}`);
        check(g.overlaps.length === 0, `${tag} ${phase} 底部主要按鈕互不重疊 ${JSON.stringify(g.overlaps)}`);
        check(g.endFits && g.endLines === 1, `${tag} ${phase} 結束回合單行且不溢出（${g.endLines} 行）`);
      }
      // 嘲諷徽記與手牌摘要
      await p.evaluate(() => { const t = window.__test; t.setup(['knight', 'archer'], ['golem', 'wolf']); t.game().player.hand = []; ['wolf', 'firebolt', 'golem', 'archmage', 'cleric'].forEach((id) => t.giveCard(id)); });
      const toggle = p.locator('#handDrawerToggle');
      if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
      await p.waitForTimeout(300);
      const cards = await p.evaluate(() => {
        const R = (e) => e.getBoundingClientRect();
        const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        const field = [...document.querySelectorAll('.battlefield .card')].filter((c) => c.querySelector('.taunt-crest')).map((c) => {
          const crest = c.querySelector('.taunt-crest'), cr = R(crest), card = R(c), name = R(c.querySelector('.cardname'));
          return { text: crest.innerText.trim(), visible: getComputedStyle(crest).display !== 'none' && cr.width > 0, nameHit: Math.round(inter(cr, name)), inside: cr.left >= card.left - 1 && cr.right <= card.right + 1 && cr.top >= card.top && cr.bottom <= card.bottom, height: Math.round(cr.height) };
        });
        const hand = [...document.querySelectorAll('#playerHand .card')].map((c) => {
          const card = R(c), crest = c.querySelector('.taunt-crest'), brief = c.querySelector('.r81-brief');
          if (!brief) return { id: c.dataset.cardId, crestShown: !!crest && getComputedStyle(crest).display !== 'none', briefShown: false, cardtextShown: true, spans: [], briefH: 0 };
          const spans = [...brief.querySelectorAll('span')].map((sp) => { const r = R(sp); return { t: sp.textContent, inside: r.left >= card.left && r.right <= card.right && r.width > 0 }; });
          return { id: c.dataset.cardId, crestShown: !!crest && getComputedStyle(crest).display !== 'none', briefShown: getComputedStyle(brief).display !== 'none', cardtextShown: getComputedStyle(c.querySelector('.cardtext')).display !== 'none', spans, briefH: Math.round(R(brief).height) };
        });
        return { field, hand };
      });
      check(cards.field.length === 2 && cards.field.every((f) => f.visible && f.text === '嘲諷' && f.nameHit === 0 && f.inside && f.height >= 16), `${tag} 場上嘲諷橫條清楚、在卡內且不壓卡名 ${JSON.stringify(cards.field)}`);
      check(cards.hand.length === 5 && cards.hand.every((x) => !x.crestShown && x.briefShown && !x.cardtextShown), `${tag} 手牌改顯示規則摘要、不疊嘲諷徽記`);
      check(cards.hand.every((x) => x.spans.length > 0 && x.spans.every((sp) => sp.inside) && x.briefH <= 26), `${tag} 手牌摘要每個詞都完整落在卡內、最多兩行 ${JSON.stringify(cards.hand.map((x) => x.id + ':' + x.spans.map((sp) => sp.t).join('·')))}`);
      // 對手回合標示
      if (w === 390 || w === 1366) {
        await p.evaluate(() => window.__test.endTurn());
        await p.waitForTimeout(150);
        const enemy = await p.evaluate(() => { const e = document.getElementById('endTurnBtn'); return { text: e.textContent, disabled: e.disabled, aria: e.getAttribute('aria-label') }; });
        check(enemy.text === '對手回合…' && enemy.disabled && enemy.aria.includes('對手回合'), `${tag} 對手回合按鈕顯示「對手回合…」`);
        await p.waitForFunction(() => window.__test.game().turn === 'player' || window.__test.game().over, null, { timeout: 30000 });
        await p.waitForTimeout(200);
        const back = await p.evaluate(() => ({ text: document.getElementById('endTurnBtn').textContent, over: window.__test.game().over }));
        check(back.over || back.text === '結束回合 ▶', `${tag} 回到我方時恢復「結束回合 ▶」`);
      }
      // 勝負結算
      if (w === 390 || w === 1366 || w === 320 || w === 844) {
        const result = {};
        for (const win of [true, false]) {
          await p.evaluate(() => { window.__newGame(); window.__test.hideIntro(); });
          await p.waitForTimeout(150);
          await p.evaluate((x) => window.__test.finishGame(x), win);
          await p.waitForSelector('#overlay.show');
          await p.waitForTimeout(900);
          result[win ? 'win' : 'lose'] = await p.evaluate(() => {
            const ov = document.getElementById('overlay'), r = ov.getBoundingClientRect(), t = document.getElementById('overlayTitle'), cs = getComputedStyle(t), bg = getComputedStyle(ov);
            return { full: r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight, cover: bg.backgroundSize.includes('cover'), size: parseFloat(cs.fontSize), color: cs.color + '|' + cs.backgroundImage.slice(0, 40), blend: bg.backgroundBlendMode };
          });
        }
        check(result.win.full && result.lose.full && result.win.cover && result.lose.cover, `${tag} 勝負結算背景鋪滿視口`);
        if (w <= 430) check(result.win.size >= 40 && result.lose.size >= 40, `${tag} 手機結算標題 ≥40px（${result.win.size}/${result.lose.size}）`);
        check(result.win.color !== result.lose.color && result.lose.blend.includes('color'), `${tag} 勝敗標題配色與背景色調分明`);
      }
      check(errors.length === 0, `${tag} 無頁面錯誤 ${JSON.stringify(errors)}`);
      await c.close();
    }
  } finally { await b.close(); await new Promise((r) => s.close(r)); }
  console.log(`VERIFIED R81 browser ${checks - failed}/${checks}`);
  if (failed) process.exitCode = 1;
})().catch((e) => { console.error(e); process.exitCode = 1; });
