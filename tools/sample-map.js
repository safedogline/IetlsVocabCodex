// tools/sample-map.js - print word / meaning / emoji for random sample or a topic
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(__dirname, 'icons');
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'openmoji.json'), 'utf8'));
function norm(e) { return e.replace(/\uFE0F/g, '').replace(/\u200D/g, '-').replace(/\uFE0E/g, '').trim(); }
const byEmoji = new Map();
for (const m of meta) { if (m.skintone) continue; byEmoji.set(norm(m.emoji), m.hexcode); }
const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.tsv') && f !== 'groups.tsv').sort();
const m1 = new Map(), m2 = new Map();
for (const f of files) {
  const txt = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/^\uFEFF/, '');
  for (const line of txt.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const p = line.split('\t');
    const w = (p[0] || '').trim().toLowerCase(), e = (p[1] || '').trim(), s = (p[2] || '').trim();
    if (!w || !e) continue;
    if (!byEmoji.get(norm(e))) continue;
    m1.set(w, e); if (s) m2.set(w, s);
  }
}
global.window = {};
require(path.join(ROOT, 'cards', 'data.js'));
const CARDS = global.window.CARDS.cards;
const arg = process.argv[2] || 'rand';
let list = CARDS;
if (arg === 'rand') {
  const n = parseInt(process.argv[3] || '60', 10);
  list = CARDS.slice().sort(() => Math.random() - 0.5).slice(0, n);
} else {
  list = CARDS.filter((c) => String(c.t) === arg);
}
for (const c of list) {
  const e = m1.get(c.w.toLowerCase()) || '??';
  const s = m2.get(c.w.toLowerCase()) || '';
  console.log(c.w + '\t' + (c.m || '') + '\t' + e + (s ? ' ' + s : ''));
}
