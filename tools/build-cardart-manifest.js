/* 生成 cards/art-manifest.js：插画查找表
   命名�?id>-<n>.webp  = 义项插画（n �?1 开始）�?key "id-n"
         <id>-<word>.webp = 单词级插�?�?key "id"
   用法：node tools/build-cardart-manifest.js */
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'cards', 'art');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.webp')) : [];
const map = {};
let sense = 0;
let word = 0;
for (const f of files) {
  const stem = f.replace(/\.webp$/, '');
  if (stem.startsWith('_')) continue;
  const m = /^(\d+)-(\d+)$/.exec(stem);
  if (m) { map[String(parseInt(m[1], 10)) + '-' + String(parseInt(m[2], 10))] = 'art/' + f; sense += 1; continue; }
  const w = /^(\d+)-/.exec(stem);
  if (w) { map[String(parseInt(w[1], 10))] = 'art/' + f; word += 1; }
}
const out = '/* �?tools/build-cardart-manifest.js 生成，勿手改 */\n' +
  'window.CARD_ART_IMAGES = ' + JSON.stringify(map) + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'cards', 'art-manifest.js'), out);
console.log('sense', sense, 'word', word, 'total', sense + word, 'bytes', out.length);
