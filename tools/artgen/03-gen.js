// 鎵归噺鐢熸垚涔夐」鎻掔敾锛堝悏鍗滃姏椋?2D 鍔ㄧ敾锛夆啋 cards/art-web2/<key>.png
// 鐢ㄦ硶: node tools/artgen/03-gen.js [骞跺彂=8] [鏈€澶氱敓鎴?0] [quality=high]
// 鐜鍙橀噺: SHARD=k/n 鍒嗙墖, KEYS=a,b 鎸囧畾 key, IMG_MODEL 鎸囧畾妯″瀷
const fs = require('fs');
const path = require('path');
const { request } = require('../_proxy_http');

const root = path.resolve(__dirname, '..', '..');
const API = (process.env.IMG_HOST || 'https://api.a6api.vip') + '/v1/images/generations';
const KEY = process.env.A6_API_KEY || readKey();
const MODEL = process.env.IMG_MODEL || 'gpt-image-2';
const CONC = Number(process.argv[2] || 8);
const LIMIT = Number(process.argv[3] || 0);
const OUT = path.join(root, 'cards/art-web2');

function readKey() {
  const y = fs.readFileSync('C:/Users/Administrator/.dsh/.credentials.yaml', 'utf8');
  const m = y.match(/A6_API_KEY:\s*(\S+)/);
  return m ? m[1].replace(/['"]/g, '') : '';
}

const STYLE = [
  'A hand-painted 2D animation film still, classic Japanese animated feature background art,',
  'visible watercolor paper grain and gouache brushwork, flat cel-shaded characters with thin ink outlines,',
  'soft nostalgic golden-hour light, storybook illustration, gentle and warm mood, square 1:1 composition.',
  'Absolutely 2D painting: NOT photorealistic, NOT a 3D render, NOT CGI, NOT a photograph,',
  'no text, no letters, no words, no signs, no watermark, no border, no UI, no signature.',
].join(' ');

const jobs = fs.readFileSync(path.join(root, 'tools/artgen/jobs.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const scenes = new Map();
const sf = path.join(root, 'tools/artgen/scenes.jsonl');
if (fs.existsSync(sf)) {
  for (const line of fs.readFileSync(sf, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { const o = JSON.parse(line); scenes.set(o.key, o.scene); } catch (e) {}
  }
}

const target = (j) => path.join(OUT, j.key + '.png');
const exists = (j) => { try { return fs.statSync(target(j)).size > 300000; } catch (e) { return false; } };

let todo = jobs.filter((j) => !exists(j));
if (process.env.SHARD) {
  const [k, n] = process.env.SHARD.split('/').map(Number);
  todo = todo.filter((j, i) => i % n === k);
}
if (process.env.KEYS) {
  const set = new Set(process.env.KEYS.split(','));
  todo = todo.filter((j) => set.has(j.key));
}
if (LIMIT) todo = todo.slice(0, LIMIT);

fs.mkdirSync(OUT, { recursive: true });
const tag = (process.env.SHARD || '0/1').replace('/', '_');
const LOG = path.join(root, `tools/artgen/gen-${tag}.log.jsonl`);
const FAIL = path.join(root, 'tools/artgen/failed.txt');
const failStream = fs.createWriteStream(FAIL, { flags: 'a' });
const logStream = fs.createWriteStream(LOG, { flags: 'a' });

function promptFor(j) {
  const scene = scenes.get(j.key) || `A single quiet, wordless moment that expresses the meaning "${j.cn}" of the word "${j.word}" (${j.pos}), shown through one concrete human action.`;
  return STYLE + '\nScene: ' + scene;
}

const NET = /ECONNREFUSED|ECONNRESET|ETIMEDOUT|socket hang up|disconnected before secure|EAI_AGAIN|EPIPE|aborted/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function genOne(j) {
  const body = JSON.stringify({ model: MODEL, prompt: promptFor(j), n: 1, response_format: 'b64_json' });
  const t0 = Date.now();
  let soft = 0;
  let hard = 0;
  for (;;) {
    try {
      const res = await request(API, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body,
        timeout: 300000,
      });
      if (res.status !== 200) throw new Error('http ' + res.status + ' ' + res.text.slice(0, 120));
      const data = JSON.parse(res.text);
      const d = (data.data && data.data[0]) || {};
      if (!d.b64_json) throw new Error('no-b64 ' + (d.url ? 'url' : 'empty'));
      const buf = Buffer.from(d.b64_json, 'base64');
      if (buf[0] !== 0x89 || buf[1] !== 0x50) throw new Error('not png');
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      if (w < 1200 || h < 1200 || buf.length < 300000) throw new Error('blocked-or-bad ' + w + 'x' + h + ' ' + buf.length);
      fs.writeFileSync(target(j), buf);
      logStream.write(JSON.stringify({ key: j.key, ms: Date.now() - t0, bytes: buf.length }) + '\n');
      return true;
    } catch (e) {
      const msg = String(e.message || e);
      const retryable = NET.test(msg) || /^http (429|5\d\d)/.test(msg) || msg.includes('no-b64') || msg.includes('blocked-or-bad');
      if (retryable) {
        soft++;
        if (soft > 60) {
          failStream.write(j.key + '\t' + msg.replace(/\s+/g, ' ').slice(0, 160) + '\n');
          return false;
        }
        // 浠ｇ悊鎸備簡灏卞绛変竴浼氬効锛涘叾浣欓€€閬?        await sleep(/ECONNREFUSED/.test(msg) ? 20000 : 6000 + Math.random() * 6000);
      } else {
        hard++;
        if (hard >= 3) {
          failStream.write(j.key + '\t' + msg.replace(/\s+/g, ' ').slice(0, 160) + '\n');
          return false;
        }
        await sleep(3000);
      }
    }
  }
}

async function main() {
  let idx = 0;
  let ok = 0;
  let fail = 0;
  const started = Date.now();
  console.log(`shard ${process.env.SHARD || '0/1'} pending ${todo.length} conc ${CONC}`);
  const timer = setInterval(() => {
    const el = (Date.now() - started) / 1000;
    const rate = (ok / Math.max(el, 1)).toFixed(2);
    const eta = rate > 0 ? Math.round((todo.length - ok - fail) / rate / 60) + 'min' : '?';
    console.log(`ok=${ok} fail=${fail}/${todo.length} ${rate}/s elapsed=${Math.round(el)}s eta=${eta}`);
  }, 30000);
  await Promise.all(
    Array.from({ length: Math.min(CONC, todo.length) }, async () => {
      for (;;) {
        const j = todo[idx++];
        if (!j) return;
        const r = await genOne(j);
        if (r) ok++;
        else fail++;
      }
    })
  );
  clearInterval(timer);
  logStream.end();
  failStream.end();
  console.log(`done ok ${ok} fail ${fail} in ${Math.round((Date.now() - started) / 1000)}s`);
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});

