/* 稀有度重排 v2：按用户要求
 *  UR 1% / SSR 5% / SR 10% / R 30% / N 54%
 *  每个卡包分到的各档数量尽量一致（先按包数均分，余数给卡数多的包）
 *  包内按「词义积极向上程度」从高到低依次落档，越正能量越稀有
 */
const fs = require('fs');
const vm = require('vm');

const ROOT = 'C:/AI/100English';
const DATA = ROOT + '/cards/data.js';

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(DATA, 'utf8'), sb);
const db = sb.window.CARDS;

/* ---- 分数 ---- */
const score = new Map();
for (const line of fs.readFileSync(ROOT + '/tools/_positivity_scores.tsv', 'utf8').split(/\r?\n/).filter(Boolean).slice(1)) {
  const f = line.split('\t');
  score.set(Number(f[0]), Number(f[3]));
}
if (score.size !== db.cards.length) throw new Error('score rows ' + score.size + ' != cards ' + db.cards.length);

const TIERS = ['UR', 'SSR', 'SR', 'R', 'N'];
const PCT = { UR: 0.01, SSR: 0.05, SR: 0.10, R: 0.30 };
const n = db.cards.length;
const NT = db.topics.length;

/* ---- 全局各档目标数（最大余数法）---- */
const raw = TIERS.map((t) => ({ t, v: PCT[t] != null ? PCT[t] * n : n * 0.54 }));
const base = raw.map((r) => ({ ...r, f: Math.floor(r.v), rem: r.v - Math.floor(r.v) }));
let assigned = base.reduce((s, r) => s + r.f, 0);
const order = base.slice().sort((a, b) => b.rem - a.rem);
for (let i = 0; assigned < n; i++, assigned++) order[i % order.length].f++;
const target = {};
for (const b of base) target[b.t] = b.f;

/* ---- 每包每档配额：按卡包卡数等比例分摊（同尺寸包数量自然一致），最大余数法 ---- */
const topicSize = db.topics.map((t, i) => db.cards.filter((c) => c.t === i).length);
function apportion(total) {
  const w = topicSize.map((v) => (v / n) * total);
  const f = w.map((v) => Math.floor(v));
  const rem = w.map((v, i) => v - f[i]);
  let left = total - f.reduce((a, b) => a + b, 0);
  const idx = rem.map((v, i) => i).sort((a, b) => rem[b] - rem[a] || topicSize[b] - topicSize[a]);
  for (let k = 0; k < left; k++) f[idx[k]]++;
  return f;
}
const quota = {};
for (const t of TIERS) {
  if (t === 'N') continue;
  quota[t] = apportion(target[t]);
  if (quota[t].reduce((a, b) => a + b, 0) !== target[t]) throw new Error('quota ' + t);
}
/* N 按包内剩余补齐，保证每包 N+其余 = 该包卡数 */
quota.N = new Array(NT).fill(0);
for (let i = 0; i < NT; i++) {
  quota.N[i] = topicSize[i] - quota.UR[i] - quota.SSR[i] - quota.SR[i] - quota.R[i];
  if (quota.N[i] < 0) throw new Error('topic ' + i + ' N negative');
}

/* ---- 包内按分数落档 ---- */
const assignedTier = new Map();
for (let t = 0; t < NT; t++) {
  const list = db.cards.filter((c) => c.t === t).slice()
    .sort((a, b) => (score.get(b.i) - score.get(a.i)) || (a.i - b.i));
  let pos = 0;
  for (const tier of TIERS) {
    const q = quota[tier][t];
    for (let j = 0; j < q; j++) assignedTier.set(list[pos + j].i, tier);
    pos += q;
  }
  if (pos !== list.length) throw new Error('topic ' + t + ' pos ' + pos + ' != ' + list.length);
}

for (const c of db.cards) c.r = assignedTier.get(c.i);

/* ---- 统计 ---- */
const dist = {};
for (const c of db.cards) dist[c.r] = (dist[c.r] || 0) + 1;
const byTopic = db.topics.map((tp, i) => {
  const row = { id: i, name: tp.n, count: topicSize[i] };
  for (const t of TIERS) row[t] = quota[t][i];
  return row;
});

db.rarities = {
  N: { label: '常见', short: 'N', color: '#8b8d86', weight: 54 },
  R: { label: '稀有', short: 'R', color: '#3f7bbf', weight: 30 },
  SR: { label: '超稀有', short: 'SR', color: '#8b6fc9', weight: 10 },
  SSR: { label: '极稀有', short: 'SSR', color: '#c9992e', weight: 5 },
  UR: { label: '至臻', short: 'UR', color: '#c9306e', weight: 1 }
};

db.stats.byRarity = dist;
db.stats.rarityRule = 'UR 1% / SSR 5% / SR 10% / R 30% / N 54%；每个卡包各档数量尽量一致；包内词义越积极向上、正能量越足，稀有度越高';
db.stats.rarityByTopic = byTopic.map((r) => ({ id: r.id, name: r.name, count: r.count, UR: r.UR, SSR: r.SSR, SR: r.SR, R: r.R, N: r.N }));
db.generatedAt = new Date().toISOString();

fs.writeFileSync(DATA, 'window.CARDS=' + JSON.stringify(db) + ';\n', 'utf8');

const pct = (v) => ((v / n) * 100).toFixed(2) + '%';
console.log('total', n, 'packs', NT);
console.log('dist', TIERS.map((t) => t + '=' + dist[t] + '(' + pct(dist[t]) + ')').join('  '));
console.log('\n包名\t卡数\tUR\tSSR\tSR\tR\tN');
for (const r of byTopic) console.log([r.name, r.count, r.UR, r.SSR, r.SR, r.R, r.N].join('\t'));
console.log('\nUR 名单样例（每包分最高的一两词）：');
for (const tp of db.topics) {
  const ur = db.cards.filter((c) => c.t === tp.id && c.r === 'UR').sort((a, b) => score.get(b.i) - score.get(a.i));
  console.log('  ' + tp.n + ': ' + ur.map((c) => c.w).join('、'));
}
