// 审计现有 cards/art/*.webp 与义项的吻合度：输出 tools/artgen/audit.jsonl + audit-bad.txt
// 用法: node tools/artgen/06-audit.js [conc=24] [limit=0]
const fs = require('fs');
const path = require('path');
const { request } = require('../_proxy_http');

const root = path.resolve(__dirname, '..', '..');
const HOST = process.env.IMG_HOST || 'https://media.a6api.net';
const KEY = process.env.A6_API_KEY || readKey();
const VIS_MODEL = process.env.VIS_MODEL || 'qwen3.8-max';
const CONC = Number(process.argv[2] || 24);
const LIMIT = Number(process.argv[3] || 0);
const ART = path.join(root, 'cards/art');
const OUT = path.join(root, 'tools/artgen/audit.jsonl');
const BAD = path.join(root, 'tools/artgen/audit-bad.txt');

function readKey() {
  const y = fs.readFileSync('C:/Users/Administrator/.dsh/.credentials.yaml', 'utf8');
  const m = y.match(/A6_API_KEY:\s*(\S+)/);
  return m ? m[1].replace(/['"]/g, '') : '';
}

const jobs = fs.readFileSync(path.join(root, 'tools/artgen/jobs.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const done = new Map();
if (fs.existsSync(OUT)) {
  for (const line of fs.readFileSync(OUT, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { const o = JSON.parse(line); done.set(o.key, o.verdict); } catch (e) {}
  }
}
let todo = jobs.filter(j => !done.has(j.key)).filter(j => fs.existsSync(path.join(ART, j.key + '.webp')));
if (LIMIT) todo = todo.slice(0, LIMIT);
console.log('todo', todo.length, 'conc', CONC, 'already', done.size);

const JUDGE_SYS = `You judge whether a card illustration matches a vocabulary sense.
Answer ONLY compact JSON: {"seen":"one short sentence","verdict":"ok|loose|wrong","reason":"short"}
ok = a viewer would clearly read this specific Chinese sense; loose = related but ambiguous; wrong = different meaning or generic.`;

async function judge(j) {
  const b64 = fs.readFileSync(path.join(ART, j.key + '.webp')).toString('base64');
  const mime = 'image/webp';
  const res = await request(HOST + '/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: VIS_MODEL, temperature: 0.2,
      messages: [
        { role: 'system', content: JUDGE_SYS },
        { role: 'user', content: [
          { type: 'text', text: `word: ${j.word}\nsense: ${j.cn}` },
          { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + b64 } },
        ] },
      ],
    }),
    timeout: 180000,
  });
  if (res.status !== 200) throw new Error('http ' + res.status);
  const txt = JSON.parse(res.text).choices[0].message.content.trim();
  const m = txt.match(/\{[\s\S]*\}/);
  return JSON.parse(m[0]);
}

(async () => {
  let done2 = 0, ok = 0;
  const q = todo.slice();
  await Promise.all(Array.from({ length: CONC }, async () => {
    for (;;) {
      const j = q.shift();
      if (!j) return;
      for (let i = 0; i < 3; i++) {
        try {
          const v = await judge(j);
          fs.appendFileSync(OUT, JSON.stringify({ key: j.key, w: j.word, cn: j.cn, r: j.r, verdict: v.verdict, seen: v.seen, reason: v.reason }) + '\n');
          if (v.verdict !== 'ok') fs.appendFileSync(BAD, j.key + '\n');
          done2++; if (v.verdict === 'ok') ok++;
          break;
        } catch (e) {
          if (i === 2) { console.log('ERR', j.key, String(e.message).slice(0, 80)); }
          await new Promise(r => setTimeout(r, 1200));
        }
      }
      if (done2 % 50 === 0) console.log('---', done2 + '/' + todo.length, 'ok', ok);
    }
  }));
  console.log('AUDIT DONE', done2, 'ok', ok);
})();
