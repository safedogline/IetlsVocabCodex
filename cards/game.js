/* 词灵图鉴 · 抽卡与图鉴逻辑 */
(function () {
  'use strict';

  var DB = window.CARDS;
  var ART = window.CARD_ART;
  var TOPICS = DB.topics;
  var CARDS = DB.cards;
  var RAR = DB.rarities;

  var KEY = 'ielts-cards-v1';
  var PITY_SR = 10;
  var PITY_SSR = 70;

  var XP_GAIN = { N: 12, R: 20, SR: 45, SSR: 90, UR: 200 };
  var XP_DUPE = 4;
  var REFUND = { N: 8, R: 20, SR: 70, SSR: 260, UR: 800 };

  /* ---------- 索引 ---------- */
  var byId = {};
  var byTopic = TOPICS.map(function () { return []; });
  CARDS.forEach(function (c) { byId[c.i] = c; byTopic[c.t].push(c); });

  var ALL = CARDS;
  var RPLUS = CARDS.filter(function (c) { return c.r !== 'N'; });

  function poolFor(pack) {
    if (pack.kind === 'topic') return byTopic[pack.topic];
    if (pack.kind === 'star') return RPLUS;
    return ALL;
  }
  function pickRarity(pack) {
    var odds = pack.kind === 'topic' ? { N: 0.558, R: 0.30, SR: 0.11, SSR: 0.03, UR: 0.002 }
      : pack.kind === 'star' ? { R: 0.44, SR: 0.39, SSR: 0.15, UR: 0.02 }
        : { N: 0.40, R: 0.34, SR: 0.20, SSR: 0.055, UR: 0.005 };
    var r = Math.random(), acc = 0;
    for (var k in odds) { acc += odds[k]; if (r < acc) return k; }
    return 'N';
  }
  /* ---- 重复卡衰减：每抽到一次重复，权重 −34%，到 0 不再出；整包归零则重置 ---- */
  function cardWeight(id) {
    var v = state.w && state.w[id];
    if (typeof v === 'number' && isFinite(v)) return Math.max(0, Math.min(1, v));
    return 1;
  }
  function decayWeight(card) {
    if (!state.w || typeof state.w !== 'object') state.w = {};
    state.w[card.i] = Math.max(0, Math.round((cardWeight(card.i) - 0.34) * 100) / 100);
    return state.w[card.i];
  }
  function packWeightsAllZero(pool) {
    if (!pool.length) return false;
    for (var i = 0; i < pool.length; i++) if (cardWeight(pool[i].i) > 0) return false;
    return true;
  }
  function resetPackWeights(pool) {
    if (!state.w || typeof state.w !== 'object') state.w = {};
    pool.forEach(function (c) { delete state.w[c.i]; });
  }
  function pickWeighted(list) {
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += cardWeight(list[i].i);
    if (total <= 0) return null;
    var r = Math.random() * total, acc = 0;
    for (i = 0; i < list.length; i++) {
      acc += cardWeight(list[i].i);
      if (r < acc) return list[i];
    }
    return list[list.length - 1];
  }
  function pickCard(pack, rarity, exclude) {
    var pool = poolFor(pack);
    /* 整包都衰减到 0：刷新回 100% */
    if (packWeightsAllZero(pool)) resetPackWeights(pool);
    function avoided(c) { return !!(exclude && (exclude[c.i] || exclude['w:' + c.w])); }
    function ok(c) { return cardWeight(c.i) > 0 && !avoided(c); }
    function byRar(r, test) { return pool.filter(function (c) { return c.r === r && test(c); }); }
    function anyRar(test) {
      var order = ['SSR', 'SR', 'R', 'N', 'UR'], l = [];
      for (var i = 0; i < order.length && !l.length; i++) l = byRar(order[i], test);
      return l;
    }
    var list = byRar(rarity, ok);
    if (!list.length) list = anyRar(ok);
    if (!list.length) {
      /* 权重衰减到 0：先刷新权重，再按「回避」规则重挑，
         不能直接丢掉回避，否则会把最后几张有权的卡反复刷出来 */
      resetPackWeights(pool);
      list = byRar(rarity, ok);
      if (!list.length) list = anyRar(ok);
    }
    if (!list.length) {
      /* 稀有度挑不到：退到"整包还没出过的卡"里挑（硬约束，不重复） */
      var fresh = pool.filter(function (c) { return !avoided(c); });
      if (fresh.length) list = fresh;
    }
    if (!list.length) {
      /* 整包在这一轮里已经全部出过一遍：才允许重复（并按权重衰减） */
      openedExhausted = true;
      list = byRar(rarity, function () { return true; });
      if (!list.length) list = pool;
    }
    return pickWeighted(list) || list[Math.floor(Math.random() * list.length)];
  }

  /* ---------- 存档：只写本机浏览器，不经过任何服务器 ---------- */
  var SAVE_PREFIX = 'WLV1.';
  var memStore = {};
  var storageWarned = false;

  function lsGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, val); return true; } catch (e) { return false; }
  }
  function lsOK() {
    try {
      var probe = '__wl_test__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return true;
    } catch (e) { return false; }
  }
  var storageOK = lsOK();

  function readRaw(key) {
    var v = lsGet(key);
    if (v !== null) return v;
    return Object.prototype.hasOwnProperty.call(memStore, key) ? memStore[key] : null;
  }
  function writeRaw(key, val) {
    memStore[key] = val;
    if (lsSet(key, val)) return true;
    if (!storageWarned) {
      storageWarned = true;
      setTimeout(function () {
        toast('本机浏览器禁用了本地存储：存档只在当前页面有效，关掉就丢。建议用设置里的「导出存档码」备份。');
      }, 800);
    }
    return false;
  }

  function fresh() {
    return {
      v: 1, level: 1, xp: 0, ink: 300, ticket: 2, starTicket: 0,
      pity: 0, ssrPity: 0, pulls: 0, packs: 0, tenDone: 0,
      own: {}, ach: {}, w: {}, recent: [], chal: { active: null, pass: {}, ans: 0, all: 0, best: 0, perfect: {} }, born: Date.now()
    };
  }
  var state;
  try {
    var raw = readRaw(KEY);
    state = raw ? JSON.parse(raw) : fresh();
  } catch (e) { state = fresh(); }

  function save() {
    var ok = writeRaw(KEY, JSON.stringify(state));
    var meta = document.getElementById('saveMeta');
    if (meta) meta.textContent = (ok ? '本机 · ' : '仅本页 · ') + new Date().toLocaleTimeString();
  }

  /* ---------- 存档码：用户自己带走，跨设备靠它 ---------- */
  function toB64(text) {
    return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromB64(text) {
    var t = String(text).replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    return decodeURIComponent(escape(atob(t)));
  }
  function normalizeSave(obj) {
    var st = obj && obj.state ? obj.state : obj;
    if (!st || typeof st !== 'object') throw new Error('存档内容为空');
    var out = fresh();
    var LIM = { level: 9999, xp: 5000000, ink: 10000000, ticket: 9999, starTicket: 9999, pity: 999, ssrPity: 999, pulls: 1000000, packs: 1000000, tenDone: 1000000, born: 4102444800000 };
    /* 旧版本存档码字段名不一样（drops/exp/lv…）：做一次别名兼容，
       否则老码导入后墨滴/等级会被 normalize 回初始值（= 用户说的"没导入"） */
    var ALIAS = {
      ink: ['ink', 'drops', 'drip', 'mo', 'inkdrops', 'inkDrops'],
      level: ['level', 'lv'],
      xp: ['xp', 'exp', 'expPoints'],
      ticket: ['ticket', 'tickets', 'coupon'],
      starTicket: ['starTicket', 'starTickets', 'star'],
    };
    var givenKeys = {};
    Object.keys(LIM).forEach(function (k) {
      var raw = st[k];
      if (raw == null && ALIAS[k]) {
        for (var ai = 0; ai < ALIAS[k].length; ai += 1) {
          var cand = ALIAS[k][ai];
          if (st[cand] != null) { raw = st[cand]; break; }
        }
      }
      if (raw == null) return;
      givenKeys[k] = 1;
      var v = Number(raw);
      if (isFinite(v) && v >= 0) out[k] = Math.min(LIM[k], Math.floor(v));
    });
    /* 非枚举字段：告诉 importSave 这份码里到底带了哪些项 */
    try { Object.defineProperty(out, '_given', { value: givenKeys, enumerable: false }); } catch (e) {}
    if (out.level < 1) out.level = 1;
    var own = st.own || {};
    Object.keys(own).forEach(function (id) {
      if (dangerKey(id)) return;
      var v = own[id];
      if (!byId[id]) return;
      if (typeof v === 'number') {
        if (isFinite(v) && v >= 1) out.own[id] = { c: Math.min(99, Math.floor(v)), m: 1, t: Date.now() };
        return;
      }
      if (!v || typeof v !== 'object') return;
      var c = Math.floor(Number(v.c) || 0);
      if (c < 1) return;
      out.own[id] = {
        c: Math.min(99, c),
        m: Math.min(5, Math.max(1, Math.floor(Number(v.m) || 1))),
        t: Math.floor(Number(v.t) || Date.now()),
      };
    });
    var w = st.w || {};
    Object.keys(w).forEach(function (id) {
      if (dangerKey(id) || !byId[id]) return;
      var v = Number(w[id]);
      if (isFinite(v) && v >= 0 && v <= 1) out.w[id] = Math.round(v * 100) / 100;
    });
    var recent = st.recent;
    if (Array.isArray(recent)) {
      recent.slice(0, 8).forEach(function (id) {
        if (byId[id] && out.recent.indexOf(id) < 0) out.recent.push(id);
      });
    }
    var ach = st.ach || {};
    var known = {};
    ACH.forEach(function (a) { known[a.id] = 1; });
    Object.keys(ach).forEach(function (k) { if (!dangerKey(k) && ach[k] && known[k]) out.ach[k] = 1; });
    var chal = st.chal || {};
    var cpass = chal.pass || {};
    Object.keys(cpass).forEach(function (id) {
      if (dangerKey(id) || !byId[id]) return;
      var v = cpass[id];
      out.chal.pass[id] = typeof v === 'number' && isFinite(v) ? Math.floor(v) : 1;
    });
    if (typeof chal.active === 'number' && chal.active >= 0 && chal.active < TOPICS.length) out.chal.active = Math.floor(chal.active);
    ['ans', 'all', 'best'].forEach(function (k) {
      var v = Number(chal[k]);
      if (isFinite(v) && v > 0) out.chal[k] = Math.floor(v);
    });
    var perf = chal.perfect || {};
    Object.keys(perf).forEach(function (k) {
      if (k.charAt(0) === 't') {
        var ti = k.slice(1);
        if (!/^(0|[1-9][0-9]{0,3})$/.test(ti) || !byTopic[Number(ti)]) return;
      } else if (!byId[k]) return;
      if (perf[k]) out.chal.perfect[k] = 1;
    });
    return out;
  }
  function encodeSave() {
    var payload = { app: '词灵图鉴', v: 1, at: Date.now(), state: state };
    return SAVE_PREFIX + toB64(JSON.stringify(payload));
  }
  var DANGER_KEYS = { '__proto__': 1, 'prototype': 1, 'constructor': 1 };
  function dangerKey(k) { return DANGER_KEYS[String(k)] === 1; }
  /* 递归删掉原型链相关的键：JSON 里的 "__proto__" 赋值会改掉对象原型（原型污染） */
  function scrubDeep(v, depth) {
    if (!v || typeof v !== 'object' || depth > 8) return v;
    if (Array.isArray(v)) {
      for (var i = 0; i < v.length; i += 1) v[i] = scrubDeep(v[i], depth + 1);
      return v;
    }
    Object.keys(v).forEach(function (k) {
      if (dangerKey(k)) { try { delete v[k]; } catch (e) {} return; }
      v[k] = scrubDeep(v[k], depth + 1);
    });
    return v;
  }
  /* 二进制/控制字符嗅探：挡住把 zip/png 当存档拖进来的情况 */
  function looksBinary(text) {
    var n = Math.min(text.length, 4096), bad = 0;
    for (var i = 0; i < n; i += 1) {
      var c = text.charCodeAt(i);
      if (c === 0) return true;
      if (c < 9 || (c > 13 && c < 32)) bad += 1;
    }
    return n > 0 && bad / n > 0.02;
  }
  var IMPORT_MAX_FILE = 2 * 1024 * 1024;   /* 文件本身上限 2 MB */
  var IMPORT_MAX_TEXT = 512 * 1024;        /* 解出来的文本上限 512 KB */
  function validateSaveFile(f) {
    if (!f) throw new Error('没有选择文件');
    if (f.size > IMPORT_MAX_FILE) throw new Error('文件过大（上限 2 MB）');
    var name = String(f.name || '').toLowerCase();
    if (name && !/\.(txt|json)$/.test(name)) throw new Error('只接受 .txt / .json 存档文件');
    if (f.type && !/^(text\/|application\/json)/.test(f.type)) throw new Error('文件类型不接受：' + f.type);
  }
  function decodeSave(text) {
    var pretty = String(text == null ? '' : text).replace(/^\uFEFF/, '').trim();
    if (!pretty) throw new Error('存档码为空');
    if (pretty.length > IMPORT_MAX_TEXT) throw new Error('存档内容过大（超过 512 KB）');
    if (looksBinary(pretty)) throw new Error('内容不像文本存档（可能是二进制文件）');
    var obj;
    if (pretty.charAt(0) === '[') throw new Error('存档格式不对（顶层要是一个对象，不能是数组）');
    if (pretty.charAt(0) === '{') {
      try { obj = JSON.parse(pretty); } catch (e) { throw new Error('不是合法的 JSON 存档'); }
    } else {
      var t = pretty.replace(/\s+/g, '');
      if (t.slice(0, SAVE_PREFIX.length) === SAVE_PREFIX) t = t.slice(SAVE_PREFIX.length);
      if (!/^[A-Za-z0-9+/=_-]+$/.test(t)) throw new Error('存档码里有非法字符');
      var raw;
      try { raw = fromB64(t); } catch (e) { throw new Error('存档码解不开（base64 或 UTF-8 损坏）'); }
      if (looksBinary(raw)) throw new Error('存档内容不像文本（可能是二进制文件）');
      try { obj = JSON.parse(raw); } catch (e) { throw new Error('存档码内容不是合法 JSON'); }
    }
    obj = scrubDeep(obj, 0);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('存档格式不对（顶层要是一个对象）');
    if (obj.state != null && (typeof obj.state !== 'object' || Array.isArray(obj.state))) throw new Error('存档里的 state 格式不对');
    var st0 = obj.state && typeof obj.state === 'object' ? obj.state : obj;
    var own0 = obj.own != null ? obj.own : st0.own;
    if (own0 != null && (typeof own0 !== 'object' || Array.isArray(own0))) throw new Error('收藏数据格式不对');
    return normalizeSave(obj);
  }
  function exportSave() {
    var code = encodeSave();
    var box = document.getElementById('saveCode');
    if (box) {
      box.value = code;
      try { box.focus(); box.select(); } catch (e) {}
    }
    return code;
  }
  function refreshAll() {
    refreshHud();
    renderHome();
    renderChallenge();
    renderBinder();
    renderTrophy();
  }
  function importSave(text, merge) {
    var next = decodeSave(text);
    if (merge) {
      Object.keys(next.own).forEach(function (id) {
        var a = state.own[id], b = next.own[id];
        if (!a) { state.own[id] = b; return; }
        state.own[id] = { c: Math.max(a.c || 0, b.c || 0), m: Math.max(a.m || 1, b.m || 1), t: Math.min(a.t || b.t || Date.now(), b.t || a.t || Date.now()) };
      });
      Object.keys(next.ach).forEach(function (k) { state.ach[k] = 1; });
      Object.keys(next.chal.pass).forEach(function (id) {
        var a = state.chal.pass[id], b = next.chal.pass[id];
        state.chal.pass[id] = a ? Math.min(a, b) : b;
      });
      if (state.chal.active == null && next.chal.active != null) state.chal.active = next.chal.active;
      var g1 = (next && next._given) || {};
      ['ink', 'ticket', 'starTicket', 'xp', 'level', 'pity', 'ssrPity'].forEach(function (k) {
        if (g1[k]) state[k] = Math.max(state[k] || 0, next[k] || 0);
      });
      state.pulls += next.pulls;
      state.packs += next.packs;
    } else {
      var keep = {}, g2 = (next && next._given) || {};
      ['ink', 'ticket', 'starTicket', 'xp', 'level', 'pity', 'ssrPity'].forEach(function (k) {
        if (!g2[k]) keep[k] = state[k];
      });
      state = next;
      Object.keys(keep).forEach(function (k) { state[k] = keep[k]; });
    }
    save();
    refreshAll();
    return state;
  }
  function clearSave() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    delete memStore[KEY];
    state = fresh();
    save();
    refreshAll();
    return state;
  }

  if (location.protocol === 'file:') {
    /* 直接双击 html 打开时 localStorage 也按文件域走，这里只提醒存档位置 */
    storageOK = storageOK && true;
  }
  function needXp(level) { return 100 + (level - 1) * 60; }
  function ownedCount() { return Object.keys(state.own).length; }

  /* ---------- 等级 ---------- */
  function addXp(amount) {
    state.xp = Math.min(5000000, Number(state.xp || 0) + amount);
    var ups = 0;
    while (ups < 200 && state.level < 9999 && state.xp >= needXp(state.level)) {
      state.xp -= needXp(state.level);
      state.level++;
      ups++;
      var inkGain = 90 + state.level * 12;
      state.ink += inkGain;
      state.ticket += 1;
      if (state.level % 5 === 0) state.starTicket += 1;
      toast('等级提升 → LV.' + state.level + ' · 墨滴 +' + inkGain + ' · 开包券 +1');
    }
    if (state.level >= 9999) state.xp = 0;
    if (ups) refreshHud();
  }
  function unlocked(pack) { return state.level >= (pack.unlock || 1); }

  /* ---------- 卡包目录 ---------- */
  var PACKS = TOPICS.map(function (t, i) {
    return {
      id: 't' + i, kind: 'topic', topic: i, no: ('0' + (i + 1)).slice(-2),
      name: t.n, en: t.e, count: 3, cost: 48, tenCost: 420, unlock: t.unlock
    };
  });
  PACKS.push({ id: 'featured', kind: 'featured', no: 'SP', tag: 'CURATED', name: '精选', en: 'Curated', count: 5, cost: 220, unlock: 1 });
  PACKS.push({ id: 'star', kind: 'star', no: 'UR', tag: 'STARLIGHT', name: '星光', en: 'Starlight', count: 10, cost: 600, starTicket: true, unlock: 12 });
  PACKS.push({ id: 'endless', kind: 'endless', no: '∞', tag: 'ENDLESS', name: '无尽', en: 'Endless', count: 5, cost: 0, unlock: 1 });
  function packById(id) { return PACKS.filter(function (p) { return p.id === id; })[0]; }

  /* ---------- 装备/稀有度 ---------- */
  function rcolor(r) { return (RAR[r] && RAR[r].color) || '#888'; }
  function rshort(r) { return (RAR[r] && RAR[r].short) || r; }

  /* 义项插画：优先真实插画 cards/art/<卡 id>-<义项序号>.webp，没有才退回程序化 SVG */
  function artArt(c, sense, idx) {
    var imgs = window.CARD_ART_IMAGES || {};
    var key = String(c.i) + '-' + (Number(idx) + 1);
    /* 只用义项级插图：词级兜底会让多义词几张卡共用一张图，看不出义项差别 */
    var src = imgs[key] || '';
    if (src) return '<img class="art-img" src="' + esc(src) + '" alt="" decoding="async">';
    return ART.card(c, topicOf(c), { detail: true, hex: (sense && sense.h) || null, sense: idx });
  }
  function topicOf(card) { return TOPICS[card.t]; }

  /* ---------- 抽卡 ---------- */
  function payFor(pack, mode, ten) {
    var cost = ten ? pack.tenCost : pack.cost;
    if (mode === 'auto' || mode === 'ticket') {
      if (pack.starTicket && state.starTicket > 0) { state.starTicket--; return { kind: 'star' }; }
      if (state.ticket > 0) { state.ticket--; return { kind: 'ticket' }; }
      if (mode === 'ticket') return null;
    }
    if (!cost || state.ink < cost) return null;
    state.ink -= cost;
    return { kind: 'ink', amount: cost };
  }

  /* 一次开包会话里出过的卡：只有关掉开包页（closeOverlay）才清空。
     规则：同一个卡包连续开多少次，都不允许重复出同一张卡；
     关掉再打开＝新会话，才允许重复，且按权重衰减降低概率。 */
  var openedSeen = {};
  var openedExhausted = false;

  function markOpened(card) {
    if (!card) return;
    openedSeen[card.i] = 1;
    openedSeen['w:' + card.w] = 1;
  }

  function pullOne(pack, opts) {
    var endless = !!(opts && opts.endless);
    var rarity;
    if (pack.kind !== 'star') {
      if (state.ssrPity >= PITY_SSR) rarity = 'SSR';
      else if (state.pity >= PITY_SR - 1) rarity = Math.random() < 0.82 ? 'SR' : 'SSR';
      else rarity = pickRarity(pack);
    } else {
      rarity = pickRarity(pack);
    }
    var card = pickCard(pack, rarity, opts && opts.exclude);
    if (!card) return null;
    rarity = card.r;
    if (pack.kind !== 'star') {
      if (rarity === 'SR' || rarity === 'SSR' || rarity === 'UR') state.pity = 0; else state.pity++;
      if (rarity === 'SSR' || rarity === 'UR') state.ssrPity = 0; else state.ssrPity++;
    }
    var fresh_ = !state.own[card.i];
    var refund = 0;
    if (fresh_) {
      state.own[card.i] = { c: 1, m: 1, t: Date.now() };
    } else {
      var rec = state.own[card.i];
      rec.c++; rec.m = Math.min(5, rec.m + 1);
      decayWeight(card);
      if (!endless) { refund = REFUND[card.r]; state.ink += refund; }
    }
    if (!endless) addXp(fresh_ ? XP_GAIN[card.r] : XP_DUPE);
    if (!endless) state.pulls++;
    return { card: card, isNew: fresh_, refund: refund };
  }


  function doPull(pack, n, opts) {
    var endless = !!(opts && opts.endless);
    var results = [], totalRefund = 0, newCount = 0;
    /* 本包互斥 + 最近 8 张回避，避免同一包连出两张、或上一包刚出过又立刻再来 */
    var seen = {};
    Object.keys(openedSeen).forEach(function (k) { seen[k] = 1; });
    (state.recent || []).forEach(function (id) { seen[id] = 1; if (byId[id]) seen['w:' + byId[id].w] = 1; });
    for (var i = 0; i < n; i++) {
      var r = pullOne(pack, { endless: endless, exclude: seen });
      if (!r) break;
      results.push(r);
      seen[r.card.i] = 1; seen['w:' + r.card.w] = 1;
      markOpened(r.card);
      totalRefund += r.refund;
      if (r.isNew) newCount++;
    }
    results.forEach(function (x) {
      state.recent = (state.recent || []).filter(function (id) { return id !== x.card.i; });
      state.recent.unshift(x.card.i);
    });
    state.recent = (state.recent || []).slice(0, 8);
    if (openedExhausted) {
      openedExhausted = false;
      toast('这个卡包本轮已经全部抽过一遍了，再抽会开始重复（关掉重开可重置）');
    }
    if (!endless) { state.packs++; checkAchievements(); }
    save();
    refreshHud();
    return { results: results, refund: totalRefund, newCount: newCount };
  }

  /* ---------- 成就 ---------- */
  var ACH = [
    /* —— 开卷 / 收藏 —— */
    { id: 'first', name: '初次开卷', desc: '打开你的第一个卡包。', rew: 80, test: function () { return state.packs >= 1; } },
    { id: 'c10', name: '十指连心', desc: '图鉴里收下 10 张卡。', rew: 60, test: function () { return ownedCount() >= 10; } },
    { id: 'c50', name: '半架书香', desc: '收下 50 张卡。', rew: 140, test: function () { return ownedCount() >= 50; } },
    { id: 'c200', name: '小有收藏', desc: '收下 200 张卡。', rew: 320, test: function () { return ownedCount() >= 200; } },
    { id: 'c500', name: '半壁词山', desc: '收下 500 张卡。', rew: 700, test: function () { return ownedCount() >= 500; } },
    { id: 'c1000', name: '千词斩', desc: '收下 1000 张卡。', rew: 1500, test: function () { return ownedCount() >= 1000; } },
    { id: 'c2000', name: '两千灯火', desc: '收下 2000 张卡。', rew: 3200, test: function () { return ownedCount() >= 2000; } },
    { id: 'c3674', name: '整座词山', desc: '收齐全库 3674 张卡。', rew: 8888, test: function () { return CARDS.every(function (c) { return !!state.own[c.i]; }); } },
    /* —— 稀有度 —— */
    { id: 'sr1', name: '第一缕金', desc: '抽到第一张 SR。', rew: 60, test: function () { return hasRarity('SR'); } },
    { id: 'sr50', name: '超稀有收藏家', desc: '拥有 50 张 SR 以上。', rew: 260, test: function () { return countR('SR') >= 50; } },
    { id: 'sr300', name: '金线满架', desc: '拥有 300 张 SR 以上。', rew: 900, test: function () { return countR('SR') >= 300; } },
    { id: 'ssr1', name: '极稀有之瞳', desc: '抽到第一张 SSR。', rew: 200, test: function () { return hasRarity('SSR'); } },
    { id: 'ssr20', name: '二十极稀有', desc: '拥有 20 张 SSR 以上。', rew: 700, test: function () { return countR('SSR') >= 20; } },
    { id: 'ur1', name: '至臻 · 首位词王', desc: '抽到第一张 UR「词王」。', rew: 1000, test: function () { return hasRarity('UR'); } },
    { id: 'ur10', name: '十位词王', desc: '抽出 10 张 UR。', rew: 2400, test: function () { return countR('UR') >= 10; } },
    { id: 'ur50', name: '词王册', desc: '集齐 20 张 UR（全库共 37 张）。', rew: 6000, test: function () { return countR('UR') >= 20; } },
    /* —— 主题 / 十连 / 等级 —— */
    { id: 'topic1', name: '一主题全收', desc: '把任意一个主题的卡牌收全。', rew: 600, test: function () { return TOPICS.some(function (t, i) { return byTopic[i].every(function (c) { return !!state.own[c.i]; }); }); } },
    { id: 'topic3', name: '三柜齐整', desc: '收全三个主题的卡牌。', rew: 1800, test: function () { return TOPICS.filter(function (t, i) { return byTopic[i].every(function (c) { return !!state.own[c.i]; }); }).length >= 3; } },
    { id: 'ten1', name: '十连之夜', desc: '完成一次十连开包。', rew: 120, test: function () { return state.tenDone >= 1; } },
    { id: 'ten5', name: '十连老手', desc: '完成 5 次十连开包。', rew: 600, test: function () { return state.tenDone >= 5; } },
    { id: 'lv5', name: '夜巡者', desc: '收藏等级达到 5 级。', rew: 150, test: function () { return state.level >= 5; } },
    { id: 'lv10', name: '博物馆长', desc: '收藏等级达到 10 级。', rew: 400, test: function () { return state.level >= 10; } },
    { id: 'lv20', name: '大馆长', desc: '收藏等级达到 20 级。', rew: 1500, test: function () { return state.level >= 20; } },
    { id: 'packs50', name: '开包五十', desc: '累计开包 50 次。', rew: 500, test: function () { return state.packs >= 50; } },
    { id: 'packs200', name: '开包两百', desc: '累计开包 200 次。', rew: 1800, test: function () { return state.packs >= 200; } },
    { id: 'pulls1000', name: '千抽', desc: '累计抽卡 1000 次。', rew: 1500, test: function () { return state.pulls >= 1000; } },
    /* —— 挑战：答题 —— */
    { id: 'ch_first', name: '初次破题', desc: '挑战里第一次答对。', rew: 100, test: function () { return (state.chal.ans || 0) >= 1; } },
    { id: 'ch_ans10', name: '小试牛刀', desc: '挑战累计答对 10 题。', rew: 200, test: function () { return (state.chal.ans || 0) >= 10; } },
    { id: 'ch_ans50', name: '五十题', desc: '挑战累计答对 50 题。', rew: 600, test: function () { return (state.chal.ans || 0) >= 50; } },
    { id: 'ch_ans200', name: '两百题', desc: '挑战累计答对 200 题。', rew: 2000, test: function () { return (state.chal.ans || 0) >= 200; } },
    { id: 'ch_ans500', name: '五百题 · 铁壁', desc: '挑战累计答对 500 题。', rew: 5000, test: function () { return (state.chal.ans || 0) >= 500; } },
    { id: 'ch_ans1000', name: '千题之光', desc: '挑战累计答对 1000 题。', rew: 10000, test: function () { return (state.chal.ans || 0) >= 1000; } },
    /* —— 挑战：连对 —— */
    { id: 'ch_streak10', name: '连对十题', desc: '一口气连对 10 题。', rew: 300, test: function () { return (state.chal.best || 0) >= 10; } },
    { id: 'ch_streak20', name: '连对二十', desc: '一口气连对 20 题。', rew: 800, test: function () { return (state.chal.best || 0) >= 20; } },
    { id: 'ch_streak30', name: '连对三十', desc: '一口气连对 30 题。', rew: 1600, test: function () { return (state.chal.best || 0) >= 30; } },
    { id: 'ch_streak50', name: '连对五十', desc: '一口气连对 50 题。', rew: 3600, test: function () { return (state.chal.best || 0) >= 50; } },
    /* —— 挑战：掌握 —— */
    { id: 'ch_m1', name: '首个掌握', desc: '掌握第一个单词。', rew: 150, test: function () { return chalTotalPassed() >= 1; } },
    { id: 'ch_m10', name: '掌握十字', desc: '掌握 10 个单词。', rew: 400, test: function () { return chalTotalPassed() >= 10; } },
    { id: 'ch_m50', name: '掌握五十', desc: '掌握 50 个单词。', rew: 1200, test: function () { return chalTotalPassed() >= 50; } },
    { id: 'ch_m100', name: '掌握一百', desc: '掌握 100 个单词。', rew: 2600, test: function () { return chalTotalPassed() >= 100; } },
    { id: 'ch_m300', name: '掌握三百', desc: '掌握 300 个单词。', rew: 7000, test: function () { return chalTotalPassed() >= 300; } },
    /* —— 挑战：通关 —— */
    { id: 'ch_pack1', name: '首包通关', desc: '把一个卡包的单词全部掌握。', rew: 800, test: function () { return chalPacksDone() >= 1; } },
    { id: 'ch_pack3', name: '三包通关', desc: '通关三个卡包。', rew: 2400, test: function () { return chalPacksDone() >= 3; } },
    { id: 'ch_pack5', name: '五包通关', desc: '通关五个卡包。', rew: 4500, test: function () { return chalPacksDone() >= 5; } },
    { id: 'ch_perfect', name: '零失误', desc: '一次挑战零错通关任意卡包。', rew: 3000, test: function () { return chalPerfectCount() >= 1; } },
    { id: 'ch_acc90', name: '九成准头', desc: '累计答对 50 题且正确率 ≥ 90%。', rew: 2000, test: function () { return (state.chal.ans || 0) >= 50 && (state.chal.ans || 0) / (state.chal.all || 1) >= 0.9; } },
  ];
  state = normalizeSave(state); // init-normalize
  function hasRarity(r) { return Object.keys(state.own).some(function (id) { return byId[id] && byId[id].r === r; }); }
  function countR(min) {
    var order = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 };
    return Object.keys(state.own).filter(function (id) { return byId[id] && order[byId[id].r] >= order[min]; }).length;
  }
  function checkAchievements() {
    var got = [];
    ACH.forEach(function (a) {
      if (state.ach[a.id]) return;
      if (a.test()) {
        state.ach[a.id] = Date.now();
        state.ink += a.rew;
        got.push(a);
        toast('成就解锁「' + a.name + '」 · 墨滴 +' + a.rew);
      }
    });
    return got;
  }

  /* ---------- 界面：HUD ---------- */
  function refreshHud() {
    document.getElementById('hudLevel').textContent = state.level;
    document.getElementById('hudInk').textContent = state.ink;
    document.getElementById('hudTicket').textContent = state.ticket;
    document.getElementById('hudOwned').textContent = ownedCount();
    var pct = Math.min(100, (state.xp / needXp(state.level)) * 100);
    document.getElementById('hudXpBar').style.width = pct + '%';
    var badge = document.getElementById('hudStar');
    if (badge) badge.textContent = state.starTicket;
  }

  /* ---------- 界面：首页 ---------- */
  function packTile(pack, opts) {
    opts = opts || {};
    var topic = pack.kind === 'topic' ? TOPICS[pack.topic] : null;
    var art = ART.pack(pack, topic);
    var lock = !unlocked(pack);
    var t = document.createElement('button');
    t.className = 'pack-tile' + (lock ? ' locked' : '') + (opts.special ? ' special' : '');
    t.setAttribute('data-pack', pack.id);
    t.innerHTML = art +
      (lock ? '<span class="pack-lock"><svg width="13" height="15" viewBox="0 0 13 15" fill="none"><rect x="1" y="6" width="11" height="8" rx="1.5" stroke="currentColor"/><path d="M3.5 6V4a3 3 0 0 1 6 0v2" stroke="currentColor"/></svg>LV.' + pack.unlock + ' 解锁</span>' : '') +
      '';
    if (!lock) t.addEventListener('click', function () { openChooser(pack); });
    else t.addEventListener('click', function () { toast('收藏等级 LV.' + pack.unlock + ' 解锁这个卡包'); });
    return t;
  }

  function renderHome() {
    var shelf = document.getElementById('shelf');
    shelf.innerHTML = '';
    shelf.appendChild(packTile(packById('endless'), { special: true }));
    PACKS.forEach(function (pack) {
      if (pack.kind === 'endless') return;
      shelf.appendChild(packTile(pack, { special: pack.kind !== 'topic' }));
    });
    var hero = document.getElementById('heroPacks');
    hero.innerHTML = '';
    ['star', 'featured', 't2'].forEach(function (id) {
      var p = packById(id);
      if (!p) return;
      var d = document.createElement('div');
      d.className = 'pack-tile';
      d.innerHTML = ART.pack(p, p.kind === 'topic' ? TOPICS[p.topic] : null);
      hero.appendChild(d);
    });
    document.getElementById('featuredCost').textContent = packById('featured').cost;
    document.getElementById('heroMeta').innerHTML =
      '已收录 <b class="mono">' + ownedCount() + '</b> / 3674 张' +
      '<span>22 个主题卡包</span><span>5 档稀有度</span><span>UR 占 1% · 彩色卡</span>';
  }

  /* ---------- 无尽模式 ---------- */
  var endlessMode = false;
  var endlessSrc = null;
  var endlessRound = 0;
  var endlessTotal = 0;
  function renderEndless() {
    if (window.__syncBarH) window.__syncBarH();
    var pool = PACKS.filter(function (p) { return p.kind !== 'endless'; });
    currentPack = null;
    overlay.hidden = false;
    syncLock();
    packStage.hidden = false;
    revealWrap.hidden = true;
    packStage.innerHTML = '<p class="endless-title">挑一个卡包，开始无尽寻卡</p>' +
      '<div class="endless-grid">' + pool.map(function (p) {
        var topic = p.kind === 'topic' ? TOPICS[p.topic] : TOPICS[0];
        return '<button class="endless-card" data-endless="' + p.id + '" title="' + esc(p.name) + '">' +
          ART.pack(p, topic) + '<span class="endless-name">' + esc(p.name) + '</span>' +
          '</button>';
      }).join('') + '</div>' +
      '<p class="pack-hint">无尽模式不花墨滴与开包券，不计经验与成就，只为收集。</p>';
    actionsEl.innerHTML = '<div class="overlay-actions"><button class="btn btn-ghost" data-close="1">回去看看</button></div>';
    actionsEl.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeOverlay); });
    packStage.querySelectorAll('[data-endless]').forEach(function (b) {
      b.addEventListener('click', function () { endlessStart(packById(b.dataset.endless)); });
    });
  }
  function endlessStart(src) {
    if (!src) return;
    endlessMode = true;
    endlessSrc = src;
    endlessRound = 1;
    endlessTotal = 0;
    currentPack = src;
    openNow(src, src.count, 'ink', true);
  }

  /* 无尽模式没有"收获页"，最后一张之后自动接下一轮 */
  /* 无尽模式：只有一串，抽到底就再拉一批接着往后排，不换轮、不弹收获页 */
  function endlessExtend() {
    if (!endlessMode || !endlessSrc) return;
    var src = endlessSrc;
    var extra = doPull(src, src.count, { endless: true });
    if (extra && extra.results) {
      solo.out.results = solo.out.results.concat(extra.results);
      currentResults = solo.out;
    }
    solo.idx++;
    renderSolo();
  }

  /* ---------- 开包流程 ---------- */
  var overlay = document.getElementById('packOverlay');
  var packStage = document.getElementById('packStage');
  var revealWrap = document.getElementById('revealWrap');
  var revealEl = document.getElementById('reveal');
  var actionsEl = document.getElementById('overlayActions');
  var revealHead = document.getElementById('revealHead');
  var currentPack = null;
  var currentResults = null;
  var chooserActions = [];

  function syncLock() {
    var settings = document.getElementById('settingsModal');
    var locked = !overlay.hidden || (settings && !settings.hidden);
    document.documentElement.classList.toggle('is-locked', locked);
  }

  function openChooser(pack) {
    if (window.__syncBarH) window.__syncBarH();
    if (pack && pack.kind === 'endless') { renderEndless(); return; }
    currentPack = pack;
    overlay.hidden = false;
    syncLock();
    packStage.hidden = false;
    revealWrap.hidden = true;
    revealEl.innerHTML = '';
    actionsEl.innerHTML = '';
    var topic = pack.kind === 'topic' ? TOPICS[pack.topic] : null;
    packStage.innerHTML = buildPackScene(pack, topic);
    var budget = [];
    var cost = pack.cost;
    var canInk = state.ink >= cost;
    if (pack.starTicket && state.starTicket > 0) {
      budget.push({ label: '用星光券开包（剩 ' + state.starTicket + '）', act: function () { openNow(pack, 1, 'ticket'); } });
    }
    if (state.ticket > 0) {
      budget.push({ label: '用开包券开包（剩 ' + state.ticket + '）', act: function () { openNow(pack, 1, 'ticket'); } });
    }
    budget.push({ label: '开包 · ' + cost + ' 墨滴', disabled: !canInk, act: function () { openNow(pack, 1, 'ink'); } });
    if (pack.kind === 'topic') {
      budget.push({ label: '十连 · ' + pack.tenCost + ' 墨滴', disabled: state.ink < pack.tenCost, act: function () { openNow(pack, 10, 'ink'); } });
    }
    chooserActions = budget;
    var html = '';
    budget.forEach(function (b, i) {
      html += '<button class="btn ' + (i === 0 ? 'btn-primary' : 'btn-ghost') + '" data-i="' + i + '"' + (b.disabled ? ' disabled' : '') + '>' + b.label + '</button>';
    });
    html += '<button class="btn btn-ghost" data-close="1">回去看看</button>';
    var srLeft = Math.max(0, PITY_SR - (state.pity || 0));
    var ssrLeft = Math.max(0, PITY_SSR - (state.ssrPity || 0));
    var srPct = Math.min(100, (state.pity || 0) / PITY_SR * 100);
    var ssrPct = Math.min(100, (state.ssrPity || 0) / PITY_SSR * 100);
    var pityHtml =
      '<div class="pity">' +
        '<div class="pity-row"><span class="pity-k">SR 保底</span>' +
          '<span class="pity-bar"><i style="width:' + srPct.toFixed(1) + '%"></i></span>' +
          '<span class="pity-n">还差 ' + srLeft + ' 抽</span></div>' +
        '<div class="pity-row"><span class="pity-k">SSR 保底</span>' +
          '<span class="pity-bar is-ssr"><i style="width:' + ssrPct.toFixed(1) + '%"></i></span>' +
          '<span class="pity-n">还差 ' + ssrLeft + ' 抽</span></div>' +
        '<div class="pity-note">重复卡每抽到一次，这张卡下次出现的概率 −25%；整个卡包降到 0 后重置回 100%</div>' +
      '</div>';
    actionsEl.innerHTML = '<div class="overlay-actions">' + pityHtml + html + '</div>';
    Array.prototype.forEach.call(actionsEl.querySelectorAll('button'), function (btn) {
      btn.addEventListener('click', function () {
        if (btn.getAttribute('data-close')) { closeOverlay(); return; }
        var b = budget[+btn.getAttribute('data-i')];
        if (b && !b.disabled) b.act();
      });
    });
    bindTear();
    fitPack();
    requestAnimationFrame(fitPack);
  }

  window.addEventListener('resize', function () {
    if (overlay.hidden) return;
    if (!packStage.hidden) fitPack();
    if (!revealWrap.hidden && solo.out) sizeSoloCards(solo.rail);
  });

  /* 卡包撕口：一条锯齿缝，把包分成上下两半 */
  /* 卡包要明显比卡牌大一圈：先按视口估算这一屏卡牌会有多宽，包取 1.34×，
     再用「能塞进这一屏」的上限收一收，最后保证不低于卡牌的 1.14×。 */
  /* 开包页的"主角"尺寸：按这一屏真正剩下的高度算。
     旧算法只看视口高度、不扣底部抽卡按钮和保底条，1024×700 这种本子上
     包能占 65% 屏高、按钮直接被挤出可视区（用户反馈"点卡包后显示太大"）。
     现在：可用高 = overlay-body 高 − 底部操作区高 − 提示文字/间距；
     包高取这个值、再受宽度和 520px 上限约束；卡片宽 = 包宽 ÷ 1.16，
     保证任何窗口下"包都比卡大一圈"，又永远不用滚动。 */
  function heroPackW() {
    var vh = window.innerHeight || 640;
    var ovW = overlay.clientWidth || window.innerWidth || 360;
    var body = overlay.querySelector('.overlay-body');
    var bodyH = body ? body.clientHeight : (vh - 40);
    var actH = actionsEl ? actionsEl.offsetHeight : 220;
    var availH = Math.max(150, bodyH - actH - 62);
    var availW = Math.max(150, (body ? body.clientWidth : ovW) - 40);
    var h = Math.min(availH, availW * 340 / 240, vh * 0.54, 520);
    h = Math.max(150, h);
    return Math.round(h * 240 / 340);
  }
  function packWidthFor() { return heroPackW(); }
  /* 卡面能有多大：跟包同一条高度预算（54% 视口高），再除 1.16 保证包比卡大 */
  function heroCardW() {
    var vh = window.innerHeight || 640;
    var body = overlay.querySelector('.overlay-body');
    var availW = Math.max(150, (body ? body.clientWidth : (window.innerWidth || 360)) - 40);
    var h = Math.min(vh * 0.54, availW * 340 / 240, 520);
    return Math.round(h * 240 / 340 / 1.16);
  }
  function fitPack() {
    var scene = packStage.querySelector('.pk-scene');
    if (!scene) return;
    scene.style.setProperty('--pk-w', heroPackW() + 'px');
    var wrap = document.getElementById('packBig');
    if (wrap) wrap.style.removeProperty('width');
  }

  function buildPackScene(pack, topic) {
    var Z = [];
    for (var i = 0; i <= 12; i += 1) {
      Z.push([i / 12 * 100, 58.8 + (i % 2 ? 2.3 : -2.1) + (i % 3 ? 0.6 : -0.4)]);
    }
    function pts(arr) {
      return arr.map(function (q) { return q[0].toFixed(2) + '% ' + q[1].toFixed(2) + '%'; }).join(', ');
    }
    var topClip = 'polygon(0% 0%, 100% 0%, 100% ' + Z[Z.length - 1][1].toFixed(2) + '%, ' + pts(Z.slice().reverse()) + ')';
    var botClip = 'polygon(' + pts(Z) + ', 100% 100%, 0% 100%)';
    var svg = ART.pack(pack, topic);
    var fibers = '';
    for (var f = 0; f < 9; f += 1) {
      var fx = 6 + f * 11 + (f % 2 ? 3 : 0);
      fibers += '<i class="pk-fiber" style="left:' + fx + '%;top:' + (56.6 + (f % 3) * 2.2).toFixed(1) + '%;height:' + (6 + (f % 4) * 4) + 'px;rotate:' + (f % 2 ? 14 : -18) + 'deg"></i>';
    }
    return '<div class="pk-scene" style="--pk-w:' + Math.min(packWidthFor(), 420) + 'px">' +
      '<div class="pk-glow"></div>' +
      '<div class="pk-wrap breathe" id="packBig">' +
        '<div class="pk-half pk-bot" style="clip-path:' + botClip + '">' + svg + '</div>' +
        '<div class="pk-half pk-top" style="clip-path:' + topClip + '">' + svg + '</div>' +
        fibers +
        (pack.kind === 'topic' ? '<span class="pk-arrow" aria-hidden="true">撕开 →</span>' : '') +
      '</div>' +
      '<p class="pack-hint">按住卡包向右轻拖 · 撕开封口</p>' +
    '</div>';
  }

  var TEAR_THRESHOLD = 0.55;

  function commitTear() {
    var wrap = document.getElementById('packBig');
    if (!wrap || wrap.classList.contains('torn')) return;
    wrap.classList.remove('peeling', 'breathe');
    wrap.classList.add('torn');
    var r = wrap.getBoundingClientRect();
    if (window.FX) {
      FX.sfx.tear();
      FX.shreds(r, 'SSR', 34);
      FX.dust(r.left + r.width / 2, r.top + r.height * 0.23, 'SSR', 26, 130);
    }
    setTimeout(function () {
      var a = chooserActions.filter(function (b) { return !b.disabled; })[0];
      if (!a) {
        wrap.classList.remove('torn');
        wrap.classList.add('breathe');
        toast('墨滴不够：这一包要 ' + (currentPack ? currentPack.cost : 0) + '，去图鉴翻翻、或开个小包攒一点');
        return;
      }
      a.act();
    }, 300);
  }

  function bindTear() {
    var wrap = document.getElementById('packBig');
    if (!wrap) return;
    var top = wrap.querySelector('.pk-top');
    var scene = wrap.parentNode;
    var glow = (scene && scene.querySelector('.pk-glow')) || wrap.querySelector('.pk-glow');
    var sx = 0, dx = 0, dragging = false, lastPeel = 0, suppress = false;
    var fibers = wrap.querySelectorAll('.pk-fiber');

    function paint(p) {
      if (!top) return;
      var W = wrap.offsetWidth || 190, H = wrap.offsetHeight || 269;
      /* 左→右撕开封口：上半片向右上掀起，带一点倾斜与剪切，幅度随拖动线性增大 */
      top.style.transform = 'translate(' + (p * W * 0.66).toFixed(1) + 'px,' + (-p * H * 0.1).toFixed(1) + 'px)' +
        ' rotate(' + (p * 9.5).toFixed(2) + 'deg) skewX(' + (-p * 3.6).toFixed(2) + 'deg)';
      if (glow) { glow.style.opacity = (p * 0.95).toFixed(2); glow.style.transform = 'scale(' + (1 + p * 0.5).toFixed(2) + ')'; }
      wrap.classList.toggle('peeling', p > 0.02);
      wrap.style.setProperty('--pkT', p.toFixed(3));
      for (var i = 0; i < fibers.length; i += 1) {
        fibers[i].style.transform = 'scaleY(' + (0.3 + p * 2.4).toFixed(2) + ')';
      }
    }

    wrap.addEventListener('pointerdown', function (e) {
      if (wrap.classList.contains('torn')) return;
      if (typeof e.button === 'number' && e.button !== 0) return;
      dragging = true; suppress = false; sx = e.clientX; dx = 0; lastPeel = 0;
      wrap.classList.add('grabbing');
      wrap.classList.remove('breathe');
      try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      dx = e.clientX - sx;
      if (Math.abs(dx) > 6) suppress = true;
      var p = Math.max(0, Math.min(1, dx / 100));
      paint(p);
      if (p - lastPeel > 0.13) { lastPeel = p; if (window.FX) FX.sfx.peel(p); }
      e.preventDefault();
    });
    function release(e) {
      if (!dragging) return;
      dragging = false;
      wrap.classList.remove('grabbing');
      var p = Math.max(0, Math.min(1, dx / 100));
      if (p >= TEAR_THRESHOLD) { commitTear(); return; }
      if (top) { top.style.transition = 'transform .32s cubic-bezier(.2,.9,.3,1)'; top.style.transform = ''; }
      if (glow) { glow.style.transition = 'opacity .32s linear'; glow.style.opacity = '0'; }
      wrap.classList.remove('peeling');
      for (var i = 0; i < fibers.length; i += 1) fibers[i].style.transform = '';
      setTimeout(function () { if (top) top.style.transition = ''; if (glow) glow.style.transition = ''; }, 340);
      setTimeout(function () { if (!wrap.classList.contains('torn')) wrap.classList.add('breathe'); }, 340);
    }
    wrap.addEventListener('pointerup', release);
    wrap.addEventListener('pointercancel', release);

    /* 点哪儿都算点：整个开包区（卡包本体 + 下面的提示文字）都能开，不必精确命中卡包 */
    wrap.parentNode.addEventListener('click', function () {
      if (wrap.classList.contains('torn')) return;
      if (suppress) { suppress = false; return; }
      var a = chooserActions.filter(function (b) { return !b.disabled; })[0];
      if (a) { a.act(); return; }
      var p = currentPack;
      var need = p ? p.cost : 0;
      toast('墨滴不够：这一包要 ' + need + '，你现在 ' + state.ink + '。去图鉴翻翻，或先开个小包攒一点');
    });
  }

  /* 卡牌从撕开的卡包里飞出来，落到它在页面上的最终位置 */
  function flyCardFrom(packRect) {
    if (!packRect || !packRect.width) return;
    var card = revealEl.querySelector('.rcard');
    if (!card || !card.getBoundingClientRect || !card.animate) return;
    var to = card.getBoundingClientRect();
    if (!to.width || !to.height) return;
    var sx = packRect.width / to.width;
    var sy = packRect.height / to.height;
    var sc = Math.max(.28, Math.min(1, (sx + sy) / 2));
    var dx = (packRect.left + packRect.width / 2) - (to.left + to.width / 2);
    var dy = (packRect.top + packRect.height / 2) - (to.top + to.height / 2);
    card.classList.add('rcard-fly');
    var anim = card.animate([
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sc + ') rotate(-3deg)', opacity: 0, filter: 'brightness(1.7)' },
      { opacity: 1, filter: 'brightness(1.2)', offset: .3 },
      { transform: 'translate(0,0) scale(1.045) rotate(0deg)', opacity: 1, filter: 'brightness(1.08)', offset: .78 },
      { transform: 'none', opacity: 1, filter: 'none', offset: 1 },
    ], { duration: 760, easing: 'cubic-bezier(.16,.86,.26,1)' });
    anim.onfinish = function () {
      card.classList.remove('rcard-fly');
      card.classList.add('landed');
      setTimeout(function () { card.classList.remove('landed'); }, 820);
    };
  }

  function openNow(pack, n, mode, endless) {
    if (!endless && !unlocked(pack)) { toast('还没解锁这个卡包'); return; }
    if (!endless) {
      var paid = payFor(pack, mode || 'auto', n > 1);
      if (!paid) { toast('墨滴不够了，去翻翻图鉴、开开小包攒一点'); return; }
    }
    endlessMode = !!endless;
    endlessSrc = endless ? pack : null;
    if (n === 10) state.tenDone = (state.tenDone || 0) + 1;
    var out = doPull(pack, n === 10 ? 10 : pack.count, endless ? { endless: true } : null);
    currentResults = out;
    /* 开包动画：拖拽撕开的接上后半段；点按钮的直接播完整撕包 */
    var wrap = document.getElementById('packBig');
    var wrapRect = wrap ? wrap.getBoundingClientRect() : null;
    var alreadyTorn = wrap && wrap.classList.contains('torn');
    if (window.FX) {
      FX.flash('rgba(255,241,208,.9)');
      FX.sfx.whoosh();
    }
    if (!alreadyTorn) {
      if (wrap) { wrap.classList.remove('peeling', 'breathe'); wrap.classList.add('torn'); }
      if (window.FX && wrap) {
        var rr = wrap.getBoundingClientRect();
        FX.sfx.tear();
        FX.shreds(rr, 'SSR', 30);
        FX.dust(rr.left + rr.width / 2, rr.top + rr.height * 0.23, 'SSR', 22, 120);
      }
      setTimeout(function () { showReveal(pack, out); flyCardFrom(wrapRect); }, 430);
    } else {
      setTimeout(function () { showReveal(pack, out); flyCardFrom(wrapRect); }, 210);
    }
  }

  /* ---------- 义项：一个词有几个意思，就是几张卡 ---------- */
  var SENSES = window.CARD_SENSES || {};

  /* 例句按义项取；没有义项例句时退回整词例句 */
  function exFor(c, idx) {
    var EXS = window.CARD_EXAMPLES || {}; /* 例句包懒加载，现取 */
    var byId = (window.CARD_EXAMPLES_BY_ID || {})[String(c.i)];
    if (byId && byId[idx] && byId[idx][0]) return { en: byId[idx][0], cn: byId[idx][1] || '' };
    var arr = EXS[String(c.w).toLowerCase()];
    if (arr && arr[idx] && arr[idx][0]) return { en: arr[idx][0], cn: arr[idx][1] || '' };
    return c.ex ? { en: c.ex, cn: c.ez || '' } : null;
  }

  /* 新卡面（生产模版 1000×1520）开关：?face=old 可回退旧卡面 */
  var USE_FACE = !/[?&]face=old/.test(location.search);

  function sensesOf(c) {
    /* 同形词（如 core=中心/核心 与 core=果核）在按词表里会串义，
       这些卡用 cards/senses-by-id.js 的按卡覆盖表，其余卡仍走按词表。 */
    var ov = (window.CARD_SENSES_BY_ID || {})[String(c.i)];
    var arr = (ov && ov.length) ? ov : SENSES[String(c.w).toLowerCase()];
    if (!arr || !arr.length) return [{ m: c.m, h: null }];
    return arr.map(function (s) { return { m: s[0], h: s[1] }; });
  }

  /* 一张卡 = 一个义项：图对应该义项，图下只写这一张卡的义项（整词多义由多张卡展示，卡面不放） */
  function senseCardHTML(c, sense, idx, isNew, extraCls) {
    var topic = topicOf(c);
    if (USE_FACE && window.CARDFACE) {
      var totalN = sensesOf(c).length;
      var stFlag = /(^| )solo/.test(extraCls || '') ? (isNew ? 1 : 0) : '';
      return '<div class="rcard ' + (extraCls || '') + (isNew ? ' new' : ' dupe') + '" data-sense="' + idx + '">' +
        '<div class="rcard-inner"><div class="rcard-face rcard-front" style="--paper:' + topic.pal[3] + '">' +
        '<div class="cf-host" data-cf-id="' + c.i + '" data-cf="' + esc(c.w) + '|' + idx + '|' + stFlag + '|' + totalN + '"></div>' +
        '</div></div></div>';
    }
    var rc = RAR[c.r] || {};
    var total = sensesOf(c).length;
    return '<div class="rcard ' + (extraCls || '') + (isNew ? ' new' : ' dupe') + '" data-sense="' + idx + '">' +
      '<div class="rcard-inner">' +
      '<div class="rcard-face rcard-front" style="--paper:' + topic.pal[3] + '">' +
      '<div class="rcard-art">' + artArt(c, sense, idx) + '</div>' +
      '<div class="rcard-body">' +
      '<div class="rcard-text">' +
      '<div class="rcard-ipa">' + esc(c.uk || c.us || '') + '</div>' +
      '<div class="rcard-word">' + esc(c.w) + '</div>' +
      '<div class="rcard-sense">' +
      (total > 1 ? '<i class="sense-no">' + (idx + 1) + '/' + total + '</i>' : '') +
      '<span>' + esc(sense.m) + '</span></div>' +
      (ui.example && exFor(c, idx) ? '<div class="rcard-ex">' + markWord(exFor(c, idx).en, c.w) + '</div>' : '') +
      '</div>' +
      '<div class="rcard-foot"><span>' + (rc.short || c.r) + ' · ' + topic.n + '</span><span class="' + (isNew ? 'rcard-st new' : 'rcard-st dupe') + '">' + (isNew ? 'NEW' : '熔炼') + '</span></div>' +
      '</div></div></div>';
  }

  /* 例句：把词连同它的变形（-s / -ed / -ing / -ly / -er / -est）标粗，其余转义 */
  function markWord(sentence, word) {
    var w = String(word || '').trim();
    var out = esc(sentence);
    if (!w || w.length < 2) return out;
    var forms = [w];
    var endE = /e$/i.test(w);
    var stem = endE ? w.slice(0, -1) : w;
    var yStem = /[^aeiou]y$/i.test(w) ? w.slice(0, -1) : null;
    var suffixes = ['s', 'es', 'ed', 'd', 'ing', 'ly', 'er', 'est', 'ies', 'ied'];
    suffixes.forEach(function (suffix) {
      forms.push(stem + suffix);
      if (yStem && suffix.charAt(0) === 'i') forms.push(yStem + suffix);
    });
    if (endE) forms.push(stem + 'e');
    forms.sort(function (x, y) { return y.length - x.length; });
    var re;
    try { re = new RegExp('\\b(' + forms.map(escRe).join('|') + ')\\b', 'gi'); } catch (e) { return out; }
    return out.replace(re, '<b>$1</b>');
  }

  function escRe(str) { return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function faceHTML(c, isNew) {
    return senseCardHTML(c, sensesOf(c)[0], 0, isNew, '');
  }

  /* 100bcards 式逐张开牌：一次只有一张，正面直接朝上，点击进位 */
  var solo = { out: null, pack: null, idx: 0 };

  function showReveal(pack, out) {
    packStage.innerHTML = '';
    packStage.hidden = true;
    packStage.classList.remove('pack-open');
    revealWrap.hidden = false;
    solo.out = out;
    solo.pack = pack;
    solo.idx = 0;
    autoPaused = false;   /* 新的一轮从"未暂停"开始 */
    revealEl.className = 'reveal solo';
    renderSolo();
  }

  /* 一张实体卡的目视宽度（CSS px）。开包后的卡面永远按这个大小显示，
     不会因为显示器分辨率高、窗口高就无限放大成“巨人卡”。 */
  var CARD_BASE_W = 256;
  function cardWidthCap() {
    var s = (typeof ui !== 'undefined' && ui && typeof ui.cardSize === 'number') ? ui.cardSize : 1;
    var w = Math.round(CARD_BASE_W * s);
    return Math.max(140, Math.min(560, w));
  }

  function sizeSoloCards(rail) {
    if (!rail || !solo.out) return;
    var body = overlay.querySelector('.overlay-body');
    // 最小化/隐藏期间量到的高度会偏小（实测 780 高的窗口只剩 457），
    // 这时宁可不改尺寸，等回到前台由 refitSolo() 重算，避免把卡缩成 135px 定格。
    if (!body || document.hidden || body.clientHeight < 120 || body.clientWidth < 120) return;
    /* 预算：body 可用高 - 卡面之外的一切（标题栏 / 底部按钮 / 内边距）= 卡面能占的高，
       卡宽 = 高 × 57/87（标准扑克牌 57×87mm）。
       这里用确定的高度预算直接算，不用 scrollHeight 试探——UR/SSR 的光柱、横幅是绝对定位元素，
       会把 body.scrollHeight 撑大，一试探就把卡缩到 120px（用户反馈"金色卡动画后变小"）。 */
    var availW = (body.clientWidth || 260) - 12;
    var headEl = overlay.querySelector('.reveal-head');
    var actEl = overlay.querySelector('.overlay-actions');
    var usedH = (headEl ? headEl.offsetHeight : 0) + (actEl ? actEl.offsetHeight : 0) + 26;
    /* 高度预算要用"视口"，不能用 body.clientHeight：overlay-body 是 auto 高度，
       卡片一变高它也跟着变高，用它算会互相追着放大（实测 284→330→344 一路飘）。 */
    var vh = window.innerHeight || 0;
    var ovCS = window.getComputedStyle(overlay);
    var padY = (parseFloat(ovCS.paddingTop) || 0) + (parseFloat(ovCS.paddingBottom) || 0);
    var shellBar = 0;
    if (document.documentElement.classList.contains('is-shell')) {
      shellBar = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--bar-h')) || 46;
    }
    var budget = vh - padY - shellBar - usedH - 22;
    if (budget < 160) budget = 160;
    /* 手机上原来 244px 的固定上限会让卡显得像公仔牌：窄屏改按可用宽度放大 */
    var capW = window.innerWidth <= 640 ? Math.max(cardWidthCap(), Math.min(availW, 360)) : cardWidthCap();
    var w = Math.min(availW, budget * 57 / 87, capW);
    /* 包必须比卡大：小屏/矮窗口按包宽反推卡宽（包宽÷1.16） */
    w = Math.min(w, heroCardW());
    if (w < 140) w = Math.max(Math.min(140, availW), 0);
    rail.style.setProperty('--cardw', Math.round(w) + 'px');
  }

  /* 让这一张卡的义项文字完整落在卡面里：先缩字号，缩到下限仍放不下才截断。
     判定用 .rcard-text 的自然高度与可视高度，而不是行数 clamp —— clamp 会把 scrollHeight 一起裁掉，量不出来。 */
  window.__fitCardText = fitCardText;

  // 卡面自适应：先让插画让位（缩图比缩字更好读），再缩字号，再隐藏音标，最后才截断。
  // 测量时临时解除行数限制并直接量每个子块的自然高度 —— -webkit-line-clamp 会把 scrollHeight 一起裁掉。
  function fitCardText(cardEl) {
    var front = cardEl.classList && cardEl.classList.contains('rcard-front')
      ? cardEl
      : cardEl.querySelector('.rcard-front');
    if (!front) return;
    var text = front.querySelector('.rcard-text');
    if (!text) return;
    var art = front.querySelector('.rcard-art');
    var svg = art ? art.querySelector('svg') : null;

    function setFit(value) { text.style.setProperty('--fit', String(Math.round(value * 100) / 100)); }
    function setZoom(value) {
      if (!art) return;
      art.style.maxHeight = value >= 0.999 ? '' : (Math.round(value * 100)) + '%';
    }
    function neededOverflow() {
      front.classList.add('probe-natural');
      void front.offsetWidth;
      var style = window.getComputedStyle(text);
      var gap = parseFloat(style.rowGap) || 0;
      var sum = 0;
      var count = 0;
      for (var i = 0; i < text.children.length; i += 1) {
        var child = text.children[i];
        if (window.getComputedStyle(child).display === 'none') continue;
        sum += child.getBoundingClientRect().height;
        count += 1;
      }
      sum += gap * Math.max(0, count - 1);
      var natural = Math.max(sum, text.scrollHeight);
      var have = text.clientHeight;
      front.classList.remove('probe-natural');
      void front.offsetWidth;
      return natural > have + 1;
    }

    front.classList.remove('is-clip');
    front.classList.remove('is-tight');
    setFit(1);
    setZoom(1);

    if (neededOverflow()) {
      var zoom = 1;
      for (var shrink = 0; shrink < 9 && neededOverflow(); shrink += 1) {
        zoom = Math.max(0.55, zoom - 0.05);
        setZoom(zoom);
      }
    }

    var scale = 1;
    for (var pass = 0; pass < 12 && neededOverflow(); pass += 1) {
      scale = Math.max(0.5, scale - 0.05);
      setFit(scale);
    }

    if (neededOverflow()) {
      front.classList.add('is-tight');
      for (var more = 0; more < 6 && neededOverflow(); more += 1) {
        scale = Math.max(0.4, scale - 0.05);
        setFit(scale);
      }
    }

    if (neededOverflow()) front.classList.add('is-clip');
  }

  function mountCardBack(card) {
    var inner = card.querySelector('.rcard-inner');
    if (!inner || inner.querySelector('.rcard-back')) return;
    var back = document.createElement('div');
    back.className = 'rcard-back';
    back.innerHTML = '<i class="rb-orn"></i><img class="rb-mark" src="icons/mark-128.png" alt=""><span class="rb-tag">VOCAB CODEX</span>';
    inner.insertBefore(back, inner.firstChild);
  }

  function revealMoment(card, c) {
    var host = overlay.querySelector('.overlay-body') || document.body;
    var rect = card.getBoundingClientRect();
    if (window.FX) {
      FX.sfx.flip();
      FX.cardReveal(host, rect, c.r, c.w);
    }
    if (c.r !== 'N') setTimeout(function () { burst(card, c.r); }, 60);
    if (c.r === 'UR') toast('UR 至臻 · ' + c.w);
  }

  function renderSolo() {
    var out = solo.out, n = out.results.length, i = solo.idx;
    if (document.hidden) {
      // 窗口最小化/隐藏时开包：先不动 DOM，免得量出隐藏期间的窄尺寸，回到前台再排
      solo.pending = { idx: i };
      return;
    }
    solo.pending = null;
    var res = out.results[i], c = res.card, rc = RAR[c.r] || {};
    var senses = sensesOf(c);
    var dots = '';
    if (!endlessMode) {
      for (var k = 0; k < n; k++) {
        dots += '<i class="dot' + (k < i ? ' done' : (k === i ? ' now' : '')) + '"></i>';
      }
    }
    var sdots = '';
    for (var d = 0; d < senses.length; d++) {
      sdots += '<i class="sdot' + (d === 0 ? ' now' : '') + '"></i>';
    }
    revealHead.innerHTML =
      '<div class="solo-bar">' +
      '<span class="solo-step">' + (endlessMode ? '无尽 · 第 ' + (i + 1) + ' 张' : (i + 1) + ' / ' + n) + '</span>' +
      (endlessMode ? '' : '<span class="solo-dots">' + dots + '</span>') +
      (senses.length > 1 ? '<span class="solo-senses" aria-hidden="true">' + sdots + '</span>' : '') +
      (endlessMode ? '<button type="button" class="solo-auto" id="autoToggle" aria-label="自动翻牌"><span class="auto-glyph" aria-hidden="true"></span></button>' : '') +
      '<span class="solo-rar" style="--rc:' + rc.color + '">' + (rc.short || c.r) + '</span>' +
      '</div>';
    var autoBtn = document.getElementById('autoToggle');
    if (autoBtn) {
      autoBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        toggleAuto();
      });
    }
    revealEl.className = 'reveal solo';
    revealEl.innerHTML = '';
    if (senses.length > 1) {
      Array.prototype.forEach.call(revealHead.querySelectorAll('.sdot'), function (d, di) {
        d.style.cursor = 'pointer';
        d.addEventListener('click', function () {
          if (solo.rail) railTo(solo.rail, di);
        });
      });
    }
    var rail = document.createElement('div');
    rail.className = 'solo-rail' + (senses.length > 1 ? ' multi' : '');
    /* 一个义项占一屏：多义词也是一张一张看，滚轮 / ←→ / 滑动切换义项 */
    rail.style.setProperty('--n', 1);
    if (senses.length > 1) rail.classList.add('paged');
    senses.forEach(function (s, si) {
      var holder = document.createElement('div');
      holder.innerHTML = senseCardHTML(c, s, si, res.isNew, 'solo');
      var card = holder.firstChild;
      if (ui.autoTurn && endlessMode) card.classList.add('auto-card');
      card.addEventListener('click', function () {
        if (ui.autoTurn && endlessMode && solo.out) { setAutoPaused(!autoPaused); return; }
        soloNext();
      });
      var slide = document.createElement('div');
      slide.className = 'slide';
      slide.appendChild(card);
      rail.appendChild(slide);
      fitCardText(card);
    });
    revealEl.appendChild(rail);
    solo.card = rail;
    solo.rail = rail;
    solo.si = 0;
    sizeSoloCards(rail);
    if (USE_FACE && window.CARDFACE) window.CARDFACE.attachAll(rail, true);
    /* 卡背 → 翻牌：第一张翻到正面的一刻播稀有度仪式 */
    var dealt = [];
    for (var ci = 0; ci < rail.children.length; ci += 1) {
      var cc = rail.children[ci].querySelector('.rcard');
      if (cc) dealt.push(cc);
    }
    dealt.forEach(function (card, k) {
      mountCardBack(card);
      card.classList.add('flip-on');
      if (k === 0) {
        setTimeout(function () {
          card.classList.add('flipped');
          revealMoment(card, c);
        }, 230);
      } else {
        card.classList.add('flipped');
      }
    });
    requestAnimationFrame(function () {
      sizeSoloCards(rail);
      /* 图片加载完再量一次，避免首帧高度误差；字号自适应也随之重算。
         翻牌动画期间不量（3D 变换会让 getBoundingClientRect 失真），等翻完再量。 */
      setTimeout(function () {
        sizeSoloCards(rail);
        if (!rail.querySelector('.flip-on')) {
          for (var si = 0; si < rail.children.length; si += 1) fitCardText(rail.children[si]);
        }
      }, 320);
      setTimeout(function () {
        sizeSoloCards(rail);
        for (var sj = 0; sj < rail.children.length; sj += 1) fitCardText(rail.children[sj]);
      }, 1020);
    });
    /* 义项卡横排：不显示滚动条；手机在卡面上左右滑，PC 在卡面上滚轮上下＝左右切换 */
    /* 滚轮/横拖翻卡：单词只有一个义项时也要绑，否则单义词滚轮完全没反应，
       表现就是"有时能翻、有时翻不动"（取决于抽到的词是不是多义词）。 */
    bindRailSwitch(rail, Math.max(1, senses.length));
    /* 连续翻：滑到最后一张还在往前滑 → 下一个词；滑到第一张还在往回滑 → 上一个词 */
    bindSoloSwipe(rail, senses.length);
    /* 手机上左右滑动看义项，不要因为滑动触发"下一张" */
    var downX = null;
    rail.addEventListener('pointerdown', function (e) { downX = e.clientX; });
    rail.addEventListener('click', function (e) {
      if (downX !== null && Math.abs(e.clientX - downX) > 8) { e.stopPropagation(); }
      downX = null;
    }, true);

    if (endlessMode) {
      /* 无尽：结束 → 上一张 → 下一张（三个都是普通按钮，不突出任何一个） */
      actionsEl.innerHTML = '<div class="overlay-actions">' +
        '<button class="btn btn-ghost" id="btnDone">结束</button>' +
        (i > 0 ? '<button class="btn btn-ghost" id="btnPrev">上一张</button>' : '') +
        '<button class="btn btn-ghost" id="btnNext">下一张</button></div>';
      document.getElementById('btnNext').onclick = soloNext;
      var btnPrevE = document.getElementById('btnPrev');
      if (btnPrevE) btnPrevE.onclick = function () { prevSolo(true); };
      document.getElementById('btnDone').onclick = function () { closeOverlay(); renderBinder(); };
    } else {
      /* 普通卡包：上一张 → 下一张 → 全开（全开＝一口气看完，进收获页） */
      actionsEl.innerHTML = '<div class="overlay-actions">' +
        (i > 0 ? '<button class="btn btn-ghost" id="btnPrev">上一张</button>' : '') +
        '<button class="btn btn-ghost" id="btnSkip">全开</button>' +
        '<button class="btn btn-ghost" id="btnNext">' + (i === n - 1 ? '看收获' : '下一张') + '</button></div>';
      document.getElementById('btnNext').onclick = soloNext;
      var btnPrev = document.getElementById('btnPrev');
      if (btnPrev) btnPrev.onclick = function () { prevSolo(true); };
      document.getElementById('btnSkip').onclick = showSummary;
    }
    scheduleAuto();
  }

  /* 手动翻页也按「义项优先」：同一个词的 1/3 → 2/3 → 3/3 逐屏看完，再换下一个词 */
  function soloSenseStep(dir) {
    if (!solo.out || !solo.rail) return false;
    var res = solo.out.results[solo.idx];
    var senses = res ? sensesOf(res.card) : [];
    if (senses.length < 2 || solo.rail.children.length < 2) return false;
    var to = railIndex(solo.rail) + dir;
    if (to < 0 || to > senses.length - 1) return false;
    railTo(solo.rail, to);
    solo.si = to;
    if (autoActive() && !autoPaused) scheduleAuto();
    return true;
  }
  function soloNext() {
    if (soloSenseStep(1)) return;
    advanceSolo();
  }

  /* ---------- 无尽模式自动翻牌（幻灯片式） ---------- */
  var autoTimer = null;
  var autoPaused = false;

  function autoActive() {
    return !!(ui.autoTurn && endlessMode && solo.out && !overlay.hidden);
  }

  function clearAuto() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  }

  function autoLabel(btn) {
    var glyph = btn.querySelector('.auto-glyph');
    var running = !!(ui.autoTurn && !autoPaused);
    var paused = !!(ui.autoTurn && autoPaused);
    if (glyph) glyph.textContent = running ? '❚❚' : '▶';
    var tip = running ? '暂停自动翻牌' : (paused ? '继续自动翻牌' : '自动翻牌（' + ui.autoSec + ' 秒一张）');
    btn.title = tip;
    btn.setAttribute('aria-label', tip);
    btn.setAttribute('aria-pressed', running ? 'true' : 'false');
  }
  function syncAutoUi() {
    var btn = document.getElementById('autoToggle');
    if (btn) {
      btn.classList.toggle('on', !!(ui.autoTurn && !autoPaused));
      btn.classList.toggle('off', !ui.autoTurn);
      btn.classList.toggle('paused', !!(ui.autoTurn && autoPaused));
      autoLabel(btn);
    }
    var rv = document.getElementById('reveal');
    if (rv) rv.classList.toggle('auto-paused', !!(ui.autoTurn && autoPaused));
  }
  function toggleAuto() {
    if (!ui.autoTurn) { ui.autoTurn = true; autoPaused = false; saveUI(); syncAutoSetting(); return; }
    if (autoPaused) { autoPaused = false; saveUI(); syncAutoSetting(); return; }
    ui.autoTurn = false; autoPaused = false; saveUI(); syncAutoSetting();
  }

  /* 自动翻牌走"义项优先"：一个词有 3 个意思就连着翻 3 屏，再进下一个词，
     这样学习时不会只看一个意思就把词跳过去 */
  function autoAdvance() {
    if (!solo.out) { soloNext(); return; }
    var res = solo.out.results[solo.idx];
    var senses = res ? sensesOf(res.card) : [];
    if (senses.length > 1 && solo.rail && solo.rail.children.length > 1) {
      var k = typeof solo.si === 'number' ? solo.si : 0;
      var seen = railIndex(solo.rail);
      if (seen > k) k = seen;
      if (k < senses.length - 1) {
        solo.si = k + 1;
        railTo(solo.rail, solo.si);
        scheduleAuto();
        return;
      }
    }
    soloNext();
  }
  function scheduleAuto() {
    clearAuto();
    if (!autoActive() || autoPaused) { syncAutoUi(); return; }
    syncAutoUi();
    autoTimer = setTimeout(function () {
      autoTimer = null;
      if (!autoActive() || autoPaused) return;
      autoAdvance();
    }, ui.autoSec * 1000);
  }

  function setAutoPaused(v) {
    autoPaused = !!v;
    scheduleAuto();
  }
  /* 切到别的页面/开设置/关弹层时，自动翻牌不该继续跑：
     turnOff=false 只暂停（按钮显示"继续自动"），turnOff=true 直接关掉自动开关 */
  function stopAuto(turnOff) {
    /* 只有真在自动翻牌时才记"暂停"；页面初始化/切换路由时的 switchViews 不能把状态卡成暂停 */
    if (!turnOff && !autoActive()) { clearAuto(); syncAutoUi(); return; }
    clearAuto();
    if (!ui.autoTurn) { syncAutoUi(); return; }
    if (turnOff) {
      ui.autoTurn = false;
      autoPaused = false;
      saveUI();
      syncAutoSetting();
      return;
    }
    autoPaused = true;
    syncAutoUi();
  }

  function syncAutoSetting() {
    var chip = document.getElementById('autoTurnChip');
    if (chip) chip.checked = !!ui.autoTurn;
    var out = document.getElementById('autoSecOut');
    if (out) out.textContent = ui.autoSec + 's';
    if (!autoActive()) { autoPaused = false; clearAuto(); }
    else scheduleAuto();
    syncAutoUi();
  }

  /* ---------- 义项横排的切换：不显示滚动条 ---------- */
  function railOffset(rail, el) {
    var base = rail.firstElementChild;
    if (!base) return 0;
    return el.offsetLeft - base.offsetLeft;
  }
  function railIndex(rail) {
    var x = rail.scrollLeft, best = 0, bd = Infinity;
    [].forEach.call(rail.children, function (el, i) {
      var d = Math.abs(railOffset(rail, el) - x);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  function railTo(rail, idx) {
    var el = rail.children[Math.max(0, Math.min(rail.children.length - 1, idx))];
    if (!el) return;
    var max = Math.max(0, rail.scrollWidth - rail.clientWidth);
    var left = Math.max(0, Math.min(max, railOffset(rail, el)));
    if (rail.scrollTo) rail.scrollTo({ left: left, behavior: 'smooth' });
    else rail.scrollLeft = left;
  }
  function syncSenseDots(rail) {
    var host = revealHead.querySelector('.solo-senses');
    if (!host) return;
    var k = railIndex(rail);
    [].forEach.call(host.children, function (el, i) { el.className = 'sdot' + (i === k ? ' now' : ''); });
  }
  function bindRailSwitch(rail, total) {
    /* 鼠标在卡面上滚轮上下 = 左右翻一张 */
    var acc = 0;
    rail.addEventListener('wheel', function (e) {
      e.preventDefault();
      acc += e.deltaY || e.deltaX;
      if (Math.abs(acc) < 26) return;
      var dir = acc > 0 ? 1 : -1;
      acc = 0;
      var idx = railIndex(rail) + dir;
      if (idx < 0) { prevSolo(true); return; }
      if (idx > total - 1) { soloNext(); return; }
      railTo(rail, idx);
    }, { passive: false });
    /* 桌面端也能按住卡面横拖；手机走原生触摸滑动 */
    var dragX = null, startLeft = 0, startIdx = 0;
    rail.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') return;
      dragX = e.clientX;
      startLeft = rail.scrollLeft;
      startIdx = railIndex(rail);
    });
    rail.addEventListener('pointermove', function (e) {
      if (dragX === null) return;
      rail.scrollLeft = startLeft - (e.clientX - dragX);
    });
    function endDrag(e) {
      if (dragX === null) return;
      var dx = (e && typeof e.clientX === 'number') ? e.clientX - dragX : 0;
      dragX = null;
      /* 只有「起手就已经在最后一张」再往外拖才换词，拖到末张本身不算 */
      if (dx < -40 && startIdx >= total - 1) { soloNext(); return; }
      if (dx > 40 && startIdx <= 0) { prevSolo(true); return; }
      railTo(rail, Math.max(0, Math.min(total - 1, railIndex(rail))));
    }
    rail.addEventListener('pointerup', endDrag);
    rail.addEventListener('pointercancel', endDrag);
    rail.addEventListener('pointerleave', endDrag);
    rail.addEventListener('scroll', function () {
      solo.si = railIndex(rail);
      syncSenseDots(rail);
    }, { passive: true });
  }

  /* 触摸「滑到头继续滑」：多义词滑过最后一张进下一个词，滑过第一张回上一个词；
     单义词左右滑直接换词。纵向手势（翻页/滚动）一律放过。 */
  function bindSoloSwipe(rail, total) {
    var sx = null, sy = null, st = 0, sIdx = 0;
    rail.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) { sx = null; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
      sIdx = railIndex(rail);
    }, { passive: true });
    rail.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var t = (e.changedTouches && e.changedTouches[0]) || null;
      if (!t) { sx = null; return; }
      var dx = t.clientX - sx, dy = t.clientY - sy, dt = Date.now() - st;
      sx = null;
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.2 || dt > 900) return;
      var dir = dx < 0 ? 1 : -1;   /* 手指往左 = 往后看 */
      /* 判据用「起手的第几张」：起手已在最后一张还继续往前滑才换词；
         起手在第一张还继续往回滑才回上一个词。滑到末张本身只是翻义项。 */
      if (dir > 0 && sIdx >= total - 1) { soloNext(); return; }
      if (dir < 0 && sIdx <= 0) { prevSolo(true); return; }
    }, { passive: true });
  }

  function advanceSolo() {
    if (solo.idx >= solo.out.results.length - 1) {
      if (endlessMode) { endlessExtend(); return; }
      showSummary();
      return;
    }
    solo.idx++;
    renderSolo();
  }

  function burst(card, r) {
    var host = card.parentNode;
    if (!host) return;
    var b = document.createElement('div');
    b.className = 'burst r-' + r;
    var inner = '';
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * Math.PI * 2;
      var dist = 52 + rngish(i) * 52;
      inner += '<i style="--x:' + (Math.cos(a) * dist).toFixed(1) + 'px;--y:' + (Math.sin(a) * dist).toFixed(1) + 'px;--d:' + (i * 26) + 'ms"></i>';
    }
    b.innerHTML = inner;
    host.appendChild(b);
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 1600);
  }

  function rngish(i) { return ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1; }

  function showSummary() {
    var out = solo.out, pack = solo.pack;
    if (!out) return;
    /* 无尽模式没有收获页：直接接下一轮 */
    if (endlessMode) { endlessExtend(); return; }
    revealEl.className = 'reveal summary';
    revealEl.innerHTML = '';
    revealHead.innerHTML = endlessMode
      ? '<span class="solo-step">无尽收获</span> · <b>' + esc(endlessSrc ? endlessSrc.name : '') + '</b> · 新收录 <b class="mono">' + out.newCount + '</b> 张'
      : '<span class="solo-step">本包收获</span> · 新收录 <b class="mono">' + out.newCount + '</b> 张' +
        (out.refund ? ' · 熔炼墨滴 <b class="mono">+' + out.refund + '</b>' : '');
    var list = document.createElement('div');
    list.className = 'sum-list';
    var cards = [];
    out.results.forEach(function (res) {
      var c = res.card, rc = RAR[c.r] || {};
      var row = document.createElement('div');
      row.className = 'sum-row';
      row.innerHTML = '<span class="sum-rar" style="--rc:' + rc.color + '">' + (rc.short || c.r) + '</span>' +
        '<span class="sum-word">' + esc(c.w) + '</span>' +
        '<span class="sum-mean">' + esc(c.m) + '</span>' +
        '<span class="sum-tag ' + (res.isNew ? 'new' : 'dupe') + '">' + (res.isNew ? 'NEW' : '熔炼') + '</span>';
      row.__card = c;
      list.appendChild(row);
    });
    revealEl.appendChild(list);
    Array.prototype.forEach.call(list.children, function (row) {
      row.addEventListener('click', function () { openDetail(this.__card); });
    });
    if (endlessMode) {
      actionsEl.innerHTML = '<div class="overlay-actions">' +
        '<button class="btn btn-primary" id="btnAgain">再来一包（免费）</button>' +
        '<button class="btn btn-ghost" id="btnSwap">换一个卡包</button>' +
        '<button class="btn btn-ghost" id="btnDone">收进图鉴</button></div>';
      document.getElementById('btnAgain').onclick = function () { endlessStart(endlessSrc); };
      document.getElementById('btnSwap').onclick = function () { renderEndless(); };
    } else {
      var againTicket = !!(pack.starTicket && state.starTicket > 0);
      actionsEl.innerHTML = '<div class="overlay-actions">' +
        '<button class="btn btn-primary" id="btnAgain">' + (againTicket ? '再来一包（星光券）' : '再来一包（' + pack.cost + ' 墨滴）') + '</button>' +
        '<button class="btn btn-ghost" id="btnDone">收进图鉴</button></div>';
      document.getElementById('btnAgain').onclick = function () {
        if (!againTicket && state.ink < pack.cost) { toast('墨滴不足'); return; }
        openNow(pack, 1, againTicket ? 'ticket' : 'ink');
      };
    }
    document.getElementById('btnDone').onclick = function () { closeOverlay(); renderBinder(); };
  }

  function closeOverlay() {
    clearAuto();
    autoPaused = false;
    openedSeen = {};
    openedExhausted = false;
    overlay.hidden = true;
    syncLock();
    revealWrap.hidden = true;
    document.getElementById('reveal').innerHTML = '';
    solo.out = null;
    solo.card = null;
    currentPack = null;
    currentResults = null;
    endlessMode = false;
    endlessSrc = null;
    endlessRound = 0;
    endlessTotal = 0;
    renderHome();
    renderBinder();
    refreshHud();
  }

  /* ---------- 图鉴 ---------- */
  var binder = { topic: null, rarity: null, q: '', shown: 60, owned: false };

  function renderChips() {
    var box = document.getElementById('rarityChips');
    box.innerHTML = '';
    var opts = [{ k: null, l: 'ALL' }, { k: 'N', l: 'N' }, { k: 'R', l: 'R' }, { k: 'SR', l: 'SR' }, { k: 'SSR', l: 'SSR' }, { k: 'UR', l: 'UR' }];
    opts.forEach(function (o) {
      var b = document.createElement('button');
      b.className = 'chip' + (binder.rarity === o.k ? ' on' : '');
      b.textContent = o.l;
      b.addEventListener('click', function () { binder.rarity = o.k; binder.shown = 60; renderBinder(); });
      box.appendChild(b);
    });
    /* 只显示自己已经抽到的卡 */
    var own = document.createElement('button');
    own.className = 'chip chip-own' + (binder.owned ? ' on' : '');
    var scopeOwned = binder.topic === null
      ? ownedCount()
      : byTopic[binder.topic].filter(function (c) { return !!state.own[c.i]; }).length;
    own.innerHTML = '已收藏<em>' + scopeOwned + '</em>';
    own.title = binder.topic === null ? '只看我抽到的卡' : '只看这个卡包里我抽到的卡';
    own.addEventListener('click', function () { binder.owned = !binder.owned; binder.shown = 60; renderBinder(); });
    box.appendChild(own);
  }

  function bindTopicTabs() {
    var bar = document.getElementById('topicBar');
    bar.innerHTML = '';
    var all = document.createElement('button');
    all.className = 'tab' + (binder.topic === null && !binder.q ? ' on' : '');
    all.innerHTML = '全部<i>' + ownedCount() + '</i>';
    all.addEventListener('click', function () { binder.topic = null; binder.shown = 60; renderBinder(); });
    bar.appendChild(all);
    TOPICS.forEach(function (t, i) {
      var b = document.createElement('button');
      b.className = 'tab' + (binder.topic === i ? ' on' : '');
      var owned = byTopic[i].filter(function (c) { return !!state.own[c.i]; }).length;
      b.innerHTML = t.n + '<i>' + owned + '/' + byTopic[i].length + '</i>';
      b.addEventListener('click', function () { binder.topic = i; binder.q = ''; document.getElementById('searchInput').value = ''; binder.shown = 60; renderBinder(); });
      bar.appendChild(b);
    });
  }

  function visibleCards() {
    var list;
    if (binder.q) {
      var q = binder.q.toLowerCase();
      /* 英文查询只按"词"匹配并分级排序：完全等于 > 前缀 > 包含，避免同组词/释义把整簇都带出来 */
      if (/^[a-z][a-z'\- ]*$/.test(q)) {
        var hits = [];
        for (var qi = 0; qi < ALL.length; qi++) {
          var qc = ALL[qi], qw = qc.w.toLowerCase(), qp = qw.indexOf(q);
          if (qp < 0) continue;
          hits.push([qw === q ? 0 : qp === 0 ? 1 : 2, qw.length, qc.w, qc]);
        }
        hits.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0); });
        list = hits.map(function (h) { return h[3]; });
      } else {
        list = ALL.filter(function (c) {
          if (c.m && c.m.toLowerCase().indexOf(q) >= 0) return true;
          if (c.a && c.a.join(' ').toLowerCase().indexOf(q) >= 0) return true;
          var sl = sensesOf(c);
          for (var si = 0; si < sl.length; si++) if (sl[si].m.toLowerCase().indexOf(q) >= 0) return true;
          return false;
        });
      }
    } else if (binder.topic !== null) {
      list = byTopic[binder.topic];
    } else {
      list = ALL;
    }
    if (binder.owned) list = list.filter(function (c) { return !!state.own[c.i]; });
    if (binder.rarity) list = list.filter(function (c) { return c.r === binder.rarity; });
    return list;
  }

  function renderBinder() {
    if (!document.getElementById('view-binder')) return;
    renderChips();
    bindTopicTabs();
    var list = visibleCards();
    var grid = document.getElementById('binderGrid');
    grid.innerHTML = '';
    var own = list.filter(function (c) { return !!state.own[c.i]; }).length;
    document.getElementById('binderSummary').innerHTML =
      '<span>显示 ' + Math.min(binder.shown, list.length) + ' / ' + list.length + '</span>' +
      '<span>已收录 ' + own + '</span>' +
      '<span>总进度 ' + ownedCount() + ' / 3674 · ' + (ownedCount() / 3674 * 100).toFixed(1) + '%</span>' +
      '<span>已掌握 ' + chalTotalPassed() + ' / ' + CARDS.length + '</span>';
    if (!list.length) {
      grid.innerHTML = '<div class="grid-empty">' +
        (binder.owned ? '这里还没有收藏的卡 —— 先去抽几包吧。' : '没有找到匹配的卡，换个条件试试。') + '</div>';
      document.getElementById('btnMore').hidden = true;
      return;
    }
    var slice = list.slice(0, binder.shown);
    var frag = document.createDocumentFragment();
    slice.forEach(function (c) {
      frag.appendChild(gridCell(c));
    });
    grid.appendChild(frag);
    document.getElementById('btnMore').hidden = binder.shown >= list.length;
  }

  function gridCell(c) {
    var topic = topicOf(c);
    var owned = !!state.own[c.i];
    var senses = sensesOf(c);
    var cell = document.createElement('div');
    cell.className = 'cell';
    var b = document.createElement('button');
    b.className = 'thumb' + (owned ? '' : ' sealed') + (state.chal.pass[c.i] ? ' trial' : '');
    /* 图鉴缩略图保持老样式：已收录=义项插画方图，未收录=卡背方图（两者等高，网格才齐） */
    b.innerHTML = (owned ? artArt(c, senses[0], 0) : ART.back(topic)) +
      '<div class="thumb-name"><span>' + (owned ? esc(c.w) : '未收录') + '</span><em>' + rshort(c.r) + '</em></div>' +
      (senses.length > 1 ? '<div class="thumb-senses">' + senses.length + ' 义</div>' : '') +
      (owned ? '' : '<div class="seal-label"><b>' + esc(c.w) + '</b></div>');
    b.addEventListener('click', function () { openDetail(c); });
    cell.appendChild(b);
    return cell;
  }

  /* ---------- 详情 ---------- */
  window.__faceHTML = senseCardHTML;
  window.__openDetail = function (w, si) {
    var card = null;
    for (var i = 0; i < CARDS.length; i++) if (String(CARDS[i].w).toLowerCase() === String(w).toLowerCase()) { card = CARDS[i]; break; }
    if (card) openDetail(card, si || 0);
  };
  function senseIcon(hex, cls) {
    if (!hex) return '';
    return '<svg class="' + (cls || 'sense-ic') + '" viewBox="0 0 72 72" aria-hidden="true"><use href="#oi-' + hex + '"></use></svg>';
  }

  var lastDetail = null;
  function openDetail(c, senseIdx, opts) {
    if (overlay && !overlay.hidden) closeOverlay();
    var topic = topicOf(c);
    var owned = state.own[c.i];
    var rec = state.own[c.i];
    var page = document.getElementById('view-detail');
    var rar = c.r;
    var senses = sensesOf(c);
    var si = Math.max(0, Math.min(senses.length - 1, senseIdx || 0));
    var cur = senses[si];
    var extra = [];
    if (c.rd && c.rd.syn && c.rd.syn.length) extra.push('<div class="sect"><h4>阅读同义替换</h4><div class="pills">' + c.rd.syn.map(function (s) { return '<span class="pill">' + esc(s) + '</span>'; }).join('') + '</div></div>');
    if (c.gu && c.gu.length) extra.push('<div class="sect"><h4>同组词 · 一起记</h4><div class="pills">' + c.gu.map(function (w) { return '<span class="pill">' + esc(w) + '</span>'; }).join('') + '</div></div>');
    if (c.c) extra.push('<div class="sect"><h4>高频标记</h4><div class="pills"><span class="pill on">' + (c.c === 2 ? '听力 179 高频词' : '阅读 538 高频词') + '</span></div></div>');
    var senseBox = '';
    if (senses.length > 1) {
      senseBox = '<div class="sect"><h4>这个词有 ' + senses.length + ' 个义项 · 一义一图</h4><div class="sense-list">' +
        senses.map(function (s, k) {
          return '<button class="sense-pill' + (k === si ? ' on' : '') + '" data-si="' + k + '">' +
            senseIcon(s.h) + '<b>' + (k + 1) + '</b>' + esc(s.m) + '</button>';
        }).join('') + '</div></div>';
    }
    lastDetail = { c: c, si: si };
    page.innerHTML =
      '<div class="dp-bar">' +
      '<button class="dp-back" id="dpBack" aria-label="返回图鉴"><span>←</span> 图鉴</button>' +
      '<span class="dp-title">' + esc(c.w) + '</span>' +
      '<button class="dp-x" id="modalClose" aria-label="关闭">×</button>' +
      '</div>' +
      '<div class="detail">' +
      '<div class="detail-art">' +
      (USE_FACE && window.CARDFACE
        ? '<div class="cf-host cf-detail" data-cf-id="' + c.i + '" data-cf="' + esc(c.w) + '|' + si + '||' + senses.length + '"></div>'
        : artArt(c, cur, si) +
          '<div class="detail-sense">' + (senses.length > 1 ? '<i>' + (si + 1) + '/' + senses.length + '</i>' : '') + esc(cur.m) + '</div>' +
          '<div class="rar-line"><span style="color:' + rcolor(rar) + '">' + rshort(rar) + ' · ' + (RAR[rar] ? RAR[rar].label : '') + '</span><span class="dim">' + topic.n + ' / ' + (c.i) + '</span></div>') +
      '</div>' +
      '<div class="detail-body">' +
      '<div class="detail-top"><div><h2>' + esc(c.w) + '</h2>' +
      (c.a && c.a.length ? '<div class="var">变体：' + c.a.map(esc).join(' · ') + '</div>' : '') +
      '</div></div>' +
      '<div class="pos">' + esc(c.p || '') + ' · ' + esc(topic.e) + '</div>' +
      '<div class="mean">' + esc(c.m) + '</div>' +
      '<div class="ipa">' + (c.uk ? '<b>UK</b>' + esc(c.uk) : '') + (c.us ? '<br><b>US</b>' + esc(c.us) : '') + '</div>' +
      senseBox +
      (function () { var ex = exFor(c, si); return ex ? '<blockquote class="ex">' + esc(ex.en) + '</blockquote>' + (ex.cn ? '<div class="ex-cn">' + esc(ex.cn) + '</div>' : '') : ''; })() +
      '<div class="sect"><h4>音节 · 记忆钩子</h4><div class="pills"><span class="pill">' + esc(c.sy || '—') + '</span>' +
      '<span class="pill">' + (c.w.replace(/[^a-zA-Z]/g, '').length) + ' letters</span>' +
      (c.d ? '<span class="pill">难度分 ' + c.d + '</span>' : '') + '</div></div>' +
      extra.join('') +
      '<div class="sect"><h4>熟练度</h4><div class="stars">' + (rec ? (function () { var m = Math.max(0, Math.min(5, Math.floor(Number(rec.m) || 0))); return '★'.repeat(m) + '☆'.repeat(5 - m); })() : '未收录') + '</div>' +
      '<div class="detail-note">' + (rec ? '重复抽到这张卡会提升熟练星（最多 5 颗），并获得墨滴。' : '这张卡还在别人手里。开对应主题的卡包，或去精选包里碰碰运气。') + '</div></div>' +
      '<div class="detail-actions">' +
      '<button class="btn btn-primary" id="btnSpeak">听发音</button>' +
      '<button class="btn btn-ghost" id="btnInspect">检视卡牌</button>' +
      (owned ? '<button class="btn btn-ghost" id="btnMastery">' + (rec.m >= 5 ? '已至五星' : '手动 +1 星（50 墨滴）') + '</button>' : '') +
      '</div>' +
      '</div></div>';
    switchViews('detail');
    window.scrollTo(0, 0);
    if (USE_FACE && window.CARDFACE) window.CARDFACE.attachAll(page, true);
    var h = '#card/' + c.i + '/' + si;
    if (opts && opts.replace) {
      if (history.replaceState) history.replaceState({ card: c.i, si: si }, '', h);
    } else if (location.hash !== h) {
      if (history.pushState) history.pushState({ card: c.i, si: si }, '', h);
      else location.hash = h;
    }
    document.getElementById('modalClose').onclick = closeDetail;
    document.getElementById('dpBack').onclick = closeDetail;
    document.getElementById('btnSpeak').onclick = function () { speak(c); };
    document.getElementById('btnInspect').onclick = function () { openCardView(c, si); };
    Array.prototype.forEach.call(page.querySelectorAll('.sense-pill'), function (btn) {
      btn.onclick = function () { openDetail(c, parseInt(this.dataset.si, 10), { replace: true }); };
    });
    var mm = document.getElementById('btnMastery');
    if (mm) mm.onclick = function () {
      if (rec.m >= 5) return;
      if (state.ink < 50) { toast('墨滴不足 50'); return; }
      state.ink -= 50; rec.m++; save(); refreshHud(); openDetail(c, si, { replace: true });
    };
  }

  /* 关闭详情：优先浏览器返回（手机返回键/手势就落在图鉴，不会退出站点） */
  function closeDetail() {
    if (/^#card\//.test(location.hash || '')) {
      if (history.length > 1) { history.back(); return; }
      switchViews('binder');
      if (history.replaceState) history.replaceState(null, '', '#binder');
      return;
    }
    switchViews('binder');
  }

  /* 检视：3D 卡牌（正面/背面/厚度），每个卡包一套场景，按稀有度发光 */
  function openCardView(c, si) {
    var v = document.getElementById('cardView');
    var st = document.getElementById('cardViewStage');
    var topic = topicOf(c) || {};
    var senses = sensesOf(c) || [];
    var idx = Math.max(0, Math.min(senses.length - 1, si || 0));
    var rar = c.r || 'N';
    var pal = topic.pal || ['#1b2a33', '#4f7f8a', '#c9a227', '#efe6d2'];
    var rc = rcolor(rar);
    var W = Math.min(Math.max(240, window.innerWidth * 0.92), 520, (window.innerHeight - 64) * 57 / 87);
    st.innerHTML =
      '<div class="i3-stage i3-rar-' + esc(rar) + '" style="--cw:' + Math.round(W) + 'px;--t:9px;' +
        '--sc1:' + pal[0] + ';--sc2:' + pal[1] + ';--sc3:' + pal[2] + ';--sc4:' + pal[3] + ';--rarglow:' + rc + '">' +
        '<div class="i3-scene" aria-hidden="true">' +
          '<div class="i3-scene-art">' + ART.back(topic) + '</div>' +
          '<i class="i3-floor"></i>' +
          '<i class="i3-horizon"></i>' +
          '<i class="i3-spot"></i>' +
          '<i class="i3-dust"></i>' +
          '<div class="i3-scene-name"><b>' + esc(topic.n || '卡牌') + '</b><span>' +
            esc('PACK ' + (function () { var k = TOPICS.indexOf(topic); return k >= 0 ? ('0' + (k + 1)).slice(-2) : '--'; }()) + ' · ' + String(topic.e || 'VOCAB CODEX').toUpperCase()) +
          '</span></div>' +
        '</div>' +
        '<div class="i3-halo" aria-hidden="true"></div>' +
        '<div class="i3-card">' +
          '<div class="i3-face i3-front">' + senseCardHTML(c, senses[idx], idx, false, 'inspect') + '</div>' +
          '<div class="i3-face i3-back">' + ART.back(topic) + '</div>' +
          (function () { var sl = '', i, z; for (i = 0; i < 6; i++) { z = -2.5 + i; sl += '<i class="i3-slice" style="transform:translateZ(' + z + 'px)"></i>'; } return sl; }()) +
          
        '</div>' +
        '<i class="i3-shadow" aria-hidden="true"></i>' +
        '<div class="i3-hint">拖动旋转 · 双击复位</div>' +
      '</div>';
    if (USE_FACE && window.CARDFACE) window.CARDFACE.attachAll(st, true);
    bindInspect3D(st);
    v.hidden = false;
  }

  /* 3D 检视的拖动旋转：松手带一点惯性，双击回正 */
  function bindInspect3D(root) {
    var stage = root.querySelector('.i3-stage');
    var card = root.querySelector('.i3-card');
    if (!stage || !card) return;
    var ry = 0, rx = 0, drag = false, lx = 0, ly = 0, vx = 0, vy = 0, raf = 0, lastT = 0;
    function apply() {
      card.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      card.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    }
    function glide(t) {
      if (!drag && (Math.abs(vx) > 0.06 || Math.abs(vy) > 0.06)) {
        ry += vx; rx = Math.max(-52, Math.min(52, rx - vy));
        vx *= 0.93; vy *= 0.93;
        apply();
        raf = requestAnimationFrame(glide);
      } else { raf = 0; }
    }
    stage.addEventListener('pointerdown', function (e) {
      drag = true; lx = e.clientX; ly = e.clientY; vx = 0; vy = 0; lastT = performance.now();
      stage.classList.add('dragging');
      stage.setPointerCapture && stage.setPointerCapture(e.pointerId);
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    stage.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      ry += dx * 0.55;
      rx = Math.max(-52, Math.min(52, rx - dy * 0.4));
      var now = performance.now(), dt = Math.max(8, now - lastT);
      vx = dx * 0.55 * 16 / dt; vy = dy * 0.4 * 16 / dt; lastT = now;
      apply();
    });
    function end() {
      if (!drag) return;
      drag = false; stage.classList.remove('dragging');
      if (!raf) raf = requestAnimationFrame(glide);
    }
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('pointerleave', end);
    stage.addEventListener('dblclick', function () {
      ry = 0; rx = 0; vx = 0; vy = 0; apply();
    });
    apply();
  }
  function closeCardView() {
    var v = document.getElementById('cardView');
    if (v) v.hidden = true;
  }

  /* 路由：#home / #binder / #trophy / #challenge / #card/<卡号>/<义项号> */
  function onRoute() {
    var h = location.hash || '#home';
    var m = h.match(/^#card\/(\d+)(?:\/(\d+))?$/);
    if (m) {
      var want = parseInt(m[1], 10), c = null;
      for (var zi = 0; zi < CARDS.length; zi += 1) { if (CARDS[zi].i === want) { c = CARDS[zi]; break; } }
      if (c) { openDetail(c, parseInt(m[2] || '0', 10), { replace: true }); return; }
    }
    var name = h.replace('#', '');
    switchViews(['home', 'challenge', 'binder', 'trophy'].indexOf(name) >= 0 ? name : 'home');
  }

  /* ---------- 发音 ---------- */
  var audioEl = null;
  function speak(c) {
    var src = null;
    if (c.au) src = '../ielts/listening/179_audios/' + encodeURIComponent(c.au);
    if (src) {
      try {
        if (audioEl) { audioEl.pause(); }
        audioEl = new Audio(src);
        audioEl.play().catch(function () { tts(c.w); });
        return;
      } catch (e) { /* fallthrough */ }
    }
    tts(c.w);
  }
  function tts(text) {
    if (!('speechSynthesis' in window)) { toast('这个浏览器不支持发音'); return; }
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = 0.88;
      speechSynthesis.speak(u);
    } catch (e) { toast('发音失败'); }
  }

  /* ---------- 成就页 ---------- */
  function renderTrophy() {
    var row = document.getElementById('statRow');
    var rarCount = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
    Object.keys(state.own).forEach(function (id) { if (byId[id]) rarCount[byId[id].r]++; });
    row.innerHTML =
      stat(ownedCount(), '已收录 / 3674') + stat(state.packs, '开包次数') + stat(state.pulls, '抽卡总数') +
      stat(rarCount.SR + rarCount.SSR + rarCount.UR, 'SR 以上') + stat(rarCount.UR, 'UR 词王') +
      stat('LV.' + state.level, '收藏等级');
    var box = document.getElementById('achList');
    box.innerHTML = '';
    var got = 0;
    ACH.forEach(function (a) { if (state.ach[a.id]) got++; });
    var head = document.getElementById('achCount');
    if (head) head.textContent = '已解锁 ' + got + ' / ' + ACH.length;
    ACH.forEach(function (a) {
      var done = !!state.ach[a.id];
      var el = document.createElement('div');
      el.className = 'ach' + (done ? ' done' : ' locked');
      var badge = (window.ACH_ART && window.ACH_ART.has(a.id))
        ? window.ACH_ART.icon(a.id, { size: 58, locked: !done })
        : '<div class="ach-mark">' + (done ? '✓' : '·') + '</div>';
      el.innerHTML = '<div class="ach-badge">' + badge + (done ? '<i class="ach-seal">✓</i>' : '') + '</div>' +
        '<div class="ach-body"><h3>' + a.name + '</h3><p>' + a.desc + '</p>' +
        '<div class="rew">' + (done ? '已解锁' : '未解锁') + ' · + ' + a.rew + ' 墨滴</div></div>';
      box.appendChild(el);
    });
  }
  function stat(v, label) { return '<div class="stat"><b>' + v + '</b><span>' + label + '</span></div>'; }

  /* ---------- 挑战：看词选义，同一个词连对 3 次才算掌握 ---------- */
  var CH = { pack: -1, queue: [], total: 0, done: 0, answered: false, sel: -1, cur: null, opts: [], streak: 0, right: 0, wrong: 0, round: 0 };

  function chalPassed(id) { return !!state.chal.pass[id]; }
  function chalCount(list) {
    var n = 0;
    for (var i = 0; i < list.length; i++) { if (chalPassed(list[i].i)) n++; }
    return n;
  }
  function chalTotalPassed() { return chalCount(CARDS); }
  function chalPacksDone() {
    var n = 0;
    TOPICS.forEach(function (t, i) { if (byTopic[i].length && chalCount(byTopic[i]) === byTopic[i].length) n++; });
    return n;
  }
  function chalPerfectCount() { return Object.keys(state.chal.perfect || {}).length; }
  function chalRemain(t) {
    return byTopic[t].filter(function (c) { return !chalPassed(c.i); });
  }
  function chalMeaning(c) {
    var senses = sensesOf(c);
    var seen = Object.create(null);
    var out = [];
    senses.forEach(function (s) {
      var m = String(s.m == null ? '' : s.m).trim();
      if (!m) return;
      var k = m.toLowerCase();
      if (seen[k]) return;
      seen[k] = 1;
      out.push(m);
    });
    return out.join('；');
  }
  function chalBuild(c) {
    var pool = byTopic[c.t];
    var correct = chalMeaning(c);
    var chosen = [];
    var seen = Object.create(null);
    seen[correct.toLowerCase()] = 1;
    var groups = (c.gu || []).map(function (w) { return String(w); });
    var prefer = pool.filter(function (x) { return x.i !== c.i && groups.indexOf(x.w) >= 0; });
    var rest = pool.filter(function (x) { return x.i !== c.i && groups.indexOf(x.w) < 0; });
    function take(list) {
      var arr = list.slice();
      for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
      for (var k = 0; k < arr.length && chosen.length < 3; k++) {
        var m = chalMeaning(arr[k]);
        var key = m.toLowerCase();
        if (!m || seen[key]) continue;
        seen[key] = 1;
        chosen.push({ id: arr[k].i, text: m, correct: false });
      }
    }
    take(prefer);
    if (chosen.length < 3) take(rest);
    var opts = [{ id: c.i, text: correct, correct: true }].concat(chosen);
    for (var q = opts.length - 1; q > 0; q--) { var p = Math.floor(Math.random() * (q + 1)); var t2 = opts[q]; opts[q] = opts[p]; opts[p] = t2; }
    return opts;
  }

  function chalStart(t) {
    var remain = chalRemain(t);
    if (!remain.length) { toast('这个卡包的词已全部掌握'); return; }
    CH.pack = t;
    CH.queue = remain.map(function (c) { return { id: c.i, streak: 0 }; });
    CH.total = CH.queue.length;
    CH.done = 0;
    CH.right = 0;
    CH.wrong = 0;
    CH.round = 0;
    CH.combo = 0;
    CH.wrongRun = 0;
    CH.answered = false;
    state.chal.active = t;
    save();
    showView('challenge');
    chalNext();
  }
  function chalNext() {
    if (!CH.queue.length) { CH.cur = null; renderChallenge(); return; }
    var entry = CH.queue[0];
    CH.cur = byId[entry.id];
    CH.opts = chalBuild(CH.cur);
    CH.answered = false;
    CH.sel = -1;
    CH.streak = entry.streak || 0;
    CH.round++;
    renderChallenge();
  }
  function chalAnswer(idx) {
    if (!CH.cur || CH.answered) return;
    var opt = CH.opts[idx];
    if (!opt) return;
    var entry = CH.queue[0];
    CH.answered = true;
    CH.sel = idx;
    if (opt.correct) {
      CH.right++;
      CH.combo = (CH.combo || 0) + 1;
      state.chal.ans = (state.chal.ans || 0) + 1;
      state.chal.all = (state.chal.all || 0) + 1;
      if (CH.combo > (state.chal.best || 0)) state.chal.best = CH.combo;
      entry.streak = (entry.streak || 0) + 1;
      CH.streak = entry.streak;
      CH.queue.shift();
      if (entry.streak >= 3) {
        state.chal.pass[CH.cur.i] = Date.now();
        CH.done++;
        var tp = byTopic[CH.pack] || [];
        if (CH.wrongRun === 0 && tp.length && chalCount(tp) === tp.length) state.chal.perfect['t' + CH.pack] = 1;
        save();
        toast('挑战成功 · ' + CH.cur.w);
      } else {
        CH.queue.splice(1 + Math.floor(Math.random() * Math.max(1, Math.min(8, CH.queue.length - 1))), 0, entry);
      }
    } else {
      CH.wrong++;
      CH.wrongRun = (CH.wrongRun || 0) + 1;
      CH.combo = 0;
      state.chal.all = (state.chal.all || 0) + 1;
      entry.streak = 0;
      CH.streak = 0;
      CH.queue.shift();
      CH.queue.splice(1 + Math.floor(Math.random() * Math.max(1, Math.min(6, CH.queue.length - 1))), 0, entry);
    }
    save();
    checkAchievements();
    renderChallenge();
  }
  function chalContinue() {
    if (!CH.cur || !CH.answered) return;
    chalNext();
  }
  function chalExit() {
    CH.cur = null;
    CH.queue = [];
    renderChallenge();
  }
  function chalBar() {
    var pct = CH.total ? ((CH.total - CH.queue.length) / CH.total * 100) : 100;
    return '<div class="chal-bar"><i style="width:' + pct.toFixed(2) + '%"></i></div>';
  }
  function renderChallenge() {
    var host = document.getElementById('chalPacks');
    var run = document.getElementById('chalRun');
    if (!host || !run) return;
    var chalView = document.getElementById('view-challenge');
    if (chalView) chalView.classList.toggle('run-on', !!CH.cur);
    var head = document.getElementById('chalHeadline');
    if (head) {
      var total = chalTotalPassed();
      var line = '<span>总进度 ' + total + ' / ' + CARDS.length + ' · ' + (total / CARDS.length * 100).toFixed(1) + '%</span>' +
        '<span>累计答对 ' + (state.chal.ans || 0) + ' · 最高连对 ' + (state.chal.best || 0) + '</span>' +
        '<span>通关包 ' + chalPacksDone() + ' · 零失误 ' + chalPerfectCount() + '</span>';
      if (CH.pack >= 0) {
        var tp = TOPICS[CH.pack];
        var pc = byTopic[CH.pack];
        line += '<span>激活 · ' + esc(tp.n) + ' ' + chalCount(pc) + ' / ' + pc.length + '</span>';
      }
      head.innerHTML = line;
    }
    if (!CH.cur) {
      host.hidden = false;
      run.hidden = true;
      renderChalPacks();
      return;
    }
    host.hidden = true;
    run.hidden = false;
    renderChalRun();
  }
  function renderChalPacks() {
    var host = document.getElementById('chalPacks');
    host.innerHTML = '';
    var note = document.createElement('p');
    note.className = 'chal-note';
    note.textContent = '选一个卡包，从头到尾挑战它：每题四选一，同一个词连对 3 次即掌握；已掌握的单词不会再出现。';
    host.appendChild(note);
    var grid = document.createElement('div');
    grid.className = 'chal-grid';
    TOPICS.forEach(function (tp, t) {
      var cards = byTopic[t];
      var passed = chalCount(cards);
      var left = cards.length - passed;
      var el = document.createElement('button');
      el.className = 'chal-pack' + (passed === cards.length ? ' done' : '') + (state.chal.active === t ? ' active' : '');
      el.innerHTML =
        '<span class="chal-pack-name">' + esc(tp.n) + '</span>' +
        '<span class="chal-pack-meta">' + passed + ' / ' + cards.length + ' 掌握</span>' +
        '<span class="chal-pack-bar"><i style="width:' + (cards.length ? passed / cards.length * 100 : 0).toFixed(1) + '%"></i></span>' +
        '<span class="chal-pack-act">' + (passed === cards.length ? '已通关' : (left === cards.length ? '开始挑战' : '继续挑战')) + '</span>';
      el.addEventListener('click', function () { if (passed < cards.length) chalStart(t); });
      grid.appendChild(el);
    });
    host.appendChild(grid);
  }
  function renderChalRun() {
    var run = document.getElementById('chalRun');
    var c = CH.cur;
    if (!c) return;
    var tp = TOPICS[c.t];
    var opts = CH.opts.map(function (o, i) {
      var cls = 'chal-opt';
      if (CH.answered) {
        if (o.correct) cls += ' right';
        else if (i === CH.sel) cls += ' wrong';
      }
      return '<button class="' + cls + '" data-opt="' + i + '"' + (CH.answered ? ' disabled' : '') + '>' +
        '<b>' + (i + 1) + '</b><span>' + esc(o.text) + '</span></button>';
    }).join('');
    var fb = '';
    if (CH.answered) {
      var ok = CH.opts[CH.sel] && CH.opts[CH.sel].correct;
      fb = '<div class="chal-fb ' + (ok ? 'ok' : 'bad') + '">' +
        (ok ? ('答对了 · 连对 ' + CH.streak + ' / 3' + (CH.streak >= 3 ? ' · 掌握！' : '')) : '答错了 · 正确答案：' + esc(CH.opts.filter(function (o) { return o.correct; })[0].text)) +
        '</div>' +
        '<div class="chal-next"><button class="btn btn-primary" id="chalContinue">继续 <kbd>Enter</kbd></button></div>';
    }
    run.innerHTML =
      '<div class="chal-head">' +
        '<button class="btn btn-ghost" id="chalExit">← 换卡包</button>' +
        '<span class="chal-tag">' + esc(tp.n) + ' · 剩余 ' + CH.queue.length + ' 词</span>' +
        '<span class="chal-meter">已掌握 ' + CH.done + ' / ' + CH.total + '</span>' +
        '<span class="chal-meter">连对 ' + (CH.combo || 0) + (CH.wrongRun ? ' · 本局失误 ' + CH.wrongRun : ' · 零失误中') + '</span>' +
      '</div>' +
      chalBar() +
      '<div class="chal-card">' +
        '<div class="chal-word">' + esc(c.w) + '</div>' +
        '<div class="chal-sub">' + esc(c.p || '') + ' ' + esc(c.uk ? '/' + c.uk + '/' : '') + '</div>' +
        '<div class="chal-opts">' + opts + '</div>' +
        fb +
      '</div>';
    var exitBtn = document.getElementById('chalExit');
    if (exitBtn) exitBtn.addEventListener('click', chalExit);
    var nextBtn = document.getElementById('chalContinue');
    if (nextBtn) nextBtn.addEventListener('click', chalContinue);
    Array.prototype.forEach.call(run.querySelectorAll('.chal-opt'), function (b) {
      b.addEventListener('click', function () { chalAnswer(Number(b.getAttribute('data-opt'))); });
    });
  }

  /* ---------- 导航 ---------- */
  /* ---------- 图鉴：回到顶部 ---------- */
  function isShellDom() { return document.documentElement.classList.contains('is-shell'); }
  function mainScrollTop() {
    var m = document.getElementById('main');
    if (isShellDom() && m) return m.scrollTop || 0;
    return window.scrollY || document.documentElement.scrollTop || 0;
  }
  function syncToTop() {
    var b = document.getElementById('toTop');
    if (!b) return;
    var vb = document.getElementById('view-binder');
    var inBinder = !!vb && !vb.hidden;
    b.hidden = !(inBinder && mainScrollTop() > 320);
  }
  function bindToTop() {
    var b = document.getElementById('toTop');
    if (!b || b.getAttribute('data-bound')) return;
    b.setAttribute('data-bound', '1');
    b.addEventListener('click', function () {
      var m = document.getElementById('main');
      if (isShellDom() && m && m.scrollTo) m.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(syncToTop, 260);
    });
    window.addEventListener('scroll', syncToTop, { passive: true });
    var m = document.getElementById('main');
    if (m) m.addEventListener('scroll', syncToTop, { passive: true });
    syncToTop();
  }

  function switchViews(name) {
    stopAuto(false);
    ['home', 'challenge', 'binder', 'trophy', 'detail'].forEach(function (v) {
      var el = document.getElementById('view-' + v);
      if (el) el.hidden = v !== name;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.dock-btn'), function (b) {
      var dv = b.getAttribute('data-view');
      b.classList.toggle('active', dv === name || (name === 'detail' && dv === 'binder'));
    });
    if (name === 'challenge') renderChallenge();
    if (name === 'binder') renderBinder();
    if (name === 'trophy') renderTrophy();
    bindToTop();
    syncToTop();
  }
  function showView(name) {
    switchViews(name);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (history.replaceState) history.replaceState(null, '', '#' + name);
  }

  /* ---------- 工具 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(msg) {
    var box = document.getElementById('toasts');
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 360); }, 2600);
  }

  /* ---------- 显示设置（字号 / 皮肤）：网页里和 exe 里都用同一套 ---------- */
  var UI_KEY = 'ielts-cards-ui';
  var ui = { scale: 1, theme: 'light', glass: 0.86, example: true, cardSize: 1, autoTurn: false, autoSec: 4 };
  var THEMES = [['night', '夜馆', '#0b0d11'], ['light', '雪白', '#f7f3e9'], ['paper', '米纸', '#efe6d2']];
  function loadUI() {
    try {
      var raw = JSON.parse(localStorage.getItem(UI_KEY) || '{}');
      if (raw && typeof raw.scale === 'number' && isFinite(raw.scale)) ui.scale = Math.min(1.5, Math.max(.85, raw.scale));
      else if (inShell()) ui.scale = 1.15;
      if (raw && typeof raw.theme === 'string') ui.theme = raw.theme;
      if (raw && raw.skin2) ui.skin2 = 1;
      // 一次性迁移：老版本默认是"夜馆"，统一改到新默认"雪白"。
      // 只在 skin2 标记还没落盘时执行一次；之后用户主动选的"夜馆"必须被记住。
      if (raw && raw.theme === 'night' && !raw.skin2) { ui.theme = 'light'; ui.skin2 = 1; }
      else if (raw && !raw.skin2) ui.skin2 = 1;
      if (raw && typeof raw.glass === 'number' && isFinite(raw.glass)) ui.glass = Math.min(1, Math.max(0, raw.glass));
      if (raw && typeof raw.example === 'boolean') ui.example = raw.example;
      if (raw && typeof raw.autoTurn === 'boolean') ui.autoTurn = raw.autoTurn;
      if (raw && typeof raw.autoSec === 'number' && isFinite(raw.autoSec)) ui.autoSec = Math.min(10, Math.max(2, Math.round(raw.autoSec)));
      if (raw && typeof raw.cardSize === 'number' && isFinite(raw.cardSize)) ui.cardSize = Math.min(1.6, Math.max(.7, raw.cardSize));
      if (ui.skin2 && !(raw && raw.skin2)) saveUI();   // 把一次性迁移落盘
    } catch (e) {}
  }
  function saveUI() { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) {} }
  function applyUI() {
    document.documentElement.style.setProperty('--ui', String(ui.scale));
    if (ui.theme && ui.theme !== 'night') document.body.setAttribute('data-theme', ui.theme);
    else document.body.removeAttribute('data-theme');
    var alpha = Math.round(ui.glass * 100);
    document.documentElement.style.setProperty('--glass-alpha', String(ui.glass));
    // 霜面：越透明越亮一点，深色桌面上才看得出“透”
    document.documentElement.style.setProperty('--frost', ((1 - ui.glass) * 0.16).toFixed(3));
  document.documentElement.style.setProperty('--glass-scrim', String(Math.min(1, Math.max(0, ui.glass))));
    var glassOut = document.getElementById('glassOut');
    if (glassOut) glassOut.textContent = alpha + '%';
    var glassRange = document.getElementById('glassRange');
    if (glassRange) {
      glassRange.value = String(alpha);
      var lo = Number(glassRange.min), hi = Number(glassRange.max);
      var pct = hi > lo ? ((alpha - lo) / (hi - lo)) * 100 : 100;
      glassRange.style.setProperty('--fill', pct.toFixed(2) + '%');
    }
    var out = document.getElementById('fontOut');
    if (out) out.textContent = Math.round(ui.scale * 100) + '%';
    var csOut = document.getElementById('cardSizeOut');
    if (csOut) csOut.textContent = Math.round((ui.cardSize || 1) * 100) + '%';
    var csRange = document.getElementById('cardSizeRange');
    if (csRange) {
      var csv = Math.round((ui.cardSize || 1) * 100);
      csRange.value = String(csv);
      var cLo = Number(csRange.min), cHi = Number(csRange.max);
      csRange.style.setProperty('--fill', (cHi > cLo ? ((csv - cLo) / (cHi - cLo)) * 100 : 100).toFixed(2) + '%');
    }
    if (window.__refitSolo) { try { window.__refitSolo(); } catch (e) {} }
    Array.prototype.forEach.call(document.querySelectorAll('#themeGrid .theme-card'), function (b) {
      b.classList.toggle('selected', b.getAttribute('data-theme-set') === ui.theme);
    });
  }
  function stepFont(dir) {
    ui.scale = Math.min(1.5, Math.max(.85, Math.round((ui.scale + dir * .05) * 100) / 100));
    applyUI(); saveUI();
  }
  function setCardSize(pct) {
    ui.cardSize = Math.min(1.6, Math.max(.7, Math.round(Number(pct)) / 100));
    applyUI(); saveUI();
  }
  function setGlass(value) {
    ui.glass = Math.min(1, Math.max(0, Math.round(value * 100) / 100));
    applyUI(); saveUI();
  }
  function clampInk(value) {
    var n = Number(value);
    if (!isFinite(n)) return null;
    return Math.max(0, Math.min(99999, Math.floor(n)));
  }
  function syncInk() {
    var input = document.getElementById('inkInput');
    var out = document.getElementById('inkOut');
    if (out) out.textContent = String(state.ink);
    if (input && document.activeElement !== input) input.value = String(state.ink);
  }
  function setInk(value, quiet) {
    var next = clampInk(value);
    if (next === null) { syncInk(); return; }
    state.ink = next;
    save();
    refreshHud();
    syncInk();
    if (!quiet) toast('墨滴 · ' + state.ink);
  }
  function cycleTheme() {
    var idx = 0;
    THEMES.forEach(function (t, i) { if (t[0] === ui.theme) idx = i; });
    ui.theme = THEMES[(idx + 1) % THEMES.length][0];
    applyUI(); saveUI();
    toast('皮肤 · ' + THEMES[(idx + 1) % THEMES.length][1]);
  }
  function renderThemeChips() {
    var grid = document.getElementById('themeGrid');
    if (!grid) return;
    grid.innerHTML = THEMES.map(function (t) {
      return '<button class="theme-card" data-theme-set="' + t[0] + '"><i style="background:' + t[2] + '"></i>' + t[1] + '</button>';
    }).join('');
    Array.prototype.forEach.call(grid.querySelectorAll('.theme-card'), function (b) {
      b.addEventListener('click', function () { ui.theme = b.getAttribute('data-theme-set'); applyUI(); saveUI(); });
    });
  }
  /* ---------- 设置面板：存档导出 / 导入 / 清空 ---------- */
  function bindSaveUI() {
    var ex = document.getElementById('saveExport');
    if (ex) ex.addEventListener('click', function () { exportSave(); toast('存档码已生成 · 全选复制带走'); });
    var cp = document.getElementById('saveCopy');
    if (cp) cp.addEventListener('click', function () {
      var code = exportSave();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function () { toast('存档码已复制'); }, function () { toast('复制失败，请手动全选复制'); });
      } else { toast('请手动全选复制'); }
    });
    var dl = document.getElementById('saveDownload');
    if (dl) dl.addEventListener('click', function () {
      var payload = JSON.stringify({ app: '词灵图鉴', v: 1, at: Date.now(), state: state }, null, 2);
      var blob = new Blob([payload], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '词灵图鉴-存档-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 500);
      toast('存档文件已下载');
    });
    function importParts(st) {
      var g = (st && st._given) || {};
      var arr = ['收录 ' + Object.keys(st.own).length + ' 种'];
      if (g.level) arr.push('等级 ' + st.level);
      if (g.ink) arr.push('墨滴 ' + st.ink);
      if (g.ticket) arr.push('抽卡券 ' + st.ticket);
      return arr.join(' · ');
    }
    function doImport(merge) {
      var box = document.getElementById('saveCode');
      try {
        var st = importSave(box ? box.value : '', merge);
        toast((merge ? '已合并存档' : '已导入存档') + ' · ' + importParts(st));
      } catch (e) {
        toast('存档读不出来：' + (e && e.message ? e.message : '格式不对'));
      }
    }
    var im = document.getElementById('saveImport');
    if (im) im.addEventListener('click', function () {
      if (confirm('导入会覆盖本机现有存档（等级、墨滴、收录全部替换），继续？')) doImport(false);
    });
    var mg = document.getElementById('saveImportMerge');
    if (mg) mg.addEventListener('click', function () { doImport(true); });
    var rs = document.getElementById('saveReset');
    if (rs) rs.addEventListener('click', function () {
      if (confirm('清空本机存档：等级、墨滴、开包券、已收录的卡全部回到初始，继续？')) {
        clearSave();
        toast('本机存档已清空');
      }
    });
    var file = document.getElementById('saveFile');
    var fb = document.getElementById('saveFileBtn');
    if (fb) fb.addEventListener('click', function () { if (file) file.click(); });
    if (file) file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      try { validateSaveFile(f); } catch (e) { toast(e.message || '文件不接受'); file.value = ''; return; }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var text = String(reader.result || '');
          if (text.length > IMPORT_MAX_TEXT) throw new Error('文件内容过大（超过 512 KB）');
          var st = importSave(text, false);
          toast('已从文件导入 · ' + importParts(st));
        } catch (e) { toast('文件读不出来：' + (e && e.message ? e.message : '格式不对')); }
        file.value = '';
      };
      reader.onerror = function () { toast('文件读取失败'); file.value = ''; };
      reader.readAsText(f, 'utf-8');
    });
    window.__saveAPI = {
      export: encodeSave,
      decode: decodeSave,
      import: importSave,
      clear: clearSave,
      snapshot: function () { return JSON.parse(JSON.stringify(state)); },
      storageOK: storageOK,
      key: KEY,
      validateFile: validateSaveFile,
      limits: { file: IMPORT_MAX_FILE, text: IMPORT_MAX_TEXT },
    };
  }

  function openSettings() {
    stopAuto(false);
    if (window.__syncBarH) window.__syncBarH();
    var m = document.getElementById('settingsModal');
    if (!m) return;
    m.hidden = false; syncLock(); applyUI(); syncInk();
  }
  function closeSettings() {
    var m = document.getElementById('settingsModal');
    if (!m) return;
    m.hidden = true; syncLock();
  }

  /* ---------- 快捷键：默认键位可改 ---------- */
  var KEY_KEY = 'ielts-cards-keys';
  var KEY_DEFS = [
    ['next', '下一张 / 换一张', 'Space|ArrowRight'],
    ['prev', '上一张', 'ArrowLeft'],
    ['senseNext', '下一个义项', 'Shift+ArrowRight'],
    ['sensePrev', '上一个义项', 'Shift+ArrowLeft'],
    ['draw', '去抽卡', 'd'],
    ['binder', '图鉴', 'b'],
    ['trophy', '成就', 't'],
    ['home', '首页', 'h'],
    ['skin', '换皮肤', 'k'],
    ['font+', '字号变大', '+|='],
    ['font-', '字号变小', '-|_'],
    ['endless', '无尽模式', 'e'],
    ['settings', '显示设置', ',']
  ];
  var KEYS = {};
  var KEY_PRETTY = { Space: '空格', Enter: '回车', Esc: 'Esc', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
  var recAction = null;
  function loadKeys() {
    var raw = {};
    try { raw = JSON.parse(localStorage.getItem(KEY_KEY) || '{}') || {}; } catch (e) { raw = {}; }
    KEY_DEFS.forEach(function (d) {
      KEYS[d[0]] = (typeof raw[d[0]] === 'string' && /^[A-Za-z0-9+| -]{1,40}$/.test(raw[d[0]])) ? raw[d[0]] : d[2];
    });
  }
  function saveKeys() { try { localStorage.setItem(KEY_KEY, JSON.stringify(KEYS)); } catch (e) {} }
  function comboOf(e) {
    var parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    var k = e.key;
    if (k === ' ') k = 'Space';
    else if (k === 'Escape') k = 'Esc';
    else if (typeof k === 'string' && k.length === 1) k = k.toLowerCase();
    parts.push(k);
    return parts.join('+');
  }
  function prettyCombo(c) {
    return String(c).split('|').map(function (one) {
      return one.split('+').map(function (p) { return KEY_PRETTY[p] || (p.length === 1 ? p.toUpperCase() : p); }).join(' + ');
    }).join('  /  ');
  }
  function actionFor(combo) {
    for (var a in KEYS) { if (KEYS[a].split('|').indexOf(combo) >= 0) return a; }
    return null;
  }
  function renderKeys() {
    var box = document.getElementById('keyEdit');
    if (!box) return;
    box.innerHTML = KEY_DEFS.map(function (d) {
      return '<div class="krow" data-act="' + d[0] + '"><span class="kname">' + d[1] + '</span>' +
        '<span class="kbadge">' + esc(prettyCombo(KEYS[d[0]])) + '</span>' +
        '<button class="kset" data-act="' + d[0] + '">录制</button></div>';
    }).join('') + '<div class="krow"><span class="kname" style="color:var(--faint)">全部恢复默认</span><button class="kset" id="keyReset">恢复</button></div>';
    Array.prototype.forEach.call(box.querySelectorAll('button.kset[data-act]'), function (b) {
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-act');
        recAction = (recAction === act) ? null : act;
        Array.prototype.forEach.call(box.querySelectorAll('.krow'), function (r) { r.classList.remove('rec'); });
        if (recAction) { b.closest('.krow').classList.add('rec'); b.textContent = '按键…'; }
        else { renderKeys(); }
      });
    });
    var reset = document.getElementById('keyReset');
    if (reset) reset.addEventListener('click', function () { recAction = null; localStorage.removeItem(KEY_KEY); loadKeys(); renderKeys(); toast('快捷键已恢复默认'); });
  }
  function bindKeyRecorder() {
    document.addEventListener('keydown', function (e) {
      if (!recAction) return;
      e.preventDefault(); e.stopPropagation();
      if (!document.getElementById('chalRun').hidden && CH.cur) {
        if (e.key === 'Escape') { chalExit(); return; }
        if (e.key === 'Enter' && CH.answered) { e.preventDefault(); chalContinue(); return; }
        if (!CH.answered && /^[1-4]$/.test(e.key)) { e.preventDefault(); chalAnswer(Number(e.key) - 1); return; }
      }
      if (e.key === 'Escape') { recAction = null; renderKeys(); return; }
      if (['Control', 'Alt', 'Shift', 'Meta'].indexOf(e.key) >= 0) return;
      KEYS[recAction] = comboOf(e);
      recAction = null;
      saveKeys(); renderKeys();
      toast('已设置');
    }, true);
  }
  function prevSolo(fromEnd) {
    if (!solo.out) return;
    if (soloSenseStep(-1)) return;
    if (solo.idx <= 0) return;
    solo.idx--; renderSolo();
    /* 回上一个词时落在它的最后一个义项，往回翻才连得上。
       卡宽是渲染后才算出来的，所以要等两帧再按真实 scrollWidth 贴到最右，
       再补一次，防止 fitCardText 二次改字号把宽度又变了。 */
    if (fromEnd) {
      var toEnd = function () {
        var r = solo.rail;
        if (!r) return;
        r.scrollLeft = Math.max(0, r.scrollWidth - r.clientWidth);
        syncSenseDots(r);
      };
      requestAnimationFrame(function () { requestAnimationFrame(function () { toEnd(); }); });
      setTimeout(toEnd, 320);
    }
  }
  function senseStep(dir) {
    if (!solo.rail) return;
    var total = solo.rail.children.length;
    railTo(solo.rail, Math.max(0, Math.min(total - 1, railIndex(solo.rail) + dir)));
  }

  /* ---------- 桌面壳：页面自己画拖拽区与窗口按钮，壳只转发窗口命令 ---------- */
  function inShell() { return !!(window.ipc && window.ipc.postMessage); }
  function post(msg) { try { if (inShell()) window.ipc.postMessage(msg); } catch (e) {} }
  // 顶栏空间不够时（窗口很窄、又没有位置放品牌字）自动收起「词灵图鉴」四个字，
