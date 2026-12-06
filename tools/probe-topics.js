// Coverage checker for tools/icons/*.tsv
//   node tools/probe-topics.js            -> summary for all 22 topics
//   node tools/probe-topics.js 05         -> list the missing words of topic 05
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'tools', 'icons');

const words = fs
  .readFileSync(path.join(ROOT, 'tools', '_words.tsv'), 'utf8')
  .split(/\r?\n/)
  .filter(Boolean)
  .map((l) => {
    const [t, key, word, mean] = l.split('\t');
    return { t: +t, key, word, mean };
  });

const mapped = new Map(); // word -> emoji
if (fs.existsSync(SRC)) {
  for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.tsv'))) {
    for (const line of fs.readFileSync(path.join(SRC, f), 'utf8').split(/\r?\n/)) {
      if (!line.trim() || line.startsWith('#')) continue;
      const [w, e, s] = line.split('\t');
      if (w) mapped.set(w.trim().toLowerCase(), { e: (e || '').trim(), s: (s || '').trim(), file: f });
    }
  }
}

const arg = process.argv[2];
const topics = [...new Set(words.map((w) => w.t))].sort((a, b) => a - b);
const pad = (n) => String(n).padStart(2, '0');

let totalMiss = 0;
for (const t of topics) {
  const ws = words.filter((w) => w.t === t);
  const miss = ws.filter((w) => !mapped.get(w.word.toLowerCase())?.e);
  totalMiss += miss.length;
  if (!arg) {
    const file = 't' + pad(t) + '.tsv';
    const has = fs.existsSync(path.join(SRC, file));
    console.log(
      `t${pad(t)} ${ws[0].key.padEnd(8)} words ${String(ws.length).padStart(3)} | ${file} ${has ? 'ok  ' : 'MISS'} | unmapped ${String(miss.length).padStart(3)}`
    );
  } else if (+arg === t) {
    console.log(`t${pad(t)} ${ws[0].key} — ${ws.length} words, unmapped ${miss.length}`);
    for (const m of miss) console.log(m.word + '\t' + m.mean);
  }
}
if (!arg) console.log('total unmapped', totalMiss, '/', words.length);

// duplicates across files
const seen = new Map();
for (const [w, v] of mapped) {
  if (!seen.has(w)) seen.set(w, []);
  seen.get(w).push(v.file);
}
const dupes = [...seen].filter(([, f]) => f.length > 1);
if (dupes.length) console.log('duplicate rows:', dupes.length, dupes.slice(0, 5).map(([w, f]) => w + '@' + f.join(',')).join(' '));