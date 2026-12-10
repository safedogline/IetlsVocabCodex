// 閹靛綊鍣洪幎濞库偓灞肩疅妞ら€涜厬閺傚洢鈧秶鐐曠拠鎴炲灇娑撯偓濞堥潧褰查悽鑽ゆ畱閸氬宕崝娑㈩棑閸︾儤娅欓幓蹇氬牚 閳?tools/artgen/scenes.jsonl
// 閻劍纭? node tools/artgen/02-scenes.js [楠炶泛褰?4] [濮ｅ繑澹?30]
const fs = require('fs');
const path = require('path');
const { request } = require('../_proxy_http');

const root = path.resolve(__dirname, '..', '..');
const A6 = (process.env.IMG_HOST || 'https://api.a6api.vip') + '/v1/chat/completions';
const KEY = process.env.A6_API_KEY || readKey();
const MODEL = process.env.SCENE_MODEL || 'grok-4.3';
const CONC = Number(process.argv[2] || 8);
const BATCH = Number(process.argv[3] || 10);

function readKey() {
  const y = fs.readFileSync('C:/Users/Administrator/.dsh/.credentials.yaml', 'utf8');
  const m = y.match(/A6_API_KEY:\s*(\S+)/);
  return m ? m[1].replace(/['"]/g, '') : '';
}

const jobs = fs.readFileSync(path.join(root, 'tools/artgen/jobs.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const sceneFile = path.join(root, 'tools/artgen/scenes.jsonl');
const done = new Map();
if (fs.existsSync(sceneFile)) {
  for (const line of fs.readFileSync(sceneFile, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { const o = JSON.parse(line); done.set(o.key, o); } catch (e) {}
  }
}
let todo = jobs.filter((j) => !done.has(j.key));
if (process.env.KEYS) { const set = new Set(process.env.KEYS.split(',')); todo = todo.filter((j) => set.has(j.key)); }
if (process.env.SCENE_LIMIT) todo = todo.slice(0, Number(process.env.SCENE_LIMIT));
console.log('jobs', jobs.length, 'have scene', done.size, 'todo', todo.length);

const SYS = `You are an art director for a collectible card game with a unified "Studio Ghibli inspired 2D anime" look.
For each vocabulary sense, write ONE concrete visual scene (English, 25-45 words) that a painter could draw immediately.
Rules:
- The scene must depict the specific Chinese meaning given, not the general word. If the meaning is abstract, use a concrete human action or object that embodies it (e.g. "閹板繗鐦戦崚? 閳?a girl pausing mid-page, eyes widening as an idea lands).
- Single clear focal subject, centered composition, simple background, suitable for a square 1:1 card art window.
- Ghibli-appropriate: warm natural light, watercolor/gouache backgrounds, gentle expressions, everyday wonder, no violence, no gore.
- NO text, letters, words, signs, logos or watermarks in the scene.
- Do not name the word itself in the scene text.
Return ONLY JSON array like [{"key":"1005-3","scene":"..."}].`;

async function callBatch(batch) {
  const payload = {
    model: MODEL,
    messages: [
      { role: 'system', content: SYS },
      { role: 'user', content: JSON.stringify(batch.map((j) => ({ key: j.key, word: j.word, pos: j.pos, meaning_cn: j.cn }))) },
    ],
    temperature: 0.8,
  };
  const res = await request(A6, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeout: 300000,
  });
  if (res.status !== 200) throw new Error('http ' + res.status + ' ' + res.text.slice(0, 200));
  const data = JSON.parse(res.text);
  const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || '';
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) throw new Error('no json in reply');
  const arr = JSON.parse(m[0]);
  const out = [];
  for (const item of arr) {
    if (item && item.key && item.scene) out.push({ key: item.key, scene: String(item.scene).replace(/\s+/g, ' ').trim() });
  }
  return out;
}

async function main() {
  const batches = [];
  for (let i = 0; i < todo.length; i += BATCH) batches.push(todo.slice(i, i + BATCH));
  const stream = fs.createWriteStream(sceneFile, { flags: 'a' });
  let doneCount = 0;
  let idx = 0;
  await Promise.all(Array.from({ length: CONC }, async () => {
    while (true) {
      const b = batches[idx++];
      if (!b) return;
      for (let attempt = 1; attempt <= 4; attempt++) {
        try {
          const rows = await callBatch(b);
          for (const r of rows) { stream.write(JSON.stringify(r) + '\n'); doneCount++; }
          process.stdout.write(`+${rows.length}(${doneCount}/${todo.length}) `);
          break;
        } catch (e) {
          if (attempt === 4) console.error('\nbatch failed', b[0].key, e.message);
          await new Promise((r) => setTimeout(r, 2000 * attempt));
        }
      }
    }
  }));
  stream.end();
  await new Promise((r) => stream.on('close', r));
  console.log('\nscenes written', doneCount);
}
main().catch((e) => { console.error(e.message); process.exit(1); });

