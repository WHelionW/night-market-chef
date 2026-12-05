#!/usr/bin/env python3
"""Key out a (roughly) magenta generated background -> transparent webp, trimmed with pad.
usage: key_magenta.py in.jpg out.webp maxW [pad]"""
import sys, numpy as np
from PIL import Image, ImageFilter
src, out, maxw = sys.argv[1], sys.argv[2], int(sys.argv[3]); pad = int(sys.argv[4]) if len(sys.argv) > 4 else 16
im = Image.open(src).convert('RGB'); a = np.array(im).astype(np.float32)
h, w = a.shape[:2]
corners = np.concatenate([a[:8, :8].reshape(-1, 3), a[:8, -8:].reshape(-1, 3), a[-8:, :8].reshape(-1, 3), a[-8:, -8:].reshape(-1, 3)])
bg = np.median(corners, axis=0)
d = np.sqrt(((a - bg) ** 2).sum(-1))
# magenta-ness: high R & B, low G
mag = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
alpha = np.clip((d - 40) / 70, 0, 1)
alpha = np.where((mag > 150) & (d < 140), np.minimum(alpha, 0.0), alpha)
# despill: pull magenta tint out of semi-edge pixels
sp = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1] - 20, 0, None)
k = (1 - alpha) * 0.9 + 0.1
a[..., 0] -= sp * k * 0.8; a[..., 2] -= sp * k * 0.8
rgba = np.dstack([np.clip(a, 0, 255), alpha * 255]).astype(np.uint8)
o = Image.fromarray(rgba, 'RGBA')
al = o.split()[3].filter(ImageFilter.MinFilter(3)); o.putalpha(al)  # shave 1px fringe
bb = o.getbbox(); o = o.crop(bb)
s = min(1.0, (maxw - 2 * pad) / o.width)
o = o.resize((max(1, round(o.width * s)), max(1, round(o.height * s))), Image.LANCZOS)
c = Image.new('RGBA', (o.width + 2 * pad, o.height + 2 * pad), (0, 0, 0, 0)); c.alpha_composite(o, (pad, pad))
c.save(out, 'WEBP', quality=90, method=6)
print(out, c.size, 'bg', bg.round())
