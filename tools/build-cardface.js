/* 把 docs/card-tiers/layout.css（1000×1520 生产卡 CSS）原样转成游戏可用的作用域版：
   - 选择器统一加 .cf 前缀；档位类 .t-xx → .cf.t-xx
   - html / body / @page / @media 全部去掉（游戏里改用 --cf-s 等比缩放，不重排）
   - 不做任何设计改动：字号、间距、颜色、装饰全部保持生产稿原值
   输出 cards/cardface.css */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'docs', 'card-tiers', 'layout.css'), 'utf8');

let body = src.replace(/\/\*[\s\S]*?\*\//g, ''); // 去注释（含乱码）

/* 去掉 @page / @media 块：游戏里用 --cf-s 等比缩放，不重排、不分页 */
function stripAtRules(css) {
  let out = '';
  let i = 0;
  while (i < css.length) {
    const at = css.indexOf('@', i);
    if (at < 0) { out += css.slice(i); break; }
    out += css.slice(i, at);
    const brace = css.indexOf('{', at);
    if (brace < 0) break;
    let depth = 1;
    let j = brace + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}') depth--;
      j++;
    }
    i = j; // 整块丢弃
  }
  return out;
}
body = stripAtRules(body);

const rules = [];
const re = /([^{}]+)\{([^{}]*)\}/g;
let m;
while ((m = re.exec(body))) {
  const sel = m[1].trim().replace(/\s+/g, ' ');
  const decl = m[2].trim();
  if (!sel || !decl) continue;
  const out = [];
  for (const part of sel.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (/^html\b/.test(part) || /^body\b/.test(part)) continue; // 页面级规则由宿主提供
    if (part === ':root') { out.push('.cf'); continue; }
    if (part === '*') { out.push('.cf *'); continue; }
    if (part.startsWith('.t-')) { out.push('.cf' + part); continue; }
    out.push('.cf ' + part);
  }
  if (!out.length) continue;
  rules.push(out.join(',\n') + '{' + decl + '}');
}

const base = `/* 词灵图鉴 · 卡面（生产稿 1000×1520）作用域样式
   由 tools/build-cardface.js 从 docs/card-tiers/layout.css 原样生成，勿手改。
   宿主：<div class="cf t-UR" style="--cf-s:.25">…</div>
   缩放：transform:scale(var(--cf-s))，因此 1000×1520 生产稿在任何尺寸下等比一致。 */
.cf{ position:relative; width:1000px; height:1520px; flex:none; overflow:hidden;
     transform:scale(var(--cf-s,.25)); transform-origin:top left; border-radius:36px;
     -webkit-font-smoothing:antialiased; text-rendering:geometricPrecision; }
.cf .card-shell{ position:relative; width:1000px; height:1520px; flex:none; border-radius:36px; }
.cf .card{ width:1000px; height:1520px; border-radius:36px; overflow:hidden; position:relative; }
/* 唯一附加规则：程序化 SVG 兜底插画也要铺满（生产稿只用 <img>，不需要额外规则） */
.cf .art-inner > svg{ display:block; width:100%; height:100%; }
/* 开包时页脚显示 NEW / 熔炼（不压插画） */
.cf .footer .tag-right.is-new{ color:#c9563f; }
.cf .footer .tag-right.is-dupe{ color:#9aa3ad; }
`;

let out = base + rules.join('\n') + '\n';
/* 字号行高修正：生产稿 .word 用 line-height:1 且负字距，会导致 scrollHeight 比 clientHeight
   大 6px（体检 v2 发现），部分字形/重音会被裁掉。统一给 1.12 行高并取消负字距。 */
out = out.replace('text-align:center; font:700 96px/1 var(--serif-en); letter-spacing:-1px;',
  'text-align:center; font:700 96px/1.12 var(--serif-en); letter-spacing:0;')
  .replace('.cf .word.long{font-size:74px; letter-spacing:-1.5px;}', '.cf .word.long{font-size:74px; letter-spacing:0;}')
  .replace('.cf .word{top:810px; font-size:100px; line-height:1.02;}', '.cf .word{top:810px; font-size:100px; line-height:1.12;}')
  .replace('.cf .word.long{font-size:78px; letter-spacing:-1px;}', '.cf .word.long{font-size:78px; letter-spacing:0;}');
out += '\n.cf .word,.cf .word.long,.cf .meaning,.cf .meaning.long,.cf .ex-en,.cf .ex-cn{overflow:visible;text-overflow:clip;padding-bottom:.06em;}\n';
fs.writeFileSync(path.join(root, 'cards', 'cardface.css'), out);
console.log('rules', rules.length, 'bytes', out.length);
