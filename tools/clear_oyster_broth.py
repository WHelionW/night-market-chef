#!/usr/bin/env python3
"""Make 鮮蚵湯 liquid a clear pale-gold soup. Does not touch other dishes."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
import make_well_broth as broth

ROOT = Path(__file__).resolve().parents[1] / 'www' / 'assets'
ART = Path('/opt/cursor/artifacts')


def clear_food_liquid():
    p = ROOT / 'dish_st_oyster.webp'
    a = np.array(Image.open(p).convert('RGBA')).astype(np.float32)
    rgb, al = a[:, :, :3], a[:, :, 3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    sat = rgb.max(2) - rgb.min(2)
    opaque = al > 20
    green = (g > r + 6) & (g > b) & (g > 80) & opaque
    # Cream/congee body: bright, not greens, not grey oyster meat.
    oyster = opaque & (~green) & (lum < 168)
    cream = opaque & (~green) & (lum >= 168)
    w = np.clip((lum - 158) / 45.0, 0, 1)
    w = np.where(cream, w, 0.0)
    w = ndimage.gaussian_filter(w, 0.6)
    w = np.where(oyster, w * 0.08, w)
    # Recolor congee-white to pale-gold clear soup; keep coverage so the cream
    # bowl floor does not show through (that reads as milk).
    gold = np.array([226, 184, 112], dtype=np.float32)
    a[:, :, :3] = rgb * (1 - 0.90 * w[..., None]) + gold * (0.90 * w[..., None])
    a[:, :, 3] = al * (1.0 - 0.12 * w)
    dist = ndimage.distance_transform_edt(a[:, :, 3] > 12)
    a[:, :, 3] *= np.clip(dist / 2.2, 0, 1)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').save(p, 'WEBP', quality=90, method=6)
    print('cleared oyster food liquid', p, 'cream weight mean', float(w.mean()))
    return a


def write_oyster_broth():
    arr = broth.make_broth(broth.BROTH['broth_oyster'])
    out = ROOT / 'broth_oyster.webp'
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA').save(out, 'WEBP', quality=90, method=6)
    print('wrote', out, 'opaque%', float((arr[:, :, 3] > 12).mean()))


def preview():
    back = np.array(Image.open(ROOT / 'vessel_bowl.webp').convert('RGBA'))
    br = np.array(Image.open(ROOT / 'broth_oyster.webp').convert('RGBA'))
    food = np.array(Image.open(ROOT / 'dish_st_oyster.webp').convert('RGBA'))
    front = np.array(Image.open(ROOT / 'vessel_bowl_front.webp').convert('RGBA'))
    h, w = back.shape[:2]
    well = broth.WELLS['vessel_bowl']
    cx, cy, rx, ry = well['cx'] * w, well['cy'] * h, well['rx'] * w, well['ry'] * h
    canvas = Image.fromarray(back, 'RGBA')
    canvas = Image.alpha_composite(canvas, Image.fromarray(br, 'RGBA'))
    fim = Image.fromarray(food, 'RGBA')
    fw, fh = int(2 * rx), int(2 * ry)
    sc = max(fw / max(1, fim.width), fh / max(1, fim.height)) * 1.02
    fim = fim.resize((max(1, int(fim.width * sc)), max(1, int(fim.height * sc))), Image.LANCZOS)
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    layer.paste(fim, (int(cx - fim.width / 2), int(cy - fim.height / 2)), fim)
    la = np.array(layer)
    yy, xx = np.ogrid[:h, :w]
    nr = ((xx - cx) / max(1, rx * 0.96)) ** 2 + ((yy - cy) / max(1, ry * 0.96)) ** 2
    la[:, :, 3] = np.where(nr <= 1.0, la[:, :, 3], 0)
    canvas = Image.alpha_composite(canvas, Image.fromarray(la, 'RGBA'))
    canvas = Image.alpha_composite(canvas, Image.fromarray(front, 'RGBA'))
    out = ART / 'preview_oyster_clear.png'
    canvas.save(out)
    print('preview', out)


if __name__ == '__main__':
    clear_food_liquid()
    write_oyster_broth()
    preview()
