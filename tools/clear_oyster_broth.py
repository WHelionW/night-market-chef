#!/usr/bin/env python3
"""鮮蚵湯: solids-only oysters/greens over a warm amber clear-broth fill.

Broth must read as soup filling the bowl (white porcelain does NOT show through),
with a glossy sheen + oil dots so it stays clear-broth, not cream. Ginger shreds
are thick enough to read at 1x pass size. Does not touch other dishes.
"""
from pathlib import Path
import math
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
    labeled, n = ndimage.label(keep & (~green))
    for i in range(1, n + 1):
        m = labeled == i
        if m.sum() < 28:
            keep = keep & (~m)
    out = a.copy()
    out[:, :, 3] = np.where(keep, al, 0)
    # leftover pale oval/fill must go (reads as cream soup)
    core = (out[:, :, 3] > 20) & (~green) & (lum < 168)
    near = ndimage.binary_dilation(core, iterations=2)
    pale = (lum > 190) & (sat < 65) & (~green)
    out[:, :, 3] = np.where(pale & (~near), 0, out[:, :, 3])
    gold = np.array([214, 178, 108], dtype=np.float32)
    yy, xx = np.ogrid[:a.shape[0], :a.shape[1]]
    labeled, n = ndimage.label((out[:, :, 3] > 20) & (~green))
    for i in range(1, n + 1):
        m = labeled == i
        if m.sum() < 28:
            out[:, :, 3] = np.where(m, 0, out[:, :, 3])
            continue
        ys, xs = np.where(m)
        cy = ys.mean()
        t = np.clip((yy - (cy - 4)) / 14.0, 0, 1)
        wash = (0.22 * t) * (m & (yy > cy - 2))
        out[:, :, :3] = out[:, :, :3] * (1 - wash[..., None]) + gold * wash[..., None]
        hx = int(xs.min() + 0.35 * (xs.max() - xs.min()))
        hy = int(ys.min() + 0.28 * (ys.max() - ys.min()))
        gl = ((xx - hx) / 3.2) ** 2 + ((yy - hy) / 2.2) ** 2
        spec = np.exp(-gl * 2.4) * m
        out[:, :, :3] = out[:, :, :3] + (255 - out[:, :, :3]) * (0.55 * spec[..., None])
    dist = ndimage.distance_transform_edt(out[:, :, 3] > 12)
    out[:, :, 3] *= np.clip(dist / 1.6, 0, 1)
    return out


def _julienne(d, x, y, length, angle, width):
    """Tapered pale-ginger strip (not a round noodle)."""
    dx, dy = math.cos(angle), math.sin(angle)
    px, py = -dy, dx
    half = width / 2.0
    # four corners of a thin quad, tapered at both ends
    tip = 0.18 * length
    pts = [
        (x - dx * length * 0.5 + px * 0.4, y - dy * length * 0.5 + py * 0.4),
        (x - dx * (length * 0.5 - tip) + px * half, y - dy * (length * 0.5 - tip) + py * half),
        (x + dx * (length * 0.5 - tip) + px * half, y + dy * (length * 0.5 - tip) + py * half),
        (x + dx * length * 0.5 + px * 0.4, y + dy * length * 0.5 + py * 0.4),
        (x + dx * (length * 0.5 - tip) - px * half, y + dy * (length * 0.5 - tip) - py * half),
        (x - dx * (length * 0.5 - tip) - px * half, y - dy * (length * 0.5 - tip) - py * half),
    ]
    edge = (198, 150, 62, 200)
    body = (255, 230, 150, 242)
    hi = (255, 246, 205, 180)
    d.polygon(pts, fill=edge)
    inset = 0.55
    body_pts = [
        (x - dx * length * 0.46 + px * 0.2, y - dy * length * 0.46 + py * 0.2),
        (x - dx * (length * 0.46 - tip) + px * half * inset, y - dy * (length * 0.46 - tip) + py * half * inset),
        (x + dx * (length * 0.46 - tip) + px * half * inset, y + dy * (length * 0.46 - tip) + py * half * inset),
        (x + dx * length * 0.46 + px * 0.2, y + dy * length * 0.46 + py * 0.2),
        (x + dx * (length * 0.46 - tip) - px * half * inset, y + dy * (length * 0.46 - tip) - py * half * inset),
        (x - dx * (length * 0.46 - tip) - px * half * inset, y - dy * (length * 0.46 - tip) - py * half * inset),
    ]
    d.polygon(body_pts, fill=body)
    hi_pts = [
        (x - dx * length * 0.30 - px * half * 0.15, y - dy * length * 0.30 - py * half * 0.15),
        (x + dx * length * 0.22 - px * half * 0.15, y + dy * length * 0.22 - py * half * 0.15),
        (x + dx * length * 0.18 - px * half * 0.45, y + dy * length * 0.18 - py * half * 0.45),
        (x - dx * length * 0.26 - px * half * 0.45, y - dy * length * 0.26 - py * half * 0.45),
    ]
    d.polygon(hi_pts, fill=hi)


