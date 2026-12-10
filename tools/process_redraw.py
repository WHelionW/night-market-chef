#!/usr/bin/env python3
"""Magenta-key + plate-rim punch for redrawn dish sprites. Keeps pale broth on 清蒸蛤蜊."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1] / 'www' / 'assets'
GEN = Path('/opt/cursor/artifacts/assets')
ART = Path('/opt/cursor/artifacts')

# src filename in GEN, dest stem in www/assets, keep_liquid, punch_rim
JOBS = [
    ('dish_s_clam-pack.jpg', 'dish_s_clam', True, True),
    ('dish_st_clam_garlic-soup.jpg', 'dish_st_clam_garlic', True, True),
    ('dish_st_oyster-soup.jpg', 'dish_st_oyster', True, True),
    ('dish_s_clam-4.jpg', 'dish_s_clam', True, True),
    ('dish_clam_basil.jpg', 'dish_clam_basil', False, False),
    ('dish_clam-2.jpg', 'dish_clam', False, False),
    ('dish_st_clam_garlic.jpg', 'dish_st_clam_garlic', False, False),
    ('dish_s_lobster_garlic.jpg', 'dish_s_lobster_garlic', False, True),
    ('dish_s_shrimp_garlic.jpg', 'dish_s_shrimp_garlic', False, True),
    ('dish_s_squid_wuwei.jpg', 'dish_s_squid_wuwei', False, False),
    ('dish_s_crab.jpg', 'dish_s_crab', False, False),
    ('dish_shrimp_garlic.jpg', 'dish_shrimp_garlic', False, False),
]
ONLY = ('dish_s_clam', 'dish_st_clam_garlic', 'dish_st_oyster')


def process(src, keep_liquid, punch_rim, steamer=False):
    im = Image.open(src).convert('RGBA')
    a = np.array(im).astype(np.float32)
    rgb = a[:, :, :3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    mag = (r > 160) & (b > 80) & (g < 120) & ((r - g) > 40)
    a[:, :, 3] = np.where(mag, 0, 255)
    h, w = a.shape[:2]
    opaque = a[:, :, 3] > 20
    if punch_rim and opaque.sum() > 80:
        ys, xs = np.where(opaque)
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        cy, cx = (y0 + y1) / 2.0, (x0 + x1) / 2.0
        ry, rx = max(1, (y1 - y0) / 2.0), max(1, (x1 - x0) / 2.0)
        yy, xx = np.ogrid[:h, :w]
        nr = ((yy - cy) / ry) ** 2 + ((xx - cx) / rx) ** 2
        lum = 0.3 * r + 0.59 * g + 0.11 * b
        sat = rgb.max(2) - rgb.min(2)
        ceramic = ((lum > 160) & (sat < 55) & opaque) | ((r > 200) & (g > 180) & (b > 180) & (sat < 70) & opaque)
        cream = (r > 188) & (g > 170) & (b > 150) & (sat < 48) & opaque
        a[:, :, 3] = np.where((ceramic | cream) & (nr > (0.72 if keep_liquid else 0.48)), 0, a[:, :, 3])
        dist_in = ndimage.distance_transform_edt(a[:, :, 3] > 20)
        maxd = float(dist_in.max()) or 1.0
        outer = (a[:, :, 3] > 20) & (dist_in < maxd * 0.14)
        a[:, :, 3] = np.where(outer & (ceramic | cream), 0, a[:, :, 3])
    dist = ndimage.distance_transform_edt(a[:, :, 3] > 12)
    a[:, :, 3] *= np.clip(dist / 4.0, 0, 1)
    if steamer:
        a = fit_steamer_well(a)
    else:
        sm = np.array(Image.fromarray(np.clip(a[:, :, 3], 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0)), dtype=np.float32)
        a[:, :, 3] = np.clip(sm, 0, 255)
        ys, xs = np.where(a[:, :, 3] > 10)
        pad = 6
        y0, y1 = max(0, ys.min() - pad), min(a.shape[0] - 1, ys.max() + pad)
        x0, x1 = max(0, xs.min() - pad), min(a.shape[1] - 1, xs.max() + pad)
        a = a[y0:y1 + 1, x0:x1 + 1]
    return a


def fit_steamer_well(a):
    """Cover-scale food into a wide well ellipse so the basket looks full."""
    cw, ch = 440, 250
    fim = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
    ys, xs = np.where(a[:, :, 3] > 12)
    if len(xs):
        pad = 4
        fim = fim.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), min(a.shape[1], xs.max() + pad + 1), min(a.shape[0], ys.max() + pad + 1)))
    sc = max(cw / max(1, fim.width), ch / max(1, fim.height)) * 1.04
    nw, nh = max(1, int(fim.width * sc)), max(1, int(fim.height * sc))
    fim = fim.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    canvas.paste(fim, ((cw - nw) // 2, (ch - nh) // 2 - 2), fim)
    arr = np.array(canvas).astype(np.float32)
    yy, xx = np.ogrid[:ch, :cw]
    nr = ((xx - cw / 2) / (cw * 0.495)) ** 2 + ((yy - ch / 2) / (ch * 0.48)) ** 2
    gate = np.clip((1.04 - nr) / 0.12, 0, 1)
    arr[:, :, 3] *= gate
    sm = np.array(Image.fromarray(np.clip(arr[:, :, 3], 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.4)), dtype=np.float32)
    arr[:, :, 3] = np.clip(sm, 0, 255)
    return arr


def preview_on(vessel, food, well, tag):
    back = np.array(Image.open(ROOT / f'{vessel}.webp').convert('RGBA'))
    h, w = back.shape[:2]
    canvas = Image.fromarray(back, 'RGBA')
    fw, fh = max(1, int(w * well[0])), max(1, int(h * well[1]))
    fim = Image.fromarray(np.clip(food, 0, 255).astype(np.uint8), 'RGBA')
    sc = max(fw / max(1, fim.width), fh / max(1, fim.height)) * 1.06
    fim = fim.resize((max(1, int(fim.width * sc)), max(1, int(fim.height * sc))), Image.LANCZOS)
    cx, cy = well[2] * w, well[3] * h
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    layer.paste(fim, (int(cx - fim.width / 2), int(cy - fim.height / 2)), fim)
    la = np.array(layer)
    yy, xx = np.ogrid[:h, :w]
    nr = ((xx - cx) / max(1, fw / 2)) ** 2 + ((yy - cy) / max(1, fh / 2)) ** 2
    la[:, :, 3] = np.where(nr <= 1.0, la[:, :, 3], 0)
    canvas = Image.alpha_composite(canvas, Image.fromarray(la, 'RGBA'))
    fr = ROOT / f'{vessel}_front.webp'
    if fr.exists():
        canvas = Image.alpha_composite(canvas, Image.open(fr).convert('RGBA'))
    p = ART / f'redraw_preview_{tag}.png'
    canvas.save(p)
    print('preview', p)


def main():
    seen = set()
    for src_name, dest, keep_liquid, punch in JOBS:
        if dest in seen: continue
        if ONLY and dest not in ONLY: continue
        src = GEN / src_name
        if not src.exists():
            print('skip missing', src); continue
        seen.add(dest)
        food = process(src, keep_liquid, punch, steamer=dest.startswith('dish_s_'))
        out = ROOT / f'{dest}.webp'
        Image.fromarray(np.clip(food, 0, 255).astype(np.uint8), 'RGBA').save(out, 'WEBP', quality=90, method=6)
        print('wrote', out, food.shape)
        if dest.startswith('dish_s_'):
            preview_on('vessel_steamer', food, (0.75, 0.456, 0.50, 0.350), dest)
        elif dest in ('dish_st_clam_garlic', 'dish_st_oyster'):
            preview_on('vessel_bowl', food, (0.78, 0.55, 0.50, 0.445), dest)
        elif dest in ('dish_clam', 'dish_clam_basil', 'dish_shrimp_garlic'):
            plate = np.array(Image.open(ROOT / 'plate.webp').convert('RGBA'))
            h, w = plate.shape[:2]
            canvas = Image.fromarray(plate, 'RGBA')
            fim = Image.fromarray(np.clip(food, 0, 255).astype(np.uint8), 'RGBA')
            fim.thumbnail((int(w * 0.70), int(h * 0.70)), Image.LANCZOS)
            layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
            layer.paste(fim, ((w - fim.width) // 2, (h - fim.height) // 2), fim)
            canvas = Image.alpha_composite(canvas, layer)
            canvas.save(ART / f'redraw_preview_{dest}.png')


if __name__ == '__main__':
    main()
