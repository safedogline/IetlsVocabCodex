// tools/collide.js - report icon collision stats from tools/icons/*.tsv
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(__dirname, 'icons');
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'openmoji.json'), 'utf8'));

function norm(e) {
  return e.replace(/\uFE0F/g, '').replace(/\u200D/g, '-').replace(/\uFE0E/g, '').trim();
}
const byEmoji = new Map();
for (const m of meta) {
  if (m.skintone) continue;
  byEmoji.set(norm(m.emoji), m.hexcode);
}
function hexOf(e) {
  const k = norm(e);
  return byEmoji.get(k) || null;
}

// word -> hex, later files override earlier (same as build-icons readMaps order)
const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.tsv') && f !== 'groups.tsv').sort();
const wordHex = new Map();
const wordEmoji = new Map();
let rows = 0;
for (const f of files) {
  const txt = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/^\uFEFF/, '');
  for (const line of txt.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const p = line.split('\t');
    const w = (p[0] || '').trim();
    const e = (p[1] || '').trim();
    if (!w || !e) continue;
    const h = hexOf(e);
    if (!h) { console.log('!! no hex for', w, e); continue; }
    wordHex.set(w.toLowerCase(), h);
    wordEmoji.set(w.toLowerCase(), e);
    rows++;
  }
}
console.log('rows', rows, 'words', wordHex.size);

const byHex = new Map();
for (const [w, h] of wordHex) {
  if (!byHex.has(h)) byHex.set(h, []);
  byHex.get(h).push(w);
}
const list = [...byHex.entries()].map(([h, ws]) => ({ h, ws, n: ws.length })).sort((a, b) => b.n - a.n);
console.log('distinct icons', list.length);
const hist = {};
for (const x of list) hist[x.n] = (hist[x.n] || 0) + 1;
console.log('histogram', JSON.stringify(hist));

// per-topic collision
global.window = {};
require(path.join(ROOT, 'cards', 'data.js'));
const CARDS = global.window.CARDS;
const perTopic = new Map();
for (const c of CARDS.cards) {
  const h = wordHex.get(c.w.toLowerCase());
  if (!h) continue;
  const k = c.t + '|' + h;
  perTopic.set(k, (perTopic.get(k) || 0) + 1);
}
const tmax = {};
for (const [k, v] of perTopic) {
  const t = k.split('|')[0];
  if (!tmax[t] || v > tmax[t].v) tmax[t] = { v, h: k.split('|')[1] };
}
console.log('per-topic max', JSON.stringify(tmax));

const TOP = parseInt(process.argv[2] || '25', 10);
const MIN = parseInt(process.argv[3] || '5', 10);
console.log('--- top collisions ---');
for (const x of list.slice(0, TOP)) {
  console.log(x.h, x.n, wordEmoji.get(x.ws[0]), x.ws.slice(0, 60).join(' '));
}
console.log('--- count of icons used >= ' + MIN + ' ---', list.filter((x) => x.n >= MIN).length);
if (process.argv[4] === 'all') {
  for (const x of list.filter((y) => y.n >= MIN)) {
    console.log(x.h, x.n, x.ws.join(' '));
  }
}
