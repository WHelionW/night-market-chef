#!/usr/bin/env python3
"""鮮蚵湯: solids-only oysters/greens over a translucent pale-gold wash.

The white bowl floor must show through (clear soup, not cream/khaki fill).
Does not touch other dishes.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
import make_well_broth as broth

ROOT = Path(__file__).resolve().parents[1] / 'www' / 'assets'
ART = Path('/opt/cursor/artifacts')
ORIG = Path('/tmp/dish_st_oyster_orig.webp')


def solids_from_orig():
    src = ORIG if ORIG.exists() else ROOT / 'dish_st_oyster.webp'
    a = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
    rgb, al = a[:, :, :3], a[:, :, 3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    sat = rgb.max(2) - rgb.min(2)
    opaque = al > 20
    green = (g > r + 6) & (g > b) & (g > 70) & opaque
    oyster = opaque & (~green) & (lum < 186) & (sat < 110)
    oyster = ndimage.binary_closing(oyster, iterations=2)
    oyster = ndimage.binary_dilation(oyster, iterations=2)
    cream = (lum > 198) & (sat < 52)
    dist_in = ndimage.distance_transform_edt(opaque)
    rim = opaque & (dist_in < 7)
    keep = (green | (oyster & opaque & (~cream))) & (~rim)
    # drop leftover cream specks (rice-grain look)
    labeled, n = ndimage.label(keep & (~green))
    for i in range(1, n + 1):
        m = labeled == i
        if m.sum() < 28:
            keep = keep & (~m)
    out = a.copy()
    out[:, :, 3] = np.where(keep, al, 0)
    # second pass: any leftover pale oval/fill must go (reads as cream soup)
    core = (out[:, :, 3] > 20) & (~green) & (lum < 168)
    near = ndimage.binary_dilation(core, iterations=2)
    pale = (lum > 190) & (sat < 65) & (~green)
    out[:, :, 3] = np.where(pale & (~near), 0, out[:, :, 3])
    # wet gold wash on the lower half of each oyster (partly submerged)
    labeled, n = ndimage.label((out[:, :, 3] > 20) & (~green))
    gold = np.array([214, 178, 108], dtype=np.float32)
    yy, xx = np.ogrid[:a.shape[0], :a.shape[1]]
    for i in range(1, n + 1):
        m = labeled == i
        if m.sum() < 28:
            out[:, :, 3] = np.where(m, 0, out[:, :, 3])
            continue
        ys, xs = np.where(m)
        cy = ys.mean()
        sub = m & (yy > cy - 2)
        t = np.clip((yy - (cy - 4)) / 14.0, 0, 1)
        wash = (0.22 * t) * sub
        out[:, :, :3] = out[:, :, :3] * (1 - wash[..., None]) + gold * wash[..., None]
        # tiny specular
        hx = int(xs.min() + 0.35 * (xs.max() - xs.min()))
        hy = int(ys.min() + 0.28 * (ys.max() - ys.min()))
        gl = ((xx - hx) / 3.2) ** 2 + ((yy - hy) / 2.2) ** 2
        spec = np.exp(-gl * 2.4) * m
        out[:, :, :3] = out[:, :, :3] + (255 - out[:, :, :3]) * (0.55 * spec[..., None])
    dist = ndimage.distance_transform_edt(out[:, :, 3] > 12)
    out[:, :, 3] *= np.clip(dist / 1.6, 0, 1)
    return out


def draw_ginger_and_scallion(food):
    """A few thin ginger shreds on the solids layer (no rice-grain specks)."""
    im = Image.fromarray(np.clip(food, 0, 255).astype(np.uint8), 'RGBA')
    d = ImageDraw.Draw(im)
    h, w = food.shape[:2]
    ginger = (236, 200, 108, 220)
    shreds = [
        [(0.22, 0.38), (0.30, 0.44), (0.38, 0.42)],
        [(0.58, 0.33), (0.66, 0.36), (0.74, 0.34)],
        [(0.40, 0.62), (0.48, 0.66), (0.55, 0.63)],
        [(0.28, 0.55), (0.34, 0.58)],
        [(0.62, 0.58), (0.70, 0.55)],
    ]
    for pts in shreds:
        xy = [(p[0] * w, p[1] * h) for p in pts]
        d.line(xy, fill=ginger, width=3)
    return np.array(im).astype(np.float32)


def make_clear_broth():
    """Pale-gold wash: white bowl shows at the rim, slight depth tint in centre."""
    v = np.array(Image.open(ROOT / 'vessel_bowl.webp').convert('RGBA'))
    h, w = v.shape[:2]
    well = broth.WELLS['vessel_bowl']
    cx, cy, rx, ry = well['cx'] * w, well['cy'] * h, well['rx'] * w, well['ry'] * h
    yy, xx = np.ogrid[:h, :w]
    nr = ((xx - cx) / max(1, rx)) ** 2 + ((yy - cy) / max(1, ry)) ** 2
    t = np.sqrt(np.clip(nr, 0, 1.15))
    # lighter gold than the khaki fill — almost clear
    core = np.array([232, 196, 128], dtype=np.float32)
    edge = np.array([250, 236, 206], dtype=np.float32)
    col = core * (1 - t)[..., None] + edge * t[..., None]
    # depth: more tint at centre, almost gone at rim so ceramic shows
    alpha = np.clip(0.46 * (1.0 - t * t) + 0.10 * (1.0 - t), 0, 1)
    alpha = np.where(nr <= 1.0, alpha, 0.0)
    # upper-left sheen
    hx, hy = cx - rx * 0.22, cy - ry * 0.30
    hn = ((xx - hx) / max(1, rx * 0.40)) ** 2 + ((yy - hy) / max(1, ry * 0.28)) ** 2
    sheen = np.exp(-hn * 2.4) * np.clip(1.02 - t, 0, 1)
    col = col + (np.array([255, 248, 220], dtype=np.float32) - col) * (0.40 * sheen[..., None])
    alpha = np.clip(alpha + 0.05 * sheen, 0, 1)
    # soft oil-dot sheen (larger / blurrier so they don't read as rice)
    for ox, oy, s in ((0.10, -0.10, 0.085), (-0.16, 0.12, 0.07)):
        dn = ((xx - (cx + ox * rx)) / max(1, rx * s)) ** 2 + ((yy - (cy + oy * ry)) / max(1, ry * s * 0.65)) ** 2
        dot = np.exp(-dn * 1.8) * (nr <= 1.0)
        col = col + (np.array([255, 250, 220], dtype=np.float32) - col) * (0.28 * dot[..., None])
        alpha = np.clip(alpha + 0.05 * dot, 0, 1)
    alpha = ndimage.gaussian_filter(alpha, 1.2)
    alpha = np.where(nr <= 1.02, alpha, 0.0)
    out = np.zeros((h, w, 4), dtype=np.float32)
    out[:, :, :3] = col
    out[:, :, 3] = np.clip(alpha * 255, 0, 175)
    return out


def preview(food, br):
    back = np.array(Image.open(ROOT / 'vessel_bowl.webp').convert('RGBA'))
    front = np.array(Image.open(ROOT / 'vessel_bowl_front.webp').convert('RGBA'))
    h, w = back.shape[:2]
    well = broth.WELLS['vessel_bowl']
    cx, cy, rx, ry = well['cx'] * w, well['cy'] * h, well['rx'] * w, well['ry'] * h
    canvas = Image.alpha_composite(Image.fromarray(back, 'RGBA'), Image.fromarray(np.clip(br, 0, 255).astype(np.uint8), 'RGBA'))
    fim = Image.fromarray(np.clip(food, 0, 255).astype(np.uint8), 'RGBA')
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


def main():
    food = solids_from_orig()
    food = draw_ginger_and_scallion(food)
    Image.fromarray(np.clip(food, 0, 255).astype(np.uint8), 'RGBA').save(
        ROOT / 'dish_st_oyster.webp', 'WEBP', quality=90, method=6)
    print('wrote food', ROOT / 'dish_st_oyster.webp', 'opaque%', float((food[:, :, 3] > 12).mean()))
    br = make_clear_broth()
    Image.fromarray(np.clip(br, 0, 255).astype(np.uint8), 'RGBA').save(
        ROOT / 'broth_oyster.webp', 'WEBP', quality=90, method=6)
    print('wrote broth', ROOT / 'broth_oyster.webp', 'maxA', float(br[:, :, 3].max()))
    preview(food, br)


if __name__ == '__main__':
    main()
