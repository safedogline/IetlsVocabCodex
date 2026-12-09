/* 把 docs/card-tiers/layout.css（1000×1520 生产卡 CSS）转成游戏可用的作用域版：
   - 所有选择器前缀 .cf，档位类 .t-xx → .cf.t-xx
   - html/body 规则丢弃，改用自己的 .cf 盒子
   - @page / @media(print/max-width) 截掉，改由 --cf-s 缩放
   输出 cards/cardface.css */
const fs = require('fs');
const src = fs.readFileSync('docs/card-tiers/layout.css', 'utf8');

let body = src;
const cut = body.search(/@page/);
if (cut > 0) body = body.slice(0, cut);
body = body.replace(/\/\*[\s\S]*?\*\//g, ''); // 去注释（含乱码）

const rules = [];
const re = /([^{}]+)\{([^{}]*)\}/g;
let m;
while ((m = re.exec(body))) {
  const sel = m[1].trim().replace(/\s+/g, ' ');
  const decl = m[2].trim();
  if (!sel || !decl) continue;
  const parts = sel.split(',').map(s => s.trim()).filter(Boolean);
  const out = [];
  for (const s of parts) {
    if (/^html\b/.test(s)) continue;
    if (/^body\b/.test(s)) continue;
    if (s === ':root') { out.push('.cf'); continue; }
    if (s === '*') { out.push('.cf *'); continue; }
    if (s.startsWith('.t-')) { out.push('.cf' + s); continue; }
    out.push('.cf ' + s);
  }
  if (!out.length) continue;
  rules.push(out.join(',\n') + '{' + decl + '}');
}

const base = `/* 词灵图鉴 · 新卡面（生产卡 1000×1520）作用域样式
   由 tools/build-cardface.js 从 docs/card-tiers/layout.css 生成，勿手改。
   用法：<div class="cf t-UR" style="--cf-s:.25">…；缩放：transform:scale(var(--cf-s)) */
.cf{ position:relative; width:1000px; height:1520px; flex:none; overflow:hidden;
     transform:scale(var(--cf-s,.25)); transform-origin:top left; border-radius:36px;
     -webkit-font-smoothing:antialiased; text-rendering:geometricPrecision; color:#2d2822; }
.cf .card-shell{ position:relative; width:1000px; height:1520px; flex:none; border-radius:36px; }
.cf .card{ width:1000px; height:1520px; border-radius:36px; overflow:hidden; position:relative; }
.cf .art-inner > svg, .cf .art-inner > img{ display:block; width:100%; height:100%; object-fit:contain; }
.cf .art-inner > svg{ height:100%; }
`;

/* 实装修正：写在所有生成规则之后，用来覆盖生产稿 */
const overrides = `
/* ---------------------------------------------------------------------------
   实装修正（服务"缩到 190–250px 仍可读"，覆盖上面同源规则）
   --------------------------------------------------------------------------- */
.cf .footer{ bottom:32px; height:36px; font-size:36px; }
.cf .ipa{ font-size:84px; }
.cf .pos{ font-size:64px; }
.cf .example{ display:flex; flex-direction:column; justify-content:center; }
.cf .ex-en{ -webkit-line-clamp:3; }
.cf .ex-cn{ -webkit-line-clamp:3; }
.cf.t-ur .card-shell{ border-width:7px; }
/* 紧凑档（宽 < 210px，进游戏卡池/小窗）：不塞例句，释义放大填满下半区 */
.cf.cf-compact .example,
.cf.cf-compact .rule.dashed{ display:none; }
.cf.cf-compact .meaning-row{ top:1150px; }
.cf.cf-compact .meaning{ font-size:104px; max-width:900px; }
`;

const out = base + rules.join('\n') + '\n' + overrides;
fs.writeFileSync('cards/cardface.css', out);
console.log('rules', rules.length, 'bytes', out.length);
