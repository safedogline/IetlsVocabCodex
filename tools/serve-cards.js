#!/usr/bin/env node
/* 极简静态服务器：根目录 = 仓库根；默认只暴露一个地址 http://127.0.0.1:38888/ ，打开就是卡牌游戏首页
   （/ 与 /index.html 都映射到 cards/index.html，相对路径资源自动回落 cards/ 下；调试时仍可直接访问 /cards/ 与 /ielts/…）
   安全基线，026-12 加固，对应渗透测试整改），   - 路径：字符串越界检，+ **realpath 解析后再判越，*（堵，cards/ 里的符号链接逃逸）
   - 类型：仅放行 MIME 白名单里的静态类型（源码/文档/tsv 不出去）
   - 方法：仅 GET/HEAD，其，405
   - 超时：headersTimeout/requestTimeout/keepAliveTimeout 全设限（抗慢速攻击）
   - 限速：按来，IP 令牌桶（默认 10s ，400 次，静态页一次加载约 10 个请求）
   - Host：可选白名单（ALLOWED_HOSTS=a.com,b.com），，DNS rebinding
   - 异常：全链路 try/catch + ，error 处理，坏请求不会打挂进程
   - 响应头：nosniff / XFO / Referrer-Policy / Permissions-Policy / CORP / COOP / CSP */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const CARDS = path.join(ROOT, 'cards');
const LISTEN = path.join(ROOT, 'ielts', 'listening');
const PORT = Number(process.env.PORT || 38888);
/* 默认只绑本机；确需局域网/外网访问时显式设 HOST=0.0.0.0 */
const HOST = process.env.HOST || '127.0.0.1';
/* 公网部署建议设：ALLOWED_HOSTS=你的域名,www.你的域名 —，不在表里，Host 一，421 */
const ALLOWED_HOSTS = String(process.env.ALLOWED_HOSTS || '')
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
/* 限速：，IP 每窗口最，RATE_MAX 个请求；，RATE_MAX=0 可关，*/
const RATE_WINDOW = Number(process.env.RATE_WINDOW_MS || 10000);
const RATE_MAX = Number(process.env.RATE_MAX || 400);
const MAX_URL = 2048;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

/* 真实路径（符号链接解析后的）基址，用来判，解析完还落在目录， */
const REAL = {
  root: fs.realpathSync(ROOT),
  cards: fs.realpathSync(CARDS),
  listen: fs.existsSync(LISTEN) ? fs.realpathSync(LISTEN) : null,
};
function realBaseOf(base) {
  if (base === CARDS) return REAL.cards;
  if (base === LISTEN) return REAL.listen;
  return REAL.root;
}

/* 只放行游戏本体需要的三类路径，   /             ，cards/index.html
   /cards/，     ，卡面、脚本、图标、字，   /ielts/listening/，，单词发音 mp3
   其它，git、tools、float-rs、docs…）一，404，避免把源码和存档脚本暴露到公网 */
