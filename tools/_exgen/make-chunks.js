// Split every sense that still lacks its own example sentence into small task chunks.
// Output: tools/_exgen/chunks/part-001.tsv  (word, idx, senseText, allSenses, topic)
//         tools/_exgen/manifest.json
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
global.window = {};
require(path.join(ROOT, 'cards/data.js'));
require(path.join(ROOT, 'cards/senses.js'));
require(path.join(ROOT, 'cards/examples.js'));
const CARDS = window.CARDS, SENSES = window.CARD_SENSES, EXS = window.CARD_EXAMPLES;

const CHUNK = Number(process.argv[2] || 55);
const OUTDIR = path.join(__dirname, 'chunks');
fs.rmSync(OUTDIR, { recursive: true, force: true });
fs.mkdirSync(OUTDIR, { recursive: true });

// topic names from data.js packs
const topicName = {};
(CARDS.packs || []).forEach((p) => { topicName[p.id] = p.n || p.name || p.id; });

const tasks = [];
let kept = 0;
for (const c of CARDS.cards) {
  const w = String(c.w).toLowerCase();
  const senses = SENSES[w] || [[c.m, null]];
  const own = EXS[w] || [];
  const all = senses.map((s) => s[0]).join(' / ');
  const t = topicName[c.t] || c.t || '';
  senses.forEach((s, idx) => {
    const e = own[idx];
    if (e && e[0] && e[1]) { kept++; return; } // already has its own sentence
    tasks.push({ w, idx, sense: s[0], all, topic: t });
  });
}

let parts = [];
for (let i = 0; i < tasks.length; i += CHUNK) {
  const slice = tasks.slice(i, i + CHUNK);
  const no = String(parts.length + 1).padStart(3, '0');
  const file = path.join(OUTDIR, 'part-' + no + '.tsv');
  const body = slice.map((t) => [t.w, t.idx, clean(t.sense), clean(t.all), clean(t.topic)].join('\t')).join('\n') + '\n';
  fs.writeFileSync(file, body, 'utf8');
  parts.push({ part: no, file: path.relative(ROOT, file).replace(/\\/g, '/'), rows: slice.length, words: [...new Set(slice.map((s) => s.w))].length });
}
function clean(s) { return String(s == null ? '' : s).replace(/[\t\r\n]+/g, ' ').trim(); }

fs.writeFileSync(path.join(__dirname, 'manifest.json'), JSON.stringify({ total: tasks.length, chunk: CHUNK, kept, parts }, null, 1), 'utf8');
console.log(JSON.stringify({ sensesNeedingSentence: tasks.length, alreadyOwn: kept, chunks: parts.length, avgRows: (tasks.length / parts.length).toFixed(1) }));
