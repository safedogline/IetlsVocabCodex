// Build an art-review sheet for one topic (or all): one row per (word, sense),
// with the current pictograph, its OpenMoji annotation, and the Baike definition
// of that Chinese sense. Editors (human or agent) then fill tools/art/choices-*.tsv.
//
//   node tools/art-sheet.js 0            # topic index 0 only
//   node tools/art-sheet.js all          # every topic (slow, resumable via cache)
//   node tools/art-sheet.js all --no-fetch   # skip Baike, sheet without definitions
//
// Output: tools/art/sheet-<topicIndex>.tsv
//   cardId \t topicIndex \t word \t senseIndex \t senseText \t curHex \t curEmoji \t curAnnotation \t definition
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { lookup } = require('./baike');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'tools', 'art');
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'cache', 'openmoji.json'), 'utf8'));
const ann = new Map();
for (const m of meta) if (m.hexcode && !m.skintone) ann.set(m.hexcode.toUpperCase(), (m.annotation || '') + ' | ' + (m.tags || ''));
const emojiOf = new Map();
for (const m of meta) if (m.hexcode && !m.skintone) emojiOf.set(m.hexcode.toUpperCase(), m.emoji);

global.window = global.window || {};
require(path.join(ROOT, 'cards', 'data.js'));
require(path.join(ROOT, 'cards', 'senses.js'));
require(path.join(ROOT, 'cards', 'senses-by-id.js'));
const CARDS = global.window.CARDS;
const SENSES = global.window.CARD_SENSES;
const SENSES_BY_ID = global.window.CARD_SENSES_BY_ID || {};
const sensesOf = (c) => SENSES_BY_ID[String(c.i)] || SENSES[c.w] || [];

// gloss -> query key: strip POS tags, parentheticals, 使/把/被, trailing punctuation
function qkey(g) {
  return String(g)
    .replace(/[（(\[【][^）)\]】]*[）)\]】]/g, '')
    .replace(/\b(n|v|adj|adv|vt|vi|prep|conj|pron|num|art)\.\s*/gi, '')
    .replace(/^[使把被]/, '')
    .replace(/^（被）/, '')
    .replace(/[。；;，,、\s]+$/g, '')
    .trim() || String(g).trim();
}

async function run(topicArg, fetchDefs) {
  const wantAll = topicArg === 'all';
  const wantIdx = wantAll ? null : Number(topicArg);
  const groups = new Map();
  for (const c of CARDS.cards) {
    if (!wantAll && c.t !== wantIdx) continue;
    if (!groups.has(c.t)) groups.set(c.t, []);
    groups.get(c.t).push(c);
  }
  fs.mkdirSync(OUT, { recursive: true });
  for (const [t, cards] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
    const rows = [];
    let fetched = 0, miss = 0;
    for (const c of cards) {
      const list = sensesOf(c);
      for (let i = 0; i < list.length; i++) {
        const [sense, hex] = list[i];
        let def = '';
        if (fetchDefs) {
          const rec = await lookup(qkey(sense));
          def = (rec.definition || '').replace(/\t|\r?\n/g, ' ');
          if (def) fetched++; else miss++;
        }
        rows.push([c.i, c.t, c.w, i, sense, hex || '', emojiOf.get(String(hex).toUpperCase()) || '',
          (ann.get(String(hex).toUpperCase()) || '').replace(/\t/g, ' '), def].join('\t'));
      }
    }
    const file = path.join(OUT, 'sheet-' + String(t).padStart(2, '0') + '.tsv');
    const header = '# cardId\ttopicIndex\tword\tsenseIndex\tsenseText\tcurHex\tcurEmoji\tcurAnnotation\tdefinition\n';
    fs.writeFileSync(file, header + rows.join('\n') + '\n', 'utf8');
    console.log(JSON.stringify({ topic: t, name: CARDS.topics[t], rows: rows.length, withDef: fetched, noDef: miss, file: path.relative(ROOT, file) }));
  }
}

const args = process.argv.slice(2);
const topicArg = args[0] || 'all';
const fetchDefs = !args.includes('--no-fetch');
run(topicArg, fetchDefs).catch((e) => { console.error(e); process.exit(1); });
