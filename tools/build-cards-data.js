#!/usr/bin/env node
/**
 * 词灵图鉴 · 数据构建
 * 读取 ielts/ 下的原始词库，生成 cards/data.js
 *
 * 用法: node tools/build-cards-data.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'cards', 'data.js');
const AUDIO_DIR = path.join(ROOT, 'ielts', 'listening', '179_audios');

const TOPICS = [
  { k: '01_自然地理', n: '自然地理', e: 'Nature & Geography', motif: 'mountain', unlock: 1, blurb: '山川湖海、气候与地质，一切关于地球的词。' },
  { k: '02_植物研究', n: '植物研究', e: 'Plant Science', motif: 'leaf', unlock: 5, blurb: '从光合作用到雨林冠层，植物学的核心词。' },
  { k: '03_动物保护', n: '动物保护', e: 'Animal Life', motif: 'animal', unlock: 1, blurb: '物种、栖息地与生态链，写给所有会呼吸的生命。' },
  { k: '04_太空探索', n: '太空探索', e: 'Space', motif: 'space', unlock: 8, blurb: '星系、轨道与深空探测器，望向黑暗的那一端。' },
  { k: '05_学校教育', n: '学校教育', e: 'Education', motif: 'book', unlock: 1, blurb: '课堂、考试与学位，校园生活的全部词汇。' },
  { k: '06_科技发明', n: '科技发明', e: 'Technology', motif: 'tech', unlock: 3, blurb: '发明、工程与机器，人类伸出的工具之手。' },
  { k: '07_文化历史', n: '文化历史', e: 'Culture & History', motif: 'monument', unlock: 4, blurb: '文明、复兴与史诗，时间沉淀下来的词。' },
  { k: '08_语言演化', n: '语言演化', e: 'Language', motif: 'letter', unlock: 6, blurb: '符号、语法与翻译，语言如何长出骨头。' },
  { k: '09_娱乐运动', n: '娱乐运动', e: 'Media & Sport', motif: 'music', unlock: 2, blurb: '比赛、媒体与舞台，消遣也是学问。' },
  { k: '10_物品材料', n: '物品材料', e: 'Objects & Materials', motif: 'vessel', unlock: 5, blurb: '器物、原料与手工艺品，摸得着的历史。' },
  { k: '11_时尚潮流', n: '时尚潮流', e: 'Fashion', motif: 'dress', unlock: 6, blurb: '风格、趋势与剪裁，穿在身上的时代。' },
  { k: '12_饮食健康', n: '饮食健康', e: 'Food & Health', motif: 'food', unlock: 1, blurb: '食材、营养与味觉，最日常也最要紧。' },
  { k: '13_建筑场所', n: '建筑场所', e: 'Architecture', motif: 'building', unlock: 3, blurb: '结构、空间与城市，人类为自己造的壳。' },
  { k: '14_交通旅行', n: '交通旅行', e: 'Travel', motif: 'plane', unlock: 2, blurb: '航线、车马与远方，出发用的词。' },
  { k: '15_国家政府', n: '国家政府', e: 'Nation & State', motif: 'flag', unlock: 7, blurb: '政体、主义与治理，集体如何被组织。' },
  { k: '16_社会经济', n: '社会经济', e: 'Economy', motif: 'coin', unlock: 2, blurb: '市场、贸易与产业，看不见的手。' },
  { k: '17_法律法规', n: '法律法规', e: 'Law', motif: 'law', unlock: 7, blurb: '条文、判例与权利，文明的最低共识。' },
  { k: '18_沙场争锋', n: '沙场争锋', e: 'Conflict', motif: 'sword', unlock: 9, blurb: '战争、谋略与冲突，历史最锋利的部分。' },
  { k: '19_社会角色', n: '社会角色', e: 'People & Roles', motif: 'person', unlock: 4, blurb: '先驱、继承者与普通人，人在社会里的位置。' },
  { k: '20_行为动作', n: '行为动作', e: 'Action', motif: 'figure', unlock: 1, blurb: '行动、姿态与习惯，动词的骨架。' },
  { k: '21_身心健康', n: '身心健康', e: 'Mind & Body', motif: 'heart', unlock: 2, blurb: '情绪、疾病与疗愈，身体里的小宇宙。' },
  { k: '22_时间日期', n: '时间日期', e: 'Time', motif: 'clock', unlock: 3, blurb: '昼夜、年代与期限，一切都在流逝。' },
];

const PALETTES = {
  '01_自然地理': ['#0b3d4a', '#63b8c6', '#e9b44c', '#f4ead6'],
  '02_植物研究': ['#173f2b', '#6fae5a', '#d9a441', '#f2ecd9'],
  '03_动物保护': ['#3a2418', '#c98a4b', '#84a59d', '#f3e9d7'],
  '04_太空探索': ['#14123a', '#4b4a9c', '#e4c15a', '#e9e4f2'],
  '05_学校教育': ['#21324f', '#4f7cac', '#d45d4f', '#f5efe3'],
  '06_科技发明': ['#26343f', '#57a7a3', '#e3a33b', '#ece9e1'],
  '07_文化历史': ['#4a1f1f', '#b45f4d', '#d8b04f', '#f3e8d4'],
  '08_语言演化': ['#1f1d1a', '#5c6b73', '#c9a227', '#f2eee2'],
  '09_娱乐运动': ['#5a1f4a', '#c4577f', '#f0b429', '#f6e9e0'],
  '10_物品材料': ['#6a4a35', '#c9a882', '#7f8c6a', '#f4ecdd'],
  '11_时尚潮流': ['#432a4a', '#a06a95', '#e2b04a', '#f6eee6'],
  '12_饮食健康': ['#6b2a1e', '#d07a3e', '#8aa64a', '#f8efe0'],
  '13_建筑场所': ['#3c3a36', '#8d8b82', '#c2873f', '#f2eee4'],
  '14_交通旅行': ['#1c3b57', '#4f8fa8', '#e2a03f', '#f0ead9'],
  '15_国家政府': ['#511f28', '#a63d40', '#c9a227', '#f4ead6'],
  '16_社会经济': ['#1e3d2f', '#4f8a6a', '#d9a441', '#f3ecda'],
  '17_法律法规': ['#1d2b3a', '#47637a', '#b08d57', '#f1ede2'],
  '18_沙场争锋': ['#3d1717', '#8f3b2b', '#c9a227', '#f0e6d4'],
  '19_社会角色': ['#3a2a22', '#a67c52', '#7f9c8e', '#f4ecdf'],
  '20_行为动作': ['#22262b', '#c96a3b', '#6a8f8f', '#f4efe6'],
  '21_身心健康': ['#163b3b', '#6f9c8c', '#d98c6a', '#f5efe1'],
  '22_时间日期': ['#1a2340', '#8a8f9c', '#b08d3f', '#f2ecdc'],
};

/* ---------- 读取原始数据 ---------- */

