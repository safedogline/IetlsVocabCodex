// Build cards/icons.js : an inline SVG sprite of the OpenMoji black line icons
// actually used by the card art, keyed by hexcode.
//
// Usage:  node tools/build-icons.js            (build from every tools/icons/*.tsv)
//         node tools/build-icons.js --check     (validate only, no download)
//
// Each icon is fetched once from unpkg (openmoji@16.0.0, licence CC BY-SA 4.0),
// normalized to a <symbol> whose strokes/fills use currentColor, and emitted as
// CARD_ICONS = { "1F30D": "<symbol ...>" } plus a mount() that injects the sprite.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const CACHE = path.join(ROOT, 'tools', 'cache', 'openmoji');
const SRC = path.join(ROOT, 'tools', 'icons');
const OUT = path.join(ROOT, 'cards', 'icons.js');

const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'cache', 'openmoji.json'), 'utf8'));
const norm = (s) => String(s).replace(/\uFE0F/g, '').replace(/\u200D/g, '-').replace(/\s+/g, '').trim();
// words keep their inner spaces ("carbon dioxide"), emoji do not
const normWord = (s) => String(s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const hexOf = new Map();
const annotations = new Map();
for (const m of meta) {
  if (!m.hexcode || m.skintone) continue;
  const k = norm(m.emoji);
  if (!hexOf.has(k)) {
    hexOf.set(k, m.hexcode);
    annotations.set(m.hexcode, (m.annotation || '') + ' ' + (m.tags || ''));
  }
}

// ---- collect word -> emoji --------------------------------------------------
function readMaps() {
  if (!fs.existsSync(SRC)) return [];
  const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.tsv') && f !== 'groups.tsv').sort();
  const rows = [];
  for (const f of files) {
    const lines = fs.readFileSync(path.join(SRC, f), 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim() || line.startsWith('#')) continue;
      const [word, emoji, second] = line.split('\t');
      if (!word || !emoji) continue;
      rows.push({ file: f, word: normWord(word), emoji: norm(emoji), second: second ? norm(second) : '' });
    }
  }
  return rows;
}

// ---- expand group-level maps (gNN_MM -> emoji) into their member words -------
function groupRows() {
  if (!fs.existsSync(SRC)) return [];
  const files = fs.readdirSync(SRC).filter((f) => /^g\d\d\.tsv$/.test(f) || f === 'groups.tsv').sort();
  if (!files.length) return [];
  global.window = global.window || {};
  require(path.join(ROOT, 'cards', 'data.js'));
  const C = global.window.CARDS;
  const members = new Map(); // gid -> [word]
  for (const c of C.cards) {
    const gid = 'g' + String(c.t).padStart(2, '0') + '_' + String(c.g).padStart(2, '0');
    if (!members.has(gid)) members.set(gid, []);
    members.get(gid).push(c.w);
  }
  const rows = [];
  const unknown = [];
  for (const f of files) {
    for (const line of fs.readFileSync(path.join(SRC, f), 'utf8').split(/\r?\n/)) {
      if (!line.trim() || line.startsWith('#')) continue;
      const [gid, emoji, second] = line.split('\t');
      if (!gid || !emoji) continue;
      const ws = members.get(gid.trim());
      if (!ws) {
        unknown.push(f + ':' + gid);
        continue;
      }
      for (const w of ws) rows.push({ file: f, word: normWord(w), emoji: norm(emoji), second: second ? norm(second) : '' });
    }
  }
  if (unknown.length) console.log('!! unknown group ids:', unknown.length, unknown.slice(0, 10).join(','));
  return rows;
}

// ---- sense-level maps (tools/senses.tsv: gloss<TAB>emoji) --------------------
function senseRows() {
  const f = path.join(ROOT, 'tools', 'senses.tsv');
  if (!fs.existsSync(f)) return [];
  const rows = [];
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const parts = line.split('\t');
    const emoji = parts[parts.length - 1];
    if (!emoji) continue;
    rows.push({ file: 'senses.tsv', word: parts[0], emoji: norm(emoji) });
  }
  return rows;
}

// ---- per-(word, sense) overrides (tools/senses-override.tsv) -----------------
function overrideRows() {
  const f = path.join(ROOT, 'tools', 'senses-override.tsv');
  if (!fs.existsSync(f)) return [];
  const rows = [];
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const parts = line.split('\t');
    const emoji = parts[3];
    if (!emoji) continue;
    rows.push({ file: 'senses-override.tsv', word: parts[0], emoji: norm(emoji) });
  }
  return rows;
}

function check(rows) {
  const bad = [];
  const used = new Map(); // hex -> emoji
  for (const r of rows) {
    for (const e of [r.emoji, r.second].filter(Boolean)) {
      const hex = hexOf.get(e);
      if (!hex) bad.push([r.file, r.word, e]);
      else used.set(hex, e);
    }
  }
  return { bad, used };
}

function wordMaps(rows) {
  const first = {};
  const second = {};
  for (const r of rows) {
    const w = normWord(r.word).toLowerCase();
    const h1 = hexOf.get(r.emoji);
    if (h1) first[w] = h1;
    const h2 = r.second ? hexOf.get(r.second) : null;
    if (h2) second[w] = h2;
  }
  return { first, second };
}

