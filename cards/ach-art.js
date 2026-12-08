/* ============================================================
   ach-art.js — 成就徽章小图（正方形闪卡风）
   每个成就一枚 64×64 的方形徽章：暖色渐变底 + 光晕 + 星芒 +
   正向符号（太阳/星/王冠/奖杯/火箭/嫩芽/火苗/罗盘…）。
   用法：ACH_ART.icon('ch_streak10', { size: 56, locked: false })
   ============================================================ */
(function () {
  'use strict';

  var seq = 0;

  /* ---------- 符号画法（64×64，中心 32,32） ---------- */
  function rays(cx, cy, r1, r2, n, w) {
    var out = '';
    for (var i = 0; i < n; i++) {
      var a = Math.PI * 2 * i / n - Math.PI / 2;
      out += '<line x1="' + (cx + Math.cos(a) * r1).toFixed(1) + '" y1="' + (cy + Math.sin(a) * r1).toFixed(1) +
        '" x2="' + (cx + Math.cos(a) * r2).toFixed(1) + '" y2="' + (cy + Math.sin(a) * r2).toFixed(1) +
        '" stroke-width="' + (w || 2.4) + '"/>';
    }
    return out;
  }
  function starPath(cx, cy, R, r, n) {
    var d = '';
    for (var i = 0; i < n * 2; i++) {
      var rad = i % 2 ? r : R;
      var a = Math.PI * i / n - Math.PI / 2;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rad).toFixed(1) + ',' + (cy + Math.sin(a) * rad).toFixed(1);
    }
    return d + 'Z';
  }

  var G = {};

  G.sun = function (p) {
    return '<g stroke="' + p.s + '" stroke-width="2.4" stroke-linecap="round">' + rays(32, 30, 13, 19, 12, 2.4) + '</g>' +
      '<circle cx="32" cy="30" r="10.5" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4"/>' +
      '<circle cx="28.5" cy="26.5" r="3" fill="#fff" opacity=".55"/>';
  };
  G.star = function (p) {
    return '<path d="' + starPath(32, 29, 16, 6.8, 5) + '" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<circle cx="27" cy="24" r="2.2" fill="#fff" opacity=".6"/>';
  };
  G.crown = function (p) {
    return '<path d="M13 45 L13 24 L23 33 L32 18 L41 33 L51 24 L51 45 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<rect x="13" y="45" width="38" height="5" rx="1.6" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2"/>' +
      '<circle cx="32" cy="27" r="2.4" fill="#fff"/><circle cx="18" cy="31" r="1.8" fill="#fff"/><circle cx="46" cy="31" r="1.8" fill="#fff"/>';
  };
  G.trophy = function (p) {
    return '<path d="M22 13 h20 v9 a10 10 0 0 1 -20 0 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M22 16 h-6 v4 a7 7 0 0 0 7 7 M42 16 h6 v4 a7 7 0 0 1 -7 7" fill="none" stroke="' + p.s + '" stroke-width="2.2"/>' +
      '<path d="M32 32 v7" stroke="' + p.s + '" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="24" y="39" width="16" height="4" rx="1.5" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2"/>' +
      '<rect x="20" y="43" width="24" height="5" rx="1.6" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2"/>';
  };
  G.medal = function (p) {
    return '<path d="M24 12 l6 12 M40 12 l-6 12" stroke="' + p.s + '" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="32" cy="33" r="12" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4"/>' +
      '<path d="' + starPath(32, 33, 7, 3, 5) + '" fill="#fff" opacity=".85"/>';
  };
  G.rocket = function (p) {
    return '<path d="M32 10 c7 6 9 15 9 22 h-18 c0-7 2-16 9-22 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M23 26 l-6 10 6 -2 Z M41 26 l6 10 -6 -2 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="32" cy="24" r="4" fill="#fff" stroke="' + p.s + '" stroke-width="2"/>' +
      '<path d="M28 36 q4 12 4 16 q0 -4 4 -16" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2" stroke-linejoin="round"/>';
  };
  G.heart = function (p) {
    return '<path d="M32 50 C14 38 13 24 22 20 c5 -2 8 1 10 5 c2 -4 5 -7 10 -5 c9 4 8 18 -10 30 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<circle cx="25" cy="25" r="2.4" fill="#fff" opacity=".6"/>';
  };
  G.sprout = function (p) {
    return '<path d="M32 52 V30" stroke="' + p.s + '" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M32 34 C32 24 24 19 15 20 c1 9 8 14 17 14 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M32 30 C32 22 39 17 48 18 c-1 8 -7 12 -16 12 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>';
  };
  G.flame = function (p) {
    return '<path d="M32 10 c10 10 15 17 15 25 a15 15 0 0 1 -30 0 c0 -8 5 -13 9 -17 c1 6 3 8 6 9 c-1 -7 0 -12 0 -17 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M32 31 c5 5 7 8 7 12 a7 7 0 0 1 -14 0 c0 -4 2 -7 7 -12 Z" fill="#fff" opacity=".8"/>';
  };
  G.compass = function (p) {
    return '<circle cx="32" cy="32" r="16" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4"/>' +
      '<path d="M38 26 L34 34 L26 38 L30 30 Z" fill="' + p.s + '"/>' +
      '<circle cx="32" cy="32" r="2" fill="#fff"/>';
  };
  G.books = function (p) {
    return '<rect x="15" y="20" width="34" height="9" rx="2" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.2"/>' +
      '<rect x="18" y="31" width="30" height="9" rx="2" fill="#fff" opacity=".55" stroke="' + p.s + '" stroke-width="2.2"/>' +
      '<rect x="15" y="42" width="34" height="9" rx="2" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.2"/>' +
      '<path d="M23 20 v9 M23 42 v9" stroke="' + p.s + '" stroke-width="2" opacity=".5"/>';
  };
  G.gem = function (p) {
    return '<path d="M20 20 L44 20 L52 30 L32 50 L12 30 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M12 30 h40 M32 20 L24 30 L32 50 L40 30 Z" fill="none" stroke="' + p.s + '" stroke-width="1.8" opacity=".65"/>' +
      '<path d="M24 21 l-4 8" stroke="#fff" stroke-width="2" opacity=".7"/>';
  };
  G.sparkle = function (p) {
    return '<path d="' + starPath(31, 30, 16, 4.6, 4) + '" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="' + starPath(48, 46, 7, 2, 4) + '" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="1.6" stroke-linejoin="round"/>';
  };
  G.target = function (p) {
    return '<circle cx="32" cy="32" r="16" fill="none" stroke="' + p.s + '" stroke-width="2.6"/>' +
      '<circle cx="32" cy="32" r="10" fill="none" stroke="' + p.s + '" stroke-width="2.2" opacity=".7"/>' +
      '<circle cx="32" cy="32" r="4.6" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2"/>';
  };
  G.shield = function (p) {
    return '<path d="M32 11 L49 17 v13 c0 11 -8 17 -17 22 c-9 -5 -17 -11 -17 -22 V17 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M24 31 l6 7 11 -12" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>';
  };
  G.key = function (p) {
    return '<circle cx="24" cy="24" r="8.5" fill="none" stroke="' + p.s + '" stroke-width="3.4"/>' +
      '<path d="M28 30 L46 48 M40 42 l4 -4 M45 47 l4 -4" stroke="' + p.s + '" stroke-width="3.4" stroke-linecap="round"/>' +
      '<circle cx="24" cy="24" r="3" fill="' + p.a + '"/>';
  };
  G.ladder = function (p) {
    return '<path d="M22 52 V14 M42 52 V14" stroke="' + p.s + '" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M22 22 h20 M22 31 h20 M22 40 h20" stroke="' + p.a + '" stroke-width="3.2" stroke-linecap="round"/>';
  };
  G.sunrise = function (p) {
    return '<path d="M18 40 a14 14 0 0 1 28 0 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<g stroke="' + p.s + '" stroke-width="2.2" stroke-linecap="round">' + rays(32, 40, 17, 23, 7, 2.2) + '</g>' +
      '<path d="M12 46 h40" stroke="' + p.s + '" stroke-width="2.6" stroke-linecap="round"/>';
  };
  G.quill = function (p) {
    return '<path d="M48 12 C34 16 22 26 18 44 c10 -2 22 -10 30 -32 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M20 44 L32 26" stroke="' + p.s + '" stroke-width="1.8"/>' +
      '<path d="M18 46 l-3 6" stroke="' + p.s + '" stroke-width="2.6" stroke-linecap="round"/>';
  };
  G.laurel = function (p) {
    var out = '<path d="M20 48 C12 38 12 22 20 14 M44 48 C52 38 52 22 44 14" fill="none" stroke="' + p.s + '" stroke-width="2.6" stroke-linecap="round"/>';
    out += '<path d="' + starPath(32, 30, 9, 4, 5) + '" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2"/>';
    [18, 26, 34, 42].forEach(function (y, i) {
      out += '<ellipse cx="' + (16 + i * 1.2) + '" cy="' + y + '" rx="4.2" ry="2.4" transform="rotate(-30 16 ' + y + ')" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="1.4"/>';
      out += '<ellipse cx="' + (48 - i * 1.2) + '" cy="' + y + '" rx="4.2" ry="2.4" transform="rotate(30 48 ' + y + ')" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="1.4"/>';
    });
    return out;
  };
  G.bulb = function (p) {
    return '<circle cx="32" cy="27" r="11" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4"/>' +
      '<path d="M27 38 h10 v4 h-10 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2"/>' +
      '<path d="M28 44 v3 M32 44 v4 M36 44 v3" stroke="' + p.s + '" stroke-width="2.2" stroke-linecap="round"/>' +
      '<g stroke="' + p.s + '" stroke-width="2" stroke-linecap="round">' + rays(32, 27, 14, 18, 6, 2) + '</g>';
  };
  G.eye = function (p) {
    return '<path d="M10 32 C18 20 46 20 54 32 C46 44 18 44 10 32 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<circle cx="32" cy="32" r="7" fill="#fff" stroke="' + p.s + '" stroke-width="2.2"/>' +
      '<circle cx="32" cy="32" r="3.2" fill="' + p.s + '"/>';
  };
  G.moon = function (p) {
    return '<path d="M38 12 a20 20 0 1 0 0 40 a16 16 0 1 1 0 -40 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="' + starPath(47, 20, 5, 2, 5) + '" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="1.4"/>';
  };
  G.temple = function (p) {
    var out = '<path d="M32 10 L54 22 H10 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>';
    [16, 26, 36, 46].forEach(function (x) {
      out += '<rect x="' + x + '" y="24" width="5" height="18" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2"/>';
    });
    out += '<rect x="10" y="43" width="44" height="5" rx="1.6" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2"/>';
    return out;
  };
  G.cards = function (p) {
    return '<rect x="12" y="18" width="24" height="32" rx="3" transform="rotate(-12 24 34)" fill="#fff" opacity=".5" stroke="' + p.s + '" stroke-width="2.2"/>' +
      '<rect x="26" y="16" width="24" height="32" rx="3" transform="rotate(8 38 32)" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4"/>' +
      '<path d="' + starPath(38, 30, 6.5, 2.8, 5) + '" fill="#fff" opacity=".8"/>';
  };
  G.sword = function (p) {
    return '<path d="M32 10 L37 20 v20 h-10 V20 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M22 40 h20" stroke="' + p.s + '" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M32 42 v8" stroke="' + p.s + '" stroke-width="3" stroke-linecap="round"/>';
  };
  G.diamond = function (p) {
    return '<path d="M32 12 L50 30 L32 52 L14 30 Z" fill="' + p.a + '" stroke="' + p.s + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M14 30 h36 M32 12 v40" stroke="#fff" stroke-width="1.6" opacity=".6"/>';
  };

  /* ---------- 成就 → 符号 / 配色 ---------- */
  /* 配色都是明亮、正向的暖色系；徽章底为双色渐变 */
  var STYLE = {};
  function def(ids, glyph, top, bottom, accent, ink) {
    ids.split(' ').forEach(function (id) {
      STYLE[id] = { glyph: glyph, top: top, bottom: bottom, accent: accent, ink: ink || '#4a3312' };
    });
  }

  /* 收集线 —— 金色系 */
  def('first c10', 'cards', '#ffe9b0', '#e9a13a', '#fff3c4');
  def('c50 c200', 'books', '#ffeec4', '#d99b34', '#fff6d6');
  def('c500', 'books', '#ffe6a6', '#cf8a22', '#fff3c0');
  def('c1000 c2000', 'quill', '#ffe9b8', '#c8821d', '#fff8dd');
  def('c3674', 'crown', '#fff2c0', '#e0a63a', '#fffbe0');
  /* 稀有度 —— 紫 / 蓝 / 金 */
  def('sr1 sr50', 'sparkle', '#e8dcff', '#8f6dd6', '#f7f0ff', '#3b2a63');
  def('sr300', 'gem', '#eae0ff', '#7d5cc9', '#f6f0ff', '#332356');
  def('ssr1 ssr20', 'eye', '#d8e8ff', '#5b8ddb', '#eef5ff', '#1f3556');
  def('ur1 ur10 ur50', 'crown', '#fff0b8', '#d99a20', '#fffce8');
  /* 主题 / 十连 / 等级 */
  def('topic1 topic3', 'trophy', '#ffe7b4', '#d39427', '#fff6d8');
  def('ten1 ten5', 'rocket', '#dfe9ff', '#6a8fdf', '#f2f7ff', '#22335c');
  def('lv5 lv10 lv20', 'temple', '#ffeccc', '#cf9440', '#fff8e2');
  def('packs50 packs200', 'cards', '#ffe8b6', '#d2912c', '#fff4cf');
  def('pulls1000', 'gem', '#e2f0ff', '#5f9ad8', '#f4fbff', '#1d3f5e');
  /* 挑战线 —— 火 / 绿 / 蓝 */
  def('ch_first ch_ans10', 'target', '#ffe1c2', '#e08537', '#fff0dc');
  def('ch_ans50 ch_ans200', 'medal', '#ffe6ae', '#cf8c25', '#fff6d4');
  def('ch_ans500', 'shield', '#ffe8ba', '#c9851f', '#fff8de');
  def('ch_streak10 ch_streak20', 'flame', '#ffd9b8', '#e0672c', '#fff1e2');
  def('ch_streak30 ch_streak50', 'flame', '#ffd2a6', '#cf4f1e', '#ffeede');
  def('ch_m1 ch_m10', 'sprout', '#dcf5cf', '#5aa84b', '#f0ffe2', '#20401a');
  def('ch_m50 ch_m100 ch_m300', 'sprout', '#d2f2c4', '#3f9a3a', '#ecffdd', '#18370f');
  def('ch_pack1 ch_pack3 ch_pack5', 'laurel', '#fff0bd', '#d69c27', '#fffbe2');
  def('ch_acc90', 'compass', '#dbeaff', '#5c8fd6', '#f1f7ff', '#1e3557');
  def('ch_perfect', 'diamond', '#e5f1ff', '#7fb0e8', '#f6fbff', '#1c3752');
  def('ch_ans1000', 'sun', '#fff0b6', '#e8a12c', '#fffbe0');

  function palette(st, locked) {
    if (locked) return { top: '#3a382f', bottom: '#26241d', accent: '#8e8875', ink: '#151410', light: false };
    return { top: st.top, bottom: st.bottom, accent: st.accent, ink: st.ink, light: true };
  }

  function icon(id, opts) {
    opts = opts || {};
    var st = STYLE[id];
    var size = opts.size || 56;
    var locked = !!opts.locked;
    if (!st) { st = { glyph: 'star', top: '#ffe9b0', bottom: '#e9a13a', accent: '#fff3c4', ink: '#4a3312' }; }
    var pal = palette(st, locked);
    var uid = 'ach' + (++seq);
    var glyph = (G[st.glyph] || G.star)({ s: pal.ink, a: pal.accent });

    var defs =
      '<defs>' +
      '<linearGradient id="' + uid + 'b" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + pal.top + '"/><stop offset="1" stop-color="' + pal.bottom + '"/></linearGradient>' +
      '<radialGradient id="' + uid + 'g" cx="0.5" cy="0.38" r="0.62">' +
      '<stop offset="0" stop-color="#ffffff" stop-opacity="' + (locked ? '.10' : '.55') + '"/>' +
      '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>' +
      '</defs>';

    var shine = locked ? '' :
      '<path d="M8 40 L40 8 L48 8 L12 46 Z" fill="#fff" opacity=".10"/>' +
      '<g stroke="#fff" stroke-linecap="round" opacity=".45">' +
      '<path d="M14 13 v4 M12 15 h4" stroke-width="1.4"/>' +
      '<path d="M50 22 v3 M48.5 23.5 h3" stroke-width="1.2"/>' +
      '</g>';

    return '<svg class="ach-badge-svg" viewBox="0 0 64 64" width="' + size + '" height="' + size +
      '" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">' +
      defs +
      '<rect x="1.5" y="1.5" width="61" height="61" rx="10" fill="url(#' + uid + 'b)"/>' +
      '<rect x="1.5" y="1.5" width="61" height="61" rx="10" fill="url(#' + uid + 'g)"/>' +
      '<rect x="1.5" y="1.5" width="61" height="61" rx="10" fill="none" stroke="' +
      (locked ? '#4b483c' : '#fff') + '" stroke-opacity="' + (locked ? '.5' : '.45') + '" stroke-width="1.4"/>' +
      shine + glyph +
      '</svg>';
  }

  window.ACH_ART = { icon: icon, has: function (id) { return !!STYLE[id]; } };
})();