def draw_ginger_and_scallion(food):
    """Pale-yellow ginger julienne, readable at 1x, not noodle-thick at 3x."""
    im = Image.fromarray(np.clip(food, 0, 255).astype(np.uint8), 'RGBA')
    layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    h, w = food.shape[:2]
    # (nx, ny, length_frac, angle_deg, width_px)
    shreds = [
        (0.22, 0.38, 0.16, 28, 5.5),
        (0.38, 0.34, 0.14, -18, 5.0),
        (0.56, 0.30, 0.15, 12, 5.5),
        (0.72, 0.36, 0.13, -32, 5.0),
        (0.30, 0.50, 0.15, 52, 5.5),
        (0.48, 0.48, 0.12, -8, 5.0),
        (0.64, 0.52, 0.16, 22, 5.5),
        (0.78, 0.48, 0.12, 48, 4.5),
        (0.20, 0.58, 0.13, -40, 5.0),
        (0.36, 0.62, 0.14, 8, 5.5),
        (0.54, 0.60, 0.13, -26, 5.0),
        (0.68, 0.62, 0.12, 36, 5.0),
        (0.26, 0.44, 0.10, 70, 4.5),
        (0.44, 0.40, 0.11, -55, 4.5),
        (0.60, 0.42, 0.10, 78, 4.5),
        (0.42, 0.56, 0.09, 15, 4.5),
        (0.16, 0.46, 0.10, -12, 4.5),
        (0.74, 0.58, 0.10, -60, 4.5),
    ]
    for nx, ny, lf, ang, width in shreds:
        _julienne(d, nx * w, ny * h, lf * w, ang * 3.14159 / 180.0, width)
    layer = layer.filter(ImageFilter.GaussianBlur(0.28))
    im = Image.alpha_composite(im, layer)
    return np.array(im).astype(np.float32)


def make_clear_broth():
    """Warm amber fill covering the whole opening — white bowl must not show.

    Saturation matches 蒜頭蛤蜊湯, a touch lighter. Sheen + oil dots keep it
    reading as clear broth rather than opaque cream.
    """
    cfg = {
        'vessel': 'vessel_bowl',
        # clam broth is (226,188,118)/(198,150,78)/(168,118,58) — a touch lighter / yellower
        'core': (236, 200, 128),
        'mid': (214, 170, 92),
        'edge': (186, 138, 68),
        'hi': (255, 246, 214),
        'depth': 0.06,
        'opacity': 244,
    }
    out = broth.make_broth(cfg)
    h, w = out.shape[:2]
    well = broth.WELLS['vessel_bowl']
    cx, cy, rx, ry = well['cx'] * w, well['cy'] * h, well['rx'] * w, well['ry'] * h
    yy, xx = np.ogrid[:h, :w]
    nr = ((xx - cx) / max(1, rx)) ** 2 + ((yy - cy) / max(1, ry)) ** 2
    t = np.sqrt(np.clip(nr, 0, 1.15))
    inside = nr <= 1.0
    # extra glossy surface sheen (upper-left)
    hx, hy = cx - rx * 0.20, cy - ry * 0.32
    hn = ((xx - hx) / max(1, rx * 0.38)) ** 2 + ((yy - hy) / max(1, ry * 0.26)) ** 2
    sheen = np.exp(-hn * 2.6) * np.clip(1.02 - t, 0, 1) * inside
    hic = np.array([255, 248, 220], dtype=np.float32)
    out[:, :, :3] = out[:, :, :3] * (1 - 0.28 * sheen[..., None]) + hic * (0.28 * sheen[..., None])
    # a few oil-dot highlights
    for ox, oy, s in ((0.12, -0.08, 0.070), (-0.18, 0.10, 0.055), (0.04, 0.16, 0.045)):
        dn = ((xx - (cx + ox * rx)) / max(1, rx * s)) ** 2 + (
            (yy - (cy + oy * ry)) / max(1, ry * s * 0.62)
        ) ** 2
        dot = np.exp(-dn * 2.0) * inside
        out[:, :, :3] = out[:, :, :3] + (np.array([255, 250, 220], dtype=np.float32) - out[:, :, :3]) * (
            0.38 * dot[..., None]
        )
    # keep the well fully covered (no transparent holes that show porcelain)
    out[:, :, 3] = np.where(inside, np.maximum(out[:, :, 3], 220), out[:, :, 3])
    out[:, :, 3] = ndimage.gaussian_filter(out[:, :, 3], 0.6)
    out[:, :, 3] = np.where(nr <= 1.02, out[:, :, 3], 0.0)
    out[:, :, 3] = np.clip(out[:, :, 3], 0, 245)
    return out


def preview(food, br):
    back = np.array(Image.open(ROOT / 'vessel_bowl.webp').convert('RGBA'))
    front = np.array(Image.open(ROOT / 'vessel_bowl_front.webp').convert('RGBA'))
    h, w = back.shape[:2]
    well = broth.WELLS['vessel_bowl']
    cx, cy, rx, ry = well['cx'] * w, well['cy'] * h, well['rx'] * w, well['ry'] * h
    canvas = Image.alpha_composite(
        Image.fromarray(back, 'RGBA'),
        Image.fromarray(np.clip(br, 0, 255).astype(np.uint8), 'RGBA'),
    )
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
    print('wrote broth', ROOT / 'broth_oyster.webp', 'maxA', float(br[:, :, 3].max()),
          'meanA_inside', float(br[:, :, 3][br[:, :, 3] > 12].mean()) if (br[:, :, 3] > 12).any() else 0)
    preview(food, br)


if __name__ == '__main__':
    main()
