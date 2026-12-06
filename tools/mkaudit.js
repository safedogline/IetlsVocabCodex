/* Build audit input chunks: one line per unique gloss.
 * Line: gloss \t sample words \t emoji(hex) \t annotation \t zhname
 * Groups by gloss so one fix applies to every word carrying that sense.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'audit');
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);

const src = fs.readFileSync(path.join(ROOT, 'cards', 'senses.js'), 'utf8');
const SENSES = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
const META = require(path.join(__dirname, 'cache', 'openmoji.json'));
const byHex = new Map();
for (const m of META) byHex.set(m.hexcode, m);
const CLDR = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'cldr-zh.json'), 'utf8'));
const byEmoji = new Map();
for (const m of META) byEmoji.set(String(m.emoji).replace(/\uFE0F/g, '').replace(/\u200D/g, '-'), m.hexcode);
const zh = new Map();
for (const [emo, v] of Object.entries(CLDR)) {
  if (emo === '{' || !v || !v.default) continue;
  const hex = byEmoji.get(String(emo).replace(/\uFE0F/g, '').replace(/\u200D/g, '-'));
  if (!hex) continue;
  if (!zh.has(hex)) zh.set(hex, []);
  zh.get(hex).push(...v.default);
}

const groups = new Map(); // gloss -> {hex: count, words:Set}
for (const [w, arr] of Object.entries(SENSES)) {
  for (const [g, h] of arr) {
    if (!groups.has(g)) groups.set(g, { count: new Map(), words: new Set() });
    const G = groups.get(g);
    G.count.set(h, (G.count.get(h) || 0) + 1);
    if (G.words.size < 3) G.words.add(w);
  }
}

const lines = [];
for (const [gloss, G] of groups) {
  const hex = [...G.count.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const m = byHex.get(hex) || { emoji: '?', annotation: '?' };
  const names = (zh.get(hex) || []).join('、');
  lines.push([gloss, [...G.words].join(','), m.emoji + ' ' + hex, m.annotation, names].join('\t'));
}
lines.sort();
const CHUNK = 250;
let n = 0;
for (let i = 0; i < lines.length; i += CHUNK) {
  n++;
  fs.writeFileSync(path.join(OUT, 'in-' + String(n).padStart(2, '0') + '.txt'), lines.slice(i, i + CHUNK).join('\n'), 'utf8');
}
console.log('glosses', lines.length, 'chunks', n);
