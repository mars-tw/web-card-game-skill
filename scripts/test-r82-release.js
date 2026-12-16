/* Player route and layout regression. Store captures never use test hooks. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('./playwright-silent');
const { serve } = require('./capture-r73-mobile');
const output = process.env.R82_SHOTS;
const run = async () => {
  const server = await serve();
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const [width, height, scale] of [[440, 956, 3], [1032, 1376, 2], [390, 844, 1], [320, 568, 1], [844, 390, 1]]) {
      const device = scale === 3 ? 'iphone' : 'ipad';
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true,
        deviceScaleFactor: output ? scale : 1, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      page.on('pageerror', e => errors.push(e.message));
      context.on('request', r => { if (!r.url().startsWith(origin + '/') && !/^(data|blob):/.test(r.url())) errors.push(r.url()); });
      const take = async name => {
        if (!output || scale < 2) return;
        await page.waitForTimeout(480);
        for (const frame of page.frames()) await frame.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.images].filter(i => i.clientWidth && i.clientHeight && i.currentSrc &&
            i.getBoundingClientRect().top < innerHeight && i.getBoundingClientRect().bottom > 0)
            .map(i => i.decode().catch(() => { throw Error("Image did not decode " + i.currentSrc); })));
        });
        await page.screenshot({ path: path.join(output, device, name + '.png') });
      };
      const battle = async () => (await page.locator('#battle').elementHandle()).contentFrame();
      await page.goto(origin + '/index.html');
      await page.locator('#trialStart').waitFor();
      await take('01-harbor');
      await page.locator('#trialStart').click();
      let f = await battle();
      await f.locator('#trialBegin').click();
      const checkTide = async n => {
        await f.waitForFunction(n => document.querySelectorAll('#trialCharge .lit').length === n, n);
        assert.match(await f.locator('#trialStep').innerText(), new RegExp(n + '/6'));
      };
      const attack = async num => {
        await f.locator('[data-uid="trial-p' + num + '"]').click();
        await f.locator('[data-uid="trial-e' + num + '"]').click();
        const confirm = f.locator('.target-action-popover .confirm');
        if (await confirm.isVisible()) await confirm.click();
        await f.locator('[data-uid="trial-p' + num + '"]').waitFor({state: 'detached'});
        await page.waitForTimeout(550);
      };
      await checkTide(4);
      if (output && scale > 1) {
        await page.waitForTimeout(1600);
        await f.locator('[data-uid="trial-p1"]').click();
        await take('02-battle');
        await f.locator('[data-uid="trial-p1"]').click();
      }
      await f.locator('#trialChart').click();
      assert(await f.locator('#tideChartCast').isDisabled());
      await f.locator('#chooseEbb').click();
      await take('03-ebb');
      await f.locator('#chooseFlood').click();
      await f.locator('#tideChartClose').click();
      await checkTide(4);
      await attack(1);
      await checkTide(5);
      await take('04-exchange');
      await f.locator('#moreActionsBtn').click();
      await f.locator('#tideHarbor').click();
      await page.locator('#resumeMatch').waitFor();
      await page.reload();
      await page.locator('#resumeMatch').click();
      f = await battle();
      await checkTide(5);
      assert.equal(await f.locator('#playerField .card').count(), 1);
      await attack(2);
      await checkTide(6);
      await f.locator('#trialChart').click();
      await f.locator('#chooseFlood').click();
      await take('05-flood');
      await f.locator('#tideChartCast').click();
      await f.locator('#overlay.show').waitFor();
      assert.equal(await f.locator('#overlayTitle').innerText(), '潮汐試航完成');
      await take('06-victory');
      await f.locator('#trialResultVoyage').click();
      await f.locator('#voyagePanel').waitFor();
      await take('07-voyage');
      await f.locator('#voyageStart').click();
      await f.locator('#enemyHero').filter({hasText: '哈爾登'}).waitFor();
      if (output && scale > 1) {
        await page.locator('#tabPack').click();
        await page.frameLocator('#pack').locator('#pack').waitFor();
        await take('08-card-pack');
      }
      console.log('PASS trial, cancel, reload, victory, voyage', width, height);
      if (width <= 440) {
        // Separate deterministic regression fixture. No store images below this point.
        await page.goto(origin + '/templates/card-battle/index.html?intro=0');
        await page.waitForFunction(() => window.__test?.game());
        await page.evaluate(() => {
          const t = window.__test;
          t.skipGuide(); t.hideIntro(); t.setup(['knight', 'archer'], ['golem', 'wolf']);
          t.game().player.hand = [];
          for (const id of ['archer','firebolt','knight','wolf','golem','dragon','cleric']) t.giveCard(id);
        });
        await page.waitForTimeout(350);
        const toggle = page.locator('#handDrawerToggle');
        if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
        await page.waitForTimeout(300);
        for (const end of [false,true]) {
          await page.locator('#playerHand').evaluate((el, end) => { el.scrollLeft = end ? el.scrollWidth : 0; }, end);
          await page.waitForTimeout(280);
          const box = await page.locator('#playerHand .card:' + (end ? 'last' : 'first') + '-child').boundingBox();
          assert(box && box.x >= 8 && box.x + box.width <= width - 8, JSON.stringify(box));
        }
        await toggle.click();
        await page.locator('#dailyOpen').click();
        await page.locator('#missionDrawer.show').waitFor();
        await page.locator('#missionDrawerClose').click();
        await page.locator('#missionDrawer.show').waitFor({state:'hidden'});
        console.log('PASS complete hand edges and mission drawer', width);
      }
      await context.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
};
run().catch(e => { console.error(e); process.exitCode = 1; });
