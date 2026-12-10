// 把网页版游戏与听力音频打进 exe：生成 float-rs/src/assets.rs
// 用法: node tools/embed-assets.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'float-rs', 'src', 'assets.rs');

const include = [];

for (const name of fs.readdirSync(path.join(ROOT, 'cards'))) {
  const full = path.join(ROOT, 'cards', name);
  if (!fs.statSync(full).isFile()) continue;
  if (!/\.(html|css|js|svg)$/.test(name)) continue;
  if (name === 'README.md') continue;
  include.push('/cards/' + name);
}

// 插画不内联进 assets.rs（8000+ 张会让编译爆炸），改用 tools/pack-art.js 的二进制包
const artDir = path.join(ROOT, 'cards', 'art');
if (fs.existsSync(artDir)) {
  // 只有极少量（<= 200 张）时才回退到内联，正常走 art.pack
  const artFiles = fs.readdirSync(artDir).filter((n) => /\.webp$/i.test(n) && fs.statSync(path.join(artDir, n)).isFile());
  if (artFiles.length <= 200) {
    for (const name of artFiles) include.push('/cards/art/' + name);
  }
}

const iconDir = path.join(ROOT, 'cards', 'icons');
if (fs.existsSync(iconDir)) {
  for (const name of fs.readdirSync(iconDir)) {
    const full = path.join(iconDir, name);
    if (!fs.statSync(full).isFile()) continue;
    include.push('/cards/icons/' + name);
  }
}

const audioDir = path.join(ROOT, 'ielts', 'listening', '179_audios');
if (fs.existsSync(audioDir)) {
  for (const name of fs.readdirSync(audioDir)) {
    if (!name.toLowerCase().endsWith('.mp3')) continue;
    include.push('/ielts/listening/179_audios/' + name);
  }
}

include.sort();

const lines = [];
lines.push('// 由 tools/embed-assets.js 生成，不要手改。');
lines.push('// 网页版游戏 + 图标 + 听力音频全部内联，exe 双击即可独立运行。');
lines.push('pub static FILES: &[(&str, &[u8])] = &[');
for (const rel of include) {
  const abs = path.join(ROOT, rel.replace(/^\//, ''));
  lines.push('    ("' + rel.replace(/"/g, '\\"') + '", include_bytes!("' + '../../' + rel.replace(/^\//, '').replace(/"/g, '\\"') + '")),');
}
lines.push('];');
lines.push('');
lines.push('pub fn find(path: &str) -> Option<&\'static [u8]> {');
lines.push('    FILES.iter().find(|(name, _)| *name == path).map(|(_, bytes)| *bytes)');
lines.push('}');
lines.push('');

fs.writeFileSync(OUT, lines.join('\n'), 'utf8');
console.log('wrote', OUT, '| files', include.length, '| bytes', include.reduce((sum, rel) => sum + fs.statSync(path.join(ROOT, rel.replace(/^\//, ''))).size, 0));