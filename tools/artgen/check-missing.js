// 对比 jobs.jsonl 与 cards/art-web2，输出缺失 key（可再喂给 03-gen 的 KEYS 重跑）
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const jobs = fs
  .readFileSync(path.join(root, 'tools/artgen/jobs.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l).key);
const have = new Set(
  fs
    .readdirSync(path.join(root, 'cards/art-web2'))
    .filter((f) => f.endsWith('.png'))
    .map((f) => f.slice(0, -4))
);
const missing = jobs.filter((k) => !have.has(k));
fs.writeFileSync(path.join(root, 'tools/artgen/missing.txt'), missing.join(','));
console.log('jobs', jobs.length, 'have', have.size, 'missing', missing.length);
if (missing.length) console.log(missing.slice(0, 20).join(','));
