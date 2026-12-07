const fs = require('fs');
global.window = global.window || {};
require('C:/AI/100English/cards/data.js');
require('C:/AI/100English/cards/senses.js');
const meta = JSON.parse(fs.readFileSync('C:/AI/100English/tools/cache/openmoji.json', 'utf8'));
const byHex = new Map();
for (const m of meta) if (m.hexcode && m.emoji && !m.skintone) byHex.set(m.hexcode.toUpperCase(), m);
const CARDS = window.CARDS.cards, S = window.CARD_SENSES;
const lines = [];
for (const c of CARDS) {
  const key = c.w.trim().toLowerCase();
  const senses = S[key] || [[c.m, '']];
  senses.forEach(([gloss, hex], i) => {
    const em = byHex.get(hex);
    lines.push([c.t, c.r, c.w, i + 1, senses.length, gloss, hex, em ? em.emoji : '?', em ? em.annotation : ''].join('\t'));
  });
}
fs.writeFileSync('C:/AI/100English/tools/_audit.tsv', lines.join('\n') + '\n', 'utf8');
const missing = lines.filter((l) => l.split('\t')[7] === '?').length;
console.log('rows ' + lines.length + ' missing ' + missing);
// 每行给一个随机抽样
const sample = [];
for (let i = 0; i < 40; i++) sample.push(lines[Math.floor(Math.random() * lines.length)]);
console.log(sample.join('\n'));
