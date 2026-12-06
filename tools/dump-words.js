// Dump topic / word / meaning TSV for icon authoring.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'cards', 'data.js'), 'utf8');
const json = src.slice(src.indexOf('{', src.indexOf('window.CARDS=')), src.lastIndexOf('}') + 1);
const D = JSON.parse(json);
const out = [];
for (const c of D.cards) out.push([c.t, D.topics[c.t].k, c.w, c.m].join('\t'));
fs.writeFileSync(path.join(ROOT, 'tools', '_words.tsv'), out.join('\n'), 'utf8');
console.log('cards', D.cards.length, 'topics', D.topics.length);
const per = {};
for (const c of D.cards) per[c.t] = (per[c.t] || 0) + 1;
console.log(JSON.stringify(per));