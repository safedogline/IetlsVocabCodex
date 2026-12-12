// Build cards/examples.js : per-sense example sentences.
//
// Source: tools/examples.tsv   word <TAB> senseIndex <TAB> english <TAB> 涓枃
// Output: window.CARD_EXAMPLES = { "<word>": [[en, cn], ...] }   (index = sense index)
//
// Rules checked here (reject the row, keep the old word-level example):
//   - word must exist in cards/data.js
//   - senseIndex must be < number of senses
//   - english 8..170 chars, must contain the word (or a simple inflection)
//   - 涓枃 non-empty
//
// Usage: node tools/build-examples.js [--check]
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'cards', 'examples.js');
const SRC = path.join(ROOT, 'tools', 'examples.tsv');

global.window = global.window || {};
require(path.join(ROOT, 'cards', 'data.js'));
require(path.join(ROOT, 'cards', 'senses.js'));
require(path.join(ROOT, 'cards', 'senses-by-id.js'));
const CARDS = global.window.CARDS;
const SENSES = global.window.CARD_SENSES;
const SENSES_BY_ID = global.window.CARD_SENSES_BY_ID || {};
const sensesOf = (c) => SENSES_BY_ID[String(c.i)] || SENSES[c.w] || [];

const byWord = new Map();
for (const c of CARDS.cards) byWord.set(String(c.w).toLowerCase(), c);
const senseCount = (w) => {
  const list = SENSES[w] || [];
  if (list.length) return list.length;
  const c = byWord.get(String(w).toLowerCase());
  const ov = c ? SENSES_BY_ID[String(c.i)] : null;
  return (ov && ov.length) || 1;
};

const IRREG = {
  hang: ['hung'], mislead: ['misled'], shrink: ['shrank', 'shrunk'], withdraw: ['withdrew', 'withdrawn'],
  withstand: ['withstood'], bear: ['bore', 'borne'], begin: ['began', 'begun'], bind: ['bound'],
  bite: ['bit', 'bitten'], blow: ['blew', 'blown'], break: ['broke', 'broken'], bring: ['brought'],
  build: ['built'], buy: ['bought'], catch: ['caught'], choose: ['chose', 'chosen'], come: ['came'],
  deal: ['dealt'], dig: ['dug'], draw: ['drew', 'drawn'], drink: ['drank', 'drunk'], drive: ['drove', 'driven'],
  eat: ['ate', 'eaten'], fall: ['fell', 'fallen'], feed: ['fed'], feel: ['felt'], fight: ['fought'],
  find: ['found'], flee: ['fled'], fly: ['flew', 'flown'], forbid: ['forbade', 'forbidden'], forget: ['forgot', 'forgotten'],
  get: ['got', 'gotten'], give: ['gave', 'given'], go: ['went', 'gone'], grow: ['grew', 'grown'],
  hide: ['hid', 'hidden'], hit: ['hit'], hold: ['held'], hurt: ['hurt'], keep: ['kept'], know: ['knew', 'known'],
  lead: ['led'], leave: ['left'], lend: ['lent'], let: ['let'], lie: ['lay', 'lain'], light: ['lit'],
  lose: ['lost'], make: ['made'], mean: ['meant'], meet: ['met'], pay: ['paid'], put: ['put'],
  ride: ['rode', 'ridden'], ring: ['rang', 'rung'], rise: ['rose', 'risen'], run: ['ran'],
  say: ['said'], see: ['saw', 'seen'], seek: ['sought'], sell: ['sold'], send: ['sent'],
  set: ['set'], shake: ['shook', 'shaken'], shine: ['shone'], shoot: ['shot'], show: ['shown'],
  sing: ['sang', 'sung'], sink: ['sank', 'sunk'], sit: ['sat'], sleep: ['slept'], slide: ['slid'],
  speak: ['spoke', 'spoken'], spend: ['spent'], split: ['split'], spread: ['spread'], stand: ['stood'],
  steal: ['stole', 'stolen'], stick: ['stuck'], sting: ['stung'], strike: ['struck'], swear: ['swore', 'sworn'],
  sweep: ['swept'], swim: ['swam', 'swum'], swing: ['swung'], take: ['took', 'taken'], teach: ['taught'],
  tear: ['tore', 'torn'], tell: ['told'], think: ['thought'], throw: ['threw', 'thrown'], understand: ['understood'],
  wake: ['woke', 'woken'], wear: ['wore', 'worn'], win: ['won'], write: ['wrote', 'written'],
};
function hasWord(sentence, word) {
  const w = String(word || '').toLowerCase();
  if (!w) return false;
  const s = sentence.toLowerCase();
  if (s.includes(w)) return true;
  const stem = w.replace(/e$/, '');
  const yStem = /[^aeiou]y$/.test(w) ? w.slice(0, -1) : null;
  const forms = [w + 's', w + 'es', w + 'ed', w + 'd', w + 'ing', w + 'ly', w + 'er', w + 'est',
    stem + 's', stem + 'es', stem + 'ed', stem + 'ing', stem + 'er', stem + 'est'];
  if (yStem) forms.push(yStem + 'ies', yStem + 'ied', yStem + 'ier', yStem + 'iest', yStem + 'ily');
  const irr = IRREG[w] || [];
  return forms.concat(irr).some((f) => f.length > 2 && new RegExp('(^|[^a-z])' + f + '($|[^a-z])').test(s));
}

const rows = [];
const errs = [];
if (fs.existsSync(SRC)) {
  for (const line of fs.readFileSync(SRC, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const parts = line.split('\t');
    const [word, idxRaw, en, cn] = parts;
    const w = String(word || '').trim().toLowerCase();
    const idx = Number(idxRaw);
    const card = byWord.get(w);
    if (!card) { errs.push(['unknown word', w]); continue; }
    if (!Number.isInteger(idx) || idx < 0 || idx >= senseCount(w)) { errs.push(['bad index', w, idxRaw]); continue; }
    const s = String(en || '').trim();
    const c = String(cn || '').trim();
    if (s.length < 8 || s.length > 170) { errs.push(['length', w, idx, s.length]); continue; }
    if (!hasWord(s, w)) { errs.push(['word missing', w, s.slice(0, 40)]); continue; }
    if (!c) { errs.push(['no cn', w, idx]); continue; }
    rows.push({ w, idx, en: s, cn: c });
  }
}

const out = {};
for (const r of rows) {
  if (!out[r.w]) out[r.w] = [];
  out[r.w][r.idx] = [r.en, r.cn];
}
const words = Object.keys(out).length;
const sensesCovered = rows.length;
const multi = rows.length - words;
console.log(JSON.stringify({ rows: rows.length, words, sensesCovered, extraSenses: multi, errors: errs.length, sample: errs.slice(0, 8) }, null, 0));

if (process.argv.includes('--check')) process.exit(0);

const body = '/* per-sense example sentences; generated by tools/build-examples.js */\n' +
  'window.CARD_EXAMPLES = ' + JSON.stringify(out) + ';\n';
fs.writeFileSync(OUT, body, 'utf8');
console.log('wrote', path.relative(ROOT, OUT), (body.length / 1024).toFixed(1) + 'KB');

