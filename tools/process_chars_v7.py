#!/usr/bin/env python3
"""v7.0 客人重畫：把一張「走／坐／吃」三連姿的生圖（洋紅底）切成三張立繪，
去背、去紫邊，再照 normalize_chars.py 的規格放到 300x480 畫布（走姿可見身高 380，腳貼底部）。
用法：python3 tools/process_chars_v7.py <生圖檔> <客人id>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, str(Path(__file__).resolve().parent))
import normalize_chars as N

def key(arr):
    rgb = arr[..., :3].astype(np.int16)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mag = (r > 150) & (b > 120) & (g < 110) & ((r - g) > 70) & ((b - g) > 70)
    out = arr.copy(); out[..., 3] = np.where(mag, 0, 255).astype(np.uint8)
    out = N.punch(out)
    # 邊緣一圈紫：半透明＋換色
    solid = out[..., 3] > 0
    er = nd.binary_erosion(solid, iterations=1)
    edge = solid & ~er
    rr, gg, bb = [out[..., i].astype(np.int16) for i in range(3)]
    pink = edge & (rr - gg > 40) & (bb - gg > 40)
    out[pink, 3] = 0
    return out

def split3(arr):
    a = arr[..., 3] > 0
    lab, n = nd.label(a)
    sizes = nd.sum(a, lab, range(1, n + 1))
    keep = np.zeros_like(a)
    for i, s in enumerate(sizes, 1):
        if s > 400: keep |= lab == i
    col = keep.sum(axis=0)
    w = arr.shape[1]
    # 在 1/3 和 2/3 附近找最空的直線
    cuts = []
    for t in (w / 3, 2 * w / 3):
        lo, hi = int(t - w * 0.12), int(t + w * 0.12)
        cuts.append(lo + int(np.argmin(col[lo:hi])))
    segs = [(0, cuts[0]), (cuts[0], cuts[1]), (cuts[1], w)]
    outs = []
    for x0, x1 in segs:
        part = arr[:, x0:x1].copy()
        part[~keep[:, x0:x1], 3] = 0
        part[part[..., 3] == 0, :3] = 0
        outs.append(part)
    return outs

def main(src, cid):
    arr = np.array(Image.open(src).convert('RGBA'))
    walk, sit, eat = split3(key(arr))
    yr = N.body_yrange(walk[..., 3]); scale = N.BODY_H / (yr[1] - yr[0] + 1)
    tmp = Path('/tmp/pc7'); tmp.mkdir(exist_ok=True)
    items = []
    for pose, part in (('walk', walk), ('sit', sit), ('eat', eat)):
        p = tmp / f'c_{cid}_{pose}.webp'
        items.append((p.name, p, part))
    N.process_group(items, scale, N.ASSETS)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
