// 把 cards/icons/mark-*.png 打包成多尺寸 ICO（Windows Vista+ 支持 PNG 压缩条目）
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const dir = path.join(ROOT, 'cards', 'icons');
const sizes = [16, 24, 32, 48, 64, 128, 256];

const images = sizes.map((size) => {
  const file = path.join(dir, 'mark-' + size + '.png');
  const data = fs.readFileSync(file);
  // 读 IHDR 校验真实尺寸
  const w = data.readUInt32BE(16);
  const h = data.readUInt32BE(20);
  if (w !== size || h !== size) throw new Error(file + ' is ' + w + 'x' + h + ', expected ' + size);
  return { size, data };
});

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);

const entries = Buffer.alloc(16 * images.length);
let offset = 6 + entries.length;
images.forEach((image, index) => {
  const base = index * 16;
  entries.writeUInt8(image.size >= 256 ? 0 : image.size, base);
  entries.writeUInt8(image.size >= 256 ? 0 : image.size, base + 1);
  entries.writeUInt8(0, base + 2);
  entries.writeUInt8(0, base + 3);
  entries.writeUInt16LE(1, base + 4);
  entries.writeUInt16LE(32, base + 6);
  entries.writeUInt32LE(image.data.length, base + 8);
  entries.writeUInt32LE(offset, base + 12);
  offset += image.data.length;
});

const ico = Buffer.concat([header, entries, ...images.map((i) => i.data)]);
const outA = path.join(dir, '词灵图标.ico');
const outB = path.join(ROOT, 'float-rs', 'assets', 'app.ico');
fs.writeFileSync(outA, ico);
fs.writeFileSync(outB, ico);
console.log('wrote', outA, ico.length, 'bytes |', images.map((i) => i.size).join('/'));