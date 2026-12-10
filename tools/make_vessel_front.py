#!/usr/bin/env python3
"""Split steamer / soup-bowl / claypot art into a back (full vessel) + front lip overlay.

The front overlay starts just below the inner-opening ellipse so it is the outer
body only — not a second copy of the inner wall (that was the soup double-rim).
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'www' / 'assets'
OUT = Path('/opt/cursor/artifacts')
OUT.mkdir(parents=True, exist_ok=True)

# Inner opening (fractions of image). Keep in sync with NM.VESSEL_WELL.
WELLS = {
    'vessel_steamer': {'cx': 0.50, 'cy': 0.340, 'rx': 0.380, 'ry': 0.238, 'food': 'dish_s_crab'},
    'vessel_bowl':    {'cx': 0.50, 'cy': 0.445, 'rx': 0.390, 'ry': 0.275, 'food': 'dish_st_clam_garlic'},
    'vessel_claypot': {'cx': 0.50, 'cy': 0.318, 'rx': 0.342, 'ry': 0.190, 'food': 'dish_st_lamb'},
}


def load(name):
    return np.array(Image.open(ROOT / f'{name}.webp').convert('RGBA'))


def front_mask(a, cx, cy, rx, ry):
    """Pixels below the inner opening's near edge (outer body / front lip)."""
    h, w = a.shape[:2]
    yy, xx = np.ogrid[:h, :w]
    dx = (xx - cx) / max(1.0, rx)
    y_ell = cy + ry * np.sqrt(np.clip(1.0 - dx * dx, 0, 1))
    ycut = np.where(np.abs(dx) <= 1.0, y_ell, cy + ry) + h * 0.010
    opaque = a[:, :, 3] > 24
    return opaque & (yy >= ycut)


def save_webp(arr, path):
    Image.fromarray(arr, 'RGBA').save(path, 'WEBP', quality=90, method=6)
    print('wrote', path, arr.shape)


def composite_preview(back, food_name, well, front, tag):
    food = load(food_name)
    h, w = back.shape[:2]
    cx, cy, rx, ry = well['cx'] * w, well['cy'] * h, well['rx'] * w, well['ry'] * h
    fw, fh = max(1, int(2 * rx)), max(1, int(2 * ry))
    fim = Image.fromarray(food, 'RGBA')
    fim.thumbnail((fw, fh), Image.Resampling.LANCZOS)
    canvas = Image.fromarray(back, 'RGBA')
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    layer.paste(fim, (int(cx - fim.width / 2), int(cy - fim.height / 2)), fim)
    # clip food to well ellipse
    la = np.array(layer)
    yy, xx = np.ogrid[:h, :w]
    nr = ((xx - cx) / max(1, rx)) ** 2 + ((yy - cy) / max(1, ry)) ** 2
    la[:, :, 3] = np.where(nr <= 1.0, la[:, :, 3], 0)
    canvas = Image.alpha_composite(canvas, Image.fromarray(la, 'RGBA'))
    canvas = Image.alpha_composite(canvas, Image.fromarray(front, 'RGBA'))
    canvas.save(OUT / f'vessel_in_{tag}.png')
    print('preview', tag)


def main():
    from scipy.ndimage import gaussian_filter
    for name, cfg in WELLS.items():
        a = load(name)
        h, w = a.shape[:2]
        cx, cy, rx, ry = cfg['cx'] * w, cfg['cy'] * h, cfg['rx'] * w, cfg['ry'] * h
        mask = front_mask(a, cx, cy, rx, ry)
        soft = gaussian_filter(mask.astype(np.float32), 0.8)
        front = a.copy()
        front[:, :, 3] = np.clip(a[:, :, 3] * soft, 0, 255).astype(np.uint8)
        save_webp(front, ROOT / f'{name}_front.webp')
        composite_preview(a, cfg['food'], cfg, front, name.replace('vessel_', ''))
        print(name, 'front opaque', float((front[:, :, 3] > 24).mean()),
              'cut y frac center', round((cy + ry) / h + 0.010, 3))


if __name__ == '__main__':
    main()
