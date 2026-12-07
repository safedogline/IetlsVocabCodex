// Apply icon-audit fixes.
//
//   node tools/apply-audit.js --dry    统计将改多少、哪些建议 emoji 不在 OpenMoji 里
//   node tools/apply-audit.js         真写入（追加到 tools/icons/zzz-audit.tsv 与 tools/senses.tsv）
//
// 输入：tools/_aud_N.out.jsonl（每行 {row,w,sense,emoji,why,fix:[...]}），
//       row 是该分片内 1 起的行号 → 全局行号 = 分片号 * 1000 + row。
// 规则：义项序号 1（主义项）→ 改词级图标（tools/icons/zzz-audit.tsv，最后加载，覆盖前面）；
//       义项序号 > 1 → 改 gloss 级图标（tools/senses.tsv 末尾追加，后写覆盖前写）。
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'cache', 'openmoji.json'), 'utf8'));
const normEmoji = (s) => String(s).replace(/\uFE0F/g, '').replace(/\u200D/g, '-').replace(/\s+/g, '').trim().toUpperCase();
const e2h = new Map();
for (const m of meta) {
  if (!m.hexcode || m.skintone || !m.emoji) continue;
  const k = normEmoji(m.emoji);
  if (!e2h.has(k)) e2h.set(k, m.hexcode.toUpperCase());
}
const emojiOfHex = new Map();
for (const [k, h] of e2h) if (!emojiOfHex.has(h)) emojiOfHex.set(h, k);

const DRY = process.argv.includes('--dry');
const audit = fs.readFileSync(path.join(ROOT, 'tools', '_audit.tsv'), 'utf8')
  .split(/\r?\n/).filter(Boolean).map((l) => l.split('\t'));

const wordFixes = new Map();   // word(lower) -> emoji
const glossFixes = new Map();  // gloss -> emoji
const missing = [];
const conflicts = [];
let total = 0, words = 0, glosses = 0;

for (let chunk = 0; chunk < 8; chunk++) {
  const f = path.join(ROOT, 'tools', `_aud_${chunk}.out.jsonl`);
  if (!fs.existsSync(f)) { console.log('missing chunk file ' + f); continue; }
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const rec = JSON.parse(line);
    const gi = chunk * 1000 + rec.row - 1;
    const row = audit[gi];
    if (!row) { console.log('bad row ' + gi); continue; }
    const [tid, rar, w, si, st, gloss] = row;
    if (String(w).toLowerCase() !== String(rec.w).toLowerCase()) { console.log('word mismatch at ' + gi + ': ' + w + ' vs ' + rec.w); continue; }
    const pick = (rec.fix || []).find((x) => e2h.has(normEmoji(x)));
    if (!pick) { missing.push({ w, gloss, try: rec.fix }); continue; }
    total++;
    if (Number(si) === 1) {
      wordFixes.set(String(w).toLowerCase(), pick);
      words++;
    } else {
      glossFixes.set(gloss, pick);
      glosses++;
    }
  }
}

console.log('fixes ' + total + ' (word-level ' + words + ', gloss-level ' + glosses + ')');
console.log('no usable emoji ' + missing.length);
if (missing.length) console.log(JSON.stringify(missing.slice(0, 12), null, 1));

if (!DRY) {
  const wf = path.join(ROOT, 'tools', 'icons', 'zzz-audit.tsv');
  const lines = [...wordFixes.entries()].map(([w, e]) => w + '\t' + e);
  const old = fs.existsSync(wf) ? fs.readFileSync(wf, 'utf8').replace(/\r\n/g, '\n') : '';
  const oldLines = new Set(old.split('\n').filter(Boolean).map((l) => l.split('\t')[0]));
  const added = lines.filter((l) => !oldLines.has(l.split('\t')[0]));
  fs.writeFileSync(wf, (old ? old.replace(/\n*$/, '\n') : '') + added.join('\n') + (added.length ? '\n' : ''), 'utf8');
  console.log('wrote ' + path.relative(ROOT, wf) + ' +' + added.length);

  const sf = path.join(ROOT, 'tools', 'senses.tsv');
  const sOld = fs.readFileSync(sf, 'utf8').replace(/\r\n/g, '\n');
  const sLines = [...glossFixes.entries()].map(([g, e]) => g + '\t' + e);
  fs.writeFileSync(sf, sOld.replace(/\n*$/, '\n') + sLines.join('\n') + '\n', 'utf8');
  console.log('appended ' + sLines.length + ' restatements to tools/senses.tsv');
}