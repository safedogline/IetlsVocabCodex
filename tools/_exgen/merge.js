// Merge generated per-sense example parts into tools/examples.tsv and validate.
// Usage: node tools/_exgen/merge.js [--write]
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
global.window = {};
require(path.join(ROOT, 'cards/data.js'));
require(path.join(ROOT, 'cards/senses.js'));
require(path.join(ROOT, 'cards/examples.js'));
const CARDS = window.CARDS, SENSES = window.CARD_SENSES, EXS = window.CARD_EXAMPLES;

const byWord = new Map();
for (const c of CARDS.cards) byWord.set(String(c.w).toLowerCase(), c);
const senseCount = (w) => (SENSES[w] || []).length || 1;

function hasWord(sentence, word) {
  const w = String(word || '').toLowerCase();
  if (!w) return false;
  const s = sentence.toLowerCase();
  if (s.includes(w)) return true;
  const stem = w.replace(/e$/, '');
  const yStem = /[^aeiou]y$/.test(w) ? w.slice(0, -1) : null;
  const forms = [w + 's', w + 'es', w + 'ed', w + 'd', w + 'ing', w + 'ly', w + 'er', w + 'est',
    stem + 's', stem + 'es', stem + 'ed', stem + 'ing', stem + 'er', stem + 'est'];
  if (yStem) forms.push(yStem + 'ies', yStem + 'ied', yStem + 'ier', yStem + 'iest');
  return forms.some((f) => f.length > 3 && s.includes(f));
}

const OUTDIR = path.join(__dirname, 'out');
const files = fs.existsSync(OUTDIR) ? fs.readdirSync(OUTDIR).filter((f) => /^part-\d+\.tsv$/.test(f)).sort() : [];

const errs = [];
const got = new Map(); // key word|idx -> {en,cn}
let lines = 0, bad = 0;
for (const f of files) {
  const text = fs.readFileSync(path.join(OUTDIR, f), 'utf8');
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    lines++;
    const parts = raw.split('\t');
    if (parts.length !== 4) { bad++; errs.push([f, 'fields=' + parts.length, raw.slice(0, 80)]); continue; }
    const w = parts[0].trim().toLowerCase(), idx = Number(parts[1]), en = parts[2].trim(), cn = parts[3].trim();
    if (!byWord.has(w)) { bad++; errs.push([f, 'unknown word', w]); continue; }
    if (!Number.isInteger(idx) || idx < 0 || idx >= senseCount(w)) { bad++; errs.push([f, 'bad index', w, parts[1]]); continue; }
    if (en.length < 8 || en.length > 170) { bad++; errs.push([f, 'length', w, en.length]); continue; }
    if (!hasWord(en, w)) { bad++; errs.push([f, 'word missing', w, en.slice(0, 50)]); continue; }
    if (!cn || !/[\u4e00-\u9fa5]/.test(cn)) { bad++; errs.push([f, 'bad cn', w, cn.slice(0, 30)]); continue; }
    const key = w + '|' + idx;
    if (got.has(key)) { if (got.get(key).en !== en) { bad++; errs.push([f, 'conflict', key]); } continue; }
    got.set(key, { en, cn });
  }
}

// coverage
let senses = 0, missing = 0, dupWithin = 0;
const perWord = new Map();
for (const c of CARDS.cards) {
  const w = String(c.w).toLowerCase();
  const n = senseCount(w);
  senses += n;
  const arr = EXS[w] || [];
  const texts = [];
  for (let i = 0; i < n; i++) {
    const own = arr[i] && arr[i][0] ? arr[i][0] : null;
    const g = got.get(w + '|' + i);
    const e = own || (g ? g.en : null);
    if (!e) missing++;
    texts.push(e ? e.trim().toLowerCase() : '');
  }
  const set = new Set(texts.filter(Boolean));
  if (set.size !== texts.filter(Boolean).length) dupWithin += texts.filter(Boolean).length - set.size;
}

const summary = { parts: files.length, lines, accepted: got.size, bad, senses, stillMissing: missing, duplicateSentences: dupWithin };
console.log(JSON.stringify(summary));
if (errs.length) console.log('ERR_SAMPLE', JSON.stringify(errs.slice(0, 15)));

if (process.argv.includes('--write')) {
  const SRC = path.join(ROOT, 'tools/examples.tsv');
  const keep = fs.existsSync(SRC) ? fs.readFileSync(SRC, 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')) : [];
  const keepKeys = new Set(keep.map((l) => { const p = l.split('\t'); return p[0].trim().toLowerCase() + '|' + Number(p[1]); }));
  const add = [];
  for (const [key, v] of got) { if (!keepKeys.has(key)) add.push(key.replace('|', '\t') + '\t' + v.en + '\t' + v.cn); }
  const body = keep.concat(add).sort((a, b) => {
    const A = a.split('\t'), B = b.split('\t');
    return A[0] < B[0] ? -1 : A[0] > B[0] ? 1 : Number(A[1]) - Number(B[1]);
  }).join('\n') + '\n';
  fs.writeFileSync(SRC, body, 'utf8');
  console.log('wrote tools/examples.tsv rows=', body.split('\n').filter(Boolean).length, '(+' + add.length + ')');
}
