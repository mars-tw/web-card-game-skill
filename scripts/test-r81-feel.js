/* R81 核心手感：規則摘要與版本守門（純 Node，不開瀏覽器） */
const fs = require('fs');
const path = require('path');
const R = path.resolve(__dirname, '..');
const { CARD_POOL, KEYWORDS } = require('../templates/card-battle/cards.js');
const R81 = require('../templates/card-battle/r81-feel.js');
let checks = 0, failed = 0;
const check = (ok, msg) => { checks++; if (ok) console.log('PASS ' + msg); else { failed++; console.error('FAIL ' + msg); } };

const briefs = CARD_POOL.map((c) => [c, R81.brief(c, KEYWORDS)]);
check(briefs.length === 92, '92 張卡都有摘要結果');
check(briefs.every(([, b]) => b.length <= R81.MAX_CHARS), `摘要都不超過 ${R81.MAX_CHARS} 字`);
check(briefs.every(([, b]) => new Set(b.split('·')).size === b.split('·').length), '摘要不重複同一個詞');
check(briefs.filter(([c]) => c.type === 'spell').every(([, b]) => b.length > 0), '每張法術都有效果摘要');
check(briefs.filter(([c]) => (c.keywords || []).length).every(([, b]) => b.length > 0), '有關鍵字的隨從都有摘要');
check(briefs.every(([c, b]) => !(c.keywords || []).includes('taunt') || b.includes('嘲諷')), '嘲諷隨從的摘要都含「嘲諷」（手牌不再疊徽記）');
const expect = { wolf: '衝鋒', firebolt: '3點傷害', cleric: '戰吼回復2', archmage: '戰吼全敵2傷', raptor: '衝鋒·劇毒', silenceOne: '靜默', voidTithe: '英雄2傷', tacticalRequisition: '抽2', polymorph: '變綿羊', lich: '亡語召喚', heroScarra: '衝鋒·血跡' };
for (const [id, want] of Object.entries(expect)) check(R81.brief(CARD_POOL.find((c) => c.id === id), KEYWORDS) === want, `${id} 摘要為「${want}」`);
check(R81.brief(CARD_POOL.find((c) => c.id === 'archer'), KEYWORDS) === '攻2·血2', '白板隨從只用攻血數值，不將風味文字當規則');
check(briefs.every(([, b]) => b.length > 0), '全部 92 張手牌都有非空白摘要');

const pkg = require('../package.json');
check(pkg.version === '0.34.0', 'release version 0.34.0');
const sw = fs.readFileSync(path.join(R, 'sw.js'), 'utf8');
check(sw.includes('const CACHE_VERSION = "card-battle-r84-v1"'), 'PWA cache revision card-battle-r84-v1');
check(['js', 'css'].every((ext) => sw.includes(`templates/card-battle/r81-feel.${ext}?v=card-battle-r84-v1`)), 'R81 檔案納入離線預快取');
const html = fs.readFileSync(path.join(R, 'templates/card-battle/index.html'), 'utf8');
check(html.indexOf('r81-feel.js') > -1 && html.indexOf('r81-feel.js') < html.indexOf('battle.js?v='), 'r81-feel.js 在 battle.js 之前載入');
check(html.indexOf('r81-feel.css') > html.indexOf('content-r18.css'), 'r81-feel.css 在最後一層樣式之後');
const legacy = ['index.html', 'sw.js', 'templates/index.html', 'templates/harbor.html', 'templates/card-battle/index.html', 'templates/card-pack/index.html']
  .filter((f) => fs.readFileSync(path.join(R, f), 'utf8').includes('card-battle-content-r19-v1'));
check(legacy.length === 0, '舊 PWA 版號歸零 ' + JSON.stringify(legacy));

console.log(`VERIFIED R81 rules ${checks - failed}/${checks}`);
if (failed) process.exitCode = 1;
