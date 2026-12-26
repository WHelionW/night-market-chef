# 結算「客人留言」頭像：沒有表情頭像（c_<id>_h／_w）的客人，從走路圖裁出頭肩 → www/assets/face_<id>.webp
# 頭頂／下巴位置取自 tools/measure_heads.md（相對於可見範圍頂端）。用法：python3 tools/v7/make_faces.py
import re, os, glob
import numpy as np
from PIL import Image
os.chdir(os.path.join(os.path.dirname(__file__), '..', '..'))
md = open('tools/measure_heads.md').read()
M = {m.group(1): (int(m.group(2)), int(m.group(3))) for m in re.finditer(r'^\|(\w+)\|(\d+)\|(\d+)\|', md, re.M)}
EXPR = {'auntie', 'grandpa', 'lady', 'office', 'student', 'taike', 'uncle', 'worker'}
for f in sorted(glob.glob('www/assets/c_*_sit.webp')):
    c = os.path.basename(f)[2:-9]
    if c in EXPR or c not in M: continue
    im = Image.open('www/assets/c_%s_walk.webp' % c).convert('RGBA')
    a = np.array(im)[..., 3]
    vt = int(np.nonzero(a >= 16)[0].min())
    ht, ch = M[c]
    y0, y1 = vt + ht, vt + ch
    cols = np.nonzero((a[y0:y1] >= 16).any(0))[0]
    cx = (cols.min() + cols.max()) / 2
    hh = ch - ht
    side = hh * 1.9
    cy = vt + (ht + ch) / 2 + hh * 0.28
    box = (int(cx - side / 2), int(cy - side / 2), int(cx + side / 2), int(cy + side / 2))
    out = im.crop(box).resize((128, 128), Image.LANCZOS)
    out.save('www/assets/face_%s.webp' % c, 'WEBP', quality=88, method=6)
    print(c, box)
