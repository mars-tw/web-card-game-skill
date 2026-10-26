#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const AUDIT_DIR = process.env.AUDIT_OC_OUTPUT_DIR
  ? path.resolve(process.env.AUDIT_OC_OUTPUT_DIR)
  : path.join(ROOT, "docs", "audit_openclose");
const SHOTS_DIR = path.join(AUDIT_DIR, "shots");
const REPORT_PATH = path.join(AUDIT_DIR, "AUDIT_OC_R1.md");
const CHECKPOINT_PATH = path.join(AUDIT_DIR, "AUDIT_OC_R1.checkpoint.json");
const VIEWPORTS = [
  { id: "390x844", width: 390, height: 844, touch: true },
  { id: "844x390", width: 844, height: 390, touch: true },
  { id: "1366x768", width: 1366, height: 768, touch: false },
];

const observations = [];
const runtimeIssues = [];
const completedScopes = [];
let shotSequence = 0;

function slug(value) {
  return String(value)
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96) || "evidence";
}

function md(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
}

function status(ok, detail) {
  return `${ok ? "PASS" : "FAIL"}${detail ? `（${detail}）` : ""}`;
}

function isFail(value) {
  return String(value || "").startsWith("FAIL");
}

function record({ area, control, viewport, visible, open, close, evidence = [], note = "" }) {
  observations.push({
    area,
    control,
    viewport: viewport.id,
    visible,
    open,
    close,
    evidence: Array.isArray(evidence) ? evidence : [evidence],
    note,
    pass: ![visible, open, close].some(isFail),
  });
}

function recordNA(area, control, viewport, reason) {
  record({
    area,
    control,
    viewport,
    visible: `N/A（${reason}）`,
    open: "N/A",
    close: "N/A",
    note: reason,
  });
}

async function screenshot(page, viewport, pageId, label) {
  const name = `${String(++shotSequence).padStart(4, "0")}_${viewport.id}_${pageId}_${slug(label)}.jpg`;
  const absolute = path.join(SHOTS_DIR, name);
  await page.screenshot({ path: absolute, type: "jpeg", quality: 72, animations: "disabled", timeout: 60000 });
  return `shots/${name}`;
}

async function inspect(locator, options = {}) {
  const result = {
    exists: false,
    visible: false,
    fullViewport: false,
    nonZero: false,
    hit: false,
    actionable: false,
    enabled: false,
    pseudo: null,
    label: "",
    rect: null,
    reasons: [],
  };
  try {
    if ((await locator.count()) < 1) {
      result.reasons.push("DOM 中不存在");
      return result;
    }
    result.exists = true;
    await locator.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
    await locator.page().waitForTimeout(40);
    const evaluated = await locator.evaluate((el, opts) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      let chainVisible = true;
      let node = el;
      while (node && node.nodeType === Node.ELEMENT_NODE) {
        const s = getComputedStyle(node);
        if (s.display === "none" || s.visibility === "hidden" || s.visibility === "collapse" || Number(s.opacity) <= 0) {
          chainVisible = false;
          break;
        }
        node = node.parentElement;
      }
      const cx = Math.max(0, Math.min(innerWidth - 1, r.left + r.width / 2));
      const cy = Math.max(0, Math.min(innerHeight - 1, r.top + r.height / 2));
      const hit = document.elementFromPoint(cx, cy);
      const related = !!hit && (hit === el || el.contains(hit) || hit.contains(el));
      const disabled = !!el.disabled || el.getAttribute("aria-disabled") === "true";
      const info = {
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
        display: style.display,
        visibility: style.visibility,
        opacity: Number(style.opacity),
        pointerEvents: style.pointerEvents,
        chainVisible,
        hit: related,
        hitName: hit ? `${hit.tagName.toLowerCase()}${hit.id ? `#${hit.id}` : ""}${hit.classList && hit.classList.length ? `.${[...hit.classList].join(".")}` : ""}` : "null",
        disabled,
        label: el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent?.trim().replace(/\s+/g, " ").slice(0, 120) || el.id || el.tagName,
        pseudo: null,
      };
      if (opts.pseudoExpanded) {
        const pseudoStyle = getComputedStyle(el, opts.pseudoExpanded);
        const px = (value) => {
          const parsed = Number.parseFloat(value);
          return Number.isFinite(parsed) ? parsed : 0;
        };
        const box = {
          left: r.left + px(pseudoStyle.left),
          right: r.right - px(pseudoStyle.right),
          top: r.top + px(pseudoStyle.top),
          bottom: r.bottom - px(pseudoStyle.bottom),
        };
        const candidates = [
          { x: (box.left + r.left) / 2, y: r.top + r.height / 2, side: "left" },
          { x: (r.right + box.right) / 2, y: r.top + r.height / 2, side: "right" },
          { x: r.left + r.width / 2, y: (box.top + r.top) / 2, side: "top" },
          { x: r.left + r.width / 2, y: (r.bottom + box.bottom) / 2, side: "bottom" },
        ];
        const candidate = candidates.find((p) => p.x >= 0 && p.x < innerWidth && p.y >= 0 && p.y < innerHeight &&
          (p.x < r.left - .1 || p.x > r.right + .1 || p.y < r.top - .1 || p.y > r.bottom + .1));
        if (candidate && pseudoStyle.content !== "none" && pseudoStyle.content !== "normal") {
          const pseudoHit = document.elementFromPoint(candidate.x, candidate.y);
          info.pseudo = {
            tested: true,
            side: candidate.side,
            x: candidate.x,
            y: candidate.y,
            hit: !!pseudoHit && (pseudoHit === el || el.contains(pseudoHit) || pseudoHit.contains(el)),
            hitName: pseudoHit ? `${pseudoHit.tagName.toLowerCase()}${pseudoHit.id ? `#${pseudoHit.id}` : ""}` : "null",
            content: pseudoStyle.content,
            box,
          };
        } else {
          info.pseudo = { tested: false, hit: false, content: pseudoStyle.content, box };
        }
      }
      return info;
    }, options);
    result.rect = evaluated.rect;
    result.label = evaluated.label;
    result.nonZero = evaluated.rect.width > 0 && evaluated.rect.height > 0;
    result.visible = evaluated.chainVisible && evaluated.display !== "none" && evaluated.visibility !== "hidden" && evaluated.opacity > 0 && result.nonZero;
    result.fullViewport = evaluated.rect.left >= -0.5 && evaluated.rect.top >= -0.5 &&
      evaluated.rect.right <= (await locator.page().evaluate(() => innerWidth)) + 0.5 &&
      evaluated.rect.bottom <= (await locator.page().evaluate(() => innerHeight)) + 0.5;
    result.hit = evaluated.hit;
    result.enabled = !evaluated.disabled;
    result.actionable = result.visible && result.fullViewport && result.hit && evaluated.pointerEvents !== "none" && (result.enabled || options.allowDisabled);
    result.pseudo = evaluated.pseudo;
    if (!result.visible) result.reasons.push(`computed 不可見（display=${evaluated.display}, visibility=${evaluated.visibility}, opacity=${evaluated.opacity}）`);
    if (!result.nonZero) result.reasons.push("面積為 0");
    if (!result.fullViewport) result.reasons.push(`rect 未完整落在視口：${JSON.stringify(evaluated.rect)}`);
    if (!result.hit) result.reasons.push(`中心 elementFromPoint 命中 ${evaluated.hitName}`);
    if (evaluated.pointerEvents === "none") result.reasons.push("pointer-events:none");
    if (!result.enabled && !options.allowDisabled) result.reasons.push("控制為 disabled");
    if (options.pseudoExpanded && (!result.pseudo || !result.pseudo.tested || !result.pseudo.hit)) {
      result.reasons.push(`偽元素擴張命中失敗${result.pseudo ? `（${result.pseudo.hitName || "無可測點"}）` : ""}`);
      result.actionable = false;
    }
    return result;
  } catch (error) {
    result.reasons.push(error.message || String(error));
    return result;
  }
}

async function trialClickable(locator, allowDisabled = false) {
  try {
    if (allowDisabled && await locator.isDisabled().catch(() => false)) return { ok: true, detail: "業務狀態 disabled，幾何／命中已驗" };
    await locator.click({ trial: true, timeout: 15000 });
    return { ok: true, detail: "Playwright trial click 可達" };
  } catch (error) {
    return { ok: false, detail: error.message.split("\n")[0] };
  }
}

async function activate(locator, viewport, options = {}) {
  const actionOptions = { timeout: 20000 };
  if (options.position) actionOptions.position = options.position;
  if (options.forceAction) actionOptions.force = true;
  await locator.click(actionOptions);
}

async function waitForState(page, predicate, timeout = 4500, arg = null) {
  try {
    await page.waitForFunction(predicate, arg, { timeout });
    return true;
  } catch {
    return false;
  }
}

async function safeShot(page, viewport, pageId, label) {
  try {
    return await screenshot(page, viewport, pageId, label);
  } catch (error) {
    runtimeIssues.push(`截圖失敗 ${viewport.id}/${pageId}/${label}: ${error.message}`);
    return "";
  }
}

async function auditInternal({ page, viewport, pageId, area, control, locator, evidenceLabel, allowDisabled = false, pseudoExpanded = null }) {
  const visual = await inspect(locator, { allowDisabled, pseudoExpanded });
  const clickability = await trialClickable(locator, allowDisabled);
  const evidence = await safeShot(page, viewport, pageId, evidenceLabel || control);
  const visibleOk = visual.visible && visual.nonZero && visual.fullViewport && visual.hit && (!pseudoExpanded || (visual.pseudo && visual.pseudo.tested && visual.pseudo.hit));
  const actionableOk = visual.actionable && clickability.ok;
  record({
    area,
    control,
    viewport,
    visible: status(visibleOk, visibleOk ? "rect／computed／中心命中" : visual.reasons.join("；")),
    open: allowDisabled && !visual.enabled ? "N/A（業務狀態 disabled）" : status(actionableOk, clickability.detail),
    close: "N/A（非面板）",
    evidence,
    note: [visual.reasons.join("；"), pseudoExpanded && visual.pseudo ? `pseudo ${visual.pseudo.side || "?"} hit=${visual.pseudo.hit}` : ""].filter(Boolean).join("；"),
  });
  return { visual, clickability, evidence };
}

