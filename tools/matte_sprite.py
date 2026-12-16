#!/usr/bin/env python3
"""Matte a generated sprite on a flat key background (magenta or green) -> transparent webp.
Samples the key colour from the border, soft alpha from colour distance, despills the key hue from
edge pixels, drops stray islands, then fits the subject into a target canvas (same pixel size as the
asset it replaces) keeping the old bbox fill ratio and bottom/centre anchor.
usage: matte_sprite.py src out.webp --like old.webp [--anchor bottom|center] [--fill 0.0-1.0]"""
import sys, argparse, numpy as np
from PIL import Image
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--like', required=True)
ap.add_argument('--anchor', default='center')
ap.add_argument('--fill', type=float, default=0)
ap.add_argument('--lo', type=float, default=38); ap.add_argument('--hi', type=float, default=95)
ap.add_argument('--erode', type=int, default=1)
ap.add_argument('--keepholes', action='store_true')
ap.add_argument('--stretch', action='store_true', help='resize exactly to the old bbox (furniture: keeps footprint/top height)')
a_ = ap.parse_args()

im = np.array(Image.open(a_.src).convert('RGB')).astype(np.float32)
h, w = im.shape[:2]
b = 6
border = np.concatenate([im[:b].reshape(-1, 3), im[-b:].reshape(-1, 3), im[:, :b].reshape(-1, 3), im[:, -b:].reshape(-1, 3)])
key = np.median(border, axis=0)
green = key[1] > key[0] and key[1] > key[2]
d = np.sqrt(((im - key) ** 2).sum(-1))
# hue-based keyness (robust to shading of the key colour)
r, g, bl = im[..., 0], im[..., 1], im[..., 2]
if green:
    keyness = g - np.maximum(r, bl)
    kk = key[1] - max(key[0], key[2])
else:
    keyness = np.minimum(r, bl) - g
    kk = min(key[0], key[2]) - key[1]
kn = np.clip(keyness / max(kk, 1), 0, 1)
alpha = np.clip((d - a_.lo) / (a_.hi - a_.lo), 0, 1)
alpha = np.where(kn > 0.72, 0, alpha)
# background connected to border only (unless keepholes=false -> also enclosed key pockets)
bgmask = alpha < 0.5
lab, n = ndimage.label(bgmask)
edge_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
outside = np.isin(lab, list(edge_labels))
if a_.keepholes:
    alpha = np.where(outside, np.minimum(alpha, alpha), alpha)
# keep largest solid component (+ components > 2% of it)
solid = alpha > 0.5
lab2, n2 = ndimage.label(solid)
if n2 > 1:
    sizes = ndimage.sum(solid, lab2, range(1, n2 + 1)); big = sizes.max()
    keep = np.isin(lab2, [i + 1 for i, s in enumerate(sizes) if s >= 0.02 * big])
    keep = ndimage.binary_dilation(keep, iterations=3)
    alpha = alpha * keep
# despill: remove key tint from semi-transparent / edge pixels
edge = ndimage.distance_transform_edt(alpha > 0.5) < 4
spill = np.clip(keyness - 6, 0, None) * (edge | (alpha < 1))
if green:
    im[..., 1] -= spill * 0.95
else:
    im[..., 0] -= spill * 0.95; im[..., 2] -= spill * 0.95
# erode 1px and feather
al = alpha
if a_.erode:
    al = ndimage.grey_erosion(al, size=(1 + 2 * a_.erode,) * 2) * 0.6 + al * 0.4
    al = np.where(alpha < 0.5, 0, al)
dist = ndimage.distance_transform_edt(al > 0.1)
al = al * np.clip(dist / 1.5, 0, 1)
rgba = np.dstack([np.clip(im, 0, 255), np.clip(al * 255, 0, 255)]).astype(np.uint8)
o = Image.fromarray(rgba, 'RGBA')
bb = o.getbbox(); o = o.crop(bb)
old = Image.open(a_.like).convert('RGBA')
W, H = old.size
ob = old.split()[3].point(lambda v: 255 if v > 20 else 0).getbbox() or (0, 0, W, H)
bw, bh = ob[2] - ob[0], ob[3] - ob[1]
if a_.fill:
    bw, bh = W * a_.fill, H * a_.fill
if a_.stretch:
    o = o.resize((round(bw), round(bh)), Image.LANCZOS)
else:
    s = min(bw / o.width, bh / o.height)
    o = o.resize((max(1, round(o.width * s)), max(1, round(o.height * s))), Image.LANCZOS)
c = Image.new('RGBA', (W, H), (0, 0, 0, 0))
cx = (ob[0] + ob[2]) / 2
if a_.anchor == 'bottom':
    x, y = round(cx - o.width / 2), ob[3] - o.height
else:
    cy = (ob[1] + ob[3]) / 2
    x, y = round(cx - o.width / 2), round(cy - o.height / 2)
c.alpha_composite(o, (max(0, x), max(0, y)))
c.save(a_.out, 'WEBP', quality=92, method=6)
# fringe report: key-coloured pixels left with alpha>0
A = np.array(c).astype(np.float32)
if green:
    kk2 = A[..., 1] - np.maximum(A[..., 0], A[..., 2])
else:
    kk2 = np.minimum(A[..., 0], A[..., 2]) - A[..., 1]
fr = int(((A[..., 3] > 30) & (kk2 > 40)).sum())
print(a_.out, c.size, 'key', key.round().tolist(), 'green' if green else 'magenta', 'fringe_px', fr, 'oldbbox', ob, 'new', (x, y, o.width, o.height))