// ---- svg normalization ------------------------------------------------------
function tidy(svg, hex) {
  let s = String(svg)
    .replace(/<\?xml[^>]*>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  // drop the wrapper <g id="line"> ... </g>
  s = s.replace(/^<g id="line">\s*/, '').replace(/<\/g>\s*$/, '');
  s = s.replace(/fill="#0{3,6}"/g, 'fill="currentColor"').replace(/stroke="#0{3,6}"/g, 'stroke="currentColor"');
  // 不要把小数四舍五入：源码里常见 ".968.968" 这种省略分隔符的紧邻写法，
  // 一旦把 "968.968" 当成一个数字处理就会吃掉一个参数，arc 参数不足 Chrome 直接丢弃整条 path。
  // 只做无损清理（去 XML/注释/外层标签、#000 -> currentColor、压缩空白）。
  s = s.replace(/\s*\/>/g, '/>');
  return '<symbol id="oi-' + hex + '" viewBox="0 0 72 72" fill="currentColor">' + s + '</symbol>';
}

async function fetchIcon(hex) {
  const p = path.join(CACHE, hex + '.svg');
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  const url = 'https://unpkg.com/openmoji@16.0.0/black/svg/' + hex + '.svg';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      if (!txt.includes('<')) throw new Error('empty');
      fs.writeFileSync(p, txt);
      return txt;
    } catch (e) {
      if (attempt === 2) throw new Error(hex + ': ' + e.message);
      await new Promise((res) => setTimeout(res, 400 * (attempt + 1)));
    }
  }
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    })
  );
  return out;
}

(async () => {
  const rows = readMaps();
  if (!rows.length) {
    console.error('no tools/icons/*.tsv found');
    process.exit(1);
  }
  const groups = groupRows();
  const senses = senseRows();
  const overrides = overrideRows();
  const { bad, used } = check(rows.concat(groups).concat(senses).concat(overrides));
  const mapCount = new Map();
  for (const r of rows) mapCount.set(normWord(r.word).toLowerCase(), r);
  let overridden = 0;
  for (const g of groups) if (mapCount.has(normWord(g.word).toLowerCase())) overridden++;
  const finalRows = groups.concat(rows);
  console.log('sense glosses:', senses.length, '| sprite icons:', used.size);
  console.log('mapped words:', finalRows.length, '| from groups:', groups.length, '| per-word rows:', rows.length,
    '| distinct icons:', used.size, '| per-word overriding group:', overridden);
  if (bad.length) {
    console.log('!! unmappable emoji:', bad.length);
    for (const b of bad.slice(0, 40)) console.log('   ' + b.join('\t'));
  }
  if (process.argv.includes('--check')) return;

  fs.mkdirSync(CACHE, { recursive: true });
  const hexes = [...used.keys()].sort();
  let done = 0;
  const svgs = await pool(hexes, 6, async (hex) => {
    const txt = await fetchIcon(hex);
    done++;
    if (done % 50 === 0) process.stderr.write('  fetched ' + done + '/' + hexes.length + '\n');
    return tidy(txt, hex);
  });

  const total = svgs.reduce((a, b) => a + b.length, 0);
  const all = JSON.stringify(svgs.join(''));
  const hexJson = JSON.stringify(hexes);
  const maps = wordMaps(finalRows);
  const mapJson = JSON.stringify(maps.first);
  const secJson = JSON.stringify(maps.second);
  const body =
    '/* OpenMoji black line icons (CC BY-SA 4.0, https://openmoji.org) generated by tools/build-icons.js */\n' +
    '(function () {\n' +
    '  window.CARD_ICONS = {\n' +
    '    svg: ' + all + ',\n' +
    '    hexes: ' + hexJson + ',\n' +
    '    words: ' + mapJson + ',\n' +
    '    second: ' + secJson + ',\n' +
    '    count: ' + finalRows.length + ',\n' +
    '    forWord: function (w) { return this.words[String(w || "").toLowerCase()] || null; },\n' +
    '    secondFor: function (w) { return this.second[String(w || "").toLowerCase()] || null; },\n' +
    '    has: function (hex) { return this.hexes.indexOf(hex) >= 0; },\n' +
    '    mount: function () {\n' +
    '      if (document.getElementById("oi-sprite")) return;\n' +
    '      var host = document.createElement("div");\n' +
    '      host.id = "oi-sprite";\n' +
    '      host.setAttribute("aria-hidden", "true");\n' +
    '      host.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";\n' +
    '      var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");\n' +
    '      s.setAttribute("xmlns", "http://www.w3.org/2000/svg");\n' +
    '      s.innerHTML = "<defs>" + window.CARD_ICONS.svg + "</defs>";\n' +
    '      host.appendChild(s);\n' +
    '      document.body.appendChild(host);\n' +
    '    }\n' +
    '  };\n' +
    '  if (document.body) window.CARD_ICONS.mount();\n' +
    '  else document.addEventListener("DOMContentLoaded", window.CARD_ICONS.mount);\n' +
    '})();\n';
  fs.writeFileSync(OUT, body);
  console.log('wrote', path.relative(ROOT, OUT), (body.length / 1024).toFixed(0) + 'KB', '| svg chars', total);
})();