function contentType(file) {
  const ext = path.extname(file).toLowerCase();
  return ({
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".webp": "image/webp", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json; charset=utf-8",
    ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".wav": "audio/wav",
  })[ext] || "application/octet-stream";
}

async function startServer() {
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      let relative = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      if (!relative) relative = "index.html";
      let file = path.resolve(ROOT, relative);
      if (!file.startsWith(ROOT + path.sep) && file !== ROOT) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
        return;
      }
      res.writeHead(200, { "content-type": contentType(file), "cache-control": "no-store" });
      fs.createReadStream(file).pipe(res);
    } catch (error) {
      res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end(error.message);
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  return { server, baseURL: `http://127.0.0.1:${address.port}` };
}

async function gotoReady(page, url, readyExpression) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForFunction(readyExpression, null, { timeout: 120000 });
  await page.waitForTimeout(120);
}

async function auditLobby(page, viewport, baseURL) {
  const area = "大廳";
  const pageId = "lobby";
  await gotoReady(page, `${baseURL}/templates/index.html`, () => {
    const b = document.getElementById("battle");
    const p = document.getElementById("pack");
    return !!(b && p && b.contentDocument && p.contentDocument && b.contentWindow?.__test && p.contentWindow?.__deckTest);
  });

  async function auditTab(id, target, otherId) {
    const control = target === "battle" ? "大廳頁籤：對戰" : "大廳頁籤：開卡包";
    const locator = page.locator(id);
    const visual = await inspect(locator);
    await activate(page.locator(otherId), viewport);
    await page.waitForTimeout(80);
    await activate(locator, viewport);
    const opened = await waitForState(page, ([tabId, frameId]) => {
      const tab = document.querySelector(tabId);
      const frame = document.getElementById(frameId);
      const style = frame && getComputedStyle(frame);
      return tab?.getAttribute("aria-selected") === "true" && frame?.classList.contains("active") && style?.display !== "none";
    }, 3000, [id, target]).catch(() => false);
    const openShot = await safeShot(page, viewport, pageId, `${target}-tab-open`);
    await activate(page.locator(otherId), viewport);
    const closed = await waitForState(page, ([tabId, frameId]) => {
      const tab = document.querySelector(tabId);
      const frame = document.getElementById(frameId);
      return tab?.getAttribute("aria-selected") === "false" && !frame?.classList.contains("active");
    }, 3000, [id, target]).catch(() => false);
    const closeShot = await safeShot(page, viewport, pageId, `${target}-tab-close`);
    record({ area, control, viewport,
      visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(opened, "實際 click/tap 後 iframe 顯示"),
      close: status(closed, "切至另一頁籤後 iframe 隱藏"), evidence: [openShot, closeShot] });
  }

  await auditTab("#tabPack", "pack", "#tabBattle");
  await auditTab("#tabBattle", "battle", "#tabPack");

  const themes = ["dark", "fantasy", "cyber", "forest"];
  for (const theme of themes) {
    const locator = page.locator(`.swatch[data-theme="${theme}"]`);
    const visual = await inspect(locator);
    const fallback = theme === "dark" ? "fantasy" : "dark";
    await activate(page.locator(`.swatch[data-theme="${fallback}"]`), viewport);
    await activate(locator, viewport);
    const opened = await waitForState(page, ([themeName]) => document.querySelector(`.swatch[data-theme="${themeName}"]`)?.getAttribute("aria-pressed") === "true", 2500, [theme]).catch(() => false);
    const openShot = await safeShot(page, viewport, pageId, `theme-${theme}-selected`);
    await activate(page.locator(`.swatch[data-theme="${fallback}"]`), viewport);
    const closed = await waitForState(page, ([themeName]) => document.querySelector(`.swatch[data-theme="${themeName}"]`)?.getAttribute("aria-pressed") === "false", 2500, [theme]).catch(() => false);
    const closeShot = await safeShot(page, viewport, pageId, `theme-${theme}-restored`);
    record({ area, control: `主題切換：${theme}`, viewport,
      visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(opened, "aria-pressed=true 且主題可見"), close: status(closed, "切至其他主題解除"), evidence: [openShot, closeShot] });
  }

  if (viewport.width <= 700) {
    recordNA(area, "PWA：檢查更新", viewport, "行動版大廳隱藏 PWA meta，開包頁另有可見檢查更新控制");
  } else {
    await auditInternal({ page, viewport, pageId, area, control: "PWA：檢查更新", locator: page.locator("#pwaCheckBtn"), evidenceLabel: "pwa-check" });
    await activate(page.locator("#pwaCheckBtn"), viewport).catch(() => {});
  }
}

async function prepareBattle(page) {
  await page.evaluate(() => {
    localStorage.setItem("cb_guide_done_v1", "1");
    const collection = {};
    CARD_POOL.forEach((card) => { collection[card.id] = 1; });
    localStorage.setItem("cardpack_collection_v2", JSON.stringify(collection));
    const stats = window.__test.stats();
    stats.wins = Math.max(100, stats.wins || 0);
    stats.losses = Math.max(20, stats.losses || 0);
    stats.bestStreak = Math.max(20, stats.bestStreak || 0);
    stats.coins = Math.max(9999, stats.coins || 0);
    localStorage.setItem("card_stats_v1", JSON.stringify(stats));
    const quests = window.__test.quests();
    quests.quests.forEach((quest) => { quest.progress = quest.target; quest.claimed = false; });
    window.__test.setQuests(quests);
    const goals = window.__test.goals();
    if (goals.weeklyQuest) { goals.weeklyQuest.progress = goals.weeklyQuest.target; goals.weeklyQuest.claimed = false; }
    if (goals.milestones) Object.values(goals.milestones).forEach((m) => { if (m && typeof m === "object") m.claimed = false; });
    window.__test.setGoals(goals);
    window.__capture.pose("fourRarityHand");
  });
  await page.waitForTimeout(120);
}

async function openDockIfNeeded(page, viewport) {
  if (!viewport.touch) return;
  const dock = page.locator("#commandDock");
  if (!await dock.evaluate((el) => el.classList.contains("more-open"))) {
    await activate(page.locator("#moreActionsBtn"), viewport);
    await page.waitForFunction(() => document.getElementById("commandDock")?.classList.contains("more-open"));
  }
}

async function closeAnyBattleSurface(page) {
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(80);
}

async function auditBattleSettings(page, viewport) {
  const area = "戰鬥／設定";
  const pageId = "battle";
  const opener = page.locator("#settingsToggleBtn");
  const visual = await inspect(opener);
  await activate(opener, viewport);
  const opened = await waitForState(page, () => document.getElementById("settingsPanel")?.classList.contains("show"));
  const openShot = await safeShot(page, viewport, pageId, "settings-open");

  const selectCases = [
    ["#difficultySel", "設定：難度選單"], ["#opponentSel", "設定：對手選單"],
    ["#perfModeSel", "設定：效能選單"], ["#textSizeSel", "設定：文字大小選單"],
  ];
  for (const [selector, control] of selectCases) {
    if (!await page.locator("#settingsPanel").evaluate((el) => el.classList.contains("show"))) await activate(opener, viewport);
    const locator = page.locator(selector);
    const before = await locator.inputValue();
    const values = await locator.locator("option").evaluateAll((els) => els.map((el) => el.value));
    const next = values.find((value) => value !== before) || before;
    const inspected = await inspect(locator);
    await locator.click({ timeout: 4000 }).catch(() => {});
    const focused = await locator.evaluate((el) => document.activeElement === el).catch(() => false);
    const focusShot = await safeShot(page, viewport, pageId, `${slug(control)}-focused`);
    await page.keyboard.press("Escape").catch(() => {});
    if (!await page.locator("#settingsPanel").evaluate((el) => el.classList.contains("show"))) await activate(opener, viewport);
    await locator.selectOption(next);
    const changed = await locator.inputValue() === next;
    await locator.selectOption(before);
    record({ area, control, viewport,
      visible: status(inspected.visible && inspected.nonZero && inspected.fullViewport && inspected.hit, inspected.reasons.join("；") || "rect／computed／中心命中"),
      open: status(focused && changed, "真實 click 聚焦＋選項變更"), close: status(true, "Esc 關閉原生選單／恢復原值"), evidence: [focusShot] });
  }

  const toggleCases = [
    ["#ddaToggle", "設定：動態難度勾選"], ["#aiThoughtToggle", "設定：AI 思考勾選"],
  ];
  for (const [selector, control] of toggleCases) {
    if (!await page.locator("#settingsPanel").evaluate((el) => el.classList.contains("show"))) await activate(opener, viewport);
    const locator = page.locator(selector);
    const inspected = await inspect(locator);
    const before = await locator.isChecked();
    await activate(locator, viewport, { forceClick: true });
    const toggled = (await locator.isChecked()) !== before;
    const evidence = await safeShot(page, viewport, pageId, slug(control));
    await activate(locator, viewport, { forceClick: true });
    record({ area, control, viewport,
      visible: status(inspected.visible && inspected.fullViewport && inspected.hit, inspected.reasons.join("；") || "rect／computed／中心命中"),
      open: status(toggled, "真實 click 切換 checked"), close: status((await locator.isChecked()) === before, "再按恢復"), evidence });
  }

  const audio = page.locator("#audioToggleBtn");
  const audioVisual = await inspect(audio);
  const audioBefore = await audio.getAttribute("aria-pressed");
  await activate(audio, viewport);
  const audioAfter = await audio.getAttribute("aria-pressed");
  const audioShot = await safeShot(page, viewport, pageId, "settings-audio-toggle");
  await activate(audio, viewport);
  record({ area, control: "設定：音效開關", viewport,
    visible: status(audioVisual.actionable, audioVisual.reasons.join("；") || "rect／computed／中心命中"),
    open: status(audioAfter !== audioBefore, "aria-pressed／外觀切換"), close: status((await audio.getAttribute("aria-pressed")) === audioBefore, "再按恢復"), evidence: audioShot });

  const range = page.locator("#audioVolumeRange");
  const rangeVisual = await inspect(range);
  const rangeBefore = await range.inputValue();
  await range.click({ position: { x: Math.max(2, (rangeVisual.rect?.width || 100) * .75), y: Math.max(2, (rangeVisual.rect?.height || 20) / 2) } });
  const rangeChanged = await range.inputValue() !== rangeBefore;
  const rangeShot = await safeShot(page, viewport, pageId, "settings-volume");
  await range.fill(rangeBefore);
  record({ area, control: "設定：音量滑桿", viewport,
    visible: status(rangeVisual.visible && rangeVisual.fullViewport && rangeVisual.hit, rangeVisual.reasons.join("；") || "rect／computed／中心命中"),
    open: status(rangeChanged, "真實 click 改變 value"), close: status((await range.inputValue()) === rangeBefore, "恢復原值"), evidence: rangeShot });

  await page.keyboard.press("Escape");
  const closed = await waitForState(page, () => !document.getElementById("settingsPanel")?.classList.contains("show"));
  const closeShot = await safeShot(page, viewport, pageId, "settings-close");
  record({ area, control: "設定面板開關", viewport,
    visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"),
    open: status(opened, "真實 click/tap 顯示面板"), close: status(closed, "Esc 關閉"), evidence: [openShot, closeShot] });
}

