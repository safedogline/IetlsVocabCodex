// Search the OpenMoji catalogue by English keyword.
//   node tools/find-icon.js wolf
//   node tools/find-icon.js "sword,cross"        (comma = OR, all terms must match one line? see below)
//   node tools/find-icon.js --zh 剪刀            (search the CLDR Chinese names)
//   node tools/find-icon.js --has 🐺             (verify one emoji is available)
// Prints: emoji <TAB> hexcode <TAB> group/subgroup <TAB> annotation <TAB> tags
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'cache', 'openmoji.json'), 'utf8'));
const norm = (s) => String(s).replace(/\uFE0F/g, '').replace(/\u200D/g, '-').replace(/\s+/g, '').trim();

const rows = [];
for (const m of meta) {
  if (!m.hexcode || m.skintone) continue;
  if (m.group === 'flags' || m.group === 'component') continue;
  rows.push({
    emoji: m.emoji,
    hex: m.hexcode,
    group: (m.group || '') + '/' + (m.subgroups || ''),
    ann: m.annotation || '',
    tags: (m.tags || '') + ' ' + (m.openmoji_tags || ''),
  });
}

const args = process.argv.slice(2);
if (args[0] === '--has') {
  const target = norm(args[1]);
  const hit = rows.find((r) => norm(r.emoji) === target);
  console.log(hit ? 'OK\t' + hit.emoji + '\t' + hit.hex + '\t' + hit.ann : 'MISSING\t' + args[1]);
  process.exit(0);
}

let zh = null;
if (args[0] === '--zh') {
  zh = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'cache', 'cldr-zh.json'), 'utf8'));
  args.shift();
}

const terms = args.join(' ').toLowerCase().split(/[,，]/).map((s) => s.trim()).filter(Boolean);
if (!terms.length) {
  console.error('usage: node tools/find-icon.js <keyword>[,<keyword>...] | --zh <中文> | --has <emoji>');
  process.exit(1);
}

const out = [];
for (const r of rows) {
  const hay = (r.ann + ' ' + r.tags + ' ' + r.group).toLowerCase();
  let zhHit = false;
  if (zh) {
    const names = zh[r.emoji] || zh[r.emoji.replace(/\uFE0F/g, '')];
    const all = names ? (names.default || []).concat(names.tts || []).join(' ') : '';
    zhHit = all.includes(terms[0]);
    if (zhHit) out.push([...Object.values(r), all]);
    continue;
  }
  if (terms.every((t) => hay.includes(t))) out.push(r);
}
const fmt = (r) => {
  if (Array.isArray(r)) {
    const [emoji, hex, group, ann, tags, zhNames] = r;
    return [emoji, hex, group, ann, tags, zhNames || ''].join('\t');
  }
  return [r.emoji, r.hex, r.group, r.ann, r.tags].join('\t');
};
for (const r of out.slice(0, 60)) console.log(fmt(r));
console.log('---', out.length, 'match(es)');