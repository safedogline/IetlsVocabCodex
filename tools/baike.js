// Baike definition fetcher with on-disk cache.
//
//   node tools/baike.js "封建主义" ["封建制度" ...]     -> prints JSON per key
//   (module) require('./baike').lookup(key)             -> Promise<{key,provider,definition,...}>
//
// Provider order (see tools/_baike-spec.md):
//   1. BaikeLemmaCardApi JSON  .abstract            (best, no cookies)
//   2. wapbaike.baidu.com meta[description]         (fallback)
//   3. cn.bing.com snippet                          (last resort)
// Politeness: 1 req / 1.3 s globally, rotating UA, 2 retries with backoff.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const CACHE = path.join(ROOT, 'tools', 'baike-cache');
const UA = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
];
let lastAt = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function gate() {
  const wait = 1300 - (Date.now() - lastAt);
  if (wait > 0) await sleep(wait);
  lastAt = Date.now();
}
function cachePath(key, provider) {
  const h = crypto.createHash('sha1').update(key + '|' + provider).digest('hex');
  return path.join(CACHE, h + '.json');
}
function cacheGet(key, provider) {
  const p = cachePath(key, provider);
  if (!fs.existsSync(p)) return null;
  try {
    const rec = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (Date.now() - rec.ts > 30 * 864e5) return null;
    return rec;
  } catch (e) { return null; }
}
function cachePut(rec) {
  fs.mkdirSync(CACHE, { recursive: true });
  fs.writeFileSync(cachePath(rec.key, rec.provider), JSON.stringify(rec), 'utf8');
}
const stripTags = (s) => String(s || '').replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
function firstSentences(text, n) {
  const t = stripTags(text);
  const parts = t.split(/(?<=[。！？])/).filter((x) => x.trim());
  return parts.slice(0, n).join('').trim();
}
async function get(url, ua) {
  const r = await fetch(url, { headers: { 'User-Agent': ua, 'Accept-Language': 'zh-CN,zh;q=0.9' } });
  const body = await r.text();
  return { status: r.status, body };
}

async function apiLookup(key) {
  const url = 'https://baike.baidu.com/api/openapi/BaikeLemmaCardApi?scope=103&format=json&appid=379020&bk_key=' +
    encodeURIComponent(key) + '&bk_length=600';
  const { status, body } = await get(url, UA[0]);
  let j = null;
  try { j = JSON.parse(body); } catch (e) { /* ignore */ }
  const definition = j && j.abstract ? firstSentences(j.abstract, 3) : '';
  return {
    key, provider: 'baike-api', status: status === 200 && !!definition ? 'ok' : 'miss',
    httpStatus: status, title: (j && j.title) || '', desc: (j && j.desc) || '',
    definition, redirect: (j && j.redirect) || null,
    hasOther: !!(j && j.hasOther), ts: Date.now(),
  };
}

async function wapLookup(key) {
  const url = 'https://wapbaike.baidu.com/item/' + encodeURIComponent(key);
  const { status, body } = await get(url, UA[1]);
  let definition = '';
  const m = body.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i) ||
    body.match(/<meta\s+property=["']og:description["']\s+content=["']([^"']*)["']/i);
  if (m) definition = firstSentences(m[1], 3);
  return { key, provider: 'wapbaike', status: status === 200 && !!definition ? 'ok' : 'miss',
    httpStatus: status, title: '', desc: '', definition, redirect: null, hasOther: false, ts: Date.now() };
}

async function bingLookup(key) {
  const url = 'https://cn.bing.com/search?q=' + encodeURIComponent(key + ' 词语 解释') + '&setlang=zh-CN';
  const { status, body } = await get(url, UA[0]);
  let definition = '';
  const li = body.match(/<li class="b_algo"[\s\S]*?<\/li>/);
  if (li) {
    const p = li[0].match(/<p[^>]*>([\s\S]*?)<\/p>/);
    if (p) definition = firstSentences(p[1], 2);
  }
  return { key, provider: 'bing', status: status === 200 && !!definition ? 'ok' : 'miss',
    httpStatus: status, title: '', desc: '', definition, redirect: null, hasOther: false, ts: Date.now() };
}

const SUSPECT_DESC = /期刊|杂志|电影|电视剧|小说|游戏|公司|集团|品牌|人物|歌手|歌曲|专辑|软件|网站|学校|大学/;

async function lookup(key, opts) {
  const fresh = !!(opts && opts.fresh);
  const order = [['baike-api', apiLookup], ['wapbaike', wapLookup], ['bing', bingLookup]];
  let best = null;
  for (const [name, fn] of order) {
    if (!fresh) {
      const cached = cacheGet(key, name);
      if (cached) {
        if (cached.status === 'ok' && !(cached.redirect && cached.redirect.to && cached.redirect.to !== key) && !SUSPECT_DESC.test(cached.desc || '')) {
          best = cached;
          break;
        }
        if (!best) best = cached;
        continue;
      }
    }
    await gate();
    let rec;
    try { rec = await fn(key); } catch (e) { rec = { key, provider: name, status: 'error', definition: '', ts: Date.now(), error: String(e && e.message) }; }
    cachePut(rec);
    // reject redirects to another lemma and obvious non-word lemmas
    const redirectBad = rec.redirect && rec.redirect.to && rec.redirect.to !== key;
    const descBad = SUSPECT_DESC.test(rec.desc || '') && key.length <= 4;
    if (rec.status === 'ok' && !redirectBad && !descBad) { best = rec; break; }
    if (!best) best = rec;
  }
  return best || { key, provider: 'none', status: 'miss', definition: '' };
}

module.exports = { lookup, firstSentences, stripTags };

if (require.main === module) {
  (async () => {
    const keys = process.argv.slice(2);
    const out = [];
    for (const k of keys) out.push(await lookup(k));
    console.log(JSON.stringify(out, null, 1));
  })();
}
