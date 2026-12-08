/* 把审计出的 BAD 行（tools/_aud_*.out.jsonl）转成 tools/senses-override.tsv
   用法: node tools/art/apply-audit.js [--dry] */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const auditTsv = path.join(ROOT, 'tools', '_audit.tsv');
const outFile = path.join(ROOT, 'tools', 'senses-override.tsv');

const rows = fs.readFileSync(auditTsv, 'utf8').split(/\r?\n/).filter(Boolean);
const byIndex = new Map();
rows.forEach((line, i) => {
  const c = line.split('\t');
  if (c.length < 7) return;
  byIndex.set(i, { word: c[2], idx0: Number(c[3]) - 1, text: c[5], emoji: c[6] });
});
console.log('audit rows', byIndex.size);

const files = fs.readdirSync(path.join(ROOT, 'tools')).filter((f) => /^_aud_\d+\.out\.jsonl$/.test(f));
const seen = new Map();
let bad = 0;
let noFix = 0;
for (const f of files) {
  const lines = fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8').split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    let rec;
    try { rec = JSON.parse(line); } catch (e) { bad++; continue; }
    const src = byIndex.get(rec.row);
    if (!src) { bad++; continue; }
    const fix = (rec.fix || []).find((x) => typeof x === 'string' && x.trim());
    if (!fix) { noFix++; continue; }
    const key = src.word + '\u0000' + src.idx0;
    if (seen.has(key)) continue;
    seen.set(key, {
      word: src.word,
      idx0: src.idx0,
      text: src.text,
      emoji: fix.trim(),
      scene: '',
    });
  }
}
const list = [...seen.values()];
/* 审计建议里的 ZWJ 组合 emoji（👨‍🏫 等）OpenMoji 黑白线描里没有，换成能画出来的符号 */
const WORD_FIX = {
  hillside: '🏔', overlook: '🔭', southeast: '🧭', northeast: '🧭', sediment: '🪨',
  suburb: '🏘', outskirts: '🌆', remote: '🏝', pollution: '🏭', microbe: '🦠',
};
for (const o of list) if (WORD_FIX[o.word]) o.emoji = WORD_FIX[o.word];
console.log('bad json', bad, 'noFix', noFix, 'overrides', list.length);

if (process.argv.includes('--dry')) {
  console.log(list.slice(0, 8));
  process.exit(0);
}

const header = '# word\tsenseIndex(0-based)\tsenseText\temoji\tscene';
fs.writeFileSync(outFile, [header, ...list.map((o) => [o.word, o.idx0, o.text, o.emoji, o.scene].join('\t'))].join('\n') + '\n', 'utf8');
console.log('wrote', outFile, list.length, 'rows');