function resolveFile(pathname) {
  if (pathname === '/' || pathname === '/index.html') return path.join(CARDS, 'index.html');
  let base = null;
  let rel = null;
  if (pathname === '/cards') { base = CARDS; rel = 'index.html'; }
  else if (pathname.startsWith('/cards/')) { base = CARDS; rel = pathname.slice('/cards/'.length); }
  else if (pathname.startsWith('/ielts/listening/')) { base = LISTEN; rel = pathname.slice('/ielts/listening/'.length); }
  /* 首页为 / 时，页面里的 styles.css、art/xxx.webp、icons.js 都是写死的相对路径，
     浏览器会把它们解析成 /styles.css、/art/xxx.webp —— 这里统一回落到 cards/ 下查找，
     仍然只放行 MIME 白名单里的静态类型、仍然挡内部预览页，安全性不变。 */
  else if (!pathname.startsWith('/ielts/')) { base = CARDS; rel = pathname.slice(1); }
  if (!base || !rel) return null;
  /* 第一道：，resolve，再，relative 判断是否真的落在 base 里；
     只比较字符串前缀会被 /cards/../tools ，/cards/%2e%2e/README.md 绕过 */
  const target = path.resolve(base, rel);
  const inside = path.relative(base, target);
  if (!inside || inside.startsWith('..') || path.isAbsolute(inside)) return null;
  /* 内部预览/工具页不对外暴露 */
  if (/(^|[\\/])(_|play\.|rarity\.|all-cards\.html|library\.html|index-game\.html|cardface-preview\.)/.test(inside.replace(/\\/g, '/'))) return null;
  /* 第二道：只放行游戏真需要的静态类型：源码、文档、tsv 一律不出去 */
  if (!MIME[path.extname(target).toLowerCase()]) return null;
  try {
    /* 第三道：realpath 解析符号链接后再判一次，堵住 cards/x.js -> ../tools/xxx.js */
    const real = fs.realpathSync(target);
    const realBase = realBaseOf(base);
    if (!realBase) return null;
    const relReal = path.relative(realBase, real);
    if (!relReal || relReal.startsWith('..') || path.isAbsolute(relReal)) return null;
    const st = fs.statSync(real);
    return st.isFile() ? real : null;
  } catch (e) {
    return null;
  }
}

/* ---------- 简易按 IP 限速（固定窗口计数，惰性清理） ---------- */
const hits = new Map();
function limited(ip) {
  if (!RATE_MAX) return false;
  const now = Date.now();
  let row = hits.get(ip);
  if (!row || now - row.start >= RATE_WINDOW) {
    row = { start: now, count: 0 };
    hits.set(ip, row);
  }
  row.count += 1;
  return row.count > RATE_MAX;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, row] of hits) if (now - row.start >= RATE_WINDOW * 6) hits.delete(ip);
}, 60000).unref();

function hostAllowed(hostHeader) {
  if (!ALLOWED_HOSTS.length) return true;
  const host = String(hostHeader || '').toLowerCase().replace(/:\d+$/, '');
  if (!host) return false;
  return ALLOWED_HOSTS.some((rule) => (rule.charAt(0) === '.' ? host === rule.slice(1) || host.endsWith(rule) : host === rule));
}

const BASE_HEADERS = {
  'Cache-Control': 'no-cache',
  /* 安全响应头：禁嗅探、禁被别的站 iframe、不，referrer、关掉不需要的硬件权限 */
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Permitted-Cross-Domain-Policies': 'none',
};
const HTML_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";

/* ---------- 文本压缩：公网/隧道带宽很紧（游戏本体 data.js 940KB、icons.js 1.9MB、examples.js 1.1MB） ----------
   文本类静态资源按需 gzip，压缩结果按 (路径, mtime, size) 缓存，避免每次请求重复压。
   实测：data.js 963KB -> 约 210KB，icons.js -> 约 640KB，首屏从 ~4.4MB 降到 ~1.4MB。 */
const GZIP_TYPES = /^(text\/|application\/(json|javascript)|image\/svg\+xml)/;
const gzCache = new Map();
const GZIP_MAX_ENTRIES = 64;
function gzipped(file, st) {
  const key = file + '|' + st.mtimeMs + '|' + st.size;
  const hit = gzCache.get(key);
  if (hit) return hit;
  const buf = zlib.gzipSync(fs.readFileSync(file), { level: 9 });
  if (gzCache.size >= GZIP_MAX_ENTRIES) gzCache.clear();
  gzCache.set(key, buf);
  return buf;
}

function send(res, code, body, extra) {
  if (res.headersSent) return;
  res.writeHead(code, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }, extra || {}));
  res.end(body);
}

