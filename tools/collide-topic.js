// tools/collide-topic.js - per-topic icon clusters (count >= N)
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(__dirname, 'icons');
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'openmoji.json'), 'utf8'));
function norm(e) { return e.replace(/\uFE0F/g, '').replace(/\u200D/g, '-').replace(/\uFE0E/g, '').trim(); }
const byEmoji = new Map();
for (const m of meta) { if (m.skintone) continue; byEmoji.set(norm(m.emoji), m.hexcode); }
const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.tsv') && f !== 'groups.tsv').sort();
const wordHex = new Map(); const wordEmoji = new Map();
for (const f of files) {
  const txt = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/^\uFEFF/, '');
  for (const line of txt.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const p = line.split('\t');
    const w = (p[0] || '').trim(), e = (p[1] || '').trim();
    if (!w || !e) continue;
    const h = byEmoji.get(norm(e)); if (!h) continue;
    wordHex.set(w.toLowerCase(), h); wordEmoji.set(w.toLowerCase(), e);
  }
}
global.window = {};
require(path.join(ROOT, 'cards', 'data.js'));
const CARDS = global.window.CARDS;
const MIN = parseInt(process.argv[2] || '5', 10);
const ONLY = process.argv[3];
const per = new Map();
for (const c of CARDS.cards) {
  if (ONLY != null && String(c.t) !== ONLY) continue;
  const h = wordHex.get(c.w.toLowerCase()); if (!h) continue;
  const k = c.t + '|' + h;
  if (!per.has(k)) per.set(k, []);
  per.get(k).push(c.w);
}
const rows = [...per.entries()].map(([k, ws]) => { const [t, h] = k.split('|'); return { t: +t, h, ws }; })
  .filter((r) => r.ws.length >= MIN).sort((a, b) => a.t - b.t || b.ws.length - a.ws.length);
for (const r of rows) console.log('t' + r.t, r.h, wordEmoji.get(r.ws[0]), r.ws.length, '|', r.ws.join(' '));
console.log('clusters', rows.length);
