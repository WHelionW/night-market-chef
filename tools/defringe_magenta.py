#!/usr/bin/env python3
"""去掉去背殘留的紫紅色描邊（2026-12-16，v7.0 RC 項目 6「菜盤底紫邊」）。
只處理離透明區 BAND 像素以內、而且偏紫紅（R、B 都明顯高於 G）的邊緣像素：把顏色換成最近的正常內部顏色，透明度不變。
內部的顏色（例如辣椒、龍蝦的紅）不受影響。用法：python3 tools/defringe_magenta.py www/assets/plate.webp [...]"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
import os
BAND = int(os.environ.get('BAND', 4))  # 較厚的紫色陰影可加大，例如 BAND=14
for p in sys.argv[1:]:
    im = Image.open(p).convert('RGBA'); a = np.array(im).astype(np.int32)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    solid = al > 200
    near = (al > 0) & (nd.distance_transform_edt(solid) <= BAND) if solid.any() else (al > 0)
    near |= (al > 0) & ~solid
    import os
    if os.environ.get('PINK'):  # 暖色菜（炒飯等）的粉紅描邊：R 高、B 只比 G 略高
        mag = (r - g > 12) & (b - g > 6)
    else:
        mag = (r - g > 12) & (b - g > 12) & (b > r * 0.55)
    bad = near & mag
    good = (al > 0) & ~bad
    if not bad.any() or not good.any():
        print(p, 'skip', int(bad.sum())); continue
    _, (iy, ix) = nd.distance_transform_edt(~good, return_indices=True)
    out = a.copy()
    for c in range(3): out[..., c] = np.where(bad, a[..., c][iy, ix], a[..., c])
    Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(p, 'WEBP', quality=92, method=6, exact=True)
    print(p, 'fixed', int(bad.sum()))
