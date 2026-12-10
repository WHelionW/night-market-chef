#!/usr/bin/env python3
"""Broth fill + soft-edge solids for soup bowls and claypots.

Empty vessel well gets a liquid surface (ellipse, highlight, soft rim).
Dish sprites keep the solids, with feathered alpha and a dipped lower edge
so they sit IN the broth instead of reading as a hard circular sticker.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1] / 'www' / 'assets'
ART = Path('/opt/cursor/artifacts')
ART.mkdir(parents=True, exist_ok=True)


def load(name):
    return np.array(Image.open(ROOT / f'{name}.webp').convert('RGBA'))


def save(arr, path, q=90):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA').save(path, 'WEBP', quality=q, method=6)
    print('wrote', path, arr.shape)


def inner_ellipse(a):
    h, w = a.shape[:2]
    alpha = a[:, :, 3] > 24
    er = ndimage.binary_erosion(alpha, iterations=8)
    if er.sum() < 120:
        er = ndimage.binary_erosion(alpha, iterations=4)
    yy, xx = np.where(er)
    if not len(xx):
        yy, xx = np.where(alpha)
    wt = np.clip(1.5 - (yy / max(1, h)), 0.25, 1.5)
    cx = float(np.average(xx, weights=wt))
    cy = float(np.average(yy, weights=wt))
    rx = float(np.percentile(np.abs(xx - cx), 90))
    ry = float(np.percentile(np.abs(yy - cy), 82))
    return cx, cy, rx, ry


def well_nr(h, w, cx, cy, rx, ry):
    yy, xx = np.ogrid[:h, :w]
    return ((xx - cx) / max(1, rx)) ** 2 + ((yy - cy) / max(1, ry)) ** 2


# Sampled from dish interiors (avoid garnish / rim).
BROTH = {
    'st_clam_garlic': {
        'vessel': 'vessel_bowl',
        'dish': 'dish_st_clam_garlic',
        'core': (210, 168, 98),
        'mid': (186, 132, 62),
        'edge': (142, 92, 42),
        'hi': (255, 236, 190),
        'name': 'broth_clam',
        'expand': 1.04,
        'depth': 0.10,
    },
    'st_oyster': {
        'vessel': 'vessel_bowl',
        'dish': 'dish_st_oyster',
        'core': (232, 214, 176),
        'mid': (206, 186, 142),
        'edge': (168, 148, 108),
        'hi': (252, 244, 220),
        'name': 'broth_oyster',
        'expand': 1.04,
        'depth': 0.08,
    },
    'st_lamb': {
        'vessel': 'vessel_claypot',
        'dish': 'dish_st_lamb',
        'core': (92, 38, 16),
        'mid': (62, 24, 10),
        'edge': (32, 14, 8),
        'hi': (168, 92, 40),
        'name': 'broth_lamb',
        'expand': 1.02,
        'depth': 0.18,
    },
    'st_lamb_sesame': {
        'vessel': 'vessel_claypot',
        'dish': 'dish_st_lamb_sesame',
        'core': (196, 108, 32),
        'mid': (150, 70, 18),
        'edge': (92, 36, 10),
        'hi': (232, 168, 72),
        'name': 'broth_lamb_sesame',
        'expand': 1.02,
        'depth': 0.16,
    },
}


def make_broth(cfg):
    v = load(cfg['vessel'])
    h, w = v.shape[:2]
    cx, cy, rx, ry = inner_ellipse(v)
    rx *= cfg['expand']
    ry *= cfg['expand']
    nr = well_nr(h, w, cx, cy, rx, ry)
    # Keep liquid inside the vessel body, not on the outer silhouette.
    inside = (v[:, :, 3] > 40) & (nr <= 1.02)
    # Drop a thin outer rim so broth doesn't paint the lip.
    rim = ndimage.binary_erosion(v[:, :, 3] > 40, iterations=5)
    inside &= rim | (nr < 0.92)

    t = np.sqrt(np.clip(nr, 0, 1.2))
    core = np.array(cfg['core'], dtype=np.float32)
    mid = np.array(cfg['mid'], dtype=np.float32)
    edge = np.array(cfg['edge'], dtype=np.float32)
    col = np.empty((h, w, 3), dtype=np.float32)
    # 0–0.45 core, 0.45–0.85 mid, 0.85–1 edge
    a1 = np.clip(t / 0.45, 0, 1)
    a2 = np.clip((t - 0.45) / 0.40, 0, 1)
    a3 = np.clip((t - 0.85) / 0.17, 0, 1)
    col[:] = core
    col = core * (1 - a1)[..., None] + mid * a1[..., None]
    col = col * (1 - a2)[..., None] + edge * a2[..., None]
    col = col * (1 - a3 * 0.35)[..., None] + edge * (a3 * 0.35)[..., None]

    # Far wall (top of ellipse) a bit darker — 3/4 bowl depth.
    depth = cfg.get('depth', 0.16)
    yy = np.linspace(0, 1, h)[:, None]
    col *= ((1 - depth) + depth * np.clip((yy - (cy / h - 0.18)) * 2.2, 0, 1))[..., None]

    # Specular highlight, upper-left of the well.
    hx, hy = cx - rx * 0.22, cy - ry * 0.28
    hn = well_nr(h, w, hx, hy, rx * 0.42, ry * 0.28)
    hi = np.exp(-hn * 2.8) * np.clip(1.05 - t, 0, 1)
    hic = np.array(cfg['hi'], dtype=np.float32)
    col = col * (1 - 0.45 * hi[..., None]) + hic * (0.45 * hi[..., None])

    # Soft liquid edge: opaque in the well, gone at the ellipse rim.
    alpha = np.clip((1.0 - t) / 0.14, 0, 1)
    alpha = np.where(t < 0.86, 1.0, alpha)
    alpha = np.where(inside, alpha, 0.0)
    alpha = ndimage.gaussian_filter(alpha, 1.2)

    out = np.zeros((h, w, 4), dtype=np.float32)
    out[:, :, :3] = col
    out[:, :, 3] = np.clip(alpha * 245, 0, 245)
    return out, (cx / w, cy / h, rx / w, ry / h)


def soften_food(name, kind):
    a = load(name).astype(np.float32)
    h, w = a.shape[:2]
    al = a[:, :, 3]
    rgb = a[:, :, :3]
    lum = 0.3 * rgb[:, :, 0] + 0.59 * rgb[:, :, 1] + 0.11 * rgb[:, :, 2]
    sat = rgb.max(2) - rgb.min(2)
    ys, xs = np.where(al > 20)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    cy, cx = (y0 + y1) / 2, (x0 + x1) / 2
    ry, rx = max(1, (y1 - y0) / 2), max(1, (x1 - x0) / 2)
    nr = well_nr(h, w, cx, cy, rx, ry)

    if kind == 'claypot':
        # Remaining pot wall: dark / low-sat ring near the outer ellipse.
        rim = (al > 20) & (nr > 0.62) & ((lum < 85) | ((sat < 35) & (lum < 130)))
        al = np.where(rim, 0, al)

    # Solids = local contrast (clams, meat, garnish). Uniform broth in the
    # dish sprite is what made the hard circular disc — drop it so the
    # generated well-fill is the only liquid.
    gray = lum
    blur = ndimage.gaussian_filter(gray, 2.2)
    var = ndimage.gaussian_filter((gray - blur) ** 2, 2.2)
    solids = (var > np.percentile(var[al > 20], 38)) & (al > 20)
    green = (rgb[:, :, 1] > rgb[:, :, 0] + 8) & (rgb[:, :, 1] > rgb[:, :, 2]) & (al > 20)
    red = (rgb[:, :, 0] > 118) & (rgb[:, :, 0] > rgb[:, :, 1] + 28) & (al > 20)
    # Clam/oyster meat: pale but locally textured, not the flat soup disc.
    meat = (lum > 145) & (sat < 90) & (al > 20) & (nr < 0.70) & (var > np.percentile(var[al > 20], 28))
    solids |= green | red | meat
    solids = ndimage.binary_closing(solids, iterations=2)
    solids = ndimage.binary_dilation(solids, iterations=2)
    solids = ndimage.gaussian_filter(solids.astype(np.float32), 1.2)
    mix = np.clip(solids, 0, 1)
    al = al * mix

    # Feather the remaining silhouette so 3x zoom has no circular cut.
    dist = ndimage.distance_transform_edt(al > 12)
    feather = np.clip(dist / 5.5, 0, 1)
    al = al * feather

    # Dip the lower part into the broth — still visible, just wet.
    yy = np.arange(h)[:, None]
    yrel = (yy - y0) / max(1, y1 - y0)
    dip = np.clip(1.0 - (yrel - 0.52) / 0.70, 0.38, 1.0)
    al = al * dip

    sm = np.array(Image.fromarray(np.clip(al, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.4)), dtype=np.float32)
    a[:, :, 3] = np.clip(sm, 0, 255)
    ys, xs = np.where(a[:, :, 3] > 10)
    if len(xs):
        pad = 6
        y0, y1 = max(0, ys.min() - pad), min(h - 1, ys.max() + pad)
        x0, x1 = max(0, xs.min() - pad), min(w - 1, xs.max() + pad)
        a = a[y0:y1 + 1, x0:x1 + 1]
    return a


def preview(vessel, broth, food, well, tag, food_frac):
    back = load(vessel)
    h, w = back.shape[:2]
    canvas = Image.fromarray(back, 'RGBA')
    br = Image.fromarray(np.clip(broth, 0, 255).astype(np.uint8), 'RGBA')
    canvas = Image.alpha_composite(canvas, br)
    fw = int(w * food_frac[0])
    fh = int(h * food_frac[1])
    fim = Image.fromarray(np.clip(food, 0, 255).astype(np.uint8), 'RGBA')
    fim.thumbnail((fw, fh), Image.LANCZOS)
    cx, cy = well[0] * w, well[1] * h
    x = int(cx - fim.width / 2)
    y = int(cy - fim.height / 2)
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    layer.paste(fim, (x, y), fim)
    canvas = Image.alpha_composite(canvas, layer)
    front = ROOT / f'{vessel}_front.webp'
    if front.exists():
        fr = Image.open(front).convert('RGBA')
        canvas = Image.alpha_composite(canvas, fr)
    path = ART / f'stew_preview_{tag}.png'
    canvas.save(path)
    print('preview', path)


def main():
    wells = {}
    foods = {}
    for dish, cfg in BROTH.items():
        broth, well = make_broth(cfg)
        save(broth, ROOT / f"{cfg['name']}.webp")
        wells[dish] = well
        print(f"  well {dish} cx={well[0]:.3f} cy={well[1]:.3f} rx={well[2]:.3f} ry={well[3]:.3f}")
        kind = 'bowl' if cfg['vessel'] == 'vessel_bowl' else 'claypot'
        food = soften_food(cfg['dish'], kind)
        save(food, ROOT / f"{cfg['dish']}.webp")
        foods[dish] = food
        food_frac = (0.86, 0.74) if kind == 'bowl' else (0.80, 0.68)
        preview(cfg['vessel'], broth, food, well, dish, food_frac)

    # also dump a contact of the four
    thumbs = []
    for dish, cfg in BROTH.items():
        p = ART / f'stew_preview_{dish}.png'
        thumbs.append(Image.open(p).convert('RGBA'))
    tw, th = 360, 280
    sheet = Image.new('RGB', (tw * 2, th * 2), (40, 32, 28))
    for i, im in enumerate(thumbs):
        t = im.copy()
        t.thumbnail((tw - 8, th - 8), Image.LANCZOS)
        x = (i % 2) * tw + (tw - t.width) // 2
        y = (i // 2) * th + (th - t.height) // 2
        sheet.paste(t, (x, y), t)
    sheet.save(ART / 'stew_preview_sheet.png')
    print('sheet', ART / 'stew_preview_sheet.png')


if __name__ == '__main__':
    main()
