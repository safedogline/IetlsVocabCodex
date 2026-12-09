/* 新卡面预览页脚本（独立文件：serve-cards.js 给 HTML 发了 CSP，禁止内联脚本） */
(function () {
  try {
    var CARDS = window.CARDS;
    var senses = window.CARD_SENSES || {};
    var examples = window.CARD_EXAMPLES || {};
    var list = CARDS.cards;

    function pickByRarity(rarity) {
      for (var i = 0; i < list.length; i++) if (list[i].r === rarity) return list[i];
      return list[0];
    }
    function firstExIdx(w) {
      var by = examples[w] || {};
      var k = Object.keys(by)[0];
      return k == null ? 0 : parseInt(k, 10);
    }
    function mount(host, c, width) {
      var arr = senses[String(c.w).toLowerCase()] || [[c.m, null]];
      var idx = Math.min(firstExIdx(String(c.w).toLowerCase()), arr.length - 1);
      var sense = { m: arr[idx][0], h: arr[idx][1] };
      window.CARDFACE.mount(host, c, sense, idx, { width: width });
    }
    function card(rarity, width, host) {
      var c = pickByRarity(rarity);
      var item = document.createElement('div');
      item.className = 'item';
      var slot = document.createElement('div');
      slot.className = 'slot';
      item.appendChild(slot);
      host.appendChild(item);
      mount(slot, c, width);
      var cap = document.createElement('div');
      cap.className = 'cap';
      cap.textContent = c.w + ' · ' + c.r + ' · ' + CARDS.rarities[c.r].label + ' · ' + width + 'px';
      item.appendChild(cap);
    }

    ['UR', 'SSR', 'SR', 'R'].forEach(function (r) { card(r, 250, document.getElementById('row250')); });
    ['UR', 'SSR', 'SR', 'N'].forEach(function (r) { card(r, 190, document.getElementById('row190')); });
    card('UR', 560, document.getElementById('rowBig'));

    window.CARDFACE.whenFonts(function () {
      document.querySelectorAll('.slot').forEach(function (el) { window.CARDFACE.fit(el); });
    });
    setTimeout(function () {
      document.querySelectorAll('.slot').forEach(function (el) { window.CARDFACE.fit(el); });
    }, 300);
  } catch (e) {
    var pre = document.createElement('pre');
    pre.className = 'err';
    pre.style.cssText = 'color:#ff9b9b;background:#2a1010;padding:12px;white-space:pre-wrap;font-size:12px';
    pre.textContent = String(e && e.stack || e);
    document.body.appendChild(pre);
  }
})();