function readVocab() {
  const raw = fs.readFileSync(path.join(ROOT, 'ielts/src/pages/vocabulary/vocabulary.js'), 'utf8');
  const json = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
  return JSON.parse(json);
}

function readJSON(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

function readReading538() {
  const raw = fs.readFileSync(path.join(ROOT, 'ielts/reading/reading538words.js'), 'utf8');
  const arr = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1));
  const map = new Map();
  for (const cat of arr) {
    for (const row of cat.words) {
      map.set(String(row[1]).toLowerCase(), {
        cat: cat.title,
        syn: Array.isArray(row[4]) ? row[4] : [],
      });
    }
  }
  return map;
}

/* ---------- 音标 / 音节 ---------- */

const VOWELS = 'aeiouy';

function sylCount(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  let groups = 0;
  let prev = false;
  for (const ch of w) {
    const v = VOWELS.includes(ch);
    if (v && !prev) groups += 1;
    prev = v;
  }
  // 结尾的 e 通常不发音
  if (groups > 1 && w.endsWith('e') && !w.endsWith('le')) groups -= 1;
  return Math.max(1, groups);
}

function syllabify(word) {
  // 简易切分：辅音簇前断开，用于没有现成音节数据的词
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length < 5) return word;
  const parts = [];
  let cur = '';
  let prevV = false;
  for (let i = 0; i < w.length; i += 1) {
    const ch = w[i];
    const v = VOWELS.includes(ch);
    if (v && prevV) {
      parts.push(cur);
      cur = ch;
    } else if (!v && prevV && i + 1 < w.length && VOWELS.includes(w[i + 1]) && cur.length > 2) {
      parts.push(cur);
      cur = ch;
    } else {
      cur += ch;
    }
    prevV = v;
  }
  if (cur) parts.push(cur);
  return parts.length > 1 ? parts.join('·') : word;
}

