/* Tiderend Cards — shared deterministic combat engine.
 * Use in the browser after cards.js and core.js, or require() on the server.
 * No UI timers, browser state, device time, random animation draws or storage.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../templates/card-battle/core.js'), require('../templates/card-battle/cards.js'), require('./voyage-rules.js'));
  } else {
    root.TideBattle = factory(root.CardCore, root, root.TideVoyage);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core, Cards, Voyage) {
  'use strict';

  const RULES_VERSION = 'tiderend-battle-2';
  // Finished replays and unfinished battles keep the rules they started with.
  // Every tunable difference lives here; the resolution code below is shared.
  const FIRST_RULES = 'tiderend-battle-1';
  const rulebook = Object.freeze({
    [FIRST_RULES]: Object.freeze({ controlSpellKill:false, second:null }),
    [RULES_VERSION]: Object.freeze({
      // Control also charges when a friendly spell removes an enemy unit.
      controlSpellKill:true,
      // The side that acts second opens with extra resources, once.
      second:Object.freeze({ cards:2, mana:2, tide:2 }),
    }),
  });
  const supports = version => Object.prototype.hasOwnProperty.call(rulebook, version);
  const MAX_ACTIONS = 1024;
  const MAX_TURNS = 60;
  const list = text => text.split(' ');
  const double = text => list(text).flatMap(id => [id, id]);
  const presets = {
    aggro: double('emberpup wolf sparkSquire frontScout packHowler dawnRider firebolt battleDrummer thunderRoc linebreaker'),
    spell: double('footman arcaneApprentice flameBurst arcaneWeaver frostChanneler frost emberVolley firebolt voidTithe arcaneInfusion'),
    guard: double('footman knight guardian paladin cleric bannerGuard watchtowerBowman dawnRider arcaneInfusion lightning'),
    death: [...double('footman graveScribe lich emberpup wolf knight firebolt shieldUp arcaneInfusion'), 'ladyAshenBell', 'phoenix'],
    control: [...double('footman shieldUp scoutInterrogator frostReaver linebreaker polymorph lightning watchtowerBowman silenceOne'), 'heroIsoldLongdusk', 'captainGreywake'],
  };
  const styles = Object.freeze(Object.keys(presets));
  const opponents = {
    op_ser_halden: {
      hero: 'heroSerHalden', style: 'guard',
      deck: [...double('footman archer cleric knight frontScout sparkSquire mage shieldUp heal'), 'golem', 'heroSerHalden'],
    },
    op_scarra: {
      hero: 'heroScarra', style: 'aggro',
      deck: [...double('emberpup wolf firebolt frostBiter packHowler linebreaker thunderRoc battleDrummer frenzyCub'), 'heroScarra', 'griffin'],
    },
    op_magister_vey: {
      hero: 'heroMagisterVey', style: 'spell',
      deck: [...double('arcaneApprentice watchtowerBowman arcaneWeaver frostChanneler firebolt iceNeedle flameBurst thunderClap voidTithe'), 'heroMagisterVey', 'highArchivist'],
    },
    op_rune: {
      hero: 'heroRuneFrostfang', style: 'control',
      deck: [...double('frostBiter frostfangDire soulfrostRaven frostReaver glaciarchWarden iceNeedle mooncat frost saltShieldSquire'), 'heroRuneFrostfang', 'frostboundTyrant'],
    },
    op_isold: {
      hero: 'heroIsoldLongdusk', style: 'death',
      deck: [...double('mooncat graveScribe duskwrightBat dawnRider lich toxinViper abyssWalker voidTithe firebolt'), 'heroIsoldLongdusk', 'ladyAshenBell'],
    },
    op_moen: {
      hero: 'heroMoenTidearbiter', style: 'guard',
      deck: [...double('footman arcaneVeil frostBiter dawnRider knight guardian ragingBrute lightning arcaneInfusion'), 'heroMoenTidearbiter', 'captainGreywake'],
    },
  };
  const normalRoute = Object.keys(opponents).slice(0, 5);
  const seaRoute = list('op_scarra op_magister_vey op_ser_halden op_isold op_moen');
  const relics = list('compass shell lantern');
  const modes = list('adventure trial fair boss endless');
  const weekly = {
    1:[['shield','op_ser_halden'],['shelter','op_scarra'],[null,'op_moen']],
    2:[['shelter','op_scarra'],['shield','op_ser_halden'],[null,'op_magister_vey']],
  };
  const cardMap = new Map(Cards.CARD_POOL.map(c => [c.id, c]));
  const has = (c, k) => Boolean(c && c.keywords && c.keywords.includes(k));
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const other = side => side === 'player' ? 'enemy' : 'player';
  function defaultDeck(style = 'aggro') {
    if (!styles.includes(style)) throw Error('unknownStyle');
    return presets[style].slice();
  }

  function seedNumber(seed) {
    let h = 2166136261;
    const text = String(seed);
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  // All state needed for the next roll survives JSON serialization.
  function random(s) {
    let x = s.rng = (s.rng + 0x6d2b79f5) >>> 0;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  function rngFor(s) {
    const rng = () => random(s);
    rng.uid = () => 't' + (++s.serial);
    return rng;
  }
  function shuffle(s, deck) {
    for (let i = deck.length - 1; i > 0; --i) {
      const j = Math.floor(random(s) * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  }
  function makeCard(id, uid, slot) {
    const spec = cardMap.get(id);
    if (!spec) throw Error('unknownCard');
    const card = { ...spec, keywords: [...(spec.keywords || [])], uid, slot };
    if (card.type === 'minion') card.maxHealth = card.health;
    return card;
  }
  function deckIsLegal(ids) {
    if (!Array.isArray(ids) || ids.length !== Core.DECK_SIZE) return false;
    const count = new Map();
    for (const id of ids) {
      const spec = cardMap.get(id);
      if (!spec) return false;
      const n = (count.get(id) || 0) + 1;
      if (n > (spec.rarity === 'legendary' ? 1 : 2)) return false;
      count.set(id, n);
    }
    return true;
  }
  function side(name, hp, ids) {
    if (!deckIsLegal(ids)) throw Error('illegalDeck');
    return {
      side: name, hp, maxHp: hp, mana: 0, manaMax: 0, fatigue: 0, tide: 0, tidebreaksUsed: 0,
      hand: [], field: [], deck: ids.map((id, i) => makeCard(id, name[0] + i, i)),
    };
  }
  function setupRelics(s, opts) {
    if (s.mode === 'adventure') {
      const items = opts.relic ? [opts.relic] : [];
      if (!items.every(id => opts.voyage === true ? Voyage.isItem(id) : relics.includes(id))) throw Error('unknownRelic');
      s.relics = items;
      if (opts.upgrade) {
        const { slot, kind } = opts.upgrade;
        if (!Number.isInteger(slot) || slot < 0 || slot > 3 || !['cost','opening'].includes(kind)) throw Error('invalidUpgrade');
        s.upgrades = [{ slot, kind }];
      }
    }
    if (s.mode === 'endless') {
      // Ranked clients cannot carry arbitrary effects in from an adventure.
      const level = Math.min(7, s.stage - 1);
      s.relics = relics.slice(0, Math.ceil(level / 2));
      for (let n = 0; n < Math.min(4, Math.floor(level / 2) + (level === 7 ? 1 : 0)); n++) {
        const card = s.player.deck[n];
        const kind = card.cost >= 2 ? 'cost' : 'opening';
        s.upgrades.push({ slot: n, kind });
      }
    }
    Voyage.equip(s,opts);
    if (s.relics.includes('compass')) s.player.tide = 1;
    for (const u of s.upgrades) {
      const card = s.player.deck[u.slot];
      if (u.kind === 'cost' && card.cost < 2) continue;
      card.upgrade = u.kind;
      if (u.kind === 'cost') card.cost -= 1;
    }
  }
  function deal(s, team, n) {
    shuffle(s, team.deck);
    const picks = [];
    const pull = pred => {
      const i = team.deck.findIndex(pred);
      if (i >= 0) picks.push(team.deck.splice(i, 1)[0]);
    };
    if (team.side === 'player') {
      if (s.voyage?.reserve != null) pull(c => c.slot === s.voyage.reserve);
      for (const u of s.upgrades) {
        if (u.kind === 'opening' && picks.length < n) pull(c => c.slot === u.slot);
      }
      // Avoid empty first turns if an affordable unit is available.
      if (picks.length < n && !picks.some(c => c.cost <= 1 && c.type === 'minion')) {
        pull(c => c.type === 'minion' && c.cost === 1);
      }
    }
    team.deck.push(...picks.reverse());
    for (let k = 0; k < n; k++) team.hand.push(team.deck.pop());
  }
  function setPuzzle(s, id) {
    s.puzzle = id;
    s.mulliganUsed = true;
    s.player.mana = s.player.manaMax = 4;
    const place = (side, cardId, patch) => {
      const c = makeCard(cardId, side.side[0] + 'q' + side.field.length, -1);
      side.field.push(Object.assign(c, { canAttack:true, justPlayed:false }, patch));
    };
    if (id === 'trial') {
      s.player.tide = 4;
      s.enemy.hp = s.enemy.maxHp = 2;
      for (let i = 0; i < 2; i++) {
        place(s.player, 'footman');
        place(s.enemy, 'archer');
      }
    } else if (id === 'shield') {
      s.player.tide = 6;
      s.enemy.hp = s.enemy.maxHp = 2;
      for (let i = 0; i < s.set; i++) {
        place(s.player, 'footman');
        place(s.enemy, 'guardian', { shield:true, health:1 });
      }
    } else {
      s.player.tide = 6;
      for (let i = 0; i < s.set; i++) {
        place(s.player, 'archer');
        place(s.enemy, 'wolf');
      }
    }
  }

  function create(opts = {}) {
    const rules = opts.rules ?? RULES_VERSION;
    if (!supports(rules)) throw Error('unknownRules');
    const book = rulebook[rules];
    const mode = opts.mode ?? 'adventure';
    const stage = opts.stage ?? 1;
    if (!modes.includes(mode) || !Number.isSafeInteger(stage) || stage < 1 || (mode === 'fair' && stage > 3) || (mode === 'adventure' && stage > 5)) throw Error('invalidBattle');
    const seed = opts.seed ?? 1;
    if (!(typeof seed === 'string' || Number.isSafeInteger(seed))) throw Error('invalidSeed');
    const style = mode === 'fair' ? 'guard' : opts.style ?? 'aggro';
    if (!styles.includes(style)) throw Error('unknownStyle');
    const route = opts.region === 'sea' ? seaRoute : normalRoute;
    const set = mode === 'fair' ? (opts.set ?? 1) : null;
    if (mode === 'fair' && set !== 1 && set !== 2) throw Error('unknownSet');
    const enemyId = mode === 'fair' ? weekly[set][stage - 1][1] :
      mode === 'trial' ? 'op_ser_halden' :
      mode === 'endless' ? Object.keys(opponents)[(stage-1) % 6] :
      opts.enemy || (mode === 'boss' ? 'op_isold' : route[stage-1]);
    if (!Object.prototype.hasOwnProperty.call(opponents, enemyId)) throw Error('unknownEnemy');
    const enemyDef = opponents[enemyId];
    const ids = mode === 'fair' ? defaultDeck('guard') : opts.deck ?? defaultDeck(style);
    const retry = mode === 'adventure' && !!opts.retry;
    // 裝置版看完廣告後，下一場冒險開局多 1 點生命。不得由存檔傳入任意加成量。
    const baseHp = retry ? 35 : 30;
    const bonusHp = mode === 'adventure' && !retry && opts.tideBlessing === true
      ? Math.min(1, Math.floor(baseHp * 8 / 100)) : 0;
    const hp = mode === 'adventure' ? [15,18,21,24,30][stage-1] :
      mode === 'endless' ? 21 + Math.min(45, (stage - 1) * 2) :
      mode === 'boss' ? 34 : 28;
    const s = {
      rulesVersion: rules, mode, stage, set, style, enemyId, retry,
      challenge: !!opts.challenge, turn:'player', turnCount:1, over:false, win:false,
      player:side('player', baseHp + bonusHp, ids),
      enemy:side('enemy', hp, enemyDef.deck),
      serial:0, rng:seedNumber(seed), history:[], actionSeq:0,
      relics:[], upgrades:[], shellUsed:false, lanternUsed:false, revived:false,
      mulliganUsed:false, comboCount:0, styleCharged:false, styleGains:0,
      firstFull:0, tideUsed:false, damage:0, netDamage:0,
      stars:0, coins:0, bonus:false, puzzle:null,
    };
    s.enemy.tideRates = mode === 'adventure' ? {
      turn:1, fallen:1, spell:enemyId === 'op_magister_vey' ? 1 : 0,
    } : { ...(Core.OPPONENT_TIDE_RATES[enemyId] || {
      turn:1, fallen:enemyId === 'op_isold' ? 2 : 1, spell:0,
    }) };
    s.player.manaMax = s.player.mana = 1;
    if (mode === 'trial' || (mode === 'fair' && stage < 3)) {
      setPuzzle(s, mode === 'trial' ? 'trial' : weekly[set][stage - 1][0]);
      if (s.player.tide === Core.TIDE_MAX) s.firstFull = 1;
      return s;
    }
    setupRelics(s, opts);
    const second = mode === 'adventure' && opts.first === 'enemy' ? book.second : null;
    deal(s,s.player,Math.min(Core.HAND_LIMIT,(retry ? 5 : 4) + (second ? second.cards : 0) + Voyage.extraCards(s)));
    deal(s,s.enemy,mode === 'adventure' ? (stage === 1 ? 2 : 3) : 4);
    // Paired simulation can change initiative without redealing either deck.
    // Ranked modes never accept a side-order override.
    if (mode === 'adventure' && opts.first === 'enemy') {
      s.turn = 'enemy';
      s.turnCount = 0;
      s.player.mana = s.player.manaMax = 0;
      Core.advanceTurn(s,{phase:'startEnemy'},rngFor(s));
      enemyTurn(s,{capture:false,events:[],frames:[]});
      if (s.voyage && !s.over) s.player.mana += Voyage.extraMana(s);
      if (second && !s.over) {
        s.player.mana += second.mana;
        s.player.tide = Math.min(Core.TIDE_MAX,s.player.tide + second.tide);
      }
    }
    if (s.mode === 'endless') s.enemy.manaMax = Math.min(4, Math.floor((stage-1) / 4));
    return s;
  }

  function cost(s, c, key = 'player') {
    const base = Core.spellCost(s[key], c);
    return key === 'player' && !s.lanternUsed && s.relics.includes('lantern') &&
      c.type === 'spell' && base > 0 ? base - 1 : base;
  }

  function actions(s, key = 'player') {
    if (s.over || s.turn !== key) return [];
    const p = s[key], foe = s[other(key)], out = [];
    if (key === 'player' && !s.mulliganUsed && s.turnCount === 1) out.push({type:'mulligan'});
    for (const c of p.hand) {
      if (cost(s,c,key) > p.mana || (c.type === 'minion' && p.field.length >= Core.MAX_FIELD)) continue;
      const need = c.type === 'spell' ? Core.SPELL_EFFECTS[c.effect]?.needsTarget : c.needsTarget;
      if (need) {
        const pool = need === 'friendlyMinion' ? p.field : foe.field;
        for (const target of pool) out.push({ type:'play', uid:c.uid, target:target.uid });
        if (c.trigger === 'attuneFlexible') out.push({ type:'play',uid:c.uid });
      } else out.push({ type:'play',uid:c.uid });
    }
    const blockers = foe.field.filter(c => has(c,'taunt'));
    for (const c of p.field) {
      if (!c.canAttack || c._cantAttackThisTurn || c.attack <= 0) continue;
      for (const d of blockers.length ? blockers : foe.field) out.push({type:'attack',uid:c.uid,target:d.uid});
      if (!blockers.length && !(c.justPlayed && has(c,'rush') && !has(c,'charge'))) {
        out.push({type:'attack',uid:c.uid,target:'hero'});
      }
    }
    if (Core.canTidebreak(s,key)) out.push({type:'tide',mode:'flood'},{type:'tide',mode:'ebb'});
    out.push({type:'end'});
    return out;
  }

  // Only engine-generated commands are executed. In particular, no action may
  // override its side, cost, damage, or a target legality check.
  function match(input, a) {
    return input && typeof input === 'object' && !Array.isArray(input) &&
      input.type === a.type && input.uid === a.uid && input.mode === a.mode &&
      input.target === a.target && Object.keys(input).every(k => Object.prototype.hasOwnProperty.call(a,k));
  }
  function resolveStyle(s, key, events, before) {
    if (s.puzzle || s.styleCharged) return;
    const removal = s.style === 'control' && key === 'player' && rulebook[s.rulesVersion].controlSpellKill &&
      events.some(e => e.type === 'spellCast' && e.side === 'player');
    const triggered = events.some(e => {
      switch(s.style) {
        case 'aggro': return e.type === 'heroDamage' && e.attackerSide === 'player' && e.attackerUid && e.amount > 0;
        case 'spell': return e.type === 'spellCast' && e.side === 'player';
        case 'guard': return e.type === 'shieldBreak' && before.has(e.uid) &&
          !events.some(x=>x.type==='sunder' && x.targetUid===e.uid);
        case 'death': return e.type === 'deathrattle' && e.side === 'player';
        case 'control': return key === 'player' &&
          ((e.type === 'silence' && before.get(e.uid)?.silence) ||
           (e.type === 'chillbind' && before.get(e.targetUid)?.chill && s.enemy.field.some(c=>c.uid===e.targetUid)) ||
           (removal && e.type === 'dying' && e.side === 'enemy'));
        default: return false;
      }
    });
    if (triggered) {
      s.styleCharged = true; // Cannot bank an unused trigger across a full gauge.
      const gain = Core.gainTide(s.player,1,'style',events);
      s.styleGains += gain;
      events.push({ type:'style',style:s.style,amount:gain,side:'player' });
    }
  }
  function score(s) {
    const won = s.over && s.win;
    s.stars = Core.computeStars({
      won, maxHp:s.player.maxHp, hpLeft:s.player.hp, tidebreaksUsed:Number(s.tideUsed),
    }).count;
    s.bonus = won && s.challenge && s.turnCount <= 8;
    s.coins = won && s.mode === 'adventure' ? 25 + (s.stars - 1) * 10 + (s.bonus ? 5 : 0) + Voyage.prize(s) : 0;
  }
  function settle(s, a, events) {
    if (!s.firstFull && s.player.tide === Core.TIDE_MAX) s.firstFull = s.turnCount;
    let result = null;
    if (s.puzzle) {
      const clear = !s.enemy.field.length;
      if (s.puzzle === 'shelter') {
        if (!s.player.field.length) result = false;
        else if (clear) result = true;
      } else if (s.enemy.hp <= 0) result = clear;
      if (result === null && (a.type === 'end' || !actions(s).some(x=>x.type!=='end'))) result = false;
    } else if (s.enemy.hp <= 0) result = true;
    else if (s.player.hp <= 0 || s.turnCount > MAX_TURNS) result = false;
    if (result !== null) {
      s.over = true;
      s.win = result;
      s.enemy.hp = Math.max(0,s.enemy.hp);
      s.player.hp = Math.max(0,s.player.hp);
      score(s);
      events.push({type:'finish',win:s.win,stars:s.stars,coins:s.coins,bonus:s.bonus});
    }
  }
  function recordProgress(s, events, hp) {
    for (const e of events) {
      if (e.type === 'heroDamage' && e.attackerSide === 'player' && e.defenderSide === 'enemy') {
        const dealt = Math.max(0, Math.min(hp,e.amount));
        hp -= dealt;
        s.netDamage = Math.min(s.enemy.maxHp, s.netDamage + dealt);
        s.damage = Math.max(s.damage,s.netDamage);
      } else if (e.type === 'heroHeal' && e.side === 'enemy') {
        hp += e.amount;
        s.netDamage = Math.max(0, s.netDamage - e.amount);
      } else if (e.type === 'fatigue' && e.side === 'enemy') {
        hp -= e.amount;
      }
    }
  }
  function resolve(s, a, key, batch) {
    const p = s[key], targetKey = other(key);
    const previousHp = s.enemy.hp;
    const rng = rngFor(s);
    let before;
    if (s.style === 'guard') before = new Set(s.player.field.filter(c=>c.shield).map(c=>c.uid));
    if (s.style === 'control') before = new Map(s.enemy.field.map(c=>[c.uid,{
      silence:!!c.shield || c.keywords.length > 0, chill:!(c.cantAttackTurns > 0)
    }]));
    let result;
    if (a.type === 'play') {
      const card = p.hand.find(c=>c.uid===a.uid);
      const lantern = key === 'player' && cost(s,card,key) < Core.spellCost(p,card);
      if (lantern) {
        card.cost--;
        s.lanternUsed = true;
      }
      result = Core.playCard(s,{side:key,cardUid:a.uid,
        targetUid:a.target || (card.trigger === 'attuneFlexible' ? card.uid : undefined),
        deferBattlecry:false},rng);
      if (lantern) result.events.unshift({type:'relic',relic:'lantern',uid:a.uid,side:key});
    } else if (a.type === 'attack') {
      const move = {attackerSide:key, attackerUid:a.uid, defenderSide:targetKey, defenderUid:a.target};
      result = a.target === 'hero' ? Core.resolveHeroAttack(s,move,rng) : Core.resolveAttack(s,move,rng);
    } else if (a.type === 'tide') {
      result = Core.tidebreak(s,{side:key,mode:a.mode},rng);
      if (key === 'player' && result.ok && result.events.some(e=>
        e.type==='tidebreak' || e.type==='shieldGain' || (e.type==='heroHeal' && e.amount>0))) {
        s.tideUsed = true;
      }
    } else if (a.type === 'end') {
      if (s.puzzle) result = {ok:true,events:[]};
      else if (key === 'player') {
        const end = Core.advanceTurn(s,{phase:'endPlayer'},rng);
        result = Core.advanceTurn(s,{phase:'startEnemy'},rng);
        result.events.unshift(...end.events);
      } else {
        s.turnCount++;
        s.styleCharged = false;
        result = Core.advanceTurn(s,{phase:'endEnemy',initialHandDealt:s.turnCount===1},rng);
      }
    } else if (a.type === 'mulligan') {
      const size = p.hand.length;
      p.deck.push(...p.hand.splice(0));
      shuffle(s,p.deck);
      p.hand = p.deck.splice(-size).reverse();
      s.mulliganUsed = true;
      result = {ok:true,events:[{type:'mulligan',side:key}]};
    }
    if (!result?.ok) throw Error('ruleMismatch:' + (result?.reason || 'invalidCommand'));
    const events = result.events;
    if (!s.shellUsed && s.relics.includes('shell')) {
      const summon = events.find(e=>e.type==='minionSummoned' && e.side==='player');
      if (summon) {
        const c = s.player.field.find(m=>m.uid===summon.uid);
        if (c) {
          Core.addShield(c, events);
          s.shellUsed = true;
          events.push({type:'relic',relic:'shell',uid:c.uid,side:'player'});
        }
      }
    }
    if (s.voyage) Voyage.react(s,a,key,events,rng);
    resolveStyle(s,key,events,before);
    recordProgress(s,events,previousHp);
    settle(s,a,events);
    collect(s,key,a,events,batch);
  }
  function collect(s, key, action, events, batch) {
    batch.events.push(...events);
    if (batch.capture) batch.frames.push({side:key,action,events,state:copy(s)});
  }
  function threat(c) {
    return c.attack * (has(c,'windfury') ? 2 : 1) + c.health * .4 +
      (has(c,'poison') ? 2 : 0) + (has(c,'lifesteal') ? 1.4 : 0) + (has(c,'spellpower') ? 1 : 0);
  }
  function heuristic(s,key,a) {
    const side = s[key], foe = s[other(key)];
    const style = key==='player' ? s.style : opponents[s.enemyId].style;
    if (a.type==='mulligan') return -1000;
    if (a.type==='end') return 0;
    if (a.type==='attack') {
      const c = side.field.find(m=>m.uid===a.uid);
      if (a.target==='hero') {
        if (c.attack >= foe.hp) return 10000;
        if (has(c,'bloodtrail') && !c._bloodtrailUsed) return 195;
        return 43 + (style==='aggro' ? 21 : 0) + (foe.hp<=8?25:0) + c.attack * 1.7;
      }
      const t = foe.field.find(m=>m.uid===a.target);
      const trade = !t.shield && (t.health <= c.attack || has(c,'poison'));
      const risk = !c.shield && t.attack>0 && (c.health <= t.attack || has(t,'poison'));
      return (trade ? 59 : 23) + threat(t)*4 + (trade && !risk ? 23 : 0)
        + (has(c,'deathrattle') ? 8 : 0) + (has(c,'frenzy')&&!risk ? 14 : 0)
        - (risk ? threat(c)*3 : 0) - (t.shield ? c.attack*2 : Math.max(0,c.attack-t.health)*2);
    }
    if (a.type==='tide') {
      if (a.mode==='flood') {
        if (foe.hp<=Core.TIDEBREAK_HERO_DAMAGE) return 9000;
        const kills = foe.field.filter(c=>!c.shield && c.health<=1).length;
        return 35 + kills*55 + foe.field.length*7 + (foe.hp<=7 ? 50 : 0);
      }
      const protect = side.field.filter(c=>!c.shield).length;
      const missing = side.maxHp-side.hp;
      if (!protect && missing===0) return -1;
      const danger = foe.field.reduce((sum,c)=>sum+c.attack,0)>=side.hp;
      return protect*21 + Math.min(3,missing)*8 + (danger?90:0) + (style==='guard'?13:0);
    }
    const c = side.hand.find(m=>m.uid===a.uid);
    const fee = cost(s,c,key);
    if (c.type==='minion') {
      const buff = c.trigger==='attuneFlexible' ? threat(side.field.find(x=>x.uid===a.target) || c) : 0;
      return 55 + fee*7 + buff + (has(c,'charge')&&foe.hp<=c.attack&&!Core.hasTaunt(foe.field)?600:0) +
        (has(c,'taunt') && side.hp<=10?24:0) + (has(c,'spellpower')&&style==='spell'?6:0) +
        (has(c,'charge')?9:0) + (c.trigger==='aoeEnemy2'?foe.field.length*8:0);
    }
    const ally = side.field.find(m=>m.uid===a.target);
    const target = foe.field.find(m=>m.uid===a.target);
    if (c.faction==='beacon') return Core.beaconScore(side,foe,c,ally,target);
    if (target) {
      if (c.effect==='polymorph') {
        if (c.silenceOnly && !target.shield && !target.keywords.length) return -2;
        if (threat(target)<3 && !target.shield && !has(target,'taunt')) return -1;
        return 59 + threat(target)*6 + (has(target,'taunt')?15:0);
      }
      const dmg = (c.baseDamage || Number(c.effect.slice(-1))) + Core.spellPower(side) +
        (has(target,'taunt') ? (c.tauntBonusDamage||0) : 0);
      if (target.shield) return 12 - fee;
      return 51 + threat(target)*4 + (dmg>=target.health?24:0)-Math.max(0,dmg-target.health)*4;
    }
    if (ally) {
      if (c.effect==='giveShield') return ally.shield ? -3 : 42 + threat(ally)*5 + (ally.canAttack?26:0);
      if (c.mirrorRime) {
        const delta = Math.max(...side.field.filter(m=>has(m,'taunt')).map(m=>m.health),0) - ally.health;
        return delta <= 0 ? -3 : 45+Math.min(3,delta)*10;
      }
      return 54 + threat(ally)*3 + (ally.canAttack ? 28:0);
    }
    if (c.effect==='nextSpellMinus1') return foe.hp<=2 ? 8000 : 76;
    if (c.effect==='heal5') return side.maxHp-side.hp < 2 ? -2 : 20 + Math.min(5,side.maxHp-side.hp)*10;
    if (c.effect==='mana2') return side.hand.some(x=>x.cost>side.mana && x.cost<=side.mana+2) ? 110 : -4;
    if (c.effect==='draw2') return side.hand.length >= Core.HAND_LIMIT-1 || !side.deck.length ? -4 : 41;
    if (c.effect==='aoe1'||c.effect==='aoe2') {
      const d = Number(c.effect.slice(-1))+Core.spellPower(side);
      const kills=foe.field.filter(x=>!x.shield && x.health<=d).length;
      return foe.field.length ? 21 + kills*39 + foe.field.length*13 : -2;
    }
    return 15;
  }
  function best(s,key) {
    const moves = actions(s,key);
    if (s.puzzle) {
      if (s.puzzle==='shelter') {
        const ebb = moves.find(a=>a.mode==='ebb');
        if (ebb) return ebb;
      }
      const attack = moves.find(a=>a.type==='attack'&&a.target!=='hero' &&
          s[other(key)].field.some(d=>d.uid===a.target &&
          (s.puzzle==='shield' ? d.shield : s.puzzle!=='trial'||d.health===d.maxHealth)));
      return attack || moves.find(a=>a.mode==='flood') || moves.find(a=>a.type==='end') || null;
    }
    let top = -Infinity, bestMove = null;
    for (const a of moves) {
      const score = heuristic(s,key,a);
      if (score > top) { bestMove=a; top=score; }
    }
    return bestMove;
  }
  function hint(s) { return s.over ? null : best(s,'player'); }

  function enemyTurn(s,batch) {
    let remaining = 64;
    while (!s.over && s.turn==='enemy') {
      let a = best(s,'enemy');
      if (!a || --remaining<=0) a = {type:'end'};
      resolve(s,a,'enemy',batch);
    }
  }
  function step(s,input,capture=true) {
    if (!s || s.over || s.turn!=='player' || !supports(s.rulesVersion) || s.history.length >= MAX_ACTIONS) {
      return {ok:false,reason:'closed',events:[],frames:[]};
    }
    const a = actions(s).find(x=>match(input,x));
    if (!a) return {ok:false,reason:'illegal',events:[],frames:[]};
    const batch = {ok:true,capture,frames:[],events:[]};
    s.actionSeq++;
    s.history.push(a);
    if (a.type!=='mulligan') s.mulliganUsed = true;
    resolve(s,a,'player',batch);
    if (!s.over && s.turn==='enemy') enemyTurn(s,batch);
    return batch;
  }
  function revive(s,capture=true) {
    if (!s || s.mode !=='adventure' || !s.over || s.win || s.revived || !supports(s.rulesVersion) || s.turnCount>MAX_TURNS) {
      return {ok:false,reason:'cannotRevive',events:[],frames:[]};
    }
    s.revived=true;
    s.over=false;
    s.history.push({type:'revive'});
    s.actionSeq++;
    s.player.hp=Math.ceil(s.player.maxHp/2);
    const events=[{type:'revive',side:'player',hp:s.player.hp}];
    if (s.turn==='enemy') {
      // End the opponent's remaining sequence without drawing a second time
      // or triggering fatigue before the player can act.
      s.turnCount++;
      s.styleCharged=false;
      const resumed=Core.advanceTurn(s,{phase:'endEnemy',resumeFromDefeat:true},rngFor(s));
      events.push(...resumed.events);
    }
    const batch={ok:true,capture,events:[],frames:[]};
    collect(s,'player',{type:'revive'},events,batch);
    return batch;
  }
  function replay(opts,history) {
    if (!Array.isArray(history)||history.length>MAX_ACTIONS) throw Error('badHistory');
    const s = create(opts);
    for (const a of history) {
      const result = match(a,{type:'revive'}) ? revive(s,false) : step(s,a,false);
      if (!result.ok) throw Error('replay:'+result.reason);
    }
    return s;
  }
  function preview(s,a) {
    const projected=copy(s);
    const result = step(projected,a,false);
    return result.ok ? {state:projected,events:result.events} : null;
  }

  return Object.freeze({
    RULES_VERSION, FIRST_RULES, supports, MAX_ACTIONS, MAX_TURNS, styles, opponents, defaultDeck, deckIsLegal,
    create, cost, actions, hint, preview, step, revive, replay,
  });
});
