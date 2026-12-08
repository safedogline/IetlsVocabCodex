#!/usr/bin/env node
/* 极简静态服务器：根目录 = 仓库根。
   默认对外只暴露一个地址 http://127.0.0.1:38888/ —— 直接就是卡牌游戏首页
   （/ 与 /index.html 都映射到 cards/index.html），相对路径资源自动回落到 cards/ 下。
   调试时仍可直接访问 /cards/… 与 /ielts/…。 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const ROOT = path.resolve(__dirname, '..');
const CARDS = path.join(ROOT, 'cards');
const PORT = Number(process.env.PORT || 38888);
/* 默认绑 0.0.0.0，外网/局域网才能访问；只想本机调试时设 HOST=127.0.0.1 */
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
};

/* 只放行游戏本体需要的三类路径：
   /             → cards/index.html
   /cards/…      → 卡面、脚本、图标、字体
   /ielts/listening/… → 单词发音 mp3
   其它（.git、tools、float-rs、docs…）一律 404，避免把源码和存档脚本暴露到公网 */
function resolveFile(pathname) {
  if (pathname === '/' || pathname === '/index.html') return path.join(CARDS, 'index.html');
  let base = null;
  let rel = null;
  if (pathname === '/cards') { base = CARDS; rel = 'index.html'; }
  else if (pathname.startsWith('/cards/')) { base = CARDS; rel = pathname.slice('/cards/'.length); }
  else if (pathname.startsWith('/ielts/listening/')) { base = path.join(ROOT, 'ielts', 'listening'); rel = pathname.slice('/ielts/listening/'.length); }
  /* 首页是 /，但页面里的 styles.css、game.js、icons.js 是相对根路径引用，
     所以再放行 cards/ 目录下一层的普通文件 */
  else if (/^\/[^/]+$/.test(pathname)) { base = CARDS; rel = pathname.slice(1); }
  if (!base || !rel) return null;
  /* 关键：先 resolve，再用 relative 判断是否真的落在 base 里；
     只比较字符串前缀会被 /cards/../tools 或 /cards/%2e%2e/README.md 绕过 */
  const target = path.resolve(base, rel);
  const inside = path.relative(base, target);
  if (!inside || inside.startsWith('..') || path.isAbsolute(inside)) return null;
  /* 只放行游戏真需要的静态类型：源码、文档、tsv 一律不出去 */
  if (!MIME[path.extname(target).toLowerCase()]) return null;
  try {
    const st = fs.statSync(target);
    return st.isFile() ? target : null;
  } catch (e) {
    return null;
  }
}

const server = http.createServer((req, res) => {
  /* 只允许读：POST/PUT/DELETE 直接 405，别把请求体当资源 */
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('405 method not allowed');
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(url.parse(req.url).pathname);
  } catch (e) {
    res.writeHead(400); res.end('bad request'); return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolveFile(pathname);
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 ' + pathname);
    return;
  }
  const st = fs.statSync(file);
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const headers = {
    'Content-Type': type,
    'Cache-Control': 'no-cache',
    'Content-Length': st.size,
    /* 安全响应头：禁嗅探、禁被别的站 iframe、不带 referrer、关掉不需要的硬件权限 */
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Resource-Policy': 'same-origin',
  };
  if (type.startsWith('text/html')) {
    headers['Content-Security-Policy'] = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
  }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') { res.end(); return; }
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, HOST, () => {
  const nets = require('os').networkInterfaces();
  const lan = [];
  Object.keys(nets).forEach((name) => {
    (nets[name] || []).forEach((n) => {
      if (n.family === 'IPv4' && !n.internal) lan.push(n.address);
    });
  });
  console.log('[serve-cards] listening on ' + HOST + ':' + PORT + '  (root: ' + ROOT + ')');
  console.log('[serve-cards] 本机   http://127.0.0.1:' + PORT + '/');
  lan.forEach((ip) => console.log('[serve-cards] 局域网 http://' + ip + ':' + PORT + '/'));
  console.log('[serve-cards] 外网访问需把 ' + PORT + ' 端口放行（云主机安全组 / 本机防火墙 / 路由器端口映射）');
});