/* ---------- 难度打分 ---------- */

const SUFFIXES = [
  ['tion', 6], ['sion', 6], ['ical', 7], ['ology', 8], ['ography', 9], ['escence', 9],
  ['bility', 7], ['tality', 7], ['ability', 7], ['ibility', 7], ['isation', 8], ['ization', 8],
  ['ment', 4], ['ness', 4], ['ence', 5], ['ance', 5], ['able', 4], ['ible', 4],
  ['ous', 4], ['ive', 4], ['ity', 5], ['ism', 5], ['ary', 3], ['ory', 3],
  ['ate', 3], ['ise', 4], ['ize', 4], ['fy', 3], ['ic', 2], ['al', 1],
];

function diffScore(word, pos, meaning, coreLevel) {
  const w = word.toLowerCase();
  const len = w.replace(/[^a-z]/g, '').length;
  let s = 0;
  s += Math.min(24, Math.max(0, (len - 3) * 1.5));
  s += Math.min(18, (sylCount(w) - 1) * 4.5);
  for (const [suf, pts] of SUFFIXES) {
    if (w.endsWith(suf)) { s += pts; break; }
  }
  if (/[^a-z\s-]/.test(w) || w.includes(' ')) s += 5;
  if (/\badv\./.test(pos)) s += 2;
  if (coreLevel === 2) s -= 14; // 高频听力词：更常见
  else if (coreLevel === 1) s -= 7; // 阅读核心词
  return Math.max(0, s);
}

/* ---------- 组装 ---------- */

const vocab = readVocab();
const phonetics = readJSON('ielts/phonetics.json');
const syllables = readJSON('ielts/syllables.json');
const listening = readJSON('ielts/listening/listening179.json');
const reading538 = readReading538();
const listenMap = new Map(listening.map((x) => [String(x.word).toLowerCase(), x]));

const topics = [];
const cards = [];
let cardIndex = 0;

for (const meta of TOPICS) {
  const src = vocab[meta.k];
  if (!src) throw new Error('missing topic ' + meta.k);
  const topicId = topics.length;

  const flat = [];
  src.words.forEach((group, gi) => {
    const groupWords = group.map((w) => w.word[0]);
    group.forEach((w) => {
      flat.push({ w, gi, groupWords });
    });
  });

  const scored = flat.map(({ w, gi, groupWords }) => {
    const key = String(w.word[0]).toLowerCase();
    const reading = reading538.get(key);
    const listen = listenMap.get(key);
    const coreLevel = listen ? 2 : (reading ? 1 : 0);
    const d = diffScore(w.word[0], w.pos, w.meaning, coreLevel);
    return { w, gi, groupWords, key, reading, listen, coreLevel, d };
  });

  // 主题内按难度排名 → 稀有度分位
  const order = scored.slice().sort((a, b) => a.d - b.d || a.w.id - b.w.id);
  const n = order.length;
  const urCut = 0; // UR 由全局另行挑选
  const ssrCut = Math.max(1, Math.round(n * 0.05));
  const srCut = ssrCut + Math.max(1, Math.round(n * 0.16));
  const rCut = srCut + Math.round(n * 0.30);

  const rarityOf = new Map();
  order.forEach((item, idx) => {
    const rank = n - idx; // 1 = 最难
    const r = rank <= ssrCut ? 'SSR' : rank <= srCut ? 'SR' : rank <= rCut ? 'R' : 'N';
    rarityOf.set(item.w.id, r);
  });

  for (const item of scored) {
    const { w } = item;
    const id = ++cardIndex;
    const key = item.key;
    const ph = phonetics[key] || {};
    const syl = syllables[key] || syllables[w.word[0]] || syllabify(w.word[0]);
    const audioName = w.word[0] + '.mp3';
    const hasAudio = fs.existsSync(path.join(AUDIO_DIR, audioName))
      || w.word.some((v) => fs.existsSync(path.join(AUDIO_DIR, v + '.mp3')));
    const audioFile = hasAudio
      ? (fs.existsSync(path.join(AUDIO_DIR, audioName)) ? audioName : w.word.find((v) => fs.existsSync(path.join(AUDIO_DIR, v + '.mp3'))) + '.mp3')
      : null;
    const siblings = item.groupWords.filter((x) => x !== w.word[0]);

    cards.push({
      i: id,
      w: w.word[0],
      a: w.word.length > 1 ? w.word.slice(1) : undefined,
      p: w.pos,
      m: w.meaning,
      ex: w.example,
      x: w.extra && w.extra !== '-' ? w.extra : undefined,
      t: topicId,
      g: item.gi,
      gu: siblings.length ? siblings : undefined,
      uk: ph.uk || undefined,
      us: ph.us || undefined,
      sy: syl,
      r: rarityOf.get(w.id),
      d: Math.round(item.d),
      c: item.coreLevel || undefined,
      rd: item.reading ? { cat: item.reading.cat, syn: item.reading.syn.slice(0, 6) } : undefined,
      au: audioFile || undefined,
      // 供插图引擎使用的语义提示
      mo: undefined,
    });
  }
  topics.push({
    k: meta.k,
    n: meta.n,
    e: meta.e,
    motif: meta.motif,
    pal: PALETTES[meta.k],
    unlock: meta.unlock,
    blurb: meta.blurb,
    count: n,
  });
}

