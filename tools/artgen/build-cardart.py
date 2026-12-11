"""鎶?tools/artgen 浜у嚭鐨勫師鍥撅紙cards/art-web2/<id>-<si>.png, 1254虏锛夎浆鎴愬崱闈㈢敤鐨?webp銆?杈撳嚭锛歝ards/art/<key>.webp锛?12px 闀胯竟锛宷80锛夛紝骞舵墦鍗扮粺璁°€?鐢ㄦ硶锛歱ython tools/artgen/build-cardart.py [maxN]
"""
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'cards', 'art-web2')
DST = os.path.join(ROOT, 'cards', 'art')
os.makedirs(DST, exist_ok=True)

limit = int(sys.argv[1]) if len(sys.argv) > 1 else 0
files = [f for f in sorted(os.listdir(SRC)) if f.endswith('.png')]
if limit:
    files = files[:limit]

done = skip = 0
total_bytes = 0
for f in files:
    key = f[:-4]
    out = os.path.join(DST, key + '.webp')
    if False:
        skip += 1
        continue
    try:
        im = Image.open(os.path.join(SRC, f)).convert('RGB')
        im.thumbnail((320, 320), Image.LANCZOS)
        im.save(out, 'WEBP', quality=76, method=6)
        total_bytes += os.path.getsize(out)
        done += 1
    except Exception as e:
        print('ERR', f, e)

print(f'converted {done}, skipped {skip}, total {len(files)}, out MB {total_bytes/1048576:.1f}')
print('art dir now', len(os.listdir(DST)), 'files')