// 只保留金色卡牌徽标；判断依据是文字实际被裁切了没有，而不是写死一个断点。
function fitBrand() {
  // 顶栏空间不够时按三级让位，而不是把文字裁掉一截：
  // ① 收起「词灵图鉴」四个字，只留金色卡牌徽标；② 收起墨滴与开包券；③ 收起 LV 字样与经验条。
  // 判定用的是「子元素实际需要的宽度」而不是 scrollWidth——flex 收缩时 scrollWidth 会失真。
  var root = document.documentElement;
  var bar = document.querySelector('.topbar');
  var text = document.querySelector('.brand-text');
  var hud = document.querySelector('.hud');
  if (!bar || !text || !hud) return;

  function needOf(el) {
    var style = window.getComputedStyle(el);
    var gap = parseFloat(style.columnGap) || 0;
    var kids = 0;
    var sum = 0;
    for (var i = 0; i < el.children.length; i += 1) {
      var child = el.children[i];
      if (window.getComputedStyle(child).display === 'none') continue;
      sum += child.getBoundingClientRect().width;
      kids += 1;
    }
    sum += gap * Math.max(0, kids - 1);
    sum += (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    return sum;
  }

  function overflow(el) {
    return needOf(el) > el.clientWidth + 1;
  }

  root.classList.remove('brand-cramped');
  root.classList.remove('hud-tight');
  root.classList.remove('hud-mini');
  void bar.offsetWidth;

  if (overflow(bar) || needOf(hud) > hud.clientWidth + 1) root.classList.add('brand-cramped');
  void bar.offsetWidth;

  if (overflow(bar) || needOf(hud) > hud.clientWidth + 1) root.classList.add('hud-tight');
  void bar.offsetWidth;

  if (overflow(bar)) root.classList.add('hud-mini');
}
var fitBrandTimer = 0;
function scheduleFitBrand() {
  window.clearTimeout(fitBrandTimer);
  fitBrandTimer = window.setTimeout(fitBrand, 120);
}
function initShell() {
    if (!inShell()) return;
    document.documentElement.classList.add('is-shell');

    // 悬浮壳：开包/详情/设置打开时把顶栏那一截让出来（--bar-h），
    // 状态栏继续可见可拖；弹层本身从顶栏下沿开始。
    var barEl = document.querySelector('.topbar');
    function syncBarH() {
      if (!barEl) return;
      document.documentElement.style.setProperty('--bar-h', barEl.offsetHeight + 'px');
    }
    syncBarH();
    window.__syncBarH = syncBarH;
    window.addEventListener('resize', syncBarH);
    if (window.ResizeObserver) { new ResizeObserver(syncBarH).observe(barEl); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncBarH);

    document.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || !e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      post('window:drag');
    }, true);
    var pinned = false;
    var bar = document.querySelector('.topbar');
    bar.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      if (e.target.closest('button') || e.target.closest('input')) return;
      post('window:drag');
    });
    bar.addEventListener('dblclick', function (e) {
      if (e.target.closest('button') || e.target.closest('input')) return;
      post('window:maximize-toggle');
    });
    var pinBtn = document.getElementById('btnPin');
    if (maxBtn) window.__maximized(!!document.documentElement.classList.contains('is-max'));
    if (pinBtn) pinBtn.addEventListener('click', function () {
      pinned = !pinned;
      post(pinned ? 'window:pin-on' : 'window:pin-off');
      pinBtn.classList.toggle('on', pinned);
      toast(pinned ? '已置顶' : '已取消置顶');
    });
    var maxBtn = document.getElementById('btnMax');
    var minBtn = document.getElementById('btnMin');
    if (maxBtn) {
      maxBtn.addEventListener('click', function () { post('window:maximize-toggle'); });
      maxBtn.addEventListener('dblclick', function (e) { e.stopPropagation(); });
    }
    if (minBtn) minBtn.addEventListener('click', function () { post('window:minimize'); });
    var closeBtn = document.getElementById('btnClose');
    if (closeBtn) closeBtn.addEventListener('click', function () { post('window:close'); });
    window.__maximized = function (on) {
      if (!maxBtn) return;
      maxBtn.classList.toggle('is-max', !!on);
      var label = on ? '还原' : '最大化';
      maxBtn.title = label;
      maxBtn.setAttribute('aria-label', label);
    };
    window.__pinned = function (on) { pinned = !!on; if (pinBtn) pinBtn.classList.toggle('on', !!on); };
    document.addEventListener('keydown', function (e) {
      if (e.key === 'F11' || (e.altKey && e.key === 'Enter')) { e.preventDefault(); post('window:maximize-toggle'); }
    });
  }
  function hot(action) {
    if (action === 'draw') { openChooser(packById('featured')); return; }
    if (action === 'binder') { showView('binder'); return; }
    if (action === 'trophy') { showView('trophy'); return; }
    if (action === 'home') { showView('home'); return; }
    if (action === 'settings') { openSettings(); return; }
  if (action === 'endless') { openChooser(packById('endless')); return; }
    if (action === 'font+') { stepFont(1); return; }
    if (action === 'font-') { stepFont(-1); return; }
    if (action === 'theme') { cycleTheme(); return; }
  }

  /* ---------- 启动 ---------- */
  /* ---------- 启动收尾：数据都画完了才淡出 splash ---------- */
  var BOOT_T0 = (window.__bootAt != null) ? window.__bootAt : ((window.performance && performance.now) ? performance.now() : Date.now());
  function finishBoot() {
    var el = document.getElementById('boot');
    if (!el || el.classList.contains('done')) return;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    var wait = Math.max(0, 560 - (now - BOOT_T0)); /* 最短停留，避免一闪而过 */
    setTimeout(function () {
      el.classList.add('done');
      document.documentElement.classList.remove('booting');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 720);
    }, wait);
  }
  /* 懒加载的大资源到货后，把用到它们的视图重画一遍 */
  document.addEventListener('codex-asset', function (e) {
    var k = e && e.detail;
    try {
      if (k === 'icons') { renderHome(); renderBinder(); }
      else if (k === 'ach-art') { if (!document.getElementById('view-trophy').hidden) renderTrophy(); }
    } catch (err) { /* 单视图失败不影响主流程 */ }
  });

  function boot() {
    renderHome();
    refreshHud();
    renderChips();
    document.getElementById('searchInput').addEventListener('input', function (e) {
      binder.q = e.target.value.trim();
      binder.shown = 60;
      if (binder.q) binder.topic = null;
      renderBinder();
    });
    document.getElementById('btnMore').addEventListener('click', function () {
      binder.shown += 60;
      renderBinder();
    });
    document.getElementById('btnFeatured').addEventListener('click', function () { openChooser(packById('featured')); });
    document.getElementById('heroPacks').addEventListener('click', function () { openChooser(packById('featured')); });
    document.getElementById('btnGoBinder').addEventListener('click', function () { showView('binder'); });
    Array.prototype.forEach.call(document.querySelectorAll('.dock-btn'), function (b) {
      b.addEventListener('click', function () { showView(b.getAttribute('data-view')); });
    });
    document.getElementById('overlayClose').addEventListener('click', closeOverlay);
    document.getElementById('cardViewClose').addEventListener('click', closeCardView);
    document.getElementById('cardView').addEventListener('click', function (e) {
      var id = e.target && e.target.id;
      if (id === 'cardView' || id === 'cardViewStage') closeCardView();
    });
    document.getElementById('btnReset').addEventListener('click', function () {
      if (!confirm('清空所有收藏、等级与墨滴？此操作不可撤销。')) return;
      state = fresh(); save(); refreshHud(); renderHome(); renderBinder(); renderTrophy();
      toast('存档已清空');
    });
    document.addEventListener('keydown', function (e) {
      if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
        if (e.key === 'Escape') document.activeElement.blur();
        return;
      }
      if (!document.getElementById('chalRun').hidden && CH.cur) {
        if (e.key === 'Escape') { chalExit(); return; }
        if (e.key === 'Enter' && CH.answered) { e.preventDefault(); chalContinue(); return; }
        if (!CH.answered && /^[1-4]$/.test(e.key)) { e.preventDefault(); chalAnswer(Number(e.key) - 1); return; }
      }
      if (e.key === 'Escape') {
        var cv = document.getElementById('cardView');
        if (cv && !cv.hidden) { closeCardView(); return; }
        closeDetail();
        if (!overlay.hidden) closeOverlay();
        else if (!document.getElementById('settingsModal').hidden) closeSettings();
        return;
      }
      var act = actionFor(comboOf(e));
      if (!act) return;
      var inReveal = !overlay.hidden && !revealWrap.hidden && !!solo.out;
      var railTotal = solo.rail ? solo.rail.children.length : 1;
      var railNow = solo.rail ? railIndex(solo.rail) : 0;
      if (act === 'next' || act === 'prev') {
        e.preventDefault();
        if (!inReveal) return;
        if (act === 'next' && railTotal > 1 && railNow < railTotal - 1) { senseStep(1); return; }
        if (act === 'prev' && railTotal > 1 && railNow > 0) { senseStep(-1); return; }
        if (act === 'next') soloNext(); else prevSolo();
        return;
      }
      if (act === 'senseNext') { e.preventDefault(); senseStep(1); return; }
      if (act === 'sensePrev') { e.preventDefault(); senseStep(-1); return; }
      e.preventDefault();
      hot(act);
    });
    var exampleChip = document.getElementById('exampleChip');
    if (exampleChip) {
      exampleChip.checked = !!ui.example;
      exampleChip.addEventListener('change', function () {
        ui.example = !!exampleChip.checked;
        saveUI();
        applyUI();
        if (!overlay.hidden && !revealWrap.hidden) renderSolo();
        if (lastDetail && !document.getElementById('view-detail').hidden) openDetail(lastDetail.c, lastDetail.si, { replace: true });
      });
    }
    var autoChip = document.getElementById('autoTurnChip');
    if (autoChip) {
      autoChip.checked = !!ui.autoTurn;
      autoChip.addEventListener('change', function () {
        ui.autoTurn = !!autoChip.checked;
        autoPaused = false;
        saveUI();
        syncAutoSetting();
      });
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-autosec]'), function (b) {
      b.addEventListener('click', function () {
        var d = Number(b.getAttribute('data-autosec')) || 0;
        ui.autoSec = Math.min(10, Math.max(2, (ui.autoSec || 4) + d));
        saveUI();
        syncAutoSetting();
      });
    });
    syncAutoSetting();

    var sfxChip = document.getElementById('sfxChip');
    if (sfxChip && window.FX) {
      sfxChip.checked = FX.soundOn();
      sfxChip.addEventListener('change', function () {
        FX.setSound(sfxChip.checked);
        if (sfxChip.checked) FX.sfx.flip();
      });
    }
    if (!inShell()) {
      /* 网页版：透明度靠浏览器做不到，快捷键自定义有注入风险 —— 这两项只留给桌面版 */
      var grow = document.getElementById('glassRow'); if (grow) grow.style.display = 'none';
      var krow = document.getElementById('keysRow'); if (krow) krow.style.display = 'none';
    }
    renderThemeChips();
    var glassRange = document.getElementById('glassRange');
    if (glassRange) glassRange.addEventListener('input', function () { setGlass(Number(glassRange.value) / 100); });
    var cardSizeRange = document.getElementById('cardSizeRange');
    if (cardSizeRange) cardSizeRange.addEventListener('input', function () { setCardSize(Number(cardSizeRange.value)); });
    var inkInput = document.getElementById('inkInput');
    if (inkInput) {
      inkInput.addEventListener('change', function () { setInk(inkInput.value); });
      inkInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') { setInk(inkInput.value); inkInput.blur(); } });
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-ink]'), function (btn) {
      btn.addEventListener('click', function () {
        var kind = btn.getAttribute('data-ink');
        if (kind === 'reset') setInk(0);
        else setInk(state.ink + Number(kind));
      });
    });
    syncInk();
    bindSaveUI();
    loadUI(); applyUI();
    loadKeys(); bindKeyRecorder();
    document.getElementById('btnSettings').addEventListener('click', openSettings);
    document.getElementById('settingsClose').addEventListener('click', closeSettings);
    renderKeys();
    document.querySelector('#settingsModal .modal-scrim').addEventListener('click', closeSettings);
    Array.prototype.forEach.call(document.querySelectorAll('#settingsModal [data-font]'), function (b) {
      b.addEventListener('click', function () { stepFont(Number(b.getAttribute('data-font'))); });
    });
    /* 键位表已在上面统一处理，这里只保留壳内的 F11 / Alt+Enter */
    window.__hot = hot;
    initShell();
    window.addEventListener('resize', function () {
      refitSolo();
    });
    // 窗口最小化期间页面会被冻结，回到前台时不一定补发 resize：
    // 这里在"重新变成可见 / 拿到焦点 / 页面恢复"时都重算一次卡面尺寸，
    // 否则 --cardw 会停在隐藏期间测到的偏小值（表现为回来后布局整体缩水）。
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) resumeSolo();
    });
    window.addEventListener('focus', resumeSolo);
    window.addEventListener('pageshow', resumeSolo);
    window.__resumeSolo = resumeSolo;
    function resumeSolo() {
      if (document.hidden) return;
      if (solo.pending && solo.out) {
        solo.pending = null;
        renderSolo();
        scheduleFitBrand();
        return;
      }
      refitSolo();
      scheduleFitBrand();
    }
    function refitSolo() {
      if (!solo.rail || !solo.out) return;
      if (document.hidden || window.innerWidth < 2 || window.innerHeight < 2) return;
      sizeSoloCards(solo.rail);
      for (var ri = 0; ri < solo.rail.children.length; ri += 1) fitCardText(solo.rail.children[ri]);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { refitSolo(); });
    }
    setTimeout(refitSolo, 700);
    setTimeout(refitSolo, 1400);
    window.__refitSolo = refitSolo;
    window.addEventListener('hashchange', function () {
      if (!/^#card\//.test(location.hash || '')) {
        var cv = document.getElementById('cardView');
        if (cv) cv.hidden = true;
      }
      onRoute();
    });
    onRoute();
    if (!state.ach.first && state.packs === 0) toast('欢迎来到词灵图鉴 · 先开一包试试');
    /* 画完了：等字体就绪（最多 1.5s）再淡出启动页，并开始后台加载大资源 */
    var fp = (document.fonts && document.fonts.ready) ? document.fonts.ready : null;
    var cap = new Promise(function (r) { setTimeout(r, 1500); });
    (fp ? Promise.race([fp, cap]) : cap).then(function () {
      requestAnimationFrame(function () { requestAnimationFrame(finishBoot); });
    });
    if (window.__loadLazyAssets) setTimeout(window.__loadLazyAssets, 0);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  fitBrand();
  window.addEventListener('resize', scheduleFitBrand);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitBrand);
})();