// 十二张「词王」：从全库挑出的十二座高峰，只出现在星光包里
const UR_WORDS = [
  'renaissance', 'interstellar', 'picturesque', 'spontaneous',
  'thermodynamic', 'cataclysmic', 'counterfeit', 'egalitarian',
  'disseminate', 'bureaucracy', 'hybridisation', 'meteorology',
];
const urSet = new Set();
for (const c of cards) {
  if (UR_WORDS.includes(c.w.toLowerCase())) {
    c.r = 'UR';
    urSet.add(c.i);
  }
}
if (urSet.size !== UR_WORDS.length) {
  console.warn('UR not fully matched:', UR_WORDS.length - urSet.size);
}

// 派生「插图主题」：按中文释义关键词打标签，供 art.js 选景
const MOTIF_RULES = [
  ['water', /水|海|洋|河|湖|雨|湿|潮|波|浪|流|游泳|洪|湾|岸|潜|漂|蒸汽|雾|冰|雪/],
  ['mountain', /山|岩|峰|谷|岭|地|土|矿|石|高原|火山|峡|坡|洞穴|沙|沙漠/],
  ['leaf', /植物|树|花|叶|草|林|种|根|果|光合|枝|苔|蕨|藻|森林|木/],
  ['animal', /动物|鸟|鱼|虫|兽|猫|狗|鹰|象|鲸|蜂|蚁|蜘蛛|哺乳|爬行|栖|野|繁殖/],
  ['space', /宇宙|星|太空|行星|银河|天文|轨道|卫星|星系|火箭|陨|彗|光年|航天/],
  ['book', /教育|学校|学|课|班|教|师|考|读|写|书|文|大学|学位|知识|课程|图|词|字母|拼/],
  ['tech', /科技|机|电|技术|工程|设备|发明|电脑|网络|软件|数据|算法|机器|引擎|能源|工具/],
  ['building', /建筑|房|楼|塔|桥|城|室|厅|门|馆|宅|墙|柱|窗|都|街道|广场|工事/],
  ['food', /食|吃|饮|餐|饭|菜|茶|酒|味|营养|胃口|饿|厨|烹|糖|盐|肉|奶|谷|豆|油/],
  ['medicine', /医|病|药|疗|症|伤|菌|毒|免疫|身体|细胞|器官|手术|疫|康复|健康/],
  ['heart', /心|情|感|爱|悲|喜|怒|怕|焦虑| sorrow|孤独|快乐|痛苦|恐惧|欲|精神|心理|情绪/],
  ['person', /人|者|员|家|孩|男|女|群|社会|角色|民|众|公民|居民|工|者|志愿者|邻居/],
  ['law', /法|规|律|权|判|罪|警|法院|诉讼|合同|条例|合法|违|证|正义/],
  ['sword', /战|军|兵|武|枪|斗|争|攻|防御|箭|刀|剑|堡垒|战术|暴力|冲突|突袭|敌/],
  ['coin', /钱|经济|商|贸易|市|价|财|银|税|工钱|买|卖|资本|投资|债|利|货币/],
  ['vehicle', /交通|车|船|铁|路|驾|运输|货运|旅行|行李|票|司机|轮|站|机场/],
  ['plane', /航空|飞|机|航天|航线|飞机|喷气|飞行|滑翔/],
  ['ship', /航海|船|帆|港|渡|航行|潜艇|码|洋/],
  ['clock', /时间|日|月|年|钟|晨|夜|古|现代|分钟|小时|秒|期|季节|日历|截止|永/],
  ['music', /音乐|乐|歌|舞|艺术|画|影|戏|演艺|演唱|乐器|剧|媒体|新闻|记/],
  ['sport', /运动|比赛|球|跑|竞技|冠军|训练|锻炼|体育|队|赛/],
  ['dress', /时尚|服装|衣|鞋|饰|美|穿|秀|风格|潮|织|布|帽|珠宝/],
  ['letter', /语言|词|语|言|符号|手势|翻译|书写|字母|句|口音|方言|含义|表达|交流|拼写/],
  ['weather', /天气|气候|风|云|太阳|温|冷|热|雨|雷|干旱|季节|大气/],
  ['fire', /火|燃烧|热|焰|爆|熔/],
  ['map', /地图|国家|地区|地理|边界|领土|省|洲|全球|国际/],
  ['factory', /工厂|生产|制造|工业|机器|车间|加工|装配/],
  ['farm', /农|耕|田|牧|收|作物|灌溉|肥|乡村/],
  ['monument', /文化|文明|历史|文艺复兴|史诗|意识|思想|传统|宗教|纪念|神话|艺术/],
  ['flag', /政府|国家|政治|主义|共和|社会|共产|议会|总统|部长|选举|民主|统治|政策/],
  ['vessel', /物品|材料|器|原料|商品|纪念品|手工艺|陶瓷|玻璃|金属|塑|木|箱|瓶/],
  ['figure', /行为|动作|做|行动|表现|习惯|姿|走|跑|拿|放|移|挥|坐|站|躺/],
  ['brain', /想|记忆|认知|注意|思|意识|理|判断|信念|假定|猜|推断|直觉/],
];

