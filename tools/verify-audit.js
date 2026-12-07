const fs = require('fs');
const src = fs.readFileSync('cards/senses.js', 'utf8');
const win = {};
new Function('window', src)(win);
const CS = win.CARD_SENSES;
const audit = fs.readFileSync('tools/_audit.tsv', 'utf8')
  .split(/\r?\n/).filter(Boolean).map((l) => l.split('\t'));
const meta = JSON.parse(fs.readFileSync('tools/cache/openmoji.json', 'utf8'));
const norm = (s) => String(s).replace(/\uFE0F/g, '').replace(/\u200D/g, '-').replace(/\s+/g, '').trim().toUpperCase();
const e2h = new Map();
for (const m of meta) {
  if (!m.hexcode || m.skintone || !m.emoji) continue;
  const k = norm(m.emoji);
  if (!e2h.has(k)) e2h.set(k, m.hexcode.toUpperCase());
}
let total = 0, ok = 0, bad = [];
for (let chunk = 0; chunk < 8; chunk++) {
  const f = 'tools/_aud_' + chunk + '.out.jsonl';
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const rec = JSON.parse(line);
    const row = audit[chunk * 1000 + rec.row - 1];
    const [, , w, si, , gloss] = row;
    const list = CS[w] || [];
    const entry = list.filter((x) => x[0] === gloss)[0];
    total++;
    const cand = (rec.fix || []).map((e) => e2h.get(norm(e))).filter(Boolean);
    if (entry && cand.indexOf(entry[1]) >= 0) ok++;
    else bad.push({ w, gloss, si, want: cand, got: entry && entry[1] });
  }
}
console.log('audited ' + total + ' fixed-as-suggested ' + ok + ' mismatch ' + bad.length);
if (bad.length) console.log(JSON.stringify(bad.slice(0, 10)));