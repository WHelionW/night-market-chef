# 米白紙張紋理（可無縫平鋪）：低頻斑駁 + 纖維 + 細顆粒
import numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(7); N = 256
def wrapblur(a, r):
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(a.astype(np.float64), r, mode='wrap')
low = wrapblur(rng.normal(0, 1, (N, N)), 18); low /= np.abs(low).max()
mid = wrapblur(rng.normal(0, 1, (N, N)), 3); mid /= np.abs(mid).max()
grain = rng.normal(0, 1, (N, N))
fib = np.zeros((N, N))
for _ in range(260):
    x, y = rng.integers(0, N, 2); L = rng.integers(6, 22); ang = rng.uniform(0, np.pi)
    for t in range(L): fib[int(y + t * np.sin(ang)) % N, int(x + t * np.cos(ang)) % N] += 1
fib = wrapblur(fib, 0.6)
v = 0 + low * 9 + mid * 5 + grain * 4 - fib * 18
base = np.array([241, 235, 221], np.float32)
rgb = np.clip(base[None, None, :] + v[..., None] * np.array([1, 1, 1.15]), 0, 255).astype(np.uint8)
Image.fromarray(rgb).save('/workspace/night-market-chef/www/assets/ui_paper.webp', 'WEBP', quality=86)