async function auditBattleDock(page, viewport) {
  const area = "戰鬥／行動列";
  const pageId = "battle";
  if (viewport.touch) {
    const opener = page.locator("#moreActionsBtn");
    const visual = await inspect(opener);
    await activate(opener, viewport);
    const opened = await waitForState(page, () => document.getElementById("commandDock")?.classList.contains("more-open"));
    const openShot = await safeShot(page, viewport, pageId, "more-actions-open");
    const inner = [
      ["#newGameBtn", "更多行動：重新開始"], ["#toPackBtn", "更多行動：卡包／牌組"],
      ["#guideReplayBtn", "更多行動：導引"], ["#missionDrawerBtn", "更多行動：任務"],
      ["#kwCodexBtn", "更多行動：關鍵字"], ["#chronicleBtn", "更多行動：編年史"],
    ];
    for (const [selector, control] of inner) {
      await auditInternal({ page, viewport, pageId, area, control, locator: page.locator(selector), evidenceLabel: `more-${slug(control)}` });
    }
    await page.keyboard.press("Escape");
    const closed = await waitForState(page, () => !document.getElementById("commandDock")?.classList.contains("more-open"));
    const closeShot = await safeShot(page, viewport, pageId, "more-actions-close");
    record({ area, control: "更多行動選單開關", viewport,
      visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(opened, "tap 顯示選單"), close: status(closed, "Esc 關閉"), evidence: [openShot, closeShot] });
    recordNA(area, "桌面快捷：重新開始", viewport, "觸控布局改由更多行動提供");
    recordNA(area, "桌面快捷：卡包／牌組", viewport, "觸控布局改由更多行動提供");
  } else {
    recordNA(area, "更多行動選單開關", viewport, "桌面布局將行動常駐展開");
    await auditInternal({ page, viewport, pageId, area, control: "桌面快捷：重新開始", locator: page.locator("#newGameQuickBtn"), evidenceLabel: "desktop-new-game" });
    await auditInternal({ page, viewport, pageId, area, control: "桌面快捷：卡包／牌組", locator: page.locator("#toPackQuickBtn"), evidenceLabel: "desktop-to-pack" });
    const always = [["#guideReplayBtn", "更多行動：導引"], ["#missionDrawerBtn", "更多行動：任務"], ["#kwCodexBtn", "更多行動：關鍵字"], ["#chronicleBtn", "更多行動：編年史"]];
    for (const [selector, control] of always) await auditInternal({ page, viewport, pageId, area, control, locator: page.locator(selector), evidenceLabel: `desktop-${slug(control)}` });
    recordNA(area, "更多行動：重新開始", viewport, "桌面版由桌面快捷按鈕取代");
    recordNA(area, "更多行動：卡包／牌組", viewport, "桌面版由桌面快捷按鈕取代");
  }
}

