// 义项插画 v3：更严的场景生成 + 生成后视觉自检 + 不符重画
// 用法: node tools/artgen/05-regen.js <keysFile|rarity:UR,SSR> [conc=5] [max=0]
const fs = require('fs');
const path = require('path');
const { request } = require('../_proxy_http');

const root = path.resolve(__dirname, '..', '..');
const HOST = process.env.IMG_HOST || 'https://media.a6api.net';
const KEY = process.env.A6_API_KEY || readKey();
const IMG_MODEL = process.env.IMG_MODEL || 'gpt-image-2';
const SCENE_MODEL = process.env.SCENE_MODEL || process.env.VIS_MODEL || 'qwen3.8-max';
const JUDGE_MODEL = process.env.JUDGE_MODEL || 'qwen3.8-flash';
const CONC = Number(process.argv[3] || 5);
const MAX = Number(process.argv[4] || 0);
const OUT = path.join(root, 'cards/art-web3');
fs.mkdirSync(OUT, { recursive: true });
const LOG = path.join(root, 'tools/artgen/regen.log.jsonl');

function readKey() {
  const y = fs.readFileSync('C:/Users/Administrator/.dsh/.credentials.yaml', 'utf8');
  const m = y.match(/A6_API_KEY:\s*(\S+)/);
  return m ? m[1].replace(/['"]/g, '') : '';
}

const jobs = fs.readFileSync(path.join(root, process.env.JOB_FILE || 'tools/artgen/jobs.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);

let pick;
const spec = process.argv[2] || '';
if (spec.startsWith('rarity:')) {
  const set = new Set(spec.slice(7).split(','));
  pick = jobs.filter(j => set.has(j.r));
} else if (fs.existsSync(spec)) {
  const keys = new Set(fs.readFileSync(spec, 'utf8').split('\n').map(s => s.trim()).filter(Boolean));
  pick = jobs.filter(j => keys.has(j.key));
} else {
  pick = jobs.filter(j => spec.split(',').includes(j.key));
}
if (MAX) pick = pick.slice(0, MAX);

// 跳过已判定 ok 的义项
const okKeys = new Set();
if (fs.existsSync(path.join(root, 'tools/artgen/regen.log.jsonl'))) {
  for (const line of fs.readFileSync(path.join(root, 'tools/artgen/regen.log.jsonl'), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { const o = JSON.parse(line); if (o.verdict === 'ok') okKeys.add(o.key); else okKeys.delete(o.key); } catch (e) {}
  }
}
if (process.env.IGNORE_OK === '1') okKeys.clear();
pick = pick.filter(j => !okKeys.has(j.key));
console.log('targets', pick.length, 'conc', CONC, 'skip-ok', okKeys.size);

const STYLE = [
  'A hand-painted 2D animation film still, classic Japanese animated feature background art,',
  'visible watercolor paper grain, gouache brushwork, flat cel-shaded characters with thin ink outlines,',
  'warm golden-hour light, storybook illustration, square 1:1 composition.',
  'Absolutely 2D painting: NOT photoreal, NOT 3D, NOT CGI, no text, no letters, no signs, no watermark, no border, no UI.',
].join(' ');

const SCENE_SYS = `You are a strict art director for a vocabulary flashcard deck (Ghibli-style 2D animation).
Given ONE English word and ONE specific Chinese sense (not the whole word), write ONE concrete scene (English, 30-50 words).
HARD RULES:
1. The scene must be UNIQUELY explained by this sense. A stranger seeing only the picture must guess this meaning, not another sense of the word.
2. Include 2-3 concrete props/objects that pin the meaning down (e.g. for "manage (管理)" -> a manager at a whiteboard with a team of seated employees and a chart).
3. Abstract meanings must be shown through a literal, conventional visual metaphor (e.g. "realize (意识到)" -> a person with a light bulb glowing above their head, eyes wide, hand to mouth).
4. Single centered focal subject, simple background, no crowds.
5. NO text/letters/signs anywhere. Do not name the English word in the scene.
Return ONLY the scene sentence, nothing else.`;

const JUDGE_SYS = `You judge whether a card illustration matches a vocabulary sense.
You are given: word, Chinese sense, and the image. Answer ONLY compact JSON:
{"seen":"one short sentence describing the scene","verdict":"ok|loose|wrong","reason":"short"}
ok = a viewer would clearly read this specific sense; loose = related but ambiguous; wrong = different meaning or generic.`;

async function chatJSON(sys, user, imgB64, model) {
  const content = [{ type: 'text', text: user }];
  if (imgB64) content.push({ type: 'image_url', image_url: { url: 'data:image/png;base64,' + imgB64 } });
  const res = await request(HOST + '/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages: [{ role: 'system', content: sys }, { role: 'user', content }], temperature: 0.4 }),
    timeout: 180000,
  });
  if (res.status !== 200) throw new Error('chat http ' + res.status + ' ' + res.text.slice(0, 120));
  const txt = JSON.parse(res.text).choices[0].message.content.trim();
  const m = txt.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('no json: ' + txt.slice(0, 100));
  return JSON.parse(m[0]);
}

async function genImage(prompt) {
  const res = await request(HOST + '/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: IMG_MODEL, prompt, n: 1, response_format: 'b64_json' }),
    timeout: 300000,
  });
  if (res.status !== 200) throw new Error('img http ' + res.status + ' ' + res.text.slice(0, 120));
  const d = JSON.parse(res.text).data[0];
  const b64 = d.b64_json;
  if (!b64) throw new Error('no b64');
  const buf = Buffer.from(b64, 'base64');
  if (buf[0] !== 0x89) throw new Error('not png');
  if (buf.length < 200000) throw new Error('small ' + buf.length);
  return buf;
}

const log = (o) => fs.appendFileSync(LOG, JSON.stringify(o) + '\n');

async function one(j) {
  const out = path.join(OUT, j.key + '.png');
  let hint = '';
  let best = null;
  let attempt = 0, netFails = 0;
  while (attempt < 2) {
    try {
      attempt++;
      const sceneRes = await request(HOST + '/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: SCENE_MODEL, messages: [{ role: 'system', content: SCENE_SYS }, { role: 'user', content: `word: ${j.word}\nsense: ${j.cn}\npos: ${j.pos}\nhint: ${hint || 'none'}` }], temperature: 0.6 }),
        timeout: 180000,
      });
      if (sceneRes.status !== 200) throw new Error('scene http ' + sceneRes.status);
      let sceneText = JSON.parse(sceneRes.text).choices[0].message.content.trim();
      sceneText = sceneText.replace(/```[a-z]*/gi, ' ').replace(/[{}\[\]\"*#`]/g, ' ').replace(/\s+/g, ' ').trim();
      const sm = sceneText.match(/[^.!?]{25,300}[.!?]/);
      if (sm) sceneText = sm[0].trim();
      if (sceneText.length > 320) sceneText = sceneText.slice(0, 320);
      if (/^(word|sense|pos|definition|example)/i.test(sceneText)) throw new Error('bad scene: ' + sceneText.slice(0, 40));
      const buf = await genImage(STYLE + '\nScene: ' + sceneText);
      const b64 = buf.toString('base64');
      let v;
      try {
        v = await chatJSON(JUDGE_SYS, `word: ${j.word}\nsense: ${j.cn}`, b64, JUDGE_MODEL);
      } catch (e) { v = { verdict: 'loose', seen: 'judge failed', reason: String(e.message).slice(0, 60) }; }
      const rec = { key: j.key, w: j.word, cn: j.cn, r: j.r, attempt, scene: sceneText, verdict: v.verdict, seen: v.seen, reason: v.reason };
      log(rec);
      console.log(j.key, j.word, j.cn, 'a' + attempt, v.verdict, '|', (v.seen || '').slice(0, 50));
      if (!best || rank(v.verdict) > rank(best.verdict)) best = { buf, verdict: v.verdict };
      if (v.verdict === 'ok') break;
      hint = `previous attempt was judged ${v.verdict}: ${v.reason || ''} (${v.seen || ''}). Make the meaning unmistakable.`;
    } catch (e) {
      const msg = String(e.message);
      const net = /TLS|socket|ECONN|ETIMEDOUT|timeout|EAI_AGAIN|502|503|504/i.test(msg);
      console.log(j.key, 'ERR', msg.slice(0, 90));
      if (net) {
        netFails++;
        if (netFails > 8) { attempt = 2; }
        await new Promise(r => setTimeout(r, 2500 + netFails * 2000 + Math.random() * 3000));
      } else {
        await new Promise(r => setTimeout(r, 1200));
      }
    }
  }
  // 只有判定为 ok 才落盘，避免用 loose/wrong 的图覆盖已有画面
  if (best && best.verdict === 'ok') fs.writeFileSync(out, best.buf);
  return best && best.verdict;
}
const rank = (v) => (v === 'ok' ? 3 : v === 'loose' ? 2 : 1);

(async () => {
  let i = 0, ok = 0, done = 0;
  const queue = pick.slice();
  const workers = Array.from({ length: CONC }, async () => {
    for (;;) {
      const j = queue.shift();
      if (!j) return;
      const v = await one(j);
      done++; if (v === 'ok') ok++;
      if (done % 10 === 0) console.log('--- progress', done + '/' + pick.length, 'ok', ok);
    }
  });
  await Promise.all(workers);
  console.log('DONE', done, 'ok', ok);
})();