function handle(req, res) {
  /* 只允许读：POST/PUT/DELETE/TRACE/OPTIONS 一，405，别把请求体当资，*/
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(res, 405, '405 method not allowed', { Allow: 'GET, HEAD' });
  }
  if (!hostAllowed(req.headers.host)) {
    return send(res, 421, '421 misdirected request');
  }
  const ip = (req.socket && req.socket.remoteAddress) || '-';
  if (limited(ip)) {
    return send(res, 429, '429 too many requests', { 'Retry-After': String(Math.ceil(RATE_WINDOW / 1000)) });
  }
  if (String(req.url || '').length > MAX_URL) {
    return send(res, 414, '414 uri too long');
  }
  let pathname;
  try {
    /* 手工解析：避，url.parse 的歧义解析，也不，WHATWG ，//host/path 当作主机，*/
    let p = String(req.url || '/');
    const q = p.indexOf('?');
    if (q >= 0) p = p.slice(0, q);
    const abs = /^[a-z][a-z0-9+.-]*:\/\/[^/]*/i.exec(p);
    if (abs) p = p.slice(abs[0].length) || '/';
    if (p.charAt(0) !== '/') return send(res, 400, 'bad request');
    pathname = decodeURIComponent(p);
  } catch (e) {
    return send(res, 400, 'bad request');
  }
  if (pathname.indexOf('\0') >= 0) return send(res, 400, 'bad request');
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolveFile(pathname);
  if (!file) {
    /* 不回，pathname，避免任何反射内，*/
    return send(res, 404, 'not found');
  }
  let st;
  try {
    st = fs.statSync(file);
  } catch (e) {
    return send(res, 404, 'not found');
  }
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const headers = Object.assign({}, BASE_HEADERS, {
    'Content-Type': type,
    'Content-Length': st.size,
  });
  if (type.indexOf('text/html') === 0) headers['Content-Security-Policy'] = HTML_CSP;
  /* 文本资源按 Accept-Encoding 走 gzip；二进制（webp/mp3/png/woff2）本身已压缩，直传 */
  let payload = null;
  if (GZIP_TYPES.test(type) && /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''))) {
    try {
      payload = gzipped(file, st);
      headers['Content-Encoding'] = 'gzip';
      headers['Content-Length'] = payload.length;
      headers['Vary'] = 'Accept-Encoding';
    } catch (e) {
      payload = null;
    }
  }
  if (res.headersSent) return;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') { res.end(); return; }
  if (payload) { res.end(payload); return; }
  const stream = fs.createReadStream(file);
  stream.on('error', () => { try { res.destroy(); } catch (e) {} });
  res.on('close', () => { try { stream.destroy(); } catch (e) {} });
  stream.pipe(res);
}

const server = http.createServer((req, res) => {
  try {
    handle(req, res);
  } catch (e) {
    console.error('[serve-cards] handler error:', e && e.message);
    try { send(res, 500, '500 internal error'); } catch (_) {}
  }
});
/* 抗慢速攻击：Node 默认 headersTimeout=60s、requestTimeout=300s，这里收，*/
server.headersTimeout = 15000;
server.requestTimeout = 20000;
server.keepAliveTimeout = 5000;
/* 超时检查的轮询间隔默认 30s，调小后 headersTimeout 才真正按时生，*/
server.connectionsCheckingInterval = 2000;
/* 并发连接上限，避免被大量半开连接耗尽（慢速攻击另一面） */
server.maxConnections = 512;
server.maxHeadersCount = 64;
server.maxRequestsPerSocket = 300;
server.on('clientError', (err, socket) => {
  try {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    else socket.destroy();
  } catch (e) { try { socket.destroy(); } catch (_) {} }
});
process.on('uncaughtException', (err) => console.error('[serve-cards] uncaught:', err && err.stack || err));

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
  console.log('[serve-cards] 外网访问需要放行 ' + PORT + ' 端口（云主机安全组 / 本机防火墙 / 路由器端口映射）');
  console.log('[serve-cards] 加固：限速 ' + (RATE_MAX ? RATE_MAX + ' 次/' + RATE_WINDOW + 'ms/IP' : '关闭') +
    '；Host 白名单 ' + (ALLOWED_HOSTS.length ? ALLOWED_HOSTS.join(',') : '未启用（公网建议设置 ALLOWED_HOSTS）'));
});