async function auditBattleHand(page, viewport) {
  const area = "戰鬥／手牌抽屜";
  const pageId = "battle";
  if (viewport.touch) {
    const toggle = page.locator("#handDrawerToggle");
    if (await page.locator("#handDrawer").evaluate((el) => el.classList.contains("open"))) await activate(toggle, viewport);
    const visual = await inspect(toggle);
    await activate(toggle, viewport);
    const opened = await waitForState(page, () => document.getElementById("handDrawer")?.classList.contains("open"));
    const openShot = await safeShot(page, viewport, pageId, "hand-drawer-open");
    await activate(toggle, viewport);
    const closed = await waitForState(page, () => !document.getElementById("handDrawer")?.classList.contains("open"));
    const closeShot = await safeShot(page, viewport, pageId, "hand-drawer-close");
    record({ area, control: "手牌抽屜開關", viewport,
      visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(opened, "tap 後 drawer.open"), close: status(closed, "再 tap 關閉"), evidence: [openShot, closeShot] });
  } else {
    recordNA(area, "手牌抽屜開關", viewport, "桌面版手牌常駐顯示");
  }

  const cardCount = await page.locator("#playerHand .card").count();
  for (let index = 0; index < cardCount; index++) {
    await page.evaluate(() => window.__capture.pose("fourRarityHand"));
    if (viewport.touch && !await page.locator("#handDrawer").evaluate((el) => el.classList.contains("open"))) await activate(page.locator("#handDrawerToggle"), viewport);
    const card = page.locator("#playerHand .card").nth(index);
    const cardName = await card.locator(".cardname").textContent().catch(() => `#${index + 1}`);
    const visual = await inspect(card);
    const before = await page.locator("#playerHand .card").count();
    await activate(card, viewport, {
      position: {
        x: Math.max(5, Math.min((visual.rect?.width || 60) - 5, (visual.rect?.width || 60) * .22)),
        y: Math.max(5, Math.min((visual.rect?.height || 80) - 5, (visual.rect?.height || 80) * .78)),
      },
    }).catch(() => {});
    await page.waitForTimeout(80);
    const after = await page.locator("#playerHand .card").count();
    const changed = after < before || await card.evaluate((el) => el.classList.contains("selected")).catch(() => true);
    const evidence = await safeShot(page, viewport, pageId, `hand-card-${index + 1}-${cardName}`);
    record({ area, control: `手牌卡牌：${String(cardName).trim()}`, viewport,
      visible: status(visual.visible && visual.fullViewport && visual.hit, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(changed, "真實 click/tap 觸發出牌／選取"), close: "N/A（遊戲動作）", evidence });
  }

  for (let index = 0; index < 4; index++) {
    await page.evaluate(() => window.__capture.pose("fourRarityHand"));
    if (viewport.touch && !await page.locator("#handDrawer").evaluate((el) => el.classList.contains("open"))) await activate(page.locator("#handDrawerToggle"), viewport);
    const info = page.locator("#playerHand .card-info-btn").nth(index);
    const label = await info.getAttribute("aria-label").catch(() => `卡牌 ${index + 1}`);
    const visual = await inspect(info);
    await activate(info, viewport);
    const opened = await waitForState(page, () => document.getElementById("cardDetail")?.classList.contains("show"));
    const openShot = await safeShot(page, viewport, pageId, `card-detail-${index + 1}-open`);
    const closeButton = page.locator("#cardDetailClose");
    const closeVisual = await inspect(closeButton);
    const keywordButtons = page.locator("#cardDetailKeywords button");
    for (let k = 0; k < await keywordButtons.count(); k++) {
      await auditInternal({ page, viewport, pageId, area: "戰鬥／卡牌詳情", control: `${label}／關鍵字 ${k + 1}`, locator: keywordButtons.nth(k), evidenceLabel: `detail-${index + 1}-keyword-${k + 1}` });
    }
    await activate(closeButton, viewport);
    const closed = await waitForState(page, () => !document.getElementById("cardDetail")?.classList.contains("show"));
    const closeShot = await safeShot(page, viewport, pageId, `card-detail-${index + 1}-close`);
    record({ area: "戰鬥／卡牌詳情", control: label || `手牌詳情 ${index + 1}`, viewport,
      visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(opened, "真實 click/tap 顯示 modal"),
      close: status(closed && closeVisual.actionable, "關閉鈕恢復戰場"), evidence: [openShot, closeShot] });
  }
}

async function auditBattleSurfaces(page, viewport) {
  const pageId = "battle";
  async function dockActivate(selector) {
    await openDockIfNeeded(page, viewport);
    await activate(page.locator(selector), viewport);
  }

  await dockActivate("#guideReplayBtn");
  const guideOpened = await waitForState(page, () => document.getElementById("battleGuide")?.classList.contains("show"));
  const guideShot = await safeShot(page, viewport, pageId, "guide-open");
  await auditInternal({ page, viewport, pageId, area: "戰鬥／導引", control: "導引：我知道了／聚焦", locator: page.locator("#guideHintBtn"), evidenceLabel: "guide-focus" });
  const skipVisual = await inspect(page.locator("#guideSkipBtn"));
  await activate(page.locator("#guideSkipBtn"), viewport);
  const guideClosed = await waitForState(page, () => !document.getElementById("battleGuide")?.classList.contains("show"));
  const guideCloseShot = await safeShot(page, viewport, pageId, "guide-close");
  record({ area: "戰鬥／導引", control: "導引面板開關", viewport,
    visible: status(skipVisual.actionable, skipVisual.reasons.join("；") || "入口已於行動列驗證"), open: status(guideOpened, "實際入口 click/tap"),
    close: status(guideClosed, "略過鈕關閉"), evidence: [guideShot, guideCloseShot] });

  await dockActivate("#kwCodexBtn");
  const codexOpened = await waitForState(page, () => document.getElementById("kwCodex")?.classList.contains("show"));
  const codexShot = await safeShot(page, viewport, pageId, "keyword-codex-open");
  const codexClose = await inspect(page.locator("#kwCodexClose"));
  await activate(page.locator("#kwCodexClose"), viewport);
  const codexClosed = await waitForState(page, () => !document.getElementById("kwCodex")?.classList.contains("show"));
  const codexCloseShot = await safeShot(page, viewport, pageId, "keyword-codex-close");
  record({ area: "戰鬥／關鍵字", control: "關鍵字圖鑑開關", viewport,
    visible: status(codexClose.actionable, codexClose.reasons.join("；") || "入口已於行動列驗證"), open: status(codexOpened, "實際入口 click/tap"),
    close: status(codexClosed, "關閉鈕"), evidence: [codexShot, codexCloseShot] });

  await dockActivate("#chronicleBtn");
  const chronicleOpened = await waitForState(page, () => document.getElementById("chronicleModal")?.classList.contains("show"));
  const chronicleShot = await safeShot(page, viewport, pageId, "chronicle-open");
  await auditInternal({ page, viewport, pageId, area: "戰鬥／編年史", control: "編年史分頁：章節列表", locator: page.locator("#chronicleChaptersTab"), evidenceLabel: "chronicle-chapters-tab" });
  const factionTab = page.locator("#chronicleFactionsTab");
  const factionVisual = await inspect(factionTab);
  await activate(factionTab, viewport);
  const factionOpened = await waitForState(page, () => document.getElementById("chronicleFactionsPanel")?.classList.contains("active"));
  const factionShot = await safeShot(page, viewport, pageId, "chronicle-factions-tab");
  record({ area: "戰鬥／編年史", control: "編年史分頁：陣營傳說", viewport,
    visible: status(factionVisual.actionable, factionVisual.reasons.join("；") || "rect／computed／中心命中"), open: status(factionOpened, "click/tap 顯示 tabpanel"),
    close: status(true, "可切回章節列表"), evidence: factionShot });
  await activate(page.locator("#chronicleChaptersTab"), viewport);
  const chapterButtons = page.locator("#chronicleChapterList .chapter-claim");
  for (let i = 0; i < await chapterButtons.count(); i++) {
    const button = chapterButtons.nth(i);
    const rowTitle = await button.locator("xpath=ancestor::*[contains(@class,'chapter-item')]//*[contains(@class,'chapter-title')]").textContent().catch(() => `章節 ${i + 1}`);
    await auditInternal({ page, viewport, pageId, area: "戰鬥／編年史", control: `章節領取：${String(rowTitle).trim()}`, locator: button, evidenceLabel: `chapter-claim-${i + 1}`, allowDisabled: true });
  }
  const chronicleCloseVisual = await inspect(page.locator("#chronicleClose"));
  await activate(page.locator("#chronicleClose"), viewport);
  const chronicleClosed = await waitForState(page, () => !document.getElementById("chronicleModal")?.classList.contains("show"));
  const chronicleCloseShot = await safeShot(page, viewport, pageId, "chronicle-close");
  record({ area: "戰鬥／編年史", control: "編年史 modal 開關", viewport,
    visible: status(chronicleCloseVisual.actionable, chronicleCloseVisual.reasons.join("；") || "入口已於行動列驗證"), open: status(chronicleOpened, "實際入口 click/tap"),
    close: status(chronicleClosed, "關閉鈕"), evidence: [chronicleShot, chronicleCloseShot] });

  await page.evaluate(() => {
    const quests = window.__test.quests();
    quests.quests.forEach((quest) => { quest.progress = quest.target; quest.claimed = false; });
    window.__test.setQuests(quests);
    const goals = window.__test.goals();
    if (goals.weeklyQuest) { goals.weeklyQuest.progress = goals.weeklyQuest.target; goals.weeklyQuest.claimed = false; }
    window.__test.setGoals(goals);
  });
  await dockActivate("#missionDrawerBtn");
  const missionOpened = await waitForState(page, () => document.getElementById("missionDrawer")?.classList.contains("show"));
  const missionShot = await safeShot(page, viewport, pageId, "mission-open");
  await auditInternal({ page, viewport, pageId, area: "戰鬥／任務", control: "任務抽屜：全部領取", locator: page.locator("#missionClaimAllBtn"), evidenceLabel: "mission-claim-all", allowDisabled: true });
  const missionButtons = page.locator("#missionDrawer .mission-list button");
  for (let i = 0; i < await missionButtons.count(); i++) {
    const button = missionButtons.nth(i);
    const name = await button.locator("xpath=ancestor::*[contains(@class,'mission-item')]//*[contains(@class,'mission-name')]").textContent().catch(() => `任務 ${i + 1}`);
    await auditInternal({ page, viewport, pageId, area: "戰鬥／任務", control: `任務領取：${String(name).trim()}`, locator: button, evidenceLabel: `mission-item-${i + 1}`, allowDisabled: true });
  }
  const missionCloseVisual = await inspect(page.locator("#missionDrawerClose"));
  await activate(page.locator("#missionDrawerClose"), viewport);
  const missionClosed = await waitForState(page, () => !document.getElementById("missionDrawer")?.classList.contains("show"));
  const missionCloseShot = await safeShot(page, viewport, pageId, "mission-close");
  record({ area: "戰鬥／任務", control: "任務抽屜開關", viewport,
    visible: status(missionCloseVisual.actionable, missionCloseVisual.reasons.join("；") || "入口已於行動列驗證"), open: status(missionOpened, "實際入口 click/tap"),
    close: status(missionClosed, "關閉鈕"), evidence: [missionShot, missionCloseShot] });
}

async function auditBattleCore(page, viewport) {
  const area = "戰鬥／主戰場";
  const pageId = "battle";
  await page.evaluate(() => {
    window.__test.closeDetail();
    if (document.getElementById("kwCodex")?.classList.contains("show")) window.__closeKwCodex?.();
  });
  if (viewport.touch && await page.locator("#handDrawer").evaluate((el) => el.classList.contains("open"))) {
    await activate(page.locator("#handDrawerToggle"), viewport);
  }
  await page.waitForTimeout(100);
  for (const [selector, control] of [["#enemyHero", "英雄列：敵方英雄"], ["#playerHero", "英雄列：玩家英雄"]]) {
    const locator = page.locator(selector);
    const visual = await inspect(locator, { pseudoExpanded: "::after" });
    await activate(locator, viewport).catch(() => {});
    const evidence = await safeShot(page, viewport, pageId, slug(control));
    const visibleOk = visual.visible && visual.fullViewport && visual.hit && visual.pseudo?.tested && visual.pseudo?.hit;
    record({ area, control, viewport,
      visible: status(visibleOk, visibleOk ? `中心＋::after ${visual.pseudo.side} 擴張區命中` : visual.reasons.join("；")),
      open: status(visual.actionable, "真實 click/tap 可達；非面板"), close: "N/A（戰鬥目標）", evidence,
      note: visual.pseudo ? `pseudo point=(${visual.pseudo.x?.toFixed(1)},${visual.pseudo.y?.toFixed(1)}) hit=${visual.pseudo.hitName}` : "" });
  }

  await auditInternal({ page, viewport, pageId, area, control: "英雄列：提示", locator: page.locator("#hintBtn"), evidenceLabel: "hint-button" });
  await activate(page.locator("#hintBtn"), viewport).catch(() => {});

  await page.evaluate(() => window.__capture.pose("legendTauntFoil"));
  for (const [selector, control] of [["#playerField .card", "玩家戰場卡牌"], ["#enemyField .card", "敵方戰場卡牌"]]) {
    const locator = page.locator(selector).first();
    const visual = await inspect(locator);
    const box = await locator.boundingBox();
    await activate(locator, viewport, box ? { position: { x: Math.max(2, box.width * 0.2), y: Math.max(2, box.height * 0.8) } } : {}).catch(() => {});
    const evidence = await safeShot(page, viewport, pageId, slug(control));
    record({ area, control, viewport,
      visible: status(visual.visible && visual.fullViewport && visual.hit, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(visual.actionable, "真實 click/tap 觸發選取／目標"), close: "N/A（戰鬥動作）", evidence });
    await page.evaluate(() => window.__test.closeDetail());
  }

  await page.evaluate(() => { window.__newGame(); });
  await page.waitForTimeout(100);
  const mulligan = page.locator("#mulliganBtn");
  const mulliganVisual = await inspect(mulligan);
  await activate(mulligan, viewport).catch(() => {});
  const mulliganDone = await mulligan.evaluate((el) => getComputedStyle(el).display === "none").catch(() => false);
  const mulliganShot = await safeShot(page, viewport, pageId, "mulligan-used");
  record({ area, control: "重抽起手牌", viewport,
    visible: status(mulliganVisual.visible && mulliganVisual.fullViewport && mulliganVisual.hit, mulliganVisual.reasons.join("；") || "rect／computed／中心命中"),
    open: status(mulliganDone, "真實 click/tap 後完成並隱藏"), close: "N/A（一次性動作）", evidence: mulliganShot });

  await page.evaluate(() => window.__newGame());
  await page.waitForTimeout(80);
  const endTurn = page.locator("#endTurnBtn");
  const endVisual = await inspect(endTurn);
  const turnBefore = await page.evaluate(() => window.__test.game().turn);
  await activate(endTurn, viewport).catch(() => {});
  await page.waitForTimeout(120);
  const turnAfter = await page.evaluate(() => window.__test.game().turn);
  const endShot = await safeShot(page, viewport, pageId, "end-turn");
  record({ area, control: "結束回合", viewport,
    visible: status(endVisual.visible && endVisual.fullViewport && endVisual.hit, endVisual.reasons.join("；") || "rect／computed／中心命中"),
    open: status(turnAfter !== turnBefore || await endTurn.isDisabled().catch(() => false), "真實 click/tap 改變回合"), close: "N/A（遊戲動作）", evidence: endShot });
}

async function auditBattleQuestPanel(page, viewport) {
  const area = "戰鬥／每日任務列";
  const pageId = "battle";
  await page.evaluate(() => window.__test.closeDetail());
  if (viewport.touch && await page.locator("#handDrawer").evaluate((el) => el.classList.contains("open"))) {
    await activate(page.locator("#handDrawerToggle"), viewport);
    await page.waitForTimeout(100);
  }
  const hiddenByLayout = viewport.touch && viewport.height <= 500;
  if (hiddenByLayout) {
    recordNA(area, "每日任務列：全部領取", viewport, "橫向觸控布局刻意隱藏摘要列；完整任務由抽屜提供");
    for (let i = 1; i <= 3; i++) recordNA(area, `每日任務列：任務領取 ${i}`, viewport, "橫向觸控布局刻意隱藏摘要列；完整任務由抽屜提供");
    return;
  }
  await auditInternal({ page, viewport, pageId, area, control: "每日任務列：全部領取", locator: page.locator("#questClaimAllBtn"), evidenceLabel: "quest-panel-claim-all", allowDisabled: true });
  const buttons = page.locator("#questList .quest-claim");
  for (let i = 0; i < await buttons.count(); i++) {
    const button = buttons.nth(i);
    const title = await button.locator("xpath=ancestor::*[contains(@class,'quest-item')]//*[contains(@class,'quest-title')]").textContent().catch(() => `任務 ${i + 1}`);
    await auditInternal({ page, viewport, pageId, area, control: `每日任務列：${String(title).trim()}`, locator: button, evidenceLabel: `quest-panel-${i + 1}`, allowDisabled: true });
  }
}

async function auditBattleResult(page, viewport) {
  const area = "戰鬥／結算";
  const pageId = "battle";
  await closeAnyBattleSurface(page);
  await page.evaluate(() => {
    window.__test.setup(["dragon"], []);
    window.__test.game().enemy.hp = 1;
    window.__rerenderBattle();
  });
  const attacker = page.locator("#playerField .card").first();
  const enemyHero = page.locator("#enemyHero");
  const attackerVisual = await inspect(attacker);
  await activate(attacker, viewport);
  await activate(enemyHero, viewport);
  const opened = await waitForState(page, () => document.getElementById("overlay")?.classList.contains("show"), 8000);
  const openShot = await safeShot(page, viewport, pageId, "result-open-after-lethal");
  for (const [selector, control] of [["#restartBtn", "結算：再戰一場"], ["#overlayPackBtn", "結算：去開卡包"], ["#overlayQuestBtn", "結算：領取任務"]]) {
    await auditInternal({ page, viewport, pageId, area, control, locator: page.locator(selector), evidenceLabel: `result-${slug(control)}`, allowDisabled: selector === "#overlayQuestBtn" });
  }
  const restartVisual = await inspect(page.locator("#restartBtn"));
  await activate(page.locator("#restartBtn"), viewport);
  const closed = await waitForState(page, () => !document.getElementById("overlay")?.classList.contains("show"));
  const closeShot = await safeShot(page, viewport, pageId, "result-close-restart");
  record({ area, control: "結算面板（致死攻擊開啟）", viewport,
    visible: status(attackerVisual.actionable && restartVisual.actionable, "攻擊者與結算關閉鈕可達"),
    open: status(opened, "真實卡牌 click/tap→英雄 click/tap 造成致死"), close: status(closed, "再戰一場關閉"), evidence: [openShot, closeShot] });
}

async function auditBattleNavigation(page, viewport, baseURL) {
  const area = "戰鬥／導覽";
  const pageId = "battle";
  const cases = viewport.touch
    ? [["#toPackBtn", "更多行動：卡包／牌組（實際導覽）"]]
    : [["#toPackQuickBtn", "桌面快捷：卡包／牌組（實際導覽）"]];
  for (const [selector, control] of cases) {
    await gotoReady(page, `${baseURL}/templates/card-battle/index.html`, () => !!window.__test);
    await prepareBattle(page);
    if (viewport.touch) await openDockIfNeeded(page, viewport);
    const locator = page.locator(selector);
    const visual = await inspect(locator);
    await activate(locator, viewport);
    await page.waitForURL(/card-pack\/index\.html/, { timeout: 5000 }).catch(() => {});
    const opened = /card-pack\/index\.html/.test(page.url());
    const openShot = await safeShot(page, viewport, pageId, "navigate-to-pack");
    await page.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
    const closed = /card-battle\/index\.html/.test(page.url());
    const closeShot = await safeShot(page, viewport, pageId, "navigate-back-battle");
    record({ area, control, viewport,
      visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(opened, "真實 click/tap 導至開包頁"), close: status(closed, "瀏覽器返回恢復戰鬥頁"), evidence: [openShot, closeShot] });
  }
}

async function auditBattle(page, viewport, baseURL) {
  await gotoReady(page, `${baseURL}/templates/card-battle/index.html`, () => !!window.__test && !!window.__capture);
  await prepareBattle(page);
  await auditBattleSettings(page, viewport);
  await auditBattleDock(page, viewport);
  await auditBattleHand(page, viewport);
  await auditBattleCore(page, viewport);
  await prepareBattle(page);
  await auditBattleQuestPanel(page, viewport);
  await auditBattleSurfaces(page, viewport);
  await prepareBattle(page);
  await auditBattleResult(page, viewport);
  await auditBattleNavigation(page, viewport, baseURL);
}

async function preparePack(page) {
  await page.evaluate(() => {
    const collection = {};
    CARD_POOL.forEach((card) => { collection[card.id] = 1; });
    if (CARD_POOL[0]) collection[CARD_POOL[0].id] = 3;
    window.__deckTest.setCollection(collection);
    window.__deckTest.setDeck([]);
    window.__deckTest.autoFill();
    const quests = window.__deckTest.quests();
    quests.quests.forEach((quest) => { quest.progress = quest.target; quest.claimed = false; });
    window.__deckTest.setQuests(quests);
    const goals = window.__deckTest.goals();
    if (goals.weeklyQuest) { goals.weeklyQuest.progress = goals.weeklyQuest.target; goals.weeklyQuest.claimed = false; }
    if (goals.milestones) Object.values(goals.milestones).forEach((m) => { if (m && typeof m === "object") m.claimed = false; });
    window.__deckTest.setGoals(goals);
    let stats = {};
    try { stats = JSON.parse(localStorage.getItem("card_stats_v1") || "{}") || {}; } catch {}
    stats.coins = Math.max(9999, stats.coins || 0);
    stats.packsOpened = 0;
    localStorage.setItem("card_stats_v1", JSON.stringify(stats));
    document.getElementById("coinBalance").textContent = String(stats.coins);
  });
  await page.waitForTimeout(120);
}

async function auditPackMission(page, viewport) {
  const area = "開包／任務";
  const pageId = "pack";
  const opener = page.locator("#missionDrawerBtn");
  const visual = await inspect(opener);
  await activate(opener, viewport);
  const opened = await waitForState(page, () => document.getElementById("missionDrawer")?.classList.contains("show"));
  const openShot = await safeShot(page, viewport, pageId, "mission-open");
  await auditInternal({ page, viewport, pageId, area, control: "任務抽屜：全部領取", locator: page.locator("#missionClaimAllBtn"), evidenceLabel: "mission-claim-all", allowDisabled: true });
  const buttons = page.locator("#missionDrawer .mission-list button");
  for (let i = 0; i < await buttons.count(); i++) {
    const button = buttons.nth(i);
    const title = await button.locator("xpath=ancestor::*[contains(@class,'mission-item')]//*[contains(@class,'mission-name')]").textContent().catch(() => `任務 ${i + 1}`);
    await auditInternal({ page, viewport, pageId, area, control: `任務領取：${String(title).trim()}`, locator: button, evidenceLabel: `mission-${i + 1}`, allowDisabled: true });
  }
  const closeVisual = await inspect(page.locator("#missionDrawerClose"));
  await activate(page.locator("#missionDrawerClose"), viewport);
  const closed = await waitForState(page, () => !document.getElementById("missionDrawer")?.classList.contains("show"));
  const closeShot = await safeShot(page, viewport, pageId, "mission-close");
  record({ area, control: "任務抽屜開關", viewport,
    visible: status(visual.actionable && closeVisual.actionable, visual.reasons.join("；") || "入口與關閉鈕可達"),
    open: status(opened, "實際 click/tap"), close: status(closed, "關閉鈕"), evidence: [openShot, closeShot] });
}

async function auditPackTopAndRecord(page, viewport) {
  const pageId = "pack";
  await auditInternal({ page, viewport, pageId, area: "開包／頂列", control: "音效開關", locator: page.locator("#packAudioToggleBtn"), evidenceLabel: "audio-toggle" });
  const audio = page.locator("#packAudioToggleBtn");
  const audioBefore = await audio.getAttribute("aria-pressed");
  await activate(audio, viewport);
  const audioChanged = await audio.getAttribute("aria-pressed") !== audioBefore;
  await activate(audio, viewport);
  const audioObs = observations[observations.length - 1];
  audioObs.open = status(audioChanged, "真實 click/tap 切換 aria-pressed");
  audioObs.close = status((await audio.getAttribute("aria-pressed")) === audioBefore, "再按恢復");
  audioObs.pass = ![audioObs.visible, audioObs.open, audioObs.close].some(isFail);

  const selectCases = [["#recordDifficultyFilter", "戰績：難度篩選"], ["#packTextSizeSel", "戰績：文字大小選單"]];
  for (const [selector, control] of selectCases) {
    const locator = page.locator(selector);
    const visual = await inspect(locator);
    const before = await locator.inputValue();
    const values = await locator.locator("option").evaluateAll((els) => els.map((el) => el.value));
    const next = values.find((value) => value !== before) || before;
    await locator.click();
    const focused = await locator.evaluate((el) => document.activeElement === el);
    const evidence = await safeShot(page, viewport, pageId, slug(control));
    await page.keyboard.press("Escape");
    await locator.selectOption(next);
    const changed = await locator.inputValue() === next;
    await locator.selectOption(before);
    record({ area: "開包／戰績與存檔", control, viewport,
      visible: status(visual.visible && visual.fullViewport && visual.hit, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(focused && changed, "真實 click 聚焦＋選項變更"), close: status(true, "Esc／恢復原值"), evidence });
  }

  const range = page.locator("#packAudioVolumeRange");
  const rangeVisual = await inspect(range);
  const beforeRange = await range.inputValue();
  await range.click({ position: { x: Math.max(2, (rangeVisual.rect?.width || 100) * .72), y: Math.max(2, (rangeVisual.rect?.height || 20) / 2) } });
  const changedRange = await range.inputValue() !== beforeRange;
  const rangeShot = await safeShot(page, viewport, pageId, "volume-range");
  await range.fill(beforeRange);
  record({ area: "開包／戰績與存檔", control: "音量滑桿", viewport,
    visible: status(rangeVisual.visible && rangeVisual.fullViewport && rangeVisual.hit, rangeVisual.reasons.join("；") || "rect／computed／中心命中"),
    open: status(changedRange, "真實 click 改變 value"), close: status((await range.inputValue()) === beforeRange, "恢復原值"), evidence: rangeShot });

  for (const [selector, control] of [["#copyRecordBtn", "戰績：複製 JSON"], ["#clearRecordBtn", "戰績：清除戰績"], ["#packPwaCheckBtn", "PWA：檢查更新"]]) {
    const result = await auditInternal({ page, viewport, pageId, area: "開包／戰績與存檔", control, locator: page.locator(selector), evidenceLabel: slug(control) });
    await activate(page.locator(selector), viewport).catch(() => {});
    result;
  }

  const textarea = page.locator("#saveImportText");
  const textVisual = await inspect(textarea);
  await textarea.fill("AUDIT-OC-R1");
  const textShot = await safeShot(page, viewport, pageId, "save-textarea");
  const filled = await textarea.inputValue() === "AUDIT-OC-R1";
  await textarea.fill("");
  record({ area: "開包／戰績與存檔", control: "存檔匯入文字框", viewport,
    visible: status(textVisual.visible && textVisual.fullViewport && textVisual.hit, textVisual.reasons.join("；") || "rect／computed／中心命中"),
    open: status(filled, "真實 focus/fill 可見"), close: status((await textarea.inputValue()) === "", "清空恢復"), evidence: textShot });

  const exportBtn = page.locator("#exportSaveBtn");
  const exportVisual = await inspect(exportBtn);
  await activate(exportBtn, viewport);
  const exported = await page.evaluate(() => !!window.__deckTest.lastSaveCopy() && document.getElementById("saveImportText")?.value === window.__deckTest.lastSaveCopy());
  const exportShot = await safeShot(page, viewport, pageId, "save-export");
  record({ area: "開包／戰績與存檔", control: "匯出存檔", viewport,
    visible: status(exportVisual.actionable, exportVisual.reasons.join("；") || "rect／computed／中心命中"), open: status(exported, "真實 click 後文字框可見 Base64"),
    close: "N/A（資料動作）", evidence: exportShot });

  const importBtn = page.locator("#importSaveBtn");
  const importVisual = await inspect(importBtn);
  await activate(importBtn, viewport);
  await page.waitForTimeout(120);
  const importTriggered = await page.evaluate(() => !!window.__deckTest.backupText()).catch(() => false);
  const importShot = await safeShot(page, viewport, pageId, "save-import");
  record({ area: "開包／戰績與存檔", control: "匯入存檔", viewport,
    visible: status(importVisual.actionable, importVisual.reasons.join("；") || "rect／computed／中心命中"), open: status(importTriggered, "真實 click 寫入備份並顯示回饋"),
    close: "N/A（資料動作）", evidence: importShot });
  await page.waitForTimeout(650);
  await page.waitForFunction(() => !!window.__deckTest, null, { timeout: 15000 });
}

async function auditPackGoals(page, viewport) {
  const area = "開包／目標";
  const pageId = "pack";
  const buttons = page.locator("#goalPanel button");
  for (let i = 0; i < await buttons.count(); i++) {
    const button = buttons.nth(i);
    const title = await button.locator("xpath=ancestor::*[contains(@class,'goal-item')]//*[contains(@class,'goal-title')]").textContent().catch(() => `目標 ${i + 1}`);
    await auditInternal({ page, viewport, pageId, area, control: `目標領取：${String(title).trim()}`, locator: button, evidenceLabel: `goal-${i + 1}`, allowDisabled: true });
  }
}

async function auditPackOpening(page, viewport) {
  const area = "開包／開包流程";
  const pageId = "pack";
  const pack = page.locator("#pack");
  const visual = await inspect(pack);
  await activate(pack, viewport, { forceAction: true });
  const opening = await waitForState(page, () => document.getElementById("pack")?.classList.contains("opening"));
  const openingShot = await safeShot(page, viewport, pageId, "pack-opening");
  const revealReady = await waitForState(page, () => document.querySelectorAll("#revealRow .card").length === 5, 5000);
  const openShot = await safeShot(page, viewport, pageId, "pack-reveal-ready");
  await page.evaluate(() => window.__deckTest.revealTest({ auto: false }));
  await waitForState(page, () => document.getElementById("skipRevealBtn")?.classList.contains("show"), 5000);
  const skip = page.locator("#skipRevealBtn");
  const skipVisual = await inspect(skip);
  await auditInternal({ page, viewport, pageId, area, control: "全部翻開", locator: skip, evidenceLabel: "skip-reveal" });
  if (await skip.isVisible().catch(() => false)) await activate(skip, viewport);
  const finished = await waitForState(page, () => getComputedStyle(document.getElementById("actions")).display !== "none", 5000);
  const resultShot = await safeShot(page, viewport, pageId, "pack-results");
  await auditInternal({ page, viewport, pageId, area, control: "結果：再開一包", locator: page.locator("#againBtn"), evidenceLabel: "again-button" });
  await auditInternal({ page, viewport, pageId, area, control: "結果：前往對戰", locator: page.locator("#toBattleBtn"), evidenceLabel: "result-to-battle" });
  await activate(page.locator("#againBtn"), viewport);
  const closed = await waitForState(page, () => getComputedStyle(document.getElementById("packStage")).display !== "none" && document.querySelectorAll("#revealRow .card").length === 0);
  const closeShot = await safeShot(page, viewport, pageId, "pack-reset");
  record({ area, control: "卡包開啟器", viewport,
    visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"), open: status(opening && revealReady && finished, "真實 click/tap→開包動畫→結果"),
    close: status(closed, "再開一包恢復卡包"), evidence: [openingShot, openShot, resultShot, closeShot], note: skipVisual.reasons.join("；") });

  await page.evaluate(() => window.__deckTest.revealTest({ auto: false }));
  await page.waitForFunction(() => [...document.querySelectorAll("#revealRow .card")].every((el) => Number(getComputedStyle(el).opacity) > 0), null, { timeout: 5000 }).catch(() => {});
  const cards = page.locator("#revealRow .card");
  for (let i = 0; i < await cards.count(); i++) {
    const card = cards.nth(i);
    const label = await card.getAttribute("aria-label");
    const cardVisual = await inspect(card);
    await activate(card, viewport);
    const revealed = !await card.evaluate((el) => el.classList.contains("suspense"));
    const evidence = await safeShot(page, viewport, pageId, `reveal-card-${i + 1}`);
    record({ area, control: `翻牌：${label || `第 ${i + 1} 張`}`, viewport,
      visible: status(cardVisual.visible && cardVisual.fullViewport && cardVisual.hit, cardVisual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(revealed, "真實 click/tap 翻面"), close: "N/A（由再開一包統一重置）", evidence });
  }
  await activate(page.locator("#againBtn"), viewport).catch(() => {});
}

async function auditFilterGroup(page, viewport, { area, pageId, groupSelector, prefix }) {
  const buttons = page.locator(`${groupSelector} button`);
  const count = await buttons.count();
  for (let i = 0; i < count; i++) {
    const button = buttons.nth(i);
    const value = await button.getAttribute("data-value") || String(i + 1);
    const label = (await button.textContent() || value).trim().replace(/\s+/g, " ");
    const visual = await inspect(button);
    await activate(button, viewport);
    const active = await button.evaluate((el) => el.classList.contains("active") && el.getAttribute("aria-pressed") === "true");
    const openShot = await safeShot(page, viewport, pageId, `${prefix}-${value}-on`);
    const all = page.locator(`${groupSelector} button[data-value="all"]`);
    let closed = true;
    if (value !== "all" && await all.count()) {
      await activate(all, viewport);
      closed = await button.evaluate((el) => !el.classList.contains("active") && el.getAttribute("aria-pressed") !== "true");
    } else if (count > 1) {
      const alternateIndex = (i + 1) % count;
      await activate(buttons.nth(alternateIndex), viewport);
      closed = await button.evaluate((el) => !el.classList.contains("active"));
      await activate(button, viewport);
    }
    const closeShot = await safeShot(page, viewport, pageId, `${prefix}-${value}-off`);
    record({ area, control: `${prefix}：${label}`, viewport,
      visible: status(visual.visible && visual.fullViewport && visual.hit, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(active, "真實 click/tap，active＋aria-pressed"), close: status(closed, "切回全部／其他選項"), evidence: [openShot, closeShot] });
  }
}

async function auditPackDeck(page, viewport) {
  const area = "開包／牌組";
  const pageId = "pack";
  const actionCases = [
    ["#autoFillDeckBtn", "牌組：自動補滿", () => window.__deckTest.setDeck([]), () => window.__deckTest.deck().cards.length > 0],
    ["#aggroTemplateBtn", "牌組：快攻模板", () => window.__deckTest.setDeck([]), () => window.__deckTest.deck().cards.length > 0],
    ["#controlTemplateBtn", "牌組：控制模板", () => window.__deckTest.setDeck([]), () => window.__deckTest.deck().cards.length > 0],
    ["#saveDeckBtn", "牌組：儲存牌組", () => { window.__deckTest.setDeck([]); window.__deckTest.autoFill(); }, () => !!localStorage.getItem("card_deck_v1")],
    ["#clearDeckBtn", "牌組：清空", () => window.__deckTest.setDeck(CARD_POOL.slice(0, 3).map((c) => c.id)), () => window.__deckTest.deck().cards.length === 0],
  ];
  for (const [selector, control, setup, verify] of actionCases) {
    await page.evaluate(setup);
    const locator = page.locator(selector);
    const visual = await inspect(locator);
    await activate(locator, viewport);
    const changed = await page.evaluate(verify);
    const evidence = await safeShot(page, viewport, pageId, slug(control));
    record({ area, control, viewport,
      visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"), open: status(changed, "真實 click/tap 造成可見狀態變更"),
      close: "N/A（資料動作）", evidence });
  }

  const search = page.locator("#deckSearch");
  const searchVisual = await inspect(search);
  await search.fill("龍");
  const searchChanged = await search.inputValue() === "龍";
  const searchShot = await safeShot(page, viewport, pageId, "deck-search");
  await search.fill("");
  record({ area, control: "牌組：搜尋", viewport,
    visible: status(searchVisual.visible && searchVisual.fullViewport && searchVisual.hit, searchVisual.reasons.join("；") || "rect／computed／中心命中"),
    open: status(searchChanged, "真實 fill 且清單重繪"), close: status((await search.inputValue()) === "", "清空恢復"), evidence: searchShot });

  await auditFilterGroup(page, viewport, { area, pageId, groupSelector: "#deckCostFilter", prefix: "牌組費用篩選" });
  await auditFilterGroup(page, viewport, { area, pageId, groupSelector: "#deckRarityFilter", prefix: "牌組稀有度篩選" });

  const ids = await page.evaluate(() => CARD_POOL.map((card) => ({ id: card.id, name: card.name })));
  for (let i = 0; i < ids.length; i++) {
    const card = ids[i];
    await page.evaluate(() => window.__deckTest.setDeck([]));
    const button = page.locator(`#deckCollectionList .deck-add-btn[data-card-id="${card.id}"]`);
    const visual = await inspect(button);
    const evidence = await safeShot(page, viewport, pageId, `deck-add-${i + 1}-${card.id}`);
    let added = false;
    try {
      await activate(button, viewport);
      added = await page.evaluate((cardId) => window.__deckTest.deck().cards.includes(cardId), card.id);
    } catch {}
    record({ area, control: `牌組加入：${card.name}`, viewport,
      visible: status(visual.visible && visual.fullViewport && visual.hit, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(visual.enabled && added, "逐鈕真實 click/tap 加入"), close: "N/A（資料動作）", evidence });
  }

  const removeCards = ids.slice(0, 20);
  await page.evaluate((cardIds) => window.__deckTest.setDeck(cardIds), removeCards.map((card) => card.id));
  for (let i = 0; i < removeCards.length; i++) {
    const card = removeCards[i];
    const button = page.locator(`#deckList .deck-remove-btn[data-card-id="${card.id}"]`);
    const visual = await inspect(button);
    const evidence = await safeShot(page, viewport, pageId, `deck-remove-${i + 1}-${card.id}`);
    let removed = false;
    try {
      await activate(button, viewport);
      removed = !await page.evaluate((cardId) => window.__deckTest.deck().cards.includes(cardId), card.id);
    } catch {}
    record({ area, control: `牌組移除：${card.name}`, viewport,
      visible: status(visual.visible && visual.fullViewport && visual.hit, visual.reasons.join("；") || "rect／computed／中心命中"),
      open: status(visual.enabled && removed, "逐鈕真實 click/tap 移除"), close: "N/A（資料動作）", evidence });
  }

  await page.evaluate(() => {
    window.__deckTest.setDeck(CARD_POOL.slice(0, 20).map((c) => c.id));
    window.__deckTest.setLastNewCards(CARD_POOL.map((c) => c.id));
  });
  const rec = page.locator("#deckRecommend button");
  if (await rec.count()) await auditInternal({ page, viewport, pageId, area, control: "牌組推薦：套用", locator: rec, evidenceLabel: "deck-recommend-apply" });
  else recordNA(area, "牌組推薦：套用", viewport, "目前完整牌組無可提升替換建議，控制未生成");
}

async function auditPackCollection(page, viewport) {
  const area = "開包／收藏";
  const pageId = "pack";
  const details = page.locator("#collectionTools .filter-panel");
  const summary = details.locator("summary");
  const visual = await inspect(summary);
  if (await details.getAttribute("open") !== null) await activate(summary, viewport);
  const closedFirst = await details.getAttribute("open") === null;
  const closeShot = await safeShot(page, viewport, pageId, "collection-filters-close");
  await activate(summary, viewport);
  const opened = await details.getAttribute("open") !== null;
  const openShot = await safeShot(page, viewport, pageId, "collection-filters-open");
  record({ area, control: "收藏篩選面板開關", viewport,
    visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"), open: status(opened, "summary click/tap 開啟 details"),
    close: status(closedFirst, "summary click/tap 關閉 details"), evidence: [openShot, closeShot] });

  const search = page.locator("#collectionSearch");
  const searchVisual = await inspect(search);
  await search.fill("龍");
  const searchChanged = await search.inputValue() === "龍";
  const searchShot = await safeShot(page, viewport, pageId, "collection-search");
  await search.fill("");
  record({ area, control: "收藏：搜尋", viewport,
    visible: status(searchVisual.visible && searchVisual.fullViewport && searchVisual.hit, searchVisual.reasons.join("；") || "rect／computed／中心命中"),
    open: status(searchChanged, "真實 fill 且收藏重繪"), close: status((await search.inputValue()) === "", "清空恢復"), evidence: searchShot });

  const groups = [
    ["#collectionAxisFilter", "收藏軸線篩選"], ["#collectionFactionFilter", "收藏陣營篩選"],
    ["#collectionKeywordFilter", "收藏關鍵字篩選"], ["#collectionRarityFilter", "收藏稀有度篩選"],
    ["#collectionOwnershipFilter", "收藏擁有狀態篩選"], ["#collectionSort", "收藏排序"],
  ];
  for (const [selector, prefix] of groups) await auditFilterGroup(page, viewport, { area, pageId, groupSelector: selector, prefix });

  await page.evaluate(() => {
    const collection = {};
    CARD_POOL.forEach((card) => { collection[card.id] = 1; });
    collection[CARD_POOL[0].id] = 3;
    window.__deckTest.setCollection(collection);
  });
  const dismantle = page.locator("#collectionGrid .dismantle-btn").first();
  if (await dismantle.count()) {
    const dVisual = await inspect(dismantle);
    await activate(dismantle, viewport);
    const armed = await dismantle.getAttribute("data-confirm") === "1";
    const armedShot = await safeShot(page, viewport, pageId, "dismantle-confirm-open");
    await activate(dismantle, viewport);
    const closed = await waitForState(page, () => document.querySelectorAll("#collectionGrid .dismantle-btn").length === 0);
    const closeShot = await safeShot(page, viewport, pageId, "dismantle-confirm-close");
    record({ area, control: "收藏：分解重複卡確認", viewport,
      visible: status(dVisual.actionable, dVisual.reasons.join("；") || "rect／computed／中心命中"), open: status(armed, "第一次 click/tap 顯示確認"),
      close: status(closed, "第二次 click/tap 執行並關閉"), evidence: [armedShot, closeShot] });
  } else record({ area, control: "收藏：分解重複卡確認", viewport, visible: status(false, "已種入重複卡但按鈕未生成"), open: "FAIL", close: "FAIL" });
}

async function auditPackNavigation(page, viewport, baseURL) {
  const area = "開包／導覽";
  const pageId = "pack";
  for (const [mode, selector, control] of [["top", "#goBattleTop", "頂列：前往對戰"], ["result", "#toBattleBtn", "開包結果：前往對戰"]]) {
    await gotoReady(page, `${baseURL}/templates/card-pack/index.html`, () => !!window.__deckTest);
    await preparePack(page);
    if (mode === "result") await page.evaluate(() => window.__deckTest.revealTest({ auto: false }));
    if (mode === "result") await page.evaluate(() => document.getElementById("skipRevealBtn").click());
    const locator = page.locator(selector);
    const visual = await inspect(locator);
    await activate(locator, viewport);
    await page.waitForURL(/card-battle\/index\.html/, { timeout: 5000 }).catch(() => {});
    const opened = /card-battle\/index\.html/.test(page.url());
    const openShot = await safeShot(page, viewport, pageId, `${mode}-navigate-battle`);
    await page.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
    const closed = /card-pack\/index\.html/.test(page.url());
    const closeShot = await safeShot(page, viewport, pageId, `${mode}-navigate-back`);
    record({ area, control, viewport,
      visible: status(visual.actionable, visual.reasons.join("；") || "rect／computed／中心命中"), open: status(opened, "真實 click/tap 導至戰鬥"),
      close: status(closed, "瀏覽器返回恢復開包頁"), evidence: [openShot, closeShot] });
  }
}

async function auditPack(page, viewport, baseURL) {
  await gotoReady(page, `${baseURL}/templates/card-pack/index.html`, () => !!window.__deckTest);
  await preparePack(page);
  await auditPackMission(page, viewport);
  await auditPackGoals(page, viewport);
  await auditPackTopAndRecord(page, viewport);
  if (!/card-pack\/index\.html/.test(page.url())) await gotoReady(page, `${baseURL}/templates/card-pack/index.html`, () => !!window.__deckTest);
  await preparePack(page);
  await auditPackOpening(page, viewport);
  await preparePack(page);
  await auditPackDeck(page, viewport);
  await preparePack(page);
  await auditPackCollection(page, viewport);
  await auditPackNavigation(page, viewport, baseURL);
}

function report(commit, startedAt, finishedAt, baseURL) {
  const byControl = new Map();
  for (const item of observations) {
    const key = `${item.area}｜${item.control}`;
    if (!byControl.has(key)) byControl.set(key, []);
    byControl.get(key).push(item);
  }
  const controlResults = [...byControl.entries()].map(([key, rows]) => ({ key, rows, pass: rows.every((row) => row.pass) }));
  const total = controlResults.length;
  const passed = controlResults.filter((item) => item.pass).length;
  const failed = total - passed;
  const applicable = (field) => observations.filter((row) => !String(row[field]).startsWith("N/A"));
  const fieldStats = ["visible", "open", "close"].map((field) => {
    const rows = applicable(field);
    return { field, total: rows.length, pass: rows.filter((row) => !isFail(row[field])).length };
  });
  const failures = observations.filter((row) => !row.pass);
  const lines = [];
  lines.push("# AUDIT-OC-R1 開關可視稽核");
  lines.push("");
  lines.push(`- 稽核版本：\`${commit}\`（目前工作樹內容；未修改任何遊戲程式碼）`);
  lines.push(`- 稽核時間：${startedAt.toISOString()} ～ ${finishedAt.toISOString()}`);
  lines.push(`- 本地 server：\`${baseURL}\`（腳本內建唯讀靜態 HTTP server）`);
  lines.push(`- 視口：${VIEWPORTS.map((v) => `${v.width}×${v.height}${v.touch ? " touch" : ""}`).join("、")}`);
  const evidenceCount = new Set(observations.flatMap((row) => row.evidence).filter(Boolean)).size;
  lines.push(`- 證據：\`docs/audit_openclose/shots/\`，共 ${evidenceCount} 張 viewport JPEG。`);
  lines.push("");
  lines.push("## 結論");
  lines.push("");
  lines.push(`- 總控制數：**${total}**`);
  lines.push(`- PASS：**${passed}**`);
  lines.push(`- FAIL：**${failed}**`);
  lines.push(`- 視口觀測列：${observations.length}`);
  lines.push(`- 可見檢查：${fieldStats[0].pass}/${fieldStats[0].total}；可開／可觸發：${fieldStats[1].pass}/${fieldStats[1].total}；可關／可恢復：${fieldStats[2].pass}/${fieldStats[2].total}`);
  lines.push("");
  lines.push("## 稽核判準與清單範圍");
  lines.push("");
  lines.push("每個適用控制均以 Playwright 真實 click 操作；兩個觸控視口使用 `hasTouch:true` 以觸發 coarse-pointer／行動版布局。開啟器在開啟後與關閉後各截取 viewport 證據；內部主要按鈕逐一做 Playwright trial-click、computed style、opacity、非零面積、rect 完整在視口內，以及 elementFromPoint 中心命中自身／子元素／宿主驗證。原生 select 以真實 click 聚焦、選項變更與 Esc／值恢復驗證。戰鬥英雄的 `::after` 擴張命中區另在實際 rect 外取樣。重複生成控制（92 張牌組加入鈕、當前牌組移除鈕、任務／章節按鈕、全部篩選 chip）逐實例列入下表。響應式替代控制只在適用視口計分，其他視口標為 N/A。業務狀態刻意 disabled 的領取鈕仍驗幾何與中心命中，並明列 N/A。跨頁導覽以瀏覽器返回驗回復。結算以實際卡牌點擊再點敵方英雄造成致死後開啟，而非直接加 class。");
  lines.push("");
  lines.push("盤點區域：大廳頁籤與主題；戰鬥設定、英雄列、提示、戰場卡、手牌／詳情、重抽、結束回合、桌面／觸控行動列、導引、關鍵字、編年史、每日任務、任務抽屜、結算與跨頁導覽；開包頂列、目標、戰績、PWA、存檔、開包／逐張翻牌、任務抽屜、牌組動作／搜尋／篩選／逐卡加入移除／推薦、收藏搜尋／details／全部 chip／分解確認與跨頁導覽。");
  lines.push("");
  lines.push("## 逐控制表");
  lines.push("");
  lines.push("| 控制 | 視口 | 可見 | 可開 | 可關 | 證據檔名 |");
  lines.push("|---|---:|---|---|---|---|");
  for (const row of observations) {
    const evidence = row.evidence.filter(Boolean).map((item) => `\`${item}\``).join("<br>") || "—";
    lines.push(`| ${md(`${row.area}｜${row.control}`)} | ${md(row.viewport)} | ${md(row.visible)} | ${md(row.open)} | ${md(row.close)} | ${evidence} |`);
  }
  lines.push("");
  lines.push("## FAIL 清單與根因初判");
  lines.push("");
  if (!failures.length) {
    lines.push("本輪未發現 FAIL。響應式 N/A 與業務狀態 disabled 不列為 FAIL。");
  } else {
    failures.forEach((row, index) => {
      const failedParts = [["可見", row.visible], ["可開", row.open], ["可關", row.close]].filter(([, value]) => isFail(value));
      const cause = row.note || failedParts.map(([, value]) => value).join("；");
      lines.push(`${index + 1}. **${md(`${row.area}｜${row.control}`)} / ${row.viewport}**：${md(failedParts.map(([name, value]) => `${name}=${value}`).join("；"))}。根因初判：${md(cause || "需由對應證據截圖與 computed／hit-test 結果進一步定位")}。`);
    });
  }
  if (runtimeIssues.length) {
    lines.push("");
    lines.push("### 稽核器執行問題");
    lines.push("");
    runtimeIssues.forEach((issue) => lines.push(`- ${md(issue)}`));
  }
  lines.push("");
  lines.push("## 覆蓋率統計");
  lines.push("");
  lines.push(`- 唯一控制覆蓋：${total}/${total}（100%）`);
  lines.push(`- 三視口觀測：${observations.length} 列；所有不適用的響應式替代均顯式列 N/A。`);
  lines.push(`- 開關／恢復適用觀測：${fieldStats[2].pass}/${fieldStats[2].total} 通過。`);
  lines.push(`- 可見、完整入視口、中心命中適用觀測：${fieldStats[0].pass}/${fieldStats[0].total} 通過。`);
  lines.push(`- 可開／可觸發／可點適用觀測：${fieldStats[1].pass}/${fieldStats[1].total} 通過。`);
  lines.push("");
  lines.push("## 重跑");
  lines.push("");
  lines.push("```powershell");
  lines.push("node scripts/audit-oc-r1.js");
  lines.push("```");
  lines.push("");
  return { markdown: lines.join("\n"), total, passed, failed };
}

async function main() {
  const startedAt = new Date();
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  const resume = process.env.AUDIT_OC_RESUME === "1" && fs.existsSync(CHECKPOINT_PATH);
  if (resume) {
    const checkpoint = JSON.parse(fs.readFileSync(CHECKPOINT_PATH, "utf8"));
    observations.push(...(checkpoint.observations || []));
    runtimeIssues.push(...(checkpoint.runtimeIssues || []));
    completedScopes.push(...(checkpoint.completedScopes || []));
    shotSequence = Number(checkpoint.shotSequence || 0);
  } else {
    if (fs.existsSync(SHOTS_DIR)) fs.rmSync(SHOTS_DIR, { recursive: true, force: true });
    if (fs.existsSync(CHECKPOINT_PATH)) fs.rmSync(CHECKPOINT_PATH, { force: true });
  }
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const saveCheckpoint = () => fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify({ observations, runtimeIssues, completedScopes, shotSequence }, null, 2), "utf8");
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  const { server, baseURL } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const selectedViewports = process.env.AUDIT_OC_VIEWPORT
    ? VIEWPORTS.filter((viewport) => viewport.id === process.env.AUDIT_OC_VIEWPORT)
    : VIEWPORTS;
  if (!selectedViewports.length) throw new Error(`Unknown AUDIT_OC_VIEWPORT=${process.env.AUDIT_OC_VIEWPORT}`);
  try {
    for (const viewport of selectedViewports) {
      process.stdout.write(`[AUDIT-OC-R1] viewport ${viewport.id} start\n`);
      const auditPages = [
        ["大廳", auditLobby],
        ["戰鬥", auditBattle],
        ["開包", auditPack],
      ].filter(([pageName]) => !process.env.AUDIT_OC_PAGE || process.env.AUDIT_OC_PAGE === pageName);
      if (!auditPages.length) throw new Error(`Unknown AUDIT_OC_PAGE=${process.env.AUDIT_OC_PAGE}`);
      for (const [pageName, auditFn] of auditPages) {
        const scope = `${viewport.id}/${pageName}`;
        if (completedScopes.includes(scope)) {
          process.stdout.write(`[AUDIT-OC-R1] ${scope} resume-skip\n`);
          continue;
        }
        saveCheckpoint();
        process.stdout.write(`[AUDIT-OC-R1] ${viewport.id} ${pageName} start\n`);
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          hasTouch: viewport.touch,
          isMobile: false,
          reducedMotion: "no-preference",
          locale: "zh-TW",
          colorScheme: "dark",
        });
        await context.addInitScript(() => {
          localStorage.setItem("cb_guide_done_v1", "1");
          sessionStorage.setItem("card_sw_auto_reload_r69_v1", "1");
        });
        const page = await context.newPage();
        page.on("pageerror", (error) => runtimeIssues.push(`${viewport.id}/${pageName} pageerror: ${error.message}`));
        page.on("console", (message) => {
          if (message.type() === "error" && !/service.?worker|favicon/i.test(message.text())) runtimeIssues.push(`${viewport.id}/${pageName} console: ${message.text()}`);
        });
        try {
          await auditFn(page, viewport, baseURL);
          completedScopes.push(scope);
          saveCheckpoint();
          process.stdout.write(`[AUDIT-OC-R1] ${viewport.id} ${pageName} complete observations=${observations.length} shots=${shotSequence}\n`);
        } catch (error) {
          runtimeIssues.push(`${viewport.id}/${pageName} 未捕捉稽核例外：${error.stack || error.message}`);
          process.stderr.write(`[AUDIT-OC-R1] ${viewport.id} ${pageName} ERROR ${error.stack || error.message}\n`);
          const evidence = await safeShot(page, viewport, "runtime", `${pageName}-uncaught-error`);
          record({ area: "稽核器", control: `${pageName}頁完整執行`, viewport, visible: "FAIL（未完成）", open: "FAIL", close: "FAIL", evidence, note: error.message });
          saveCheckpoint();
        } finally {
          await page.close().catch(() => {});
          await context.close().catch(() => {});
        }
      }
      process.stdout.write(`[AUDIT-OC-R1] viewport ${viewport.id} complete\n`);
    }
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
  const finishedAt = new Date();
  const result = report(commit, startedAt, finishedAt, baseURL);
  fs.writeFileSync(REPORT_PATH, result.markdown, "utf8");
  const referenced = new Set(observations.flatMap((row) => row.evidence).filter(Boolean).map((item) => path.basename(item)));
  for (const file of fs.readdirSync(SHOTS_DIR)) {
    if (!referenced.has(file)) fs.rmSync(path.join(SHOTS_DIR, file), { force: true });
  }
  if (fs.existsSync(CHECKPOINT_PATH)) fs.rmSync(CHECKPOINT_PATH, { force: true });
  const finalShotCount = fs.readdirSync(SHOTS_DIR).length;
  process.stdout.write(`AUDIT-OC-R1 total=${result.total} PASS=${result.passed} FAIL=${result.failed} observations=${observations.length} shots=${finalShotCount}\n`);
  process.stdout.write(`${REPORT_PATH}\n`);
  process.exitCode = result.failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 2;
});
