/* 输出 sprite 里所有可用 emoji（一行一个，附 hex），给选图标的人看 */
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'cards', 'icons.js'), 'utf8');
const ids = [...src.matchAll(/<symbol id=\\?"oi-([0-9A-Fa-f-]+)\\?"/g)].map((m) => m[1]);
const rows = ids.map((id) => {
  const ch = String.fromCodePoint(...id.split('-').map((h) => parseInt(h, 16)));
  return { ch, hex: id };
});
const out = path.join(__dirname, 'sprite-emoji.tsv');
fs.writeFileSync(out, rows.map((r) => r.ch + '\t' + r.hex).join('\n') + '\n', 'utf8');
const chars = rows.map((r) => r.ch).join('');
fs.writeFileSync(path.join(__dirname, 'sprite-emoji.txt'), chars, 'utf8');
console.log('symbols', rows.length, '->', out);
