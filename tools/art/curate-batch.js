/* 人工审定的图标修正（第一批：自然地理包）。键 = 词|义项中文，值 = emoji
   运行后写 tools/senses-override.tsv（word / idx0 / text / emoji / scene） */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');

const FIX = {
  'mantle|地幔': '🧅',
  'mantle|披风': '🧥',
  'sandy|含沙的': '🏖',
  'southwest|西南方的': '↙',
  'remote|疏远的': '🏝',
  'current|潮流': '🌊',
  'shallow|浅薄的': '🪶',
  'situation|形势': '📊',
  'ridge|使隆起': '⛰',
  'hail|冰雹': '🌨',
  'tide|潮汐': '🌊',
};

const audit = fs.readFileSync(path.join(ROOT, 'tools', '_audit.tsv'), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => l.split('\t'));
const rows = [];
const missed = [];
for (const [key, emoji] of Object.entries(FIX)) {
  const [word, text] = key.split('|');
  const hit = audit.find((c) => c[2] === word && c[5] === text);
  if (!hit) { missed.push(key); continue; }
  rows.push([word, Number(hit[3]) - 1, text, emoji, ''].join('\t'));
}
if (missed.length) console.log('MISSED', missed);

const out = path.join(ROOT, 'tools', 'senses-override.tsv');
fs.writeFileSync(out, ['# word\tsenseIndex(0-based)\tsenseText\temoji\tscene', ...rows].join('\n') + '\n', 'utf8');
console.log('wrote', rows.length, 'rows ->', out);