for (const c of cards) {
  const t = topics[c.t];
  let motif = t.motif;
  for (const [key, re] of MOTIF_RULES) {
    if (re.test(c.m)) { motif = key; break; }
  }
  c.mo = motif === t.motif ? undefined : motif;
}

/* ---------- 输出 ---------- */

const payload = {
  v: 1,
  generatedAt: new Date().toISOString(),
  topics,
  cards,
  rarities: {
    N: { label: '常见', short: 'N', color: '#8b8d86', weight: 50 },
    R: { label: '稀有', short: 'R', color: '#3f7bbf', weight: 30 },
    SR: { label: '超稀有', short: 'SR', color: '#c08a3e', weight: 15 },
    SSR: { label: '极稀有', short: 'SSR', color: '#b4508c', weight: 5 },
    UR: { label: '至臻', short: 'UR', color: '#d9b24c', weight: 0.5 },
  },
  stats: {
    total: cards.length,
    byRarity: cards.reduce((acc, c) => { acc[c.r] = (acc[c.r] || 0) + 1; return acc; }, {}),
    byTopic: topics.map((t, i) => ({ id: i, count: t.count })),
  },
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, 'window.CARDS=' + JSON.stringify(payload) + ';\n', 'utf8');
console.log('wrote', OUT, (fs.statSync(OUT).size / 1024 / 1024).toFixed(2) + 'MB');
console.log('cards', payload.stats.total, payload.stats.byRarity);
console.log('UR', cards.filter((c) => c.r === 'UR').map((c) => c.w).join(', '));
console.log('topics', topics.length);