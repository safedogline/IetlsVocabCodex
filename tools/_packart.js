/* 卡包封面：为 22 个主题 + 精选/星光/无尽 生成 GPT 封面图
   用法：node tools/_packart.js [ids...]   （省略 ids = 全部）
   产物：tools/_gen/pack-<id>.png → cards/art/pack-<id>.webp（7:6，560×480） */
const fs = require('fs');
const path = require('path');
const https = require('https');
const { execFileSync } = require('child_process');

const KEY = 'sk-WIMPbU9MHYA4QU7EewomzyQ0QyRkU5S6kDdTXtXia2QdHzLB';
const HOST = process.env.IMG_HOST || 'https://media.a6api.net';
const OUT = 'tools/_gen';
const WEB = 'cards/art';
const PY = process.env.PY || 'python';

const STYLE = 'Cinematic painterly illustration for a collectible card-game pack cover, hand-painted museum plate style, rich saturated color, warm rim light, subtle gold-leaf shimmer highlights, fine canvas texture, high detail, vertical composition, subject fills the frame edge to edge. No text, no letters, no numbers, no logos, no watermark, no borders, no UI elements.';

const PACKS = [
  ['t0', 'A towering mountain range above a turquoise glacial lake, layered misty peaks, cold clear air, birds far away'],
  ['t1', 'A lush botanical study: ferns, broad leaves and moss in a sunlit greenhouse, dew drops, beams of light through the canopy'],
  ['t2', 'Wild animals in warm savanna light — a deer turning its head, a fox, small birds in tall golden grass'],
  ['t3', 'A deep violet nebula with glowing planets and drifting cosmic dust, a small spacecraft silhouette crossing the light'],
  ['t4', 'An old university library: tall bookshelves, warm lamp light, an open book and a brass globe on a wooden desk'],
  ['t5', 'Glowing circuit traces weaving through a precision mechanical device, teal and amber light, macro detail'],
  ['t6', 'Ancient stone monuments and carved reliefs at golden hour, weathered terracotta and gold dust in the air'],
  ['t7', 'A weathered stone tablet covered in abstract engraved marks, an ink brush and parchment beside it, warm candlelight'],
  ['t8', 'A concert stage bathed in magenta and gold light, microphone and drums, motion-blurred energy in the air'],
  ['t9', 'A still life of clay vessels, brass tools, folded linen and raw wood, soft directional light, tactile textures'],
  ['t10', 'Flowing silk and velvet drapery in plum and gold on a dress form, elegant folds catching the light'],
  ['t11', 'A rustic table with fresh market produce: herbs, bread, olive oil, tomatoes, warm morning light'],
  ['t12', 'A grand stone arcade interior with repeating arches and shafts of light falling across the floor'],
  ['t13', 'An antique airplane wing above the sea at sunrise, a folded map and brass compass in the foreground'],
  ['t14', 'A grand parliament hall with marble columns, crimson banners and gold detail, dramatic shafts of light'],
  ['t15', 'Old coins, leather ledgers and brass scales on a market stall, emerald green and gold tones'],
  ['t16', 'A marble courthouse facade at dusk, brass scales of justice in the foreground, deep blue and bronze'],
  ['t17', 'Battle-worn swords and round shields resting in a smoky field at dawn, crimson and gold, embers in the air'],
  ['t18', 'Silhouettes of people in warm backlight — a craftsman, a teacher, a nurse — overlapping forms, golden haze'],
  ['t19', 'A dynamic running figure with motion streaks, ember orange against a slate grey background, energy and speed'],
  ['t20', 'A calm figure meditating by still water at dawn, teal mist and warm skin tones, breathing stillness'],
  ['t21', 'Antique clockwork: brass gears, an hourglass and a pocket watch, midnight blue and brass, dust in the light'],
  ['featured', 'A fan of ornate gilded cards rising from an open velvet box under a spotlight, ribbons and dust motes'],
  ['star', 'A radiant golden starburst with constellations and glowing cosmic dust, prismatic rainbow refraction on the edges'],
  ['endless', 'An endless spiral of light and floating pages turning into stars, copper and cream tones, infinite depth'],
];

function post(url, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const data = Buffer.from(JSON.stringify(body));
    const req = https.request({
      hostname: u.hostname, path: u.pathname + u.search, method: 'POST',
      headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', 'Content-Length': data.length },
      timeout: 300000,
    }, (res) => {
      const cs = [];
      res.on('data', (c) => cs.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(cs).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.write(data); req.end();
  });
}

async function gen(id, scene) {
  const png = path.join(OUT, 'pack-' + id + '.png');
  const webp = path.join(WEB, 'pack-' + id + '.webp');
  if (fs.existsSync(webp)) { console.log('skip', id); return; }
  const prompt = STYLE + '\nScene: ' + scene;
  let buf = null;
  for (let attempt = 1; attempt <= 3 && !buf; attempt += 1) {
    try {
      const r = await post(HOST + '/v1/images/generations', {
        model: 'gpt-image-2', prompt, n: 1, size: '1024x1536', quality: 'high', response_format: 'b64_json',
      });
      if (r.status !== 200) { console.log('HTTP', r.status, id, r.text.slice(0, 160)); continue; }
      const j = JSON.parse(r.text);
      const d = j.data && j.data[0];
      if (d && d.b64_json) buf = Buffer.from(d.b64_json, 'base64');
      else if (d && d.url) {
        buf = await new Promise((res, rej) => {
          https.get(d.url, { timeout: 300000 }, (rs) => { const cs = []; rs.on('data', (c) => cs.push(c)); rs.on('end', () => res(Buffer.concat(cs))); }).on('error', rej);
        });
      }
    } catch (e) { console.log('ERR', id, e.message); }
  }
  if (!buf) { console.log('FAILED', id); return; }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(png, buf);
  /* 裁成 7:6（卡包封面 224×192）再缩到 560×480 */
  const py = `
from PIL import Image
im = Image.open(r"${png}").convert("RGB")
w, h = im.size
target = 7/6
if w/h > target:
    nw = int(h*target); im = im.crop(((w-nw)//2, 0, (w-nw)//2+nw, h))
else:
    nh = int(w/target); im = im.crop((0, (h-nh)//2, w, (h-nh)//2+nh))
im = im.resize((560, 480), Image.LANCZOS)
im.save(r"${webp}", "WEBP", quality=84, method=6)
print("webp", im.size)
`;
  execFileSync(PY, ['-c', py], { stdio: 'inherit' });
  console.log('done', id, buf.length, 'png bytes');
}

(async () => {
  const only = process.argv.slice(2);
  const list = only.length ? PACKS.filter((p) => only.includes(p[0])) : PACKS;
  let i = 0;
  const workers = Array.from({ length: 3 }, async () => {
    while (i < list.length) {
      const [id, scene] = list[i++];
      await gen(id, scene);
    }
  });
  await Promise.all(workers);
  console.log('ALL DONE', list.length);
})();
