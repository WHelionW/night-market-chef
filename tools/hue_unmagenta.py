#!/usr/bin/env python3
"""Remove residual magenta-hued pixels (for grey/blue/black art), then trim. usage: in.webp [pad]"""
import sys, numpy as np
from PIL import Image
p = sys.argv[1]; pad = int(sys.argv[2]) if len(sys.argv) > 2 else 0
a = np.array(Image.open(p).convert('RGBA')).astype(np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
t = np.minimum(r - g, b - g + 10)
a[..., 3] *= np.clip(1 - (t - 8) / 22, 0, 1)
grey = (r + g + b) / 3; m = t > 4
for i in range(3): a[..., i] = np.where(m, grey, a[..., i])
o = Image.fromarray(a.clip(0, 255).astype(np.uint8))
al = np.array(o)[:, :, 3]; ys, xs = np.where(al > 24)
o = o.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
c = Image.new('RGBA', (o.width + 2 * pad, o.height + 2 * pad)); c.alpha_composite(o, (pad, pad))
c.save(p, 'WEBP', quality=90, method=6); print(p, c.size)
