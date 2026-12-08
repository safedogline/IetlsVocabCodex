// Build cards/senses.js : one entry per (word, sense) so a word with several
// Chinese meanings becomes several cards, each with its own pictograph.
//
// Sources
//   cards/data.js         word, full Chinese meaning string
//   tools/icons/*.tsv     curated word -> emoji  (primary sense icon)
//   tools/senses.tsv      curated gloss -> emoji (secondary sense icons)
//   tools/cache/openmoji.json  emoji -> hexcode
//
// Output:  window.CARD_SENSES = { "<word>": [["地幔","1F30B"], ...] }
//          index 0 is the primary sense, its icon is the word-level one.
//
// Usage: node tools/build-senses.js [--check]
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'cards', 'senses.js');

const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'cache', 'openmoji.json'), 'utf8'));
const normEmoji = (s) => String(s).replace(/\uFE0F/g, '').replace(/\u200D/g, '-').replace(/\s+/g, '').trim().toUpperCase();
const normWord = (s) => String(s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

const e2h = new Map();
for (const m of meta) {
  if (!m.hexcode || m.skintone || !m.emoji) continue;
  const k = normEmoji(m.emoji);
  if (!e2h.has(k)) e2h.set(k, m.hexcode.toUpperCase());
}

// ---- word -> primary icon ---------------------------------------------------
const ICONS = path.join(ROOT, 'tools', 'icons');
const wordHex = new Map();
for (const f of fs.readdirSync(ICONS).filter((x) => x.endsWith('.tsv')).sort()) {
  for (const line of fs.readFileSync(path.join(ICONS, f), 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [w, e] = line.split('\t');
    if (!w || !e) continue;
    const h = e2h.get(normEmoji(e));
    if (h) wordHex.set(normWord(w).toLowerCase(), h);
  }
}

// ---- gloss -> icon ----------------------------------------------------------
const glossHex = new Map();
const SENSES = path.join(ROOT, 'tools', 'senses.tsv');
let glossTotal = 0, glossBad = 0;
if (fs.existsSync(SENSES)) {
  for (const line of fs.readFileSync(SENSES, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const i = line.indexOf('\t');
    if (i < 0) continue;
    const g = line.slice(0, i).trim(), e = line.slice(i + 1).trim();
    if (!g) continue;
    glossTotal++;
    const h = e2h.get(normEmoji(e));
    if (h) glossHex.set(g, h);
    else glossBad++;
  }
}

// ---- split a meaning string into senses -------------------------------------
// Bracketed spans are protected first, otherwise "（海/湖等大水域的）岸" would be
// torn apart by the comma inside the parentheses.
function splitSenses(m) {
  const raw = String(m || '').replace(/\u00a0/g, ' ').trim();
  const keep = [];
  let s = raw.replace(/[（(\[【][^）)\]】]*[）)\]】]/g, (x) => {
    keep.push(x);
    return '\u0001' + (keep.length - 1) + '\u0002';
  });
  const parts = s.split(/[；;\/，,、]/).map((x) => x.trim()).filter(Boolean)
    .map((p) => p.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[+i]));
  const seen = new Set();
  const out = [];
  // A trailing phonetic transcription ("ˈdez.ət") is not a meaning; drop it.
  const isIpa = (s) => /^[A-Za-zɪʊəæʌɒɛɔŋʃʒθðɜːˈˌ.‿\/\s-]+$/.test(s) && /[ˈˌːɪʊəæʌɒɛɔŋʃʒθðɜ]/.test(s);
  for (const p of parts) {
    if (p.length > 28) continue;
    if (isIpa(p)) continue;
    // "UK / US" are pronunciation labels, not meanings.
    if (/^(UK|US|BrE|AmE|英|美|英式|美式)$/i.test(p)) continue;
    if (seen.has(p)) continue;
    seen.add(p);
    out.push(p);
  }
  return out.length ? out : [raw];
}

// ---- per-(word, sense) overrides --------------------------------------------
// tools/senses-override.tsv : word \t senseIndex \t senseText \t emoji \t scene
const overrideList = []; // [{ word, idx, text, hex }]
const OV = path.join(ROOT, 'tools', 'senses-override.tsv');
let ovBad = 0;
if (fs.existsSync(OV)) {
  for (const line of fs.readFileSync(OV, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [w, idxRaw, text, emoji] = line.split('\t');
    const idx = Number(idxRaw);
    if (!w || !Number.isInteger(idx) || !emoji) { ovBad++; continue; }
    const h = e2h.get(normEmoji(emoji));
    if (!h) { ovBad++; continue; }
    overrideList.push({ word: normWord(w).toLowerCase(), idx, text: String(text || '').trim(), hex: h, emoji });
  }
}
const overrideMap = new Map();
for (const o of overrideList) {
  const k = o.word + '\u0000' + o.idx;
  if (!overrideMap.has(k)) overrideMap.set(k, o);
}

// ---- build ------------------------------------------------------------------
global.window = global.window || {};
require(path.join(ROOT, 'cards', 'data.js'));
const CARDS = global.window.CARDS;

const out = {};
let senseTotal = 0, multiWords = 0, noIcon = 0, noGlossIcon = 0, ovApplied = 0, ovDrift = 0;
for (const c of CARDS.cards) {
  const senses = splitSenses(c.m);
  const key = normWord(c.w).toLowerCase();
  const prim = wordHex.get(key) || '';
  const list = senses.map((g, i) => {
    const ov = overrideMap.get(key + '\u0000' + i);
    let h;
    if (ov) {
      if (ov.text && normWord(ov.text) !== normWord(g)) { ovDrift++; h = ''; }
      else { h = ov.hex; ovApplied++; }
    }
    if (!h) h = i === 0 ? prim : (glossHex.get(g) || '');
    if (!h) { if (i === 0) noIcon++; else noGlossIcon++; }
    return [g, h];
  });
  out[key] = list;
  senseTotal += list.length;
  if (list.length > 1) multiWords++;
}

const stats = {
  words: Object.keys(out).length,
  senses: senseTotal,
  multiWords,
  maxSenses: Math.max(...Object.values(out).map((v) => v.length)),
  noPrimaryIcon: noIcon,
  noSenseIcon: noGlossIcon,
  glossRows: glossTotal,
  glossUnmappable: glossBad,
  overridesApplied: ovApplied,
  overrideDrift: ovDrift,
  overrideUnmappable: ovBad,
};
console.log(JSON.stringify(stats, null, 0));

if (process.argv.includes('--check')) process.exit(0);

const body =
  '/* one card per (word, sense); generated by tools/build-senses.js */\n' +
  'window.CARD_SENSES = ' + JSON.stringify(out) + ';\n';
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, body, 'utf8');
console.log('wrote', path.relative(ROOT, OUT), (body.length / 1024).toFixed(0) + 'KB');
