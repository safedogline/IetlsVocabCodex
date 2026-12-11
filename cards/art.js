/* 词灵图鉴 · 程序化版画插画
 * 风格：夜间博物馆 / 丝网版画（riso）——纸底、拱形窗、发光日轮、奶油色地台、墨色剪影。
 * 全部由 SVG 现场生成，无外部图片依赖。
 */
window.CARD_ART = (function () {
  'use strict';

  /* ---------- 工具 ---------- */
  function hash(str) {
    var x = 2166136261;
    for (var i = 0; i < str.length; i++) {
      x ^= str.charCodeAt(i);
      x = Math.imul(x, 16777619);
    }
    return x >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hex2rgb(h) {
    h = (h || '#000').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(r, g, b) {
    var f = function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); };
    return '#' + f(r) + f(g) + f(b);
  }
  function mix(c1, c2, t) {
    var a = hex2rgb(c1), b = hex2rgb(c2);
    return rgb2hex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
  }
  function light(c, t) { return mix(c, '#ffffff', t); }
  function dark(c, t) { return mix(c, '#000000', t); }
  function n(v) { return Math.round(v * 100) / 100; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* HSL 微调：给 UR 卡做真正的「彩色」，SSR 做「金色」 */
  function hueShift(hex, deg) {
    var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    h = ((h + deg / 360) % 1 + 1) % 1;
    function f(p, q, t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var q2 = l < 0.5 ? l * (1 + s) : l + s - l * s, p2 = 2 * l - q2;
    var rr = Math.round(f(p2, q2, h + 1 / 3) * 255), gg = Math.round(f(p2, q2, h) * 255), bb = Math.round(f(p2, q2, h - 1 / 3) * 255);
    return '#' + [rr, gg, bb].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }

  var RCOLOR = { N: '#7f8a93', R: '#3f6f9e', SR: '#8b6fc9', SSR: '#c9992e', UR: '#c9306e' };
  var RSHORT = { N: 'N', R: 'R', SR: 'SR', SSR: 'SSR', UR: 'UR' };

  /* ---------- 语义符号（坐标系：x -52..52，y -108..0，基线 y=0） ---------- */
  /* 每个符号：k=墨色 p=纸色 a=点缀色 */
  var MOTIF = {
    mountain: function (k, p, a) {
      return '<path d="M-54 0 L-32 -44 L-22 -26 L-6 -72 L12 -34 L24 -50 L54 0 Z" fill="' + p + '"/>' +
        '<path d="M-6 -72 L-13 -58 L-6 -60 L-1 -53 L5 -61 L11 -55 Z" fill="' + k + '" opacity=".55"/>' +
        '<path d="M-32 -44 L-27 -36 L-22 -40 L-19 -34 Z" fill="' + k + '" opacity=".4"/>' +
        '<path d="M-54 0 L54 0" stroke="' + k + '" stroke-width="2" opacity=".45"/>';
    },
    water: function (k, p, a) {
      var w = '<path d="M-52 -8 q13 -12 26 0 t26 0 t26 0 t26 0" fill="none" stroke="' + p + '" stroke-width="3.4"/>' +
        '<path d="M-52 -26 q13 -12 26 0 t26 0 t26 0 t26 0" fill="none" stroke="' + p + '" stroke-width="3" opacity=".72"/>' +
        '<path d="M-52 -44 q13 -12 26 0 t26 0 t26 0 t26 0" fill="none" stroke="' + p + '" stroke-width="2.6" opacity=".45"/>';
      return w + '<circle cx="18" cy="-62" r="6" fill="' + a + '"/>';
    },
    leaf: function (k, p, a) {
      return '<path d="M0 0 C-4 -28 -4 -56 0 -88" fill="none" stroke="' + p + '" stroke-width="3.2"/>' +
        '<path d="M0 -30 C-24 -36 -36 -54 -32 -74 C-12 -70 -2 -52 0 -30 Z" fill="' + p + '"/>' +
        '<path d="M0 -36 C24 -42 36 -60 32 -80 C12 -76 2 -58 0 -36 Z" fill="' + p + '" opacity=".92"/>' +
        '<path d="M0 -66 C-12 -74 -22 -82 -30 -88 C-14 -88 -4 -80 0 -66 Z" fill="' + p + '"/>' +
        '<path d="M0 -36 C-12 -46 -22 -58 -30 -74 M0 -40 C12 -50 22 -62 30 -80" fill="none" stroke="' + k + '" stroke-width="1.4" opacity=".45"/>';
    },
    flower: function (k, p, a) {
      var s = '<path d="M0 0 C0 -24 0 -40 0 -62" fill="none" stroke="' + p + '" stroke-width="3"/>';
      for (var i = 0; i < 6; i++) {
        s += '<ellipse cx="0" cy="-80" rx="10" ry="17" fill="' + p + '" transform="rotate(' + (i * 60) + ' 0 -64)" opacity="' + (i % 2 ? 0.85 : 1) + '"/>';
      }
      s += '<circle cx="0" cy="-64" r="9" fill="' + a + '"/>';
      s += '<path d="M0 -34 C-14 -40 -22 -50 -26 -60 C-12 -56 -4 -46 0 -34 Z" fill="' + p + '" opacity=".9"/>';
      s += '<path d="M0 -44 C14 -50 22 -60 26 -70 C12 -66 4 -56 0 -44 Z" fill="' + p + '" opacity=".9"/>';
      return s;
    },
    animal: function (k, p, a) {
      return '<path d="M0 -8 C-17 -8 -27 2 -27 14 C-27 24 -16 28 0 28 C16 28 27 24 27 14 C27 2 17 -8 0 -8 Z" fill="' + p + '"/>' +
        '<ellipse cx="-23" cy="-14" rx="7" ry="10" fill="' + p + '" transform="rotate(-22 -23 -14)"/>' +
        '<ellipse cx="-8" cy="-25" rx="7" ry="10" fill="' + p + '" transform="rotate(-8 -8 -25)"/>' +
        '<ellipse cx="8" cy="-25" rx="7" ry="10" fill="' + p + '" transform="rotate(8 8 -25)"/>' +
        '<ellipse cx="23" cy="-14" rx="7" ry="10" fill="' + p + '" transform="rotate(22 23 -14)"/>' +
        '<circle cx="-38" cy="-30" r="2.2" fill="' + a + '"/><circle cx="38" cy="-30" r="2.2" fill="' + a + '"/>';
    },
    space: function (k, p, a) {
      return '<circle cx="0" cy="-58" r="27" fill="' + p + '"/>' +
        '<path d="M-14 -66 C-6 -76 8 -78 16 -70" fill="none" stroke="' + k + '" stroke-width="2" opacity=".35"/>' +
        '<ellipse cx="0" cy="-58" rx="45" ry="11" fill="none" stroke="' + a + '" stroke-width="3.2" transform="rotate(-18 0 -58)"/>' +
        '<circle cx="-40" cy="-88" r="2.4" fill="' + p + '"/><circle cx="34" cy="-92" r="1.8" fill="' + p + '"/>' +
        '<circle cx="-30" cy="-30" r="1.6" fill="' + p + '" opacity=".8"/><circle cx="40" cy="-36" r="2.6" fill="' + a + '"/>' +
        '<path d="M-20 -96 l2.5 6 6 .5 -4.7 4 1.4 6 -5.2 -3.4 -5.2 3.4 1.4 -6 -4.7 -4 6 -.5z" fill="' + p + '" opacity=".9" transform="scale(.8)"/>';
    },
    book: function (k, p, a) {
      return '<path d="M-46 -4 L-46 -34 C-30 -42 -12 -42 -2 -34 L-2 -4 Z" fill="' + p + '"/>' +
        '<path d="M46 -4 L46 -34 C30 -42 12 -42 2 -34 L2 -4 Z" fill="' + p + '" opacity=".92"/>' +
        '<path d="M-2 -34 L-2 -4" stroke="' + k + '" stroke-width="1.6" opacity=".5"/>' +
        '<path d="M-40 -14 C-30 -19 -16 -19 -8 -14 M-40 -24 C-30 -29 -16 -29 -8 -24 M8 -14 C16 -19 30 -19 40 -14 M8 -24 C16 -29 30 -29 40 -24" fill="none" stroke="' + k + '" stroke-width="1.4" opacity=".4"/>' +
        '<path d="M-46 -34 L-46 -4 L46 -4" fill="none" stroke="' + k + '" stroke-width="1.6" opacity=".45"/>' +
        '<rect x="12" y="-40" width="7" height="22" fill="' + a + '" opacity=".9"/>';
    },
    tech: function (k, p, a) {
      var s = '';
      for (var i = 0; i < 8; i++) {
        s += '<rect x="-4.5" y="-38" width="9" height="10" rx="2" fill="' + p + '" transform="rotate(' + (i * 45) + ')"/>';
      }
      s += '<circle cx="0" cy="-26" r="26" fill="' + p + '"/><circle cx="0" cy="-26" r="9" fill="' + k + '"/>';
      s += '<path d="M-46 -6 H-30 V-20 H-18" fill="none" stroke="' + p + '" stroke-width="2"/>' +
        '<path d="M46 -10 H34 V-24" fill="none" stroke="' + p + '" stroke-width="2"/>' +
        '<circle cx="-30" cy="-6" r="2.6" fill="' + a + '"/><circle cx="34" cy="-10" r="2.6" fill="' + a + '"/>';
      return s;
    },
    monument: function (k, p, a) {
      var s = '<path d="M-50 0 H50 V-8 H-50 Z" fill="' + p + '"/>';
      s += '<path d="M-40 -8 H40 V-16 H-40 Z" fill="' + p + '" opacity=".92"/>';
      s += '<rect x="-24" y="-70" width="48" height="54" fill="' + p + '"/>';
      s += '<path d="M-30 -70 H30 V-78 H-30 Z" fill="' + p + '"/>';
      s += '<path d="M-34 -78 L0 -100 L34 -78 Z" fill="' + p + '" opacity=".95"/>';
      s += '<path d="M-16 -70 V-16 M-6 -70 V-16 M6 -70 V-16 M16 -70 V-16" stroke="' + k + '" stroke-width="1.6" opacity=".38"/>';
      s += '<circle cx="0" cy="-90" r="4" fill="' + a + '"/>';
      return s;
    },
    letter: function (k, p, a) {
      return '<path d="M-34 2 C-20 -28 4 -56 32 -92" fill="none" stroke="' + p + '" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M10 -52 C26 -62 36 -78 38 -92 C26 -86 14 -72 10 -52 Z" fill="' + p + '"/>' +
        '<path d="M-46 -2 C-38 -10 -28 -10 -22 -2 C-16 6 -6 6 0 -2 C6 -10 16 -10 22 -2" fill="none" stroke="' + p + '" stroke-width="2.6" opacity=".8"/>' +
        '<circle cx="34" cy="-98" r="3" fill="' + a + '"/>';
    },
    music: function (k, p, a) {
      var s = '';
      for (var i = 0; i < 5; i++) {
        s += '<path d="M-50 ' + (-14 - i * 13) + ' H50" stroke="' + p + '" stroke-width="1.6" opacity="' + (0.35 + i * 0.06) + '"/>';
      }
      s += '<circle cx="-16" cy="-52" r="9" fill="' + p + '"/><path d="M-7 -52 V-92 L14 -86 V-48" stroke="' + p + '" stroke-width="3" fill="none"/>';
      s += '<circle cx="14" cy="-48" r="9" fill="' + p + '"/><circle cx="14" cy="-48" r="3.4" fill="' + a + '"/>';
      return s;
    },
    vessel: function (k, p, a) {
      return '<path d="M-15 -86 H15 L19 -74 C27 -56 30 -38 22 -22 C16 -10 6 -3 0 0 C-6 -3 -16 -10 -22 -22 C-30 -38 -27 -56 -19 -74 Z" fill="' + p + '"/>' +
        '<path d="M-18 -76 C-36 -74 -38 -52 -22 -46" fill="none" stroke="' + p + '" stroke-width="4"/>' +
        '<path d="M18 -76 C36 -74 38 -52 22 -46" fill="none" stroke="' + p + '" stroke-width="4"/>' +
        '<path d="M-24 -58 H24 M-20 -40 H20" stroke="' + k + '" stroke-width="2" opacity=".4"/>' +
        '<path d="M-14 -70 H14" stroke="' + a + '" stroke-width="2.4" opacity=".8"/>';
    },
    dress: function (k, p, a) {
      return '<path d="M0 -98 L0 -88" stroke="' + p + '" stroke-width="3"/>' +
        '<path d="M-22 -88 H22 L0 -70 Z" fill="none" stroke="' + p + '" stroke-width="3"/>' +
        '<path d="M-14 -70 L-22 -52 L-18 -50 L-26 -6 C-18 -1 18 -1 26 -6 L18 -50 L22 -52 L14 -70 Z" fill="' + p + '"/>' +
        '<path d="M-19 -50 H19" stroke="' + a + '" stroke-width="3" opacity=".9"/>' +
        '<path d="M-8 -66 L-11 -52 M8 -66 L11 -52" stroke="' + k + '" stroke-width="1.4" opacity=".35"/>';
    },
    food: function (k, p, a) {
      return '<path d="M-42 -30 H42 C42 -8 24 -1 0 -1 C-24 -1 -42 -8 -42 -30 Z" fill="' + p + '"/>' +
        '<ellipse cx="0" cy="-30" rx="42" ry="7" fill="none" stroke="' + p + '" stroke-width="2.4"/>' +
        '<path d="M-30 -52 C-26 -62 -34 -68 -30 -78 M-8 -56 C-4 -68 -12 -74 -8 -84 M14 -52 C18 -62 10 -68 14 -78" fill="none" stroke="' + p + '" stroke-width="2.6" opacity=".65"/>' +
        '<path d="M22 -96 L38 -44 M34 -98 L46 -46" stroke="' + p + '" stroke-width="2.6"/>' +
        '<circle cx="-18" cy="-20" r="2.4" fill="' + a + '"/>';
    },
    plane: function (k, p, a) {
      return '<path d="M-56 -34 C-30 -52 6 -60 40 -64" fill="none" stroke="' + a + '" stroke-width="1.6" stroke-dasharray="3 6" opacity=".8"/>' +
        '<path d="M0 -54 L6 -36 L46 -4 L46 4 L10 -6 L5 14 L16 28 L16 34 L0 28 L-16 34 L-16 28 L-5 14 L-10 -6 L-46 4 L-46 -4 L-6 -36 Z" fill="' + p + '"/>' +
        '<path d="M0 -46 L0 -18" stroke="' + k + '" stroke-width="1.4" opacity=".3"/>';
    },
    coin: function (k, p, a) {
      return '<ellipse cx="0" cy="-8" rx="34" ry="11" fill="' + p + '"/>' +
        '<ellipse cx="0" cy="-19" rx="34" ry="11" fill="' + p + '"/>' +
        '<path d="M-34 -19 V-27 C-34 -20 -20 -15 0 -15 C20 -15 34 -20 34 -27 V-19" fill="' + p + '" opacity=".85"/>' +
        '<ellipse cx="0" cy="-34" rx="34" ry="11" fill="' + p + '"/>' +
        '<path d="M-34 -34 V-42 C-34 -35 -20 -30 0 -30 C20 -30 34 -35 34 -42 V-34" fill="' + p + '" opacity=".85"/>' +
        '<path d="M0 -58 l4 9 10 1 -7.4 7 1.8 10 -8.4 -4.6 -8.4 4.6 1.8 -10 -7.4 -7 10 -1 z" fill="' + a + '"/>';
    },
    law: function (k, p, a) {
      return '<path d="M0 -98 V-6" stroke="' + p + '" stroke-width="4"/>' +
        '<path d="M-48 -86 H48" stroke="' + p + '" stroke-width="4"/>' +
        '<path d="M-48 -86 L-58 -50 M-48 -86 L-38 -50" stroke="' + p + '" stroke-width="1.8"/>' +
        '<path d="M48 -86 L38 -50 M48 -86 L58 -50" stroke="' + p + '" stroke-width="1.8"/>' +
        '<path d="M-58 -50 C-50 -34 -38 -34 -38 -50 Z M38 -50 C46 -34 58 -34 58 -50 Z" fill="' + p + '"/>' +
        '<path d="M-30 0 H30 V-8 H-30 Z" fill="' + p + '"/>' +
        '<circle cx="0" cy="-100" r="4" fill="' + a + '"/>';
    },
    sword: function (k, p, a) {
      return '<g transform="rotate(32)"><path d="M0 -92 L7 -78 V-20 H-7 V-78 Z" fill="' + p + '"/><path d="M-18 -20 H18 V-13 H-18 Z" fill="' + a + '"/><path d="M-4 -13 H4 V0 H-4 Z" fill="' + p + '"/></g>' +
        '<g transform="rotate(-32)"><path d="M0 -92 L7 -78 V-20 H-7 V-78 Z" fill="' + p + '" opacity=".9"/><path d="M-18 -20 H18 V-13 H-18 Z" fill="' + a + '" opacity=".85"/><path d="M-4 -13 H4 V0 H-4 Z" fill="' + p + '" opacity=".9"/></g>';
    },
    person: function (k, p, a) {
      return '<circle cx="0" cy="-80" r="15" fill="' + p + '"/>' +
        '<path d="M-32 0 C-32 -44 -18 -62 0 -62 C18 -62 32 -44 32 0 Z" fill="' + p + '"/>' +
        '<path d="M0 -62 L0 -30 L-9 0 M0 -30 L9 0" fill="none" stroke="' + k + '" stroke-width="2" opacity=".38"/>' +
        '<circle cx="0" cy="-20" r="2.6" fill="' + a + '"/>';
    },
    figure: function (k, p, a) {
      return '<circle cx="16" cy="-78" r="10" fill="' + p + '"/>' +
        '<path d="M14 -68 L2 -36" stroke="' + p + '" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M13 -64 L34 -50 M13 -50 L-12 -40" stroke="' + p + '" stroke-width="6.6" stroke-linecap="round"/>' +
        '<path d="M2 -36 L-20 -6 M2 -36 L26 -8" stroke="' + p + '" stroke-width="7.4" stroke-linecap="round"/>' +
        '<path d="M-42 -64 H-24 M-46 -44 H-28" stroke="' + a + '" stroke-width="2.6" opacity=".85"/>';
    },
    heart: function (k, p, a) {
      return '<path d="M0 0 C-6 -12 -44 -30 -44 -56 C-44 -74 -30 -84 -16 -80 C-8 -77 -2 -70 0 -62 C2 -70 8 -77 16 -80 C30 -84 44 -74 44 -56 C44 -30 6 -12 0 0 Z" fill="' + p + '"/>' +
        '<path d="M-34 -34 H-12 L-6 -46 L2 -24 L9 -40 L14 -34 H34" fill="none" stroke="' + a + '" stroke-width="2.6" stroke-linejoin="round"/>';
    },
    clock: function (k, p, a) {
      var s = '<circle cx="0" cy="-54" r="36" fill="' + p + '"/>';
      for (var i = 0; i < 12; i++) {
        s += '<path d="M0 -86 L0 -80" stroke="' + k + '" stroke-width="' + (i % 3 ? 1.2 : 2.4) + '" opacity=".5" transform="rotate(' + (i * 30) + ' 0 -54)"/>';
      }
      s += '<path d="M0 -54 L0 -76 M0 -54 L18 -44" stroke="' + k + '" stroke-width="3" stroke-linecap="round"/>';
      s += '<circle cx="0" cy="-54" r="3.4" fill="' + a + '"/>';
      s += '<path d="M-34 -54 L-34 -92 L34 -92 L34 -54" fill="none" stroke="' + p + '" stroke-width="2" opacity=".55"/>';
      return s;
    },
    weather: function (k, p, a) {
      return '<circle cx="-22" cy="-70" r="15" fill="' + a + '" opacity=".9"/>' +
        '<path d="M-46 -46 a12 12 0 0 1 2 -24 a16 16 0 0 1 30 -4 a12 12 0 0 1 8 24 Z" fill="' + p + '"/>' +
        '<path d="M-28 -26 L-34 -8 M-6 -26 L-12 -8 M16 -26 L10 -8 M34 -30 L28 -12" stroke="' + p + '" stroke-width="2.6" opacity=".6" stroke-linecap="round"/>' +
        '<circle cx="30" cy="-56" r="2.2" fill="' + p + '"/>';
    },
    fire: function (k, p, a) {
      return '<path d="M0 0 C-26 -8 -30 -30 -20 -48 C-14 -60 -6 -68 0 -88 C6 -72 16 -62 18 -48 C22 -28 14 -6 0 0 Z" fill="' + p + '"/>' +
        '<path d="M0 -6 C-12 -14 -12 -28 -6 -40 C-3 -48 0 -52 0 -60 C2 -52 8 -46 8 -38 C10 -24 6 -12 0 -6 Z" fill="' + a + '"/>';
    },
    map: function (k, p, a) {
      return '<path d="M-46 -4 L-16 -14 L16 -4 L46 -14 V-88 L16 -98 L-16 -88 L-46 -78 Z" fill="' + p + '"/>' +
        '<path d="M-16 -88 V-14 M16 -98 V-4" stroke="' + k + '" stroke-width="1.6" opacity=".35"/>' +
        '<path d="M-34 -26 C-20 -44 -4 -34 8 -52 C16 -66 26 -62 34 -76" fill="none" stroke="' + a + '" stroke-width="2.4" stroke-dasharray="4 5"/>' +
        '<path d="M34 -84 a7 7 0 0 1 7 7 c0 6 -7 12 -7 12 s-7 -6 -7 -12 a7 7 0 0 1 7 -7 Z" fill="' + k + '" opacity=".75"/>' +
        '<circle cx="34" cy="-77" r="2.4" fill="' + p + '"/>';
    },
    factory: function (k, p, a) {
      return '<path d="M-50 0 H50 V-44 H10 V-56 L2 -44 H-16 V-62 L-24 -44 H-50 Z" fill="' + p + '"/>' +
        '<path d="M-42 -48 H-34 V-38 H-42 Z M-28 -48 H-20 V-38 H-28 Z M-2 -34 H6 V-24 H-2 Z M12 -34 H20 V-24 H12 Z M26 -34 H34 V-24 H26 Z" fill="' + k + '" opacity=".45"/>' +
        '<path d="M-42 -62 C-42 -76 -30 -74 -30 -86 M-12 -60 C-12 -72 -2 -72 -2 -82" fill="none" stroke="' + p + '" stroke-width="3" opacity=".45"/>' +
        '<circle cx="-30" cy="-90" r="5" fill="' + p + '" opacity=".35"/><circle cx="-2" cy="-86" r="4" fill="' + p + '" opacity=".3"/>';
    },
    farm: function (k, p, a) {
      return '<path d="M-34 -34 L-34 -74 L0 -94 L34 -74 L34 -34 Z" fill="' + p + '"/>' +
        '<path d="M-38 -70 L0 -96 L38 -70" fill="none" stroke="' + p + '" stroke-width="4"/>' +
        '<path d="M-9 -34 V-58 H9 V-34" fill="' + k + '" opacity=".5"/>' +
        '<path d="M-52 -6 H52 M-52 -18 H52" stroke="' + p + '" stroke-width="2.4" opacity=".4"/>' +
        '<circle cx="30" cy="-84" r="8" fill="' + a + '"/>';
    },
    flag: function (k, p, a) {
      return '<path d="M-30 0 V-100" stroke="' + p + '" stroke-width="4"/>' +
        '<path d="M-28 -96 C-10 -102 8 -88 26 -94 L26 -62 C8 -56 -10 -70 -28 -64 Z" fill="' + p + '"/>' +
        '<path d="M-2 -84 l3 7 8 .8 -5.8 5.6 1.5 8 -7.1 -3.8 -7.1 3.8 1.5 -8 -5.8 -5.6 8 -.8 z" fill="' + a + '"/>' +
        '<path d="M-44 -2 H-16" stroke="' + p + '" stroke-width="3" opacity=".4"/>';
    },
    brain: function (k, p, a) {
      return '<path d="M-22 0 C-22 -22 -30 -34 -30 -48 C-30 -70 -14 -84 4 -84 C26 -84 38 -68 38 -46 C38 -26 28 -18 28 0 Z" fill="' + p + '"/>' +
        '<path d="M-6 -58 C-16 -56 -18 -46 -10 -42 M10 -64 C20 -60 20 -48 10 -44 M-2 -34 C-10 -30 -10 -20 -2 -16 M14 -38 C22 -34 22 -24 14 -20" fill="none" stroke="' + k + '" stroke-width="2" opacity=".45"/>' +
        '<circle cx="30" cy="-30" r="3" fill="' + a + '"/><circle cx="-30" cy="-40" r="2.4" fill="' + a + '"/>';
    },
    ship: function (k, p, a) {
      return '<path d="M-46 -6 C-30 4 30 4 46 -6 L36 -20 H-36 Z" fill="' + p + '"/>' +
        '<path d="M-2 -20 V-92" stroke="' + p + '" stroke-width="3"/>' +
        '<path d="M2 -88 C18 -80 30 -60 30 -44 H2 Z" fill="' + p + '" opacity=".95"/>' +
        '<path d="M-6 -84 C-22 -74 -30 -58 -28 -44 H-6 Z" fill="' + p + '" opacity=".8"/>' +
        '<path d="M-52 4 q12 -8 24 0 t24 0 t24 0" fill="none" stroke="' + a + '" stroke-width="2" opacity=".6"/>';
    },
    vehicle: function (k, p, a) {
      return '<path d="M-50 -18 L-44 -38 C-42 -46 -34 -50 -24 -50 H10 C20 -50 26 -46 30 -40 L40 -22 L48 -18 V-6 H-50 Z" fill="' + p + '"/>' +
        '<path d="M-34 -24 L-26 -42 H6 L14 -24 Z" fill="' + k + '" opacity=".4"/>' +
        '<circle cx="-26" cy="-4" r="10" fill="' + p + '"/><circle cx="-26" cy="-4" r="4" fill="' + k + '" opacity=".5"/>' +
        '<circle cx="28" cy="-4" r="10" fill="' + p + '"/><circle cx="28" cy="-4" r="4" fill="' + k + '" opacity=".5"/>' +
        '<path d="M-56 -8 H56" stroke="' + p + '" stroke-width="1.6" opacity=".4"/>';
    },
    sport: function (k, p, a) {
      var s = '<circle cx="0" cy="-44" r="30" fill="' + p + '"/>';
      s += '<path d="M0 -74 L0 -14 M-30 -44 H30" stroke="' + k + '" stroke-width="1.6" opacity=".35"/>';
      s += '<path d="M-20 -68 C-6 -60 -6 -28 -20 -20 M20 -68 C6 -60 6 -28 20 -20" fill="none" stroke="' + k + '" stroke-width="1.6" opacity=".35"/>';
      s += '<circle cx="0" cy="-44" r="6" fill="' + a + '" opacity=".9"/>';
      s += '<path d="M-46 -86 H-24 M-50 -70 H-26" stroke="' + p + '" stroke-width="2.6" opacity=".55"/>';
      return s;
    },
    building: function (k, p, a) {
      var s = '';
      /* 山花 */
      s += '<path d="M-48 -56 L0 -84 L48 -56 Z" fill="' + p + '"/>';
      s += '<path d="M-30 -62 L0 -78 L30 -62" fill="none" stroke="' + k + '" stroke-width="1.6" opacity=".45"/>';
      /* 额枋 */
      s += '<rect x="-46" y="-56" width="92" height="7" fill="' + p + '"/>';
      /* 柱廊 */
      for (var i2 = 0; i2 < 5; i2++) {
        var cx = -34 + i2 * 17;
        s += '<rect x="' + (cx - 3.4) + '" y="-49" width="6.8" height="39" fill="' + p + '"/>';
        s += '<rect x="' + (cx - 5) + '" y="-51" width="10" height="2.6" fill="' + p + '"/>';
        s += '<rect x="' + (cx - 5) + '" y="-11" width="10" height="3" fill="' + p + '"/>';
      }
      /* 中门 */
      s += '<rect x="-7" y="-40" width="14" height="29" fill="' + k + '" opacity=".55"/>';
      /* 台基 */
      s += '<rect x="-52" y="-8" width="104" height="4" fill="' + p + '"/>';
      s += '<rect x="-48" y="-4" width="96" height="4" fill="' + p + '"/>';
      s += '<circle cx="41" cy="-72" r="3" fill="' + a + '" opacity=".9"/>';
      return s;
    },
    medicine: function (k, p, a) {
      return '<path d="M-12 -92 H12 M-6 -92 V-60 L-30 -14 C-34 -6 -28 0 -20 0 H20 C28 0 34 -6 30 -14 L6 -60 V-92" fill="' + p + '"/>' +
        '<path d="M-24 -26 H24 L30 -14 C34 -6 28 0 20 0 H-20 C-28 0 -34 -6 -30 -14 Z" fill="' + a + '" opacity=".9"/>' +
        '<path d="M-8 -52 H8 M0 -60 V-44" stroke="' + k + '" stroke-width="2.4" opacity=".45"/>';
    }
  };

  var MOTIF_KEYS = Object.keys(MOTIF);

  /* 主题纹章的本地包围盒中心与尺寸：用来把图案精确摆到圆心 */
  var MOTIF_BOX = {
    mountain: [0, -36, 108, 72],
    water: [0, -35, 104, 66],
    leaf: [0, -44, 66, 88],
    flower: [0, -48.5, 67, 97],
    animal: [0, -3.9, 80, 64],
    space: [0, -61.1, 92, 65],
    book: [0, -22, 92, 36],
    tech: [0, -7, 92, 90],
    monument: [0, -50, 100, 100],
    letter: [-4, -48.5, 84, 105],
    music: [0, -53, 100, 78],
    vessel: [0, -43, 66, 86],
    dress: [0, -50.1, 52, 96],
    food: [2, -49.5, 88, 97],
    plane: [-5, -15, 102, 98],
    coin: [0, -27.5, 68, 61],
    law: [0, -52, 116, 104],
    sword: [0, -39, 128, 97],
    person: [0, -47.5, 64, 95],
    figure: [-6, -47, 80, 82],
    heart: [0, -40.4, 88, 81],
    clock: [0, -55, 72, 74],
    weather: [-11.5, -46.5, 91, 77],
    fire: [-3, -44, 44, 88],
    map: [0, -51, 92, 94],
    factory: [0, -47.5, 100, 95],
    farm: [0, -51, 104, 90],
    flag: [-9, -50, 70, 100],
    brain: [2.8, -42, 70, 84],
    ship: [-3, -42, 98, 100],
    vehicle: [0, -22, 112, 56],
    sport: [-10, -50, 80, 72],
    building: [0, -42, 104, 84],
    medicine: [0, -46, 63, 92]
  };
  function motifFit(name, maxW, maxH) {
    var b = MOTIF_BOX[name] || [0, -45, 100, 90];
    return Math.min(1.5, maxW / b[2], maxH / b[3]);
  }
  /* 以 (cx,cy) 为图案视觉中心绘制主题纹章，并按 maxW/maxH 自动缩放 */
  function motifC(name, ink, paper, accent, cx, cy, maxW, maxH, cap) {
    var b = MOTIF_BOX[name] || [0, -45, 100, 90];
    var sc = Math.min(cap || 1.5, maxW / b[2], maxH / b[3]);
    var tx = cx - b[0] * sc, ty = cy - b[1] * sc;
    var fn = MOTIF[name] || MOTIF.mountain;
    return '<g transform="translate(' + n(tx) + ' ' + n(ty) + ') scale(' + n(sc) + ')">' + fn(ink, paper, accent) + '</g>';
  }

  function motifSvg(name, ink, paper, accent, scale, x, y) {
    var fn = MOTIF[name] || MOTIF.mountain;
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + n(scale) + ')">' + fn(ink, paper, accent) + '</g>';
  }

  /* ---------- 卡面 ---------- */
  /* 图标包是启动后懒加载的，所以每次都现取（别在模块初始化时缓存） */
  function iconLib() { return (typeof window !== 'undefined' && window.CARD_ICONS) || null; }
  function iconHex(card, opts) {
    /* 一义一图：调用方可以指定该义项自己的图标 */
    if (opts && opts.hex) return opts.hex;
    var ICONS = iconLib();
    if (!ICONS || !ICONS.forWord) return null;
    return ICONS.forWord(card.w) || null;
  }
  function iconSecond(card) {
    var ICONS = iconLib();
    if (!ICONS || !ICONS.secondFor) return null;
    return ICONS.secondFor(card.w) || null;
  }
  function useIcon(hex, x, y, size, color) {
    return '<use href="#oi-' + hex + '" x="' + n(x) + '" y="' + n(y) + '" width="' + n(size) + '" height="' + n(size) + '" style="color:' + color + '"/>';
  }

  function cardArt(card, topic, opts) {
    opts = opts || {};
    var detail = !!opts.detail;
    /* 一义一卡：同一个词会渲染多张卡，uid 必须带义项序号，否则渐变/裁切 id 撞车 */
    var uid = 'c' + card.i + (opts.sense != null ? 's' + opts.sense : '');
    var pal = topic.pal;
    var ink = pal[0], mid = pal[1], acc = pal[2], paper = pal[3];
    var rand = rng((card.i * 2654435761 ^ hash(card.w || 'w')) >>> 0);
    var motif = card.mo || topic.motif;
    var rare = card.r || 'N';
    var rc = RCOLOR[rare] || RCOLOR.N;
    var isUR = rare === 'UR', isSSR = rare === 'SSR';
    if (isSSR) {
      /* SSR：整张卡改为金色调（金纸 + 金线 + 金晕） */
      pal = ['#5d4310', '#b3892a', '#efcf82', '#f9eed4'];
      ink = pal[0]; mid = pal[1]; acc = pal[2]; paper = pal[3];
    } else if (isUR) {
      /* UR：保留主题色的同时把色相拉开，做出彩色卡 */
      ink = dark(hueShift(pal[0], 20), 0.06);
      mid = hueShift(pal[1], 0);
      acc = hueShift(pal[2], 120);
      paper = '#fff7ea';
    }

    var skyTop = dark(ink, 0.35);
    var skyBottom = mix(ink, acc, 0.22);
    var orb = mix(acc, '#fff', 0.62);
    var orb2 = mix(acc, '#fff', 0.3);
    var ground = mix(paper, acc, 0.08);
    if (isUR) {
      skyTop = dark(hueShift(pal[1], 215), 0.52);
      skyBottom = mix(hueShift(pal[2], 85), '#ffe9b8', 0.2);
      orb = light(hueShift(pal[2], 15), 0.45);
      orb2 = light(hueShift(pal[1], 195), 0.2);
      ground = mix(hueShift(pal[2], 290), '#f5dfae', 0.45);
    } else if (isSSR) {
      skyTop = dark('#6a4a10', 0.2);
      skyBottom = mix('#c9992e', '#fff8e6', 0.45);
      orb = light('#efcf82', 0.3);
      orb2 = light('#d8ae52', 0.25);
      ground = mix('#f9eed4', '#c9992e', 0.12);
    }
    var sunX = 150 + (rand() * 26 - 13);
    var sunR = 92 + rand() * 10;
    var sunY = 150;

    var skyStops;
    if (isUR) {
      /* UR：天空就是一条彩带（洋红→琥珀→金→翠→湖蓝→紫） */
      skyStops = '<stop offset="0" stop-color="#ff5f8f"/><stop offset=".28" stop-color="#ffb04a"/>' +
        '<stop offset=".48" stop-color="#ffe45c"/><stop offset=".68" stop-color="#4fdc93"/>' +
        '<stop offset=".86" stop-color="#4fb0ff"/><stop offset="1" stop-color="#9a6bff"/>';
    } else {
      skyStops = '<stop offset="0" stop-color="' + skyTop + '"/><stop offset="1" stop-color="' + skyBottom + '"/>';
    }
    var defs =
      '<defs>' +
      '<linearGradient id="sky' + uid + '" x1="0" y1="0" x2=".35" y2="1">' + skyStops + '</linearGradient>' +
      '<radialGradient id="orb' + uid + '" cx=".42" cy=".36" r=".72">' +
      '<stop offset="0" stop-color="' + light(orb, 0.25) + '"/><stop offset=".62" stop-color="' + orb + '"/><stop offset="1" stop-color="' + orb2 + '"/></radialGradient>' +
      '<radialGradient id="vig' + uid + '" cx=".5" cy=".46" r=".78">' +
      '<stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>' +
      '<pattern id="ht' + uid + '" width="5.2" height="5.2" patternUnits="userSpaceOnUse">' +
      '<circle cx="2.6" cy="2.6" r="1.15" fill="' + dark(acc, 0.15) + '" opacity=".5"/></pattern>' +
      '<radialGradient id="halo' + uid + '" cx=".5" cy=".5" r=".5">' +
      '<stop offset="0" stop-color="' + (isUR ? light(hueShift(pal[2], 85), 0.5) : (isSSR ? '#fdf3d9' : paper)) + '" stop-opacity=".9"/>' +
      '<stop offset=".62" stop-color="' + (isUR ? light(hueShift(pal[2], 85), 0.5) : (isSSR ? '#fdf3d9' : paper)) + '" stop-opacity=".78"/>' +
      '<stop offset="1" stop-color="' + paper + '" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="arch' + uid + '"><path d="M30 250 V148 A124 124 0 0 1 270 148 V250 Z"/></clipPath>' +
      (detail ? '<filter id="grain' + uid + '" x="0" y="0" width="100%" height="100%">' +
        '<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/>' +
        '<feColorMatrix type="saturate" values="0"/>' +
        '<feComponentTransfer><feFuncA type="linear" slope=".14"/></feComponentTransfer></filter>' : '') +
      '</defs>';

    /* 场景 */
    var scene = '';
    scene += '<rect x="24" y="12" width="252" height="244" fill="url(#sky' + uid + ')"/>';
    /* 远山 */
    scene += '<path d="M10 210 L48 176 L74 196 L104 166 L138 200 L170 174 L206 202 L240 178 L292 208 V260 H10 Z" fill="' + dark(ink, 0.18) + '" opacity=".55"/>';
    /* 日轮 */
    scene += '<circle cx="' + n(sunX) + '" cy="' + sunY + '" r="' + n(sunR) + '" fill="url(#orb' + uid + ')"/>';
    scene += '<circle cx="' + n(sunX) + '" cy="' + sunY + '" r="' + n(sunR - 11) + '" fill="none" stroke="' + paper + '" stroke-width=".8" opacity=".35" stroke-dasharray="2 5"/>';
    scene += '<circle cx="' + n(sunX) + '" cy="' + sunY + '" r="' + n(sunR + 9) + '" fill="none" stroke="' + paper + '" stroke-width=".7" opacity=".22"/>';
    /* 点阵 */
    scene += '<circle cx="' + n(sunX) + '" cy="' + sunY + '" r="' + n(sunR) + '" fill="url(#ht' + uid + ')"/>';
    /* 地台 */
    scene += '<path d="M24 214 C72 204 108 214 150 212 C196 210 232 200 276 214 V256 H24 Z" fill="' + ground + '"/>';
    scene += '<path d="M24 222 C80 214 120 224 160 222 C200 220 240 212 276 222" fill="none" stroke="' + dark(acc, 0.2) + '" stroke-width="1.2" opacity=".5"/>';

    /* 主图：象形图标（看图认词）；无图标时回退旧剪影 */
    var hex = iconHex(card, opts);
    if (hex) {
      var cxp = 150, cyp = 138;
      /* 纸色光晕：压掉点阵，让线描图标读得清 */
      scene += '<circle cx="' + cxp + '" cy="' + cyp + '" r="92" fill="url(#halo' + uid + ')"/>';
      scene += '<circle cx="' + cxp + '" cy="' + cyp + '" r="86" fill="none" stroke="' + dark(ink, 0.12) + '" stroke-width="1" opacity=".42"/>';
      var size = 158;
      scene += useIcon(hex, cxp - size / 2, cyp - size / 2, size, dark(ink, 0.06));
      var hex2 = iconSecond(card);
      if (hex2) {
        var s2 = 42, bx = 212, by = 194;
        scene += '<circle cx="' + (bx + s2 / 2) + '" cy="' + (by + s2 / 2) + '" r="' + (s2 / 2 + 6) + '" fill="' + paper + '" opacity=".9"/>';
        scene += '<circle cx="' + (bx + s2 / 2) + '" cy="' + (by + s2 / 2) + '" r="' + (s2 / 2 + 6) + '" fill="none" stroke="' + dark(acc, 0.18) + '" stroke-width=".8"/>';
        scene += useIcon(hex2, bx, by, s2, dark(acc, 0.3));
      }
    } else {
      scene += motifSvg(motif, paper, ink, acc, 1.18, 150, 216);
    }
    /* 漂浮点 */
    var dots = '';
    for (var i = 0; i < 3; i++) {
      dots += '<circle cx="' + n(40 + rand() * 220) + '" cy="' + n(40 + rand() * 80) + '" r="' + n(1 + rand() * 1.4) + '" fill="' + paper + '" opacity="' + n(0.3 + rand() * 0.4) + '"/>';
    }
    scene += dots;
    scene += '<rect x="24" y="12" width="252" height="244" fill="url(#vig' + uid + ')"/>';

    var art = '<g clip-path="url(#arch' + uid + ')">' + scene + '</g>';
    if (detail) art += '<rect x="24" y="12" width="252" height="244" filter="url(#grain' + uid + ')" fill="' + ink + '" opacity=".5" style="mix-blend-mode:multiply"/>';

    /* 画框与装饰 */
    var bg = '<rect x="0" y="0" width="300" height="276" fill="' + paper + '"/>';
    var frame = '';
    frame += '<rect x="12.5" y="12.5" width="275" height="251" fill="none" stroke="' + dark(ink, 0.1) + '" stroke-width="1" opacity=".55"/>';
    frame += '<rect x="16.5" y="16.5" width="267" height="243" fill="none" stroke="' + dark(ink, 0.1) + '" stroke-width=".8" opacity=".3"/>';
    frame += '<path d="M30 250 V148 A124 124 0 0 1 270 148 V250" fill="none" stroke="' + dark(ink, 0.15) + '" stroke-width="2"/>';
    /* 拱肩小点 */
    frame += '<circle cx="54" cy="44" r="2" fill="' + dark(ink, 0.1) + '" opacity=".45"/>';
    frame += '<circle cx="246" cy="44" r="2" fill="' + dark(ink, 0.1) + '" opacity=".45"/>';
    /* 稀有度印记 */
    var sealY = 34;
    frame += '<circle cx="262" cy="' + sealY + '" r="15" fill="' + (rare === 'N' ? dark(ink, 0.1) : rc) + '"/>';
    frame += '<circle cx="262" cy="' + sealY + '" r="17.5" fill="none" stroke="' + (rare === 'N' ? dark(ink, 0.1) : rc) + '" stroke-width=".8" opacity=".45"/>';
    frame += '<text x="262" y="' + (sealY + 3.6) + '" text-anchor="middle" font-family="Georgia,serif" font-size="' + (rare === 'SSR' ? 10 : 11) + '" font-weight="700" fill="' + paper + '" letter-spacing=".5">' + RSHORT[rare] + '</text>';

    if (rare === 'SR' || rare === 'SSR' || rare === 'UR') {
      var bw = rare === 'UR' ? 2.4 : (rare === 'SSR' ? 2 : 1.2);
      frame += '<rect x="9" y="9" width="282" height="258" fill="none" stroke="' + (rare === 'UR' ? 'url(#rb' + uid + ')' : rc) + '" stroke-width="' + bw + '" opacity=".95"/>';
      frame += cornerTicks(rare === 'UR' ? '#e0a24a' : rc, 18);
    }
    if (rare === 'SSR') {
      /* 金色卡：斜向金箔纹样 + 金色描边 + 金屑 */
      frame += '<defs><linearGradient id="au' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#f6e3a8"/><stop offset=".3" stop-color="#d8ae52"/><stop offset=".55" stop-color="#f9efc4"/>' +
        '<stop offset=".8" stop-color="#c9992e"/><stop offset="1" stop-color="#f2dc9a"/></linearGradient>' +
        '<pattern id="aup' + uid + '" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
        '<path d="M0 6 H12 M6 0 V12" stroke="#c9992e" stroke-width=".6" opacity=".35"/>' +
        '<circle cx="6" cy="6" r="1.1" fill="#e8c56a" opacity=".5"/></pattern></defs>';
      frame += '<rect x="11" y="11" width="278" height="254" fill="url(#aup' + uid + ')" opacity=".55"/>';
      frame += '<rect x="11" y="11" width="278" height="254" fill="url(#au' + uid + ')" opacity=".10"/>';
      frame += '<rect x="15" y="15" width="270" height="246" fill="none" stroke="url(#au' + uid + ')" stroke-width="1.6" opacity=".85"/>';
      frame += sparkles(uid, rand, '#f4dc9a', 8);
    }
    if (rare === 'UR') {
      /* 彩色卡：彩虹描边 + 七彩光纹 + 多色星屑 */
      frame += '<defs><linearGradient id="rb' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#ff6b8b"/><stop offset=".2" stop-color="#ffb24d"/><stop offset=".4" stop-color="#ffe95c"/>' +
        '<stop offset=".6" stop-color="#5ce39a"/><stop offset=".8" stop-color="#59b8ff"/><stop offset="1" stop-color="#b079ff"/></linearGradient>' +
        '<linearGradient id="rbv' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#ff6b8b" stop-opacity=".26"/><stop offset=".35" stop-color="#ffe95c" stop-opacity=".14"/>' +
        '<stop offset=".7" stop-color="#59b8ff" stop-opacity=".16"/><stop offset="1" stop-color="#b079ff" stop-opacity=".28"/></linearGradient></defs>';
      var HUE = ['#ff6b8b', '#ffa24d', '#ffe95c', '#7ce39a', '#59b8ff', '#b079ff'];
      var rays = '';
      for (var j = 0; j < 30; j++) {
        rays += '<path d="M150 150 L' + n(150 + 260 * Math.cos(j * Math.PI / 15)) + ' ' + n(150 + 260 * Math.sin(j * Math.PI / 15)) + '" stroke="' + HUE[j % 6] + '" stroke-width="1" opacity=".16"/>';
      }
      frame += '<g clip-path="url(#arch' + uid + ')">' + rays + '</g>';
      frame += '<rect x="12" y="12" width="276" height="252" fill="url(#rbv' + uid + ')" opacity=".85" style="mix-blend-mode:screen"/>';
      for (var k2 = 0; k2 < 10; k2++) {
        var sx = n(34 + rand() * 232), sy = n(26 + rand() * 210), sr = n(1.6 + rand() * 2.6), scol = HUE[k2 % 6];
        frame += '<path d="M' + sx + ' ' + (sy - sr) + ' L' + (sx + sr * 0.28) + ' ' + (sy - sr * 0.28) + ' L' + (sx + sr) + ' ' + sy + ' L' + (sx + sr * 0.28) + ' ' + (sy + sr * 0.28) + ' L' + sx + ' ' + (sy + sr) + ' L' + (sx - sr * 0.28) + ' ' + (sy + sr * 0.28) + ' L' + (sx - sr) + ' ' + sy + ' L' + (sx - sr * 0.28) + ' ' + (sy - sr * 0.28) + ' Z" fill="' + scol + '" opacity=".9"/>';
      }
      frame += '<path d="M262 19 l3.2 7.4 8 .7 -6 5.4 1.8 8 -7.4 -4.2 -7.4 4.2 1.8 -8 -6 -5.4 8 -.7 z" fill="#ffe95c" opacity=".95"/>';
    }

    return '<svg class="art-svg" viewBox="0 0 300 276" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc((card.w || '') + ' 插画') + '">' + defs + bg + art + frame + '</svg>';
  }

  function cornerTicks(color, off) {
    var s = '';
    var pts = [[off, off, 1, 1], [300 - off, off, -1, 1], [off, 276 - off, 1, -1], [300 - off, 276 - off, -1, -1]];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      s += '<path d="M' + p[0] + ' ' + (p[1] + p[3] * 12) + ' V' + p[1] + ' H' + (p[0] + p[2] * 12) + '" fill="none" stroke="' + color + '" stroke-width="1.6" opacity=".85"/>';
    }
    return s;
  }
  function sparkles(uid, rand, color, count) {
    var s = '';
    for (var i = 0; i < count; i++) {
      var x = n(30 + rand() * 240), y = n(30 + rand() * 210), r = n(1.4 + rand() * 2.6);
      s += '<path d="M' + x + ' ' + (y - r) + ' L' + (x + r * 0.28) + ' ' + (y - r * 0.28) + ' L' + (x + r) + ' ' + y + ' L' + (x + r * 0.28) + ' ' + (y + r * 0.28) + ' L' + x + ' ' + (y + r) + ' L' + (x - r * 0.28) + ' ' + (y + r * 0.28) + ' L' + (x - r) + ' ' + y + ' L' + (x - r * 0.28) + ' ' + (y - r * 0.28) + ' Z" fill="' + color + '" opacity=".85"/>';
    }
    return s;
  }

  /* ---------- 卡背：满版花纹 + 统一模板（只有主题色/纹章/名字不同） ---------- */
  function cardBack(topic) {
    var pal = topic ? topic.pal : ['#1b2a33', '#4f7f8a', '#c9a227', '#efe6d2'];
    var ink = pal[0], mid = pal[1], acc = pal[2], paper = pal[3];
    var uid = 'b' + (topic ? topic.k : 'x');
    var name = topic ? topic.n : '词灵';
    var sub = topic ? String(topic.e || '').toUpperCase() : 'VOCAB CODEX';
    var no = topic ? String(topic.no || '') : '';
    var motif = topic ? topic.motif : 'space';
    var W = 300, H = 458, cx = 150, cy = 202;
    var s = '<svg class="art-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="卡背">';
    s += '<defs>' +
      '<linearGradient id="bk' + uid + '" x1="0" y1="0" x2=".35" y2="1">' +
        '<stop offset="0" stop-color="' + dark(ink, 0.52) + '"/>' +
        '<stop offset=".46" stop-color="' + mix(dark(ink, 0.18), mid, 0.32) + '"/>' +
        '<stop offset="1" stop-color="' + dark(mix(ink, mid, 0.45), 0.6) + '"/>' +
      '</linearGradient>' +
      '<pattern id="bl' + uid + '" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
        '<path d="M0 0 H26 M0 0 V26" stroke="' + acc + '" stroke-width="1" opacity=".34"/><path d="M13 0 V26 M0 13 H26" stroke="' + paper + '" stroke-width=".5" opacity=".10"/>' +
        '<circle cx="13" cy="13" r="1.3" fill="' + paper + '" opacity=".2"/>' +
        '<circle cx="0" cy="0" r="1.9" fill="' + acc + '" opacity=".3"/>' +
      '</pattern>' +
      '<pattern id="bd' + uid + '" width="9" height="9" patternUnits="userSpaceOnUse">' +
        '<circle cx="4.5" cy="4.5" r=".6" fill="' + paper + '" opacity=".17"/>' +
      '</pattern>' +
      '<radialGradient id="bv' + uid + '" cx=".5" cy=".44" r=".78">' +
        '<stop offset=".42" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".52"/>' +
      '</radialGradient>' +
      '<radialGradient id="be' + uid + '" cx=".5" cy=".34" r=".72">' +
        '<stop offset="0" stop-color="' + light(mid, 0.16) + '"/><stop offset="1" stop-color="' + dark(ink, 0.28) + '"/>' +
      '</radialGradient>' +
      '<radialGradient id="bg' + uid + '" cx=".5" cy=".5" r=".5">' +
        '<stop offset="0" stop-color="' + acc + '" stop-opacity=".34"/><stop offset="1" stop-color="' + acc + '" stop-opacity="0"/>' +
      '</radialGradient>' +
          '<clipPath id="bc' + uid + '"><ellipse cx="' + cx + '" cy="' + cy + '" rx="104" ry="120"/></clipPath>' +
      '<clipPath id="bs' + uid + '"><circle cx="' + cx + '" cy="' + cy + '" r="118"/></clipPath>' +
'</defs>';
    /* 满版底色 + 双层花纹，铺满整张卡背，没有方块边框 */
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#bk' + uid + ')"/>';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#bl' + uid + ')"/>';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#bd' + uid + ')"/>';
    s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="150" ry="190" fill="url(#bg' + uid + ')"/>';
    /* 放射细线：把上方与四角的留白填满 */
    var rays = '';
    for (var q = 0; q < 60; q++) {
      var a2 = q * Math.PI / 30;
      rays += '<path d="M' + n(cx + Math.cos(a2) * 150) + ' ' + n(cy + Math.sin(a2) * 190) +
        ' L' + n(cx + Math.cos(a2) * 240) + ' ' + n(cy + Math.sin(a2) * 330) +
        '" stroke="' + acc + '" stroke-width=".5" opacity=".07"/>';
    }
    s += '<g>' + rays + '</g>';

    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#bv' + uid + ')"/>';

    /* 中央徽章：同心圆 + 刻度环 + 主题纹章 */
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="138" fill="none" stroke="' + acc + '" stroke-width=".6" opacity=".22"/>';
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="130" fill="none" stroke="' + paper + '" stroke-width=".5" opacity=".18" stroke-dasharray="1 7"/>';
    s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="112" ry="128" fill="url(#be' + uid + ')" stroke="' + acc + '" stroke-width="1.5" opacity=".98"/>';
    s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="104" ry="120" fill="none" stroke="' + paper + '" stroke-width=".8" opacity=".32" stroke-dasharray="2 6"/>';
    s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="96" ry="112" fill="none" stroke="' + acc + '" stroke-width=".5" opacity=".3"/>';
    /* 圈内：底纹 + 主题纹章，全部裁进圆圈 */
    s += '<g clip-path="url(#bc' + uid + ')">';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#bl' + uid + ')" opacity=".55"/>';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#bd' + uid + ')" opacity=".55"/>';
    s += '<image href="art/seal-emblem.webp" x="' + (cx - 118) + '" y="' + (cy - 118) + '" width="236" height="236" clip-path="url(#bs' + uid + ')" preserveAspectRatio="xMidYMid slice" opacity=".82" style="mix-blend-mode:soft-light"/>';
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="118" fill="none" stroke="' + acc + '" stroke-width="1" opacity=".45"/>';
    s += motifC(motif, dark(ink, 0.42), paper, acc, cx, cy, 196, 226, 1.45);
    s += '</g>';
    s += '<path d="M' + cx + ' ' + (cy - 146) + ' l6 8 -6 8 -6 -8 Z" fill="' + acc + '" opacity=".8"/>';
    s += '<path d="M' + cx + ' ' + (cy + 146) + ' l6 8 -6 8 -6 -8 Z" fill="' + acc + '" opacity=".8"/>';

    /* 顶部标识 */
    s += '<text x="' + cx + '" y="42" text-anchor="middle" font-family="Georgia,serif" font-size="8.6" letter-spacing="4.4" fill="' + paper + '" opacity=".72">VOCAB CODEX</text>';
    s += '<path d="M96 52 H128 M172 52 H204" stroke="' + acc + '" stroke-width=".8" opacity=".55"/>';
    s += '<path d="M150 48 l3.4 4 -3.4 4 -3.4 -4 Z" fill="' + acc + '" opacity=".85"/>';

    /* 底部主题铭牌 */
    s += '<text x="' + cx + '" y="366" text-anchor="middle" font-family="Georgia,\'Songti SC\',serif" font-size="25" font-weight="600" fill="' + paper + '" opacity=".95">' + esc(name) + '</text>';
    s += '<text x="' + cx + '" y="388" text-anchor="middle" font-family="Georgia,serif" font-size="9.6" letter-spacing="2.2" fill="' + acc + '" opacity=".9">' + esc(sub) + '</text>';
    s += '<path d="M104 400 H136 M164 400 H196" stroke="' + paper + '" stroke-width=".7" opacity=".3"/>';
    s += '<path d="M150 396.5 l3 3.5 -3 3.5 -3 -3.5 Z" fill="' + paper + '" opacity=".55"/>';
    s += '<text x="' + cx + '" y="424" text-anchor="middle" font-family="Georgia,serif" font-size="8.4" letter-spacing="3" fill="' + paper + '" opacity=".5">' + esc(no ? '第 ' + no + ' 号 · 词灵图鉴' : '词灵图鉴') + '</text>';

    /* 四角卷草纹（同一模板，镜像摆放） */
    var cor = '<path d="M4 34 C4 18 18 4 34 4" fill="none" stroke="' + acc + '" stroke-width="1" opacity=".5"/>' +
      '<path d="M9 30 C9 19 19 9 30 9" fill="none" stroke="' + paper + '" stroke-width=".6" opacity=".28"/>' +
      '<circle cx="4" cy="4" r="1.8" fill="' + acc + '" opacity=".7"/>' +
      '<path d="M16 16 q7 -3 10 2 q-6 2 -10 -2 Z" fill="' + acc + '" opacity=".35"/>';
    s += '<g>' + cor + '</g>';
    s += '<g transform="translate(' + W + ' 0) scale(-1 1)">' + cor + '</g>';
    s += '<g transform="translate(0 ' + H + ') scale(1 -1)">' + cor + '</g>';
    s += '<g transform="translate(' + W + ' ' + H + ') scale(-1 -1)">' + cor + '</g>';

    /* 侧边碎星 */
    s += sparkles(uid, rng(hash(motif + uid) || 13), acc, 14);
    s += '</svg>';
    return s;
  }

  /* ---------- 卡包 ---------- */
  function packArt(pack, topic, hero) {
    var isSpecial = !topic;
    var pal = topic ? topic.pal : (pack.kind === 'star' ? ['#141b33', '#2f3f72', '#e6c264', '#f2ead7'] : ['#2a1b14', '#7a3b22', '#e0b04a', '#f5ecd8']);
    var ink = pal[0], acc = pal[2], paper = pal[3], mid = pal[1];
    var uid = 'p' + (topic ? topic.k : pack.id);
    var motif = topic ? topic.motif : (pack.kind === 'star' ? 'space' : 'coin');
    var title = topic ? topic.n : pack.name;
    var sub = topic ? topic.e : pack.en;
    var num = topic ? pack.no : pack.tag;
    var count = pack.count;
    hero = hero || (window.PACK_COVERS && window.PACK_COVERS[pack.id]) || '';

    var W = 260, H = 372;
    var BX = 14, BW = W - 28, BY = 34, BH = H - 74;
    var cx = W / 2;
    var AY = BY + 4, AH = 192;              /* 封面主图 38 → 230，整幅出血 */
    var TY = AY + AH;                        /* 资料带 230 → 332 */
    var bandH = BY + BH - TY;

    var s2 = '<svg class="pack-svg" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(title) + ' 卡包">';
    s2 += '<defs>' +
      '<linearGradient id="pg' + uid + '" x1=".05" y1="0" x2=".95" y2="1">' +
        '<stop offset="0" stop-color="' + mix(ink, mid, .55) + '"/>' +
        '<stop offset=".55" stop-color="' + dark(ink, .06) + '"/>' +
        '<stop offset="1" stop-color="' + dark(ink, .34) + '"/>' +
      '</linearGradient>' +
      '<linearGradient id="pb' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + dark(ink, .26) + '"/>' +
        '<stop offset="1" stop-color="' + dark(ink, .55) + '"/>' +
      '</linearGradient>' +
      '<linearGradient id="pv' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + dark(ink, .2) + '" stop-opacity="0"/>' +
        '<stop offset=".68" stop-color="' + dark(ink, .2) + '" stop-opacity=".28"/>' +
        '<stop offset="1" stop-color="' + dark(ink, .3) + '" stop-opacity=".92"/>' +
      '</linearGradient>' +
      '<linearGradient id="pt' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + dark(ink, .3) + '" stop-opacity=".88"/>' +
        '<stop offset="1" stop-color="' + dark(ink, .3) + '" stop-opacity="0"/>' +
      '</linearGradient>' +
      '<linearGradient id="ps' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#fff" stop-opacity=".48"/>' +
        '<stop offset=".3" stop-color="#fff" stop-opacity=".04"/>' +
        '<stop offset=".48" stop-color="#fff" stop-opacity=".28"/>' +
        '<stop offset=".7" stop-color="#fff" stop-opacity="0"/>' +
      '</linearGradient>' +
      '<linearGradient id="pe' + uid + '" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="0" stop-color="' + dark(ink, .2) + '" stop-opacity=".62"/>' +
        '<stop offset=".45" stop-color="' + dark(ink, .2) + '" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="' + dark(ink, .2) + '" stop-opacity=".62"/>' +
      '</linearGradient>' +
      '<clipPath id="pbk' + uid + '"><rect x="' + BX + '" y="' + BY + '" width="' + BW + '" height="' + BH + '" rx="9"/></clipPath>' +
    '</defs>';

    /* 袋身底色 */
    s2 += '<rect x="' + BX + '" y="' + BY + '" width="' + BW + '" height="' + BH + '" rx="9" fill="url(#pg' + uid + ')"/>';

    s2 += '<g clip-path="url(#pbk' + uid + ')">';

    /* 封面主图：整幅出血，包身不再用圆圈徽章 */
    if (hero) {
      s2 += '<image href="' + esc(hero) + '" x="' + BX + '" y="' + AY + '" width="' + BW + '" height="' + AH + '" preserveAspectRatio="xMidYMid slice"/>';
    } else {
      s2 += '<rect x="' + BX + '" y="' + AY + '" width="' + BW + '" height="' + AH + '" fill="' + mix(ink, mid, .5) + '"/>';
      s2 += motifC(motif, dark(ink, .1), mix(paper, acc, .08), acc, cx, AY + AH / 2, BW - 30, AH - 30, 1.9);
    }
    /* 主图压暗：底部过渡到资料带，顶部压出品牌区 */
    s2 += '<rect x="' + BX + '" y="' + AY + '" width="' + BW + '" height="' + AH + '" fill="url(#pv' + uid + ')"/>';
    s2 += '<rect x="' + BX + '" y="' + AY + '" width="' + BW + '" height="64" fill="url(#pt' + uid + ')"/>';
    /* 主图内细金框 */
    s2 += '<rect x="' + (BX + 5) + '" y="' + (AY + 5) + '" width="' + (BW - 10) + '" height="' + (AH - 10) + '" fill="none" stroke="' + acc + '" stroke-width=".8" opacity=".5"/>';

    /* 顶部品牌（压在图上，深色压边保证可读） */
    s2 += '<text x="' + (BX + 14) + '" y="' + (AY + 23) + '" font-family="Georgia,\'Songti SC\',serif" font-size="11" letter-spacing="2.4" fill="' + paper + '">词灵图鉴</text>';
    s2 += '<text x="' + (BX + 14) + '" y="' + (AY + 35) + '" font-family="Georgia,serif" font-size="6.4" letter-spacing="2.6" fill="' + paper + '" opacity=".62">VOCAB CODEX</text>';
    s2 += '<rect x="' + (BX + BW - 54) + '" y="' + (AY + 12) + '" width="40" height="17" rx="8.5" fill="' + dark(ink, .35) + '" opacity=".55"/>';
    s2 += '<rect x="' + (BX + BW - 54) + '" y="' + (AY + 12) + '" width="40" height="17" rx="8.5" fill="none" stroke="' + acc + '" stroke-width=".8" opacity=".85"/>';
    s2 += '<text x="' + (BX + BW - 34) + '" y="' + (AY + 23.4) + '" text-anchor="middle" font-family="Georgia,serif" font-size="8.6" letter-spacing="1.1" fill="' + acc + '">' + esc(num) + '</text>';

    /* 底部资料带：包名 + 英文副题 + 分隔线 + 角标 */
    s2 += '<rect x="' + BX + '" y="' + TY + '" width="' + BW + '" height="' + bandH + '" fill="url(#pb' + uid + ')"/>';
    s2 += '<rect x="' + BX + '" y="' + (TY - 1.2) + '" width="' + BW + '" height="1.6" fill="' + acc + '" opacity=".6"/>';
    var fs2 = esc(title).length > 4 ? 24 : 29;
    s2 += '<text x="' + cx + '" y="' + (TY + 42) + '" text-anchor="middle" font-family="Georgia,\'Songti SC\',serif" font-size="' + fs2 + '" font-weight="600" letter-spacing="1.2" fill="' + paper + '">' + esc(title) + '</text>';
    s2 += '<text x="' + cx + '" y="' + (TY + 60) + '" text-anchor="middle" font-family="Georgia,serif" font-size="8.6" letter-spacing="2.2" fill="' + paper + '" opacity=".6">' + esc(String(sub).toUpperCase()) + '</text>';
    s2 += '<path d="M' + (cx - 26) + ' ' + (TY + 72) + ' H' + (cx + 26) + '" stroke="' + acc + '" stroke-width=".9" opacity=".65"/>';
    s2 += '<text x="' + (BX + 14) + '" y="' + (BY + BH - 12) + '" font-family="Georgia,serif" font-size="9.6" letter-spacing="1.8" fill="' + acc + '" opacity=".95">' + count + ' CARDS</text>';
    s2 += '<text x="' + (BX + BW - 14) + '" y="' + (BY + BH - 12) + '" text-anchor="end" font-family="Georgia,serif" font-size="9.6" letter-spacing="2" fill="' + paper + '" opacity=".66">IELTS</text>';

    /* 光泽：斜向扫光 + 锡箔 + 左右压边 */
    s2 += '<rect x="' + BX + '" y="' + BY + '" width="' + BW + '" height="' + BH + '" fill="url(#ps' + uid + ')" opacity=".42"/>';
    s2 += '<image href="art/pack-foil.webp" x="' + BX + '" y="' + BY + '" width="' + BW + '" height="' + BH + '" preserveAspectRatio="xMidYMid slice" opacity=".22" style="mix-blend-mode:overlay"/>';
    s2 += '<rect x="' + BX + '" y="' + BY + '" width="' + BW + '" height="' + BH + '" fill="url(#pe' + uid + ')"/>';

    /* 撕口虚线：压在封面与资料带交界处 */
    s2 += '<path d="M' + (BX + 2) + ' ' + (TY - 10) + ' H' + (BX + BW - 2) + '" stroke="' + paper + '" stroke-width="1" stroke-dasharray="3 5" opacity=".5"/>';

    s2 += '</g>';

    /* 上下封边：锯齿口 + 压痕（在袋身外，不裁） */
    function crimp(y, flip) {
      var d = '', segs = 22, step = BW / segs, i;
      for (i = 0; i <= segs; i++) {
        var x = BX + step * i;
        var y2 = y + (i % 2 ? (flip ? -4 : 4) : 0);
        d += (i ? 'L' : 'M') + n(x) + ' ' + n(y2) + ' ';
      }
      return d;
    }
    s2 += '<path d="' + crimp(BY - 16, false) + 'L' + (BX + BW) + ' ' + (BY + 2) + 'L' + BX + ' ' + (BY + 2) + 'Z" fill="' + dark(ink, .3) + '"/>';
    s2 += '<path d="' + crimp(BY + BH + 16, true) + 'L' + (BX + BW) + ' ' + (BY + BH - 2) + 'L' + BX + ' ' + (BY + BH - 2) + 'Z" fill="' + dark(ink, .3) + '"/>';
    s2 += '<rect x="' + BX + '" y="' + (BY - 14) + '" width="' + BW + '" height="13" fill="' + dark(ink, .22) + '" opacity=".55"/>';
    s2 += '<rect x="' + BX + '" y="' + (BY + BH + 1) + '" width="' + BW + '" height="13" fill="' + dark(ink, .22) + '" opacity=".55"/>';

    /* 两侧撕口缺口 */
    s2 += '<path d="M' + BX + ' ' + (TY - 17) + ' a7 7 0 0 0 0 14" fill="' + dark(ink, .2) + '" opacity=".85"/>';
    s2 += '<path d="M' + (BX + BW) + ' ' + (TY - 17) + ' a7 7 0 0 1 0 14" fill="' + dark(ink, .2) + '" opacity=".85"/>';

    /* 包身描边 */
    s2 += '<rect x="' + BX + '" y="' + BY + '" width="' + BW + '" height="' + BH + '" rx="9" fill="none" stroke="' + acc + '" stroke-width="1" opacity=".45"/>';

    if (pack.kind === 'star') s2 += sparkles(uid, rng(hash(uid) || 7), acc, 14);
    s2 += '</svg>';
    return s2;
  }

  return {
    card: cardArt,
    back: cardBack,
    pack: packArt,
    motifs: MOTIF_KEYS,
    motif: motifC,
    fit: motifFit,
    color: RCOLOR
  };
})();