/* 启动过渡：最早执行，负责提示语、兜底和首屏后的懒加载（内联脚本会被 CSP 拦，所以放这里） */
(function () {
  window.__bootAt = (window.performance && performance.now) ? performance.now() : Date.now();

  var el = document.getElementById('bootHint');
  var msgs = ['正在唤醒词灵…', '正在整理卡包…', '正在摆好展柜…'];
  var i = 0;
  if (el) { setInterval(function () { i = (i + 1) % msgs.length; el.textContent = msgs[i]; }, 1150); }

  /* 脚本万一崩了也别把页面永久挡住 */
  setTimeout(function () {
    var b = document.getElementById('boot');
    if (b && !b.classList.contains('done') && el) el.textContent = '第一次加载会慢一点，马上就好…';
  }, 6000);
  setTimeout(function () {
    var b = document.getElementById('boot');
    if (b && !b.classList.contains('done')) {
      b.classList.add('done');
      document.documentElement.classList.remove('booting');
    }
  }, 15000);

  /* 首屏画完之后再拉三块大资源：图标 2.0MB / 例句 1.1MB / 成就徽章 16KB */
  var list = [['icons.js', 'icons'], ['examples.js', 'examples'], ['ach-art.js', 'ach-art']];
  var n = 0;
  function next() {
    if (n >= list.length) return;
    var it = list[n++];
    var s = document.createElement('script');
    s.src = it[0];
    s.async = false;
    s.onload = function () {
      try { document.dispatchEvent(new CustomEvent('codex-asset', { detail: it[1] })); } catch (e) {}
      next();
    };
    s.onerror = function () { next(); };
    document.body.appendChild(s);
  }
  function kick() { setTimeout(next, 120); }
  window.__loadLazyAssets = kick;
  if (document.readyState === 'complete') {
    if (window.requestAnimationFrame) requestAnimationFrame(kick); else kick();
  } else {
    window.addEventListener('load', function () {
      if (window.requestAnimationFrame) requestAnimationFrame(kick); else kick();
    });
  }
})();
