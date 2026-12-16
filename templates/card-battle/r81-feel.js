/* R81 核心手感：手牌規則摘要。
 * 手牌寬度只放得下 6～8 個字，原本的風味文字會被截成「登場即…」。
 * 這裡把卡牌的關鍵字與主要效果整理成「衝鋒·劇毒」「全敵2傷」這類短句；完整敘述仍在「詳」與觸控確認面板。 */
(function (root) {
  "use strict";
  const TRIGGER_KEYWORDS = ["battlecry", "deathrattle"];
  const MAX_TOKENS = 3;
  const MAX_CHARS = 11;

  function effectToken(card) {
    const text = String(card.text || "");
    let m;
    if ((m = text.match(/敵方英雄造成\s*(\d+)\s*點傷害/))) return "英雄" + m[1] + "傷";
    if ((m = text.match(/所有敵方(?:隨從|手下)造成\s*(\d+)\s*點傷害/))) return "全敵" + m[1] + "傷";
    if ((m = text.match(/造成\s*(\d+)\s*點傷害/))) return m[1] + "點傷害";
    if ((m = text.match(/恢復\s*(\d+)\s*點/))) return "回復" + m[1];
    if ((m = text.match(/抽\s*(\d+)\s*張/))) return "抽" + m[1];
    if ((m = text.match(/獲得\s*(\d+)\s*點額外法力/))) return "+" + m[1] + "法力";
    if ((m = text.match(/\+(\d+)\/\+(\d+)/))) return "+" + m[1] + "/+" + m[2];
    if ((m = text.match(/攻擊\s*\+(\d+)/))) return "攻+" + m[1];
    if (/綿羊/.test(text)) return "變綿羊";
    if (/靜默/.test(text)) return "靜默";
    if (/重生/.test(text)) return "重生";
    if (/召喚/.test(text)) return "召喚";
    if (/聖盾/.test(text) && card.type === "spell") return "給聖盾";
    if (/生命/.test(text) && card.type === "spell") return "+生命";
    return "";
  }

  function brief(card, keywords) {
    if (!card) return "";
    const table = keywords || root.KEYWORDS || {};
    const kws = (card.keywords || []).filter((k) => table[k]);
    const effect = effectToken(card);
    const tokens = [];
    // 觸發型關鍵字（戰吼／亡語）後面直接接效果，讓玩家一眼看到「戰吼回復2」。
    const trigger = kws.find((k) => TRIGGER_KEYWORDS.includes(k));
    kws.filter((k) => !TRIGGER_KEYWORDS.includes(k)).forEach((k) => tokens.push(table[k].label));
    if (trigger) tokens.push(table[trigger].label + (effect || ""));
    // 沒有戰吼／亡語的隨從，效果多半已由關鍵字表達；只在沒有關鍵字時才補效果，避免把風味文字誤讀成規則。
    else if (effect && (card.type === "spell" || !tokens.length)) tokens.push(effect);
    if (!tokens.length && card.type === "minion" &&
        Number.isFinite(card.attack) && Number.isFinite(card.health)) {
      tokens.push("攻" + card.attack, "血" + card.health);
    }
    const unique = [...new Set(tokens.filter((t) => !tokens.some((o) => o !== t && o.includes(t) && o.length > t.length)))];
    tokens.length = 0; tokens.push(...unique);
    let out = tokens.slice(0, MAX_TOKENS).join("·");
    while (out.length > MAX_CHARS && tokens.length > 1) { tokens.pop(); out = tokens.join("·"); }
    return out;
  }

  const api = Object.freeze({ brief, effectToken, MAX_CHARS });
  if (typeof window !== "undefined") window.CardR81 = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
