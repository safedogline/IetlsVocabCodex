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

function resolveFile(pathname) {
  if (pathname === '/' || pathname === '/index.html') return path.join(CARDS, 'index.html');
  const candidates = [path.join(ROOT, pathname)];
  if (!pathname.startsWith('/cards/')) candidates.push(path.join(CARDS, pathname));
  for (const file of candidates) {
    const norm = path.normalize(file);
    if (!norm.startsWith(ROOT)) continue;
    try {
      if (fs.statSync(norm).isFile()) return norm;
    } catch (e) { /* 下一个候选 */ }
  }
  return null;
}

const server = http.createServer((req, res) => {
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
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': 'no-cache',
    'Content-Length': st.size,
  });
  if (req.method === 'HEAD') { res.end(); return; }
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('[serve-cards] http://127.0.0.1:' + PORT + '/  (root: ' + ROOT + ')');
});