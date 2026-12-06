/* Apply audit round 3 (full re-sweep outputs out-NN.tsv) with validation.
 * Usage: node tools/apply-audit3.js [--dry]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const AUD = path.join(__dirname, 'audit');

const meta = require(path.join(__dirname, 'cache', 'openmoji.json'));
const normEmoji = (s) => String(s).replace(/\uFE0F/g, '').replace(/\u200D/g, '-').replace(/\s+/g, '').trim().toUpperCase();
const e2h = new Map();
const byHex = new Map();
for (const m of meta) {
  if (!m.hexcode || m.skintone || !m.emoji) continue;
  const k = normEmoji(m.emoji);
  if (!e2h.has(k)) e2h.set(k, m.hexcode.toUpperCase());
  byHex.set(m.hexcode.toUpperCase(), m);
}
// emoji present in metadata but with no SVG on unpkg openmoji@16.0.0
const NO_SVG = new Set(['1FA8C', '1FA8E']);

const src = fs.readFileSync(path.join(ROOT, 'cards', 'senses.js'), 'utf8');
const SENSES = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
const knownGloss = new Set();
for (const arr of Object.values(SENSES)) for (const [g] of arr) knownGloss.add(g);

const FIX = {};
const skipped = [];
const files = fs.existsSync(AUD) ? fs.readdirSync(AUD).filter((f) => /^out-\d\d\.tsv$/.test(f)).sort() : [];
for (const f of files) {
  for (const line of fs.readFileSync(path.join(AUD, f), 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const c = line.split('\t');
    if (c.length < 2) continue;
    const g = c[0].trim();
    const e = (c[1] || '').trim();
    if (!knownGloss.has(g)) { skipped.push('?' + g); continue; }
    const hex = e2h.get(normEmoji(e));
    if (!hex) { skipped.push('noemoji:' + g + ':' + e); continue; }
    if (NO_SVG.has(hex)) { skipped.push('nosvg:' + g + ':' + hex); continue; }
    FIX[g] = { e, hex };
  }
}
console.log('files', files.length, 'fixes', Object.keys(FIX).length, 'skipped', skipped.length);
if (skipped.length) console.log('  ' + skipped.slice(0, 12).join(' '));

const SENSES_TSV = path.join(__dirname, 'senses.tsv');
const lines = fs.readFileSync(SENSES_TSV, 'utf8').split(/\r?\n/).filter(Boolean);
const idx = new Map();
lines.forEach((l, i) => { const j = l.indexOf('\t'); if (j > 0) idx.set(l.slice(0, j).trim(), i); });
let upd = 0, add = 0;
for (const [g, v] of Object.entries(FIX)) {
  if (idx.has(g)) { lines[idx.get(g)] = g + '\t' + v.e; upd++; }
  else { idx.set(g, lines.length); lines.push(g + '\t' + v.e); add++; }
}
lines.sort((a, b) => a.slice(0, a.indexOf('\t')).localeCompare(b.slice(0, b.indexOf('\t'))));

global.window = {};
require(path.join(ROOT, 'cards', 'data.js'));
const CARDS = global.window.CARDS;
const normWord = (s) => String(s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
function splitSenses(m) {
  const raw = String(m || '').replace(/\u00a0/g, ' ').trim();
  const keep = [];
  const s = raw.replace(/[（(\[【][^）)\]】]*[）)\]】]/g, (x) => { keep.push(x); return '\u0001' + (keep.length - 1) + '\u0002'; });
  const parts = s.split(/[；;\/，,、]/).map((x) => x.trim()).filter(Boolean)
    .map((p) => p.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[+i]));
  const seen = new Set(); const out = [];
  for (const p of parts) { if (p.length > 28 || seen.has(p)) continue; seen.add(p); out.push(p); }
  return out.length ? out : [raw];
}
const want = new Map();
for (const c of CARDS.cards) {
  const g = splitSenses(c.m)[0];
  if (FIX[g]) want.set(normWord(c.w).toLowerCase(), FIX[g].e);
}
const ICONS = path.join(__dirname, 'icons');
let wrows = 0;
for (const f of fs.readdirSync(ICONS).filter((x) => x.endsWith('.tsv'))) {
  const p = path.join(ICONS, f);
  const raw = fs.readFileSync(p, 'utf8').split(/\r?\n/);
  let t = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i].split('\t');
    if (!c[0]) continue;
    const k = normWord(c[0]).toLowerCase();
    if (!want.has(k)) continue;
    const next = [c[0], want.get(k)].concat(c.slice(2)).join('\t');
    if (next !== raw[i]) { raw[i] = next; wrows++; t = true; }
  }
  if (t && !process.argv.includes('--dry')) fs.writeFileSync(p, raw.join('\n'), 'utf8');
}
if (!process.argv.includes('--dry')) fs.writeFileSync(SENSES_TSV, lines.join('\n') + '\n', 'utf8');
console.log('senses.tsv updated', upd, 'added', add, 'word rows', wrows);