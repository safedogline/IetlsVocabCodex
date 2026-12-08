# 安全加固与渗透测试报告

日期：2026-12-08 · 范围：`tools/serve-cards.js`（公网静态服务）、`float-rs` 内置本地 HTTP 服务、`cards/` 前端与存档码

## 一、结论

| 等级 | 数量 | 状态 |
| --- | --- | --- |
| 高危 | 1 | 已修复（符号链接逃逸读取源码） |
| 中危 | 3 | 已修复（无超时/抗慢速、无限速、exe 端口可读任意本地文件） |
| 低危 | 4 | 已修复（404 回显、Host 未校验、`url.parse` 歧义、缺少 COOP/COEP 类头） |
| 信息 | 2 | 已加固（MIME 白名单、并发上限） |

前端（`cards/game.js`）审查未发现可利用问题：存档码经 `normalizeSave` 白名单收敛（仅数字 / 已知卡 id / 已知成就 id），`toast` 用 `textContent`，插值处有 `esc()`，CSP `script-src 'self'` 且页面无内联脚本、无 `on*=` 行内事件。

## 二、已修复问题

### 1. 符号链接逃逸（高危）
`serve-cards.js` 原先只做字符串级越界判断（`path.resolve` + `path.relative`）。在 `cards/` 下放一个符号链接 `cards/x.js -> ../tools/serve-cards.js`，扩展名与目录检查都能通过，服务端会把**仓库源码**返回给公网。
实测：修复前 `GET /cards/_leak.js` → `200 4557`（内容为 `tools/serve-cards.js`）。
修复：`fs.realpathSync(target)` 解析后再用相对路径判断一次是否仍落在真实基目录内。实测修复后 → `404`。

### 2. 慢速攻击（中危）
默认 Node 行为：只发一半请求头，连接可挂起 60s+（`headersTimeout` 检查间隔默认 30s）。
实测：修复前 22s 仍无响应。
修复：`server.headersTimeout=15000`、`requestTimeout=20000`、`keepAliveTimeout=5000`，并把 `connectionsCheckingInterval` 调为 2000ms 使超时真正生效。实测 16s 内由服务端关闭。

### 3. 无速率限制（中危）
实测修复前 600 次请求 262ms 全部 200。
修复：按来源 IP 固定窗口计数（默认 `RATE_MAX=400 / RATE_WINDOW_MS=10000`），超限 `429 + Retry-After`；键表每分钟惰性清理。实测 520 次并发 → 397×200 + 123×429，窗口过后恢复正常。
可用 `RATE_MAX=0` 关闭。

### 4. exe 本地端口可读任意文件 + 无 Host 校验（中危）
`float-rs` 内置服务把 `exe 所在目录` 当作磁盘根，任意扩展名都能被 `GET`。若 exe 放在桌面/下载目录，本机任意进程或恶意网页（DNS rebinding）可读该目录文件。
修复：
- `servable_path()`：只放行 `/cards/`、`/ielts/listening/` 与首页相对引用的单层资源；
- `ext_servable()`：扩展名白名单（html/js/css/json/svg/png/jpg/webp/ico/mp3/woff2/woff/ttf）；
- Host 头必须是 `127.0.0.1` / `localhost` / `[::1]`，否则 `421`；
- 补 `X-Frame-Options: DENY`。
实测：`Host: evil.com` → 421；`/tools/serve-cards.js` → 404；正常资源全 200。

### 5. 404 回显请求路径（低危）
`res.end('404 ' + pathname)` 会把攻击者可控内容写进响应体（`text/plain` + `nosniff` 已阻断利用，但仍属反射）。
修复：统一返回固定 `not found`。

### 6. `url.parse` 歧义解析（低危）
Node 已弃用并对 `url.parse` 发出安全告警。
修复：改为手工解析——去 query、剥离 absolute-form 的 `scheme://host`、要求以 `/` 开头，再 `decodeURIComponent`；同时显式拒绝含 NUL 的路径。

### 7. Host 未校验 / 缺安全头（低危）
新增可选白名单 `ALLOWED_HOSTS=a.com,.example.org`（`421` 拦截，支持前导点后缀匹配）；
统一补 `Cross-Origin-Opener-Policy: same-origin`、`X-Permitted-Cross-Domain-Policies: none`；
HTML 仍带 CSP：`default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`。

### 8. 健壮性（信息）
- 全链路 `try/catch` + `createReadStream` 的 `error` 事件 + `res.on('close')` 销毁流 + `uncaughtException` 兜底 → 单条坏请求不会再打挂进程；
- `maxHeadersCount=64`、`maxRequestsPerSocket=300`、`maxConnections=512`；
- 请求行超过 2048 字节 → `414`；超长请求头 → `431`（Node 内置）。

## 三、复测脚本

`tools/_pentest.js`（黑盒，原始 socket 发请求，不受客户端规范化影响）：

```
$env:PORT=38899; node tools/serve-cards.js
node tools/_pentest.js
```

覆盖 27 个用例：`../`、`%2e%2e`、`..%2f`、`..%5c`、`%2e%2e%5c`、多级回溯、absolute-form URI、Windows ADS `::$DATA`、NUL 字节、`.git`、`tools/`、单段逃逸、双斜杠、尾点、大小写目录、POST/PUT/DELETE/TRACE/OPTIONS、坏百分号编码、路径内 XSS、mp3、png、favicon。

当前结果：越界/源码/ADS/NUL 全部 `404`（NUL 为 `400`），写方法全部 `405`，坏编码 `400`，正常资源 `200`。

## 四、部署建议

1. 公网部署时设置 `ALLOWED_HOSTS=你的域名`，并在反向代理上启用 HTTPS（HSTS 由代理加）。
2. 端口只放行 80/443，不要直接暴露 38888。
3. 建议前置 Nginx/Caddy 承担 TLS、压缩、连接数限制与访问日志。
4. 静态资源内容不含用户上传，无需 WAF；若日后加评论/上传功能，需另行评估。
