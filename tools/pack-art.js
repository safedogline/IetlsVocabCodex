// 把 cards/art/*.webp 打成二进制包，供 exe 内联（避免 8000 个 base64 字符串撑爆编译）
// 产出：float-rs/assets/art.pack + float-rs/src/art_pack.rs
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'cards', 'art');
const outPack = path.join(root, 'float-rs', 'assets', 'art.pack');
const outRs = path.join(root, 'float-rs', 'src', 'art_pack.rs');

const files = fs
  .readdirSync(srcDir)
  .filter((f) => f.toLowerCase().endsWith('.webp'))
  .sort();

fs.mkdirSync(path.dirname(outPack), { recursive: true });
const parts = [];
const index = [];
let offset = 0;
for (const f of files) {
  const buf = fs.readFileSync(path.join(srcDir, f));
  parts.push(buf);
  index.push(['/cards/art/' + f, offset, buf.length]);
  offset += buf.length;
}
fs.writeFileSync(outPack, Buffer.concat(parts));

const rows = index.map(([p, o, l]) => `    ("${p}", ${o}, ${l}),`).join('\n');
const rs = `// 自动生成：tools/pack-art.js，勿手改。
pub static ART_PACK: &[u8] = include_bytes!("../assets/art.pack");

/// (路径, 偏移, 长度)，按路径升序，可二分查找
static INDEX: &[(&str, usize, usize)] = &[
${rows}
];

pub fn find(path: &str) -> Option<(usize, usize)> {
    match INDEX.binary_search_by(|(name, _, _)| name.cmp(&path)) {
        Ok(i) => {
            let (_, offset, len) = INDEX[i];
            Some((offset, len))
        }
        Err(_) => None,
    }
}
`;
fs.writeFileSync(outRs, rs);

const mb = (offset / 1048576).toFixed(1);
console.log(`art pack: ${files.length} files, ${mb} MB -> ${path.relative(root, outPack)}`);