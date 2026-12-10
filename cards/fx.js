/* 开包特效层：音效（WebAudio 合成）、碎屑/粒子、光柱、震屏、出货横幅。
   全部本地合成，无外部资源，exe 离线可用。 */
window.FX = (function () {
  'use strict';

  var PAL = {
    N: ['#cfd6d9', '#9aa4aa', '#eef2f4'],
    R: ['#7fb2e6', '#3f7bbf', '#d6e9ff'],
    SR: ['#c8a2ff', '#8b6fc9', '#efe3ff'],
    SSR: ['#ffd76a', '#c9992e', '#fff6d0'],
    UR: ['#ff5f8f', '#ffb04a', '#ffe45c', '#4fdc93', '#4fb0ff', '#9a6bff']
  };

  /* ---------- 偏好 ---------- */
  var PREF_KEY = 'ielts-cards-ui';
  function prefs() {
    try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function setPref(k, v) {
    var p = prefs(); p[k] = v;
    try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (e) {}
  }
  function soundOn() {
    var p = prefs();
    return p.fxSound !== false;
  }

  /* ---------- 音频 ---------- */
  var ac = null;
  function ctx() {
    if (!ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
    }
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
    return ac;
  }
  function noiseBuf(c, sec) {
    var n = Math.floor(c.sampleRate * sec);
    var b = c.createBuffer(1, n, c.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < n; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    return b;
  }
  function env(c, node, t0, a, peak, dec) {
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
    node.connect(g); g.connect(c.destination);
    return g;
  }
  function tone(c, type2, freq, t0, dur, peak, endFreq) {
    var o = c.createOscillator();
    o.type = type2 || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    o.connect(env(c, o, t0, 0.008, peak || 0.08, dur));
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  var sfx = {
    tear: function () {
      var c = ctx(); if (!c) return;
      var t = c.currentTime;
      var s = c.createBufferSource(); s.buffer = noiseBuf(c, 0.5);
      var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(5200, t + 0.34);
      s.connect(bp);
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.13, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      bp.connect(g); g.connect(c.destination);
      s.start(t); s.stop(t + 0.5);
      tone(c, 'square', 150, t, 0.07, 0.05, 60);
      tone(c, 'triangle', 2600, t + 0.3, 0.1, 0.03, 1800);
    },
    peel: function (p) {
      var c = ctx(); if (!c) return;
      var t = c.currentTime;
      tone(c, 'triangle', 420 + p * 900, t, 0.05, 0.015, 520 + p * 1000);
    },
    whoosh: function () {
      var c = ctx(); if (!c) return;
      var t = c.currentTime;
      var s = c.createBufferSource(); s.buffer = noiseBuf(c, 0.34);
      var f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.3);
      s.connect(f);
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      f.connect(g); g.connect(c.destination);
      s.start(t); s.stop(t + 0.34);
    },
    flip: function () {
      var c = ctx(); if (!c) return;
      var t = c.currentTime;
      var s = c.createBufferSource(); s.buffer = noiseBuf(c, 0.1);
      var f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2200;
      s.connect(f);
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      f.connect(g); g.connect(c.destination);
      s.start(t); s.stop(t + 0.12);
      tone(c, 'sine', 780, t + 0.02, 0.1, 0.035, 1160);
    },
    reveal: function (r) {
      var c = ctx(); if (!c) return;
      var t = c.currentTime;
      var sets = {
        N: [0, 7], R: [0, 4, 7], SR: [0, 4, 7, 11], SSR: [0, 4, 7, 11, 14], UR: [0, 4, 7, 12, 16, 19]
      };
      var arr = sets[r] || sets.N;
      var base = r === 'UR' ? 392 : (r === 'SSR' ? 349.23 : 261.63);
      for (var i = 0; i < arr.length; i += 1) {
        tone(c, r === 'UR' || r === 'SSR' ? 'triangle' : 'sine',
          base * Math.pow(2, arr[i] / 12), t + i * 0.075, 0.5, 0.055, null);
      }
      if (r === 'UR' || r === 'SSR') {
        var s = c.createBufferSource(); s.buffer = noiseBuf(c, 0.9);
        var f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5200;
        s.connect(f);
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.035, t + 0.15);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
        f.connect(g); g.connect(c.destination);
        s.start(t); s.stop(t + 0.9);
      }
      if (r === 'UR') tone(c, 'sine', 98, t, 0.7, 0.07, 62);
    }
  };

  /* ---------- 粒子画布 ---------- */
  var cv = null, cx2 = null, parts = [], raf = 0, dpr = 1;
  function canvas() {
    if (cv && cv.isConnected) return cv;
    cv = document.createElement('canvas');
    cv.id = 'fxCanvas';
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:400;';
    document.body.appendChild(cv);
    cx2 = cv.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    return cv;
  }
  function resize() {
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(window.innerWidth * dpr);
    cv.height = Math.round(window.innerHeight * dpr);
  }
  function loop() {
    raf = 0;
    if (!cx2) return;
    cx2.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx2.clearRect(0, 0, window.innerWidth, window.innerHeight);
    var alive = 0;
    for (var i = 0; i < parts.length; i += 1) {
      var p = parts[i];
      if (p.life <= 0) continue;
      alive += 1;
      p.vy += p.g;
      p.vx *= p.drag; p.vy *= p.drag;
      p.x += p.vx; p.y += p.vy;
      p.rot += p.vr;
      p.life -= 1;
      var a = Math.max(0, Math.min(1, p.life / p.fade));
      cx2.save();
      cx2.globalAlpha = a * (p.alpha == null ? 1 : p.alpha);
      cx2.translate(p.x, p.y);
      cx2.rotate(p.rot);
      cx2.fillStyle = p.c;
      if (p.kind === 'strip') cx2.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      else if (p.kind === 'ring') {
        cx2.strokeStyle = p.c; cx2.lineWidth = p.lw; cx2.beginPath();
        cx2.arc(0, 0, p.w, 0, Math.PI * 2); cx2.stroke();
      } else {
        cx2.beginPath(); cx2.arc(0, 0, p.w, 0, Math.PI * 2); cx2.fill();
      }
      cx2.restore();
    }
    if (!alive) { parts = []; cx2.clearRect(0, 0, window.innerWidth, window.innerHeight); return; }
    raf = requestAnimationFrame(loop);
  }
  function spawn(list) {
    canvas();
    for (var i = 0; i < list.length; i += 1) parts.push(list[i]);
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  /* 撕口碎屑：从元素矩形里飞出来 */
  function shreds(rect, r, n) {
    var cols = PAL[r] || PAL.N;
    var list = [];
    n = n || 26;
    for (var i = 0; i < n; i += 1) {
      list.push({
        kind: 'strip',
        x: rect.left + rand(0, rect.width),
        y: rect.top + rand(0, rect.height * 0.5),
        vx: rand(-2.6, 3.6), vy: rand(-4.4, -0.6),
        g: 0.14, drag: 0.99, rot: rand(0, 6.3), vr: rand(-0.22, 0.22),
        w: rand(3, 9), h: rand(1.6, 4.4),
        c: pick(cols), life: rand(38, 74), fade: 60
      });
    }
    spawn(list);
  }
  /* 光尘 */
  function dust(x, y, r, n, spread) {
    var cols = PAL[r] || PAL.N;
    var list = [];
    n = n || 24; spread = spread || 90;
    for (var i = 0; i < n; i += 1) {
      var a = rand(0, Math.PI * 2), d = rand(6, spread);
      list.push({
        kind: 'dot',
        x: x + Math.cos(a) * rand(0, 12), y: y + Math.sin(a) * rand(0, 12),
        vx: Math.cos(a) * d / 22, vy: Math.sin(a) * d / 22 - 0.5,
        g: 0.035, drag: 0.975, rot: 0, vr: 0,
        w: rand(1.2, 3.4), c: pick(cols), life: rand(30, 62), fade: 50
      });
    }
    spawn(list);
  }
  /* 彩纸（UR） */
  function confetti(n) {
    var cols = PAL.UR;
    var list = [];
    n = n || 120;
    for (var i = 0; i < n; i += 1) {
      list.push({
        kind: 'strip',
        x: rand(0, window.innerWidth),
        y: rand(-window.innerHeight * 0.4, 0),
        vx: rand(-1.4, 1.4), vy: rand(1.6, 4.2),
        g: 0.045, drag: 0.995, rot: rand(0, 6.3), vr: rand(-0.18, 0.18),
        w: rand(4, 11), h: rand(2.5, 6),
        c: pick(cols), life: rand(150, 260), fade: 40, alpha: 0.9
      });
    }
    spawn(list);
  }
  function ring(x, y, color, size) {
    spawn([{
      kind: 'ring', x: x, y: y, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0,
      w: 8, lw: 3, c: color, life: 26, fade: 26
    }]);
    var p = parts[parts.length - 1];
    p.grow = true;
    (function grow() {
      if (p.life <= 0) return;
      p.w += (size || 260) / 26; p.lw = Math.max(0.4, p.lw * 0.93);
      requestAnimationFrame(grow);
    })();
  }

  /* ---------- 屏幕震动 ---------- */
  function shake(ms, amp) {
    var el = document.querySelector('.overlay-body') || document.body;
    if (!el || el.dataset.shaking === '1') return;
    el.dataset.shaking = '1';
    var t0 = performance.now(); ms = ms || 320; amp = amp || 7;
    (function step() {
      var k = (performance.now() - t0) / ms;
      if (k >= 1) { el.style.transform = ''; el.dataset.shaking = ''; return; }
      var d = amp * (1 - k);
      el.style.transform = 'translate(' + (Math.random() * 2 - 1) * d + 'px,' + (Math.random() * 2 - 1) * d + 'px)';
      requestAnimationFrame(step);
    })();
  }

  /* ---------- 出货仪式：光柱 + 文字横幅 ---------- */
  function esc2(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function banner(r, word) {
    var host = document.getElementById('reveal') || document.body;
    var old = document.querySelector('.rar-banner');
    if (old) old.remove();
    var b = document.createElement('div');
    if (['N', 'R', 'SR', 'SSR', 'UR'].indexOf(r) < 0) r = 'N';
    b.className = 'rar-banner r-' + r;
    word = esc2(word);
    b.innerHTML = '<i class="rb-glow"></i><span class="rb-word">' + (r === 'UR' ? 'UR 至臻' : 'SSR 珍稀') + '</span>' +
      (word ? '<span class="rb-name">' + word + '</span>' : '');
    host.appendChild(b);
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 2100);
  }
  function rays(host, r) {
    var el = document.createElement('div');
    el.className = 'fx-rays r-' + r;
    host.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2200);
    return el;
  }
  function flash(color) {
    var f = document.createElement('div');
    f.className = 'fx-flash';
    if (color) f.style.background = 'radial-gradient(circle at 50% 45%,' + color + ',transparent 62%)';
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 760);
  }

  /* 开一张卡的完整仪式 */
  function cardReveal(host, rect, r, word) {
    if (soundOn()) { sfx.reveal(r); }
    var mid = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    if (r === 'SSR' || r === 'UR') {
      flash(r === 'UR' ? 'rgba(255,214,240,.85)' : 'rgba(255,236,190,.8)');
      rays(host, r);
      dust(mid.x, mid.y, r, r === 'UR' ? 58 : 40, r === 'UR' ? 170 : 130);
      banner(r, word);
      if (r === 'UR') { confetti(130); shake(420, 8); }
      else { shake(240, 4); }
    } else if (r === 'SR') {
      dust(mid.x, mid.y, r, 26, 100);
      ring(mid.x, mid.y, '#8b6fc9', 240);
    } else {
      dust(mid.x, mid.y, r, 10, 60);
    }
  }

  return {
    sfx: sfx,
    soundOn: soundOn,
    setSound: function (on) { setPref('fxSound', !!on); },
    shreds: shreds,
    dust: dust,
    confetti: confetti,
    ring: ring,
    shake: shake,
    banner: banner,
    rays: rays,
    flash: flash,
    cardReveal: cardReveal,
    PAL: PAL
  };
})();
