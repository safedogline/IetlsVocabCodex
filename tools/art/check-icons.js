/* 检查 cards/senses.js 里每个义项的图标 hex 是否都在 icons.js sprite 里；输出缺失清单 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const senseSrc = fs.readFileSync(path.join(ROOT, 'cards', 'senses.js'), 'utf8');
const iconSrc = fs.readFileSync(path.join(ROOT, 'cards', 'icons.js'), 'utf8');

const sprite = new Set([...iconSrc.matchAll(/<symbol id=\\?"oi-([0-9A-Fa-f-]+)\\?"/g)].map((m) => m[1].toUpperCase()));
console.log('sprite symbols', sprite.size);

const body = senseSrc.slice(senseSrc.indexOf('{'));
const re = /"([^"]+)"\s*:\s*\[([\s\S]*?)\]\s*[,}]/g;
let checked = 0;
const missing = [];
for (const m of body.matchAll(/\["((?:[^"\\]|\\.)*)","([0-9A-Fa-f]+)"\]/g)) {
  checked++;
  const hex = m[2].toUpperCase();
  if (!sprite.has(hex)) missing.push({ text: m[1], hex });
}
console.log('senses checked', checked, 'missing sprite', missing.length);
const uniq = new Map();
for (const x of missing) uniq.set(x.hex, (uniq.get(x.hex) || 0) + 1);
console.log('distinct missing hex', uniq.size, [...uniq.entries()].slice(0, 20));
