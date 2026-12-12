/* 词灵图鉴 · 新卡面渲染器（生产模版 1000×1520，按 --cf-s 缩放）
   用法：
     CARDFACE.mount(hostEl, card, sense, senseIndex, { width: 250, isNew: true });
   hostEl 会被撑成 width × (width*1.52) 的占位盒，内部 .cf 用 transform:scale 缩到卡槽尺寸，
   因此 1000×1520 的生产稿在任何尺寸下像素级等比一致。
   依赖：window.CARDS / window.CARD_SENSES / window.CARD_ART(ART) / window.CARD_EXAMPLES */
(function () {
  'use strict';

  /* 生产稿的稀有度副标（英文，模板原样） */
  var RAR_SUB = { N: 'COMMON', R: 'RARE', SR: 'SUPER RARE', SSR: 'LEGENDARY', UR: 'ULTRA RARE' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  /* 例句里把目标词（含常见变形）加粗；其余转义 */
  function markWord(sentence, word) {
    var w = String(word || '').trim();
    var out = esc(sentence);
    if (!w || w.length < 2) return out;
    var endE = /e$/i.test(w), stem = endE ? w.slice(0, -1) : w;
    var yStem = /[^aeiou]y$/i.test(w) ? w.slice(0, -1) : null;
    var forms = [w], suffixes = ['s', 'es', 'ed', 'd', 'ing', 'ly', 'er', 'est', 'ies', 'ied'];
    suffixes.forEach(function (sf) {
      forms.push(stem + sf);
      if (yStem && sf.charAt(0) === 'i') forms.push(yStem + sf);
    });
    if (endE) forms.push(stem + 'e');
    forms.sort(function (a, b) { return b.length - a.length; });
    var re;
    try { re = new RegExp('\\b(' + forms.map(escRe).join('|') + ')\\b', 'gi'); } catch (e) { return out; }
    return out.replace(re, '<b>$1</b>');
  }

  function topicOf(c) {
    var t = window.CARDS.topics[c.t] || { n: '', e: '', pal: ['#333', '#666', '#c99', '#f4ead6'] };
    return t;
  }

  function sensesOf(c) {
    var arr = window.CARD_SENSES && window.CARD_SENSES[String(c.w).toLowerCase()];
    if (!arr || !arr.length) return [{ m: c.m, h: null }];
    return arr.map(function (s) { return { m: s[0], h: s[1] }; });
  }

  function exOf(c, idx) {
    var byId = window.CARD_EXAMPLES_BY_ID && window.CARD_EXAMPLES_BY_ID[String(c.i)];
    if (byId && byId[idx]) return { en: byId[idx][0], cn: byId[idx][1] };
    var by = window.CARD_EXAMPLES && window.CARD_EXAMPLES[String(c.w).toLowerCase()];
    if (by && by[idx]) return { en: by[idx][0], cn: by[idx][1] };
    if (c.ex) return { en: c.ex, cn: '' };
    return null;
  }

  function tierClass(r) { return 't-' + String(r || 'N').toLowerCase(); }

  /* 插画：优先用 GPT 生成的义项插画（cards/art/<id>-<n>.webp），没有才退回程序化 SVG */
  function artOf(c, sense, idx) {
    var imgs = window.CARD_ART_IMAGES || {};
    var id = String(c.i || '');
    var key = id + '-' + (idx + 1);
    /* 只用"义项级"插图；不再用词级兜底，否则多义词会几张卡共用一张图 */
    var src = imgs[key] || '';
    if (src) return '<img src="' + esc(src) + '" alt="" decoding="async">';
    return window.CARD_ART ? window.CARD_ART.card(c, topicOf(c), { detail: true, hex: sense.h || null, sense: idx }) : '';
  }

  function faceHTML(c, sense, idx, opts) {
    opts = opts || {};
    var topic = topicOf(c);
    var arr = sensesOf(c);
    var total = opts.total || arr.length;
    var rar = c.r || 'N';
    var art = artOf(c, sense, idx);
    var ex = exOf(c, idx);
    var wordCls = String(c.w).length > 9 ? ' long' : '';
    var meanCls = String(sense.m).length > 8 ? ' long' : '';
    /* 生产稿：多义项时插画左上角显示 1/3 这类义项序号，单义项留空 */
    var senseLabel = total > 1 ? (idx + 1) + '/' + total : '';
    var ipa = c.uk ? '/' + String(c.uk).normalize('NFC').replace(/\u200d/g, '') + '/' : '';
    /* 开包时在页脚标 NEW / 熔炼，避免角标压在插画上 */
    var statusCls = opts.isNew === true ? ' is-new' : (opts.isNew === false ? ' is-dupe' : '');
    var statusTxt = opts.isNew === true ? 'NEW' : (opts.isNew === false ? '熔炼' : 'VOCAB CODEX');

    return '<div class="cf ' + tierClass(rar) + '" style="--cf-s:' + (opts.scale || 0.25) + '">' +
      '<div class="card-shell"><div class="card">' +
      filigree() +
      '<div class="corner-tab"><span class="tab-cn">词灵</span><span class="tab-en">VOCAB</span></div>' +
      '<div class="brand">VOCAB <b>CODEX</b></div>' +
      '<div class="rarity-medallion"><span class="rar-letter">' + esc(rar) + '</span>' +
        '<span class="rar-sub">' + esc(RAR_SUB[rar] || '') + '</span></div>' +
      '<div class="art-frame"><span class="art-no">' + esc(senseLabel) + '</span>' +
        '<div class="art-inner">' + art + '<span class="art-sheen"></span></div>' +
        '<i class="ac tl"></i><i class="ac tr"></i><i class="ac bl"></i><i class="ac br"></i>' +
        '<span class="frame-gem"></span></div>' +
      '<div class="phon-row"><span class="ipa">' + esc(ipa) + '</span></div>' +
      '<div class="word' + wordCls + '">' + esc(c.w) + '</div>' +
      '<div class="rule solid"></div>' +
      '<div class="meaning-row"><span class="meaning' + meanCls + '">' + esc(sense.m) + '</span></div>' +
      (ex ? '<div class="rule dashed"></div>' +
        '<div class="example"><div class="ex-en">' + markWord(ex.en, c.w) + '</div>' +
        (ex.cn ? '<div class="ex-cn">' + esc(ex.cn) + '</div>' : '') + '</div>' : '') +
      '<div class="footer"><span class="tag">' + esc(rar) + ' · ' + esc(topic.n) + '</span>' +
        '<span class="right"><span class="star">✦</span><span class="tag-right' + statusCls + '">' + statusTxt + '</span></span></div>' +
      '</div></div></div>';
  }

  function filigree() {
    var p = '<svg class="filigree f-%K%" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="1.25">' +
      '<path d="M12 188V58C12 32 32 12 58 12h130"/><path d="M28 188V64c0-20 16-36 36-36h124"/>' +
      '<path d="M48 160c0-36 28-64 64-64 22 0 42 11 54 28"/><path d="M64 160c0-27 21-48 48-48 16 0 30 8 39 20"/>' +
      '<circle cx="58" cy="58" r="7"/><path d="M58 51v14M51 58h14"/></svg>';
    return ['tl', 'tr', 'bl', 'br'].map(function (k) { return p.replace('%K%', k); }).join('');
  }

  /* 把 1000×1520 等比缩进 host，并做释义/例句自适应缩字号 */
  function mount(host, c, sense, idx, opts) {
    opts = opts || {};
    /* 绝对定位的宿主（.rcard 里的卡面、检视/开卡）由外层决定大小，这里不要再写死 px，
       否则会定格在"打开时还隐藏着"量到的 200px 上（手机检视卡牌偏小的根因）。 */
    var abs = getComputedStyle(host).position === 'absolute';
    var width = Math.max(60, Math.round(opts.width || host.clientWidth || 250));
    var s = width / 1000;
    if (!abs) {
      host.style.width = width + 'px';
      host.style.height = Math.round(width * 1.52) + 'px';
    } else {
      /* 清掉旧版本写死的内联尺寸，让它重新由 .rcard / .cardview-stage 决定 */
      host.style.width = '';
      host.style.height = '';
    }
    host.innerHTML = faceHTML(c, sense, idx, Object.assign({}, opts, { scale: s }));
    var cf = host.querySelector('.cf');
    if (cf) cf.style.setProperty('--cf-s', s);
    /* 缩略图（图鉴网格）字太小、也看不清，跳过逐字缩放的测量循环，省掉几十毫秒/张 */
    if (!opts.noFit) fit(host);
    return cf;
  }

  /* 把 game.js 刚插进 DOM 的 [data-cf="word|idx|new|total"] 宿主挂上卡面 */
  var cardMap = null;
  var cardIdMap = null;
  function cardOf(word) {
    if (!cardMap) {
      cardMap = {};
      (window.CARDS && window.CARDS.cards || []).forEach(function (c) {
        cardMap[String(c.w).toLowerCase()] = c;
      });
    }
    return cardMap[String(word || '').toLowerCase()] || null;
  }
  /* 同形词（core=中心 / core=果核）按词查会拿到"另一个自己"，宿主带 data-cf-id 时以卡号为准 */
  function cardOfId(id) {
    if (!cardIdMap) {
      cardIdMap = {};
      (window.CARDS && window.CARDS.cards || []).forEach(function (c) { cardIdMap[String(c.i)] = c; });
    }
    return cardIdMap[String(id)] || null;
  }

  function attachAll(root, force) {
    var nodes = (root || document).querySelectorAll('[data-cf]');
    Array.prototype.forEach.call(nodes, function (el) { mountNode(el, force); });
  }

  function mountNode(el, force) {
      var parts = String(el.getAttribute('data-cf') || '').split('|');
      var cid = el.getAttribute('data-cf-id');
      var c = cid ? cardOfId(cid) : cardOf(parts[0]);
      if (!c) return;
      var idx = parseInt(parts[1], 10) || 0;
      var ov = (window.CARD_SENSES_BY_ID || {})[String(c.i)];
      var arr = (ov && ov.length ? ov : (window.CARD_SENSES || {})[String(c.w).toLowerCase()]) || [[c.m, null]];
      idx = Math.min(idx, arr.length - 1);
      var sense = { m: arr[idx][0], h: arr[idx][1] };
      var box = el.parentElement && el.parentElement.clientWidth;
      var width = Math.round(el.clientWidth || box || 0);
      if (width < 60) { watch(el); return; }
      var prev = parseInt(el.getAttribute('data-cf-w') || '0', 10);
      if (!force && el.querySelector('.cf') && Math.abs(prev - width) <= 2) { watch(el); return; }
      mount(el, c, sense, idx, { width: width, total: arr.length, noFit: width < 220,
        isNew: parts[2] === '1' ? true : (parts[2] === '0' ? false : undefined) });
      el.setAttribute('data-cf-w', String(width));
      watch(el);
  }

  /* 宿主尺寸会变（窗口缩放、旋转、弹层从隐藏变可见）：用 ResizeObserver 重新挂一次，
     这样"先隐藏后显示"的场景不会把卡面定格在隐藏时量到的尺寸。 */
  var ro = null;
  function watch(el) {
    if (!window.ResizeObserver) return;
    if (!ro) {
      ro = new ResizeObserver(function (entries) {
        entries.forEach(function (en) {
          var el = en.target;
          if (!el.isConnected) return;
          var prev = parseInt(el.getAttribute('data-cf-w') || '0', 10);
          var w = Math.round(el.clientWidth || 0);
          if (w < 60 || Math.abs(prev - w) <= 2) return;
          mountNode(el, true);
        });
      });
    }
    if (el.__cfw) return;
    el.__cfw = 1;
    ro.observe(el);
  }

  function fit(root) {
    var scopes = root ? [root] : [];
    scopes.forEach(function (scope) {
      scope.querySelectorAll('.meaning').forEach(function (el) {
        var size = parseFloat(getComputedStyle(el).fontSize) || 92;
        for (var i = 0; i < 40 && el.scrollWidth > el.clientWidth + 1 && size > 42; i += 1) {
          size -= 2; el.style.fontSize = size + 'px';
        }
      });
      scope.querySelectorAll('.example').forEach(function (box) {
        var en = box.querySelector('.ex-en'), cn = box.querySelector('.ex-cn');
        if (!en) return;
        var size = parseFloat(getComputedStyle(en).fontSize) || 68;
        var cnSize = cn ? (parseFloat(getComputedStyle(cn).fontSize) || 60) : 0;
        for (var i = 0; i < 80; i += 1) {
          var need = en.scrollHeight + (cn ? cn.scrollHeight : 0) + 10;
          if (need <= box.clientHeight + 1 || size <= 25) break;
          size -= 1;
          cnSize = Math.max(20, Math.round(size * 0.88));
          en.style.fontSize = size + 'px';
          if (cn) cn.style.fontSize = cnSize + 'px';
        }
      });
    });
  }

  function whenFonts(fn) {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fn); else setTimeout(fn, 80);
  }

  window.CARDFACE = { faceHTML: faceHTML, mount: mount, fit: fit, attachAll: attachAll, whenFonts: whenFonts, markWord: markWord };
})();
