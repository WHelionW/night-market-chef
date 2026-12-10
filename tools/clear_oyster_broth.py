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


def greens_from_orig():
    """Keep only scallion / basil from the original art."""
    src = ORIG if ORIG.exists() else ROOT / 'dish_st_oyster.webp'
    a = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
    rgb, al = a[:, :, :3], a[:, :, 3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    opaque = al > 20
    green = (g > r + 6) & (g > b) & (g > 70) & opaque
    dist_in = ndimage.distance_transform_edt(opaque)
    rim = opaque & (dist_in < 7)
    keep = green & (~rim)
    out = a.copy()
    out[:, :, 3] = np.where(keep, al, 0)
    dist = ndimage.distance_transform_edt(out[:, :, 3] > 12)
    out[:, :, 3] *= np.clip(dist / 1.4, 0, 1)
    return out


def _stamp_oyster(cx, cy, rx, ry, ang, seed):
    """Plump ivory oyster with a thin grey-brown frilly mantle, sitting above the broth."""
    pad = 12
    w = int(math.ceil(rx * 2.6 + pad * 2))
    h = int(math.ceil(ry * 2.8 + pad * 2))
    yy, xx = np.ogrid[:h, :w]
    ox, oy = (w - 1) / 2.0, (h - 1) / 2.0 - 1.4  # sit a little higher (more body above waterline)
    ca, sa = math.cos(ang), math.sin(ang)
    x = xx - ox
    y = yy - oy
    xr = ca * x + sa * y
    yr = -sa * x + ca * y
    theta = np.arctan2(yr, xr)
    # irregular oval / slight kidney, ruffled — not a 7-petal flower
    kidney = 1.0 + 0.14 * np.cos(theta + seed * 0.4)
    frill = 1.0 + 0.05 * np.sin(theta * 8.0 + seed) + 0.03 * np.sin(theta * 5.0 + seed * 2.1)
    nr = (xr / np.maximum(1.0, rx * kidney)) ** 2 + ((yr - 0.04 * ry) / max(1.0, ry)) ** 2
    nr = nr / (frill ** 2)
    rt = np.sqrt(np.clip(nr, 0, 1.4))

    ivory = np.array([248, 234, 208], dtype=np.float32)
    cream = np.array([228, 210, 178], dtype=np.float32)
    warm = np.array([198, 176, 146], dtype=np.float32)
    mantle = np.array([96, 78, 60], dtype=np.float32)
    mantle_dk = np.array([58, 46, 36], dtype=np.float32)

    hx, hy = ox - rx * 0.26, oy - ry * 0.32
    hl = np.exp(-(((xx - hx) / max(1.0, rx * 0.58)) ** 2 + ((yy - hy) / max(1.0, ry * 0.48)) ** 2))
    col = cream * (1.0 - hl[..., None]) + ivory * hl[..., None]
    # plump volume: slightly darker toward the lower rim, still cream
    vol = np.clip((yr + ry * 0.15) / max(1.0, ry * 1.2), 0, 1)
    col = col * (1.0 - 0.18 * vol[..., None]) + warm * (0.18 * vol[..., None])
    # faint inner fold so they don't read as garlic cloves
    fold = np.exp(-(((xr - rx * 0.10) / max(1.0, rx * 0.55)) ** 2 + ((yr + ry * 0.08) / max(1.0, ry * 0.22)) ** 2))
    col = col * (1.0 - 0.12 * fold[..., None]) + warm * (0.12 * fold[..., None])

    # grey-brown frilly mantle + a crisp dark contour for 1x
    ring_t = np.clip((rt - 0.70) / 0.30, 0, 1)
    mcol = mantle * (1.0 - ring_t[..., None]) + mantle_dk * ring_t[..., None]
    col = np.where((rt > 0.70)[..., None], col * (1.0 - ring_t[..., None]) + mcol * ring_t[..., None], col)
    # hard-ish outer lip
    lip = np.clip((rt - 0.90) / 0.12, 0, 1)
    col = np.where((rt > 0.90)[..., None], col * (1.0 - lip[..., None]) + mantle_dk * lip[..., None], col)

    # glossy specular on the raised ivory body
    sx, sy = ox - rx * 0.28, oy - ry * 0.34
    spec = np.exp(-(((xx - sx) / max(1.0, rx * 0.18)) ** 2 + ((yy - sy) / max(1.0, ry * 0.13)) ** 2))
    spec = spec * (rt < 0.72)
    col = col + (255.0 - col) * (0.88 * spec[..., None])
    sx2, sy2 = ox - rx * 0.06, oy - ry * 0.16
    spec2 = np.exp(-(((xx - sx2) / max(1.0, rx * 0.08)) ** 2 + ((yy - sy2) / max(1.0, ry * 0.06)) ** 2))
    spec2 = spec2 * (rt < 0.62)
    col = col + (255.0 - col) * (0.40 * spec2[..., None])

    # thin wet gold only at the very bottom (waterline)
    wet = np.clip((yr - ry * 0.42) / max(1.0, ry * 0.35), 0, 1) * (rt < 0.92)
    gold = np.array([210, 172, 100], dtype=np.float32)
    col = col * (1.0 - 0.14 * wet[..., None]) + gold * (0.14 * wet[..., None])

    alpha = np.clip((1.05 - rt) / 0.08, 0, 1)
    alpha = np.where(rt <= 1.03, alpha, 0.0)
    oyster = np.zeros((h, w, 4), dtype=np.float32)
    oyster[:, :, :3] = col
    oyster[:, :, 3] = alpha * 255.0

    # soft contact shadow, offset down so the oyster reads as sitting ON the broth
    sh = np.zeros((h, w, 4), dtype=np.float32)
    sh_nr = ((xr - 0.4) / max(1.0, rx * 1.06)) ** 2 + ((yr + 2.4) / max(1.0, ry * 0.92)) ** 2
    sh_a = np.clip((1.12 - np.sqrt(np.clip(sh_nr, 0, 2))) / 0.32, 0, 1)
    sh[:, :, :3] = (48, 32, 16)
    sh[:, :, 3] = sh_a * 95.0
    sh[:, :, 3] = ndimage.gaussian_filter(sh[:, :, 3], 1.15)
    return sh, oyster, int(round(cx - ox)), int(round(cy - oy))


def _paste(dst, src, x, y):
    h, w = dst.shape[:2]
    sh, sw = src.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(w, x + sw), min(h, y + sh)
    if x1 <= x0 or y1 <= y0:
        return
    sx0, sy0 = x0 - x, y0 - y
    overlay = np.zeros_like(dst)
    overlay[y0:y1, x0:x1] = src[sy0:sy0 + (y1 - y0), sx0:sx0 + (x1 - x0)]
    a = overlay[:, :, 3:4] / 255.0
    dst[:, :, :3] = dst[:, :, :3] * (1.0 - a) + overlay[:, :, :3] * a
    dst[:, :, 3] = np.clip(dst[:, :, 3] + overlay[:, :, 3] * (1.0 - dst[:, :, 3] / 255.0), 0, 255)


def paint_oysters(food):
    """Redraw small oysters: ivory body, dark mantle, highlight, raised above broth."""
    h, w = food.shape[:2]
    # (nx, ny, rx, ry, angle_deg, seed) — original layout + 2 extras in gaps
    oysters = [
        (0.18, 0.39, 18.0, 13.5, 18, 1),
        (0.36, 0.22, 17.5, 13.0, -12, 2),
        (0.60, 0.17, 16.5, 12.5, 22, 3),
        (0.82, 0.28, 17.0, 13.0, -28, 4),
        (0.18, 0.58, 18.5, 14.0, 8, 5),
        (0.38, 0.48, 17.0, 13.0, -20, 6),
        (0.78, 0.48, 16.5, 12.5, 30, 7),
        (0.20, 0.74, 17.5, 13.5, -8, 8),
        (0.38, 0.76, 18.0, 14.0, 16, 9),
        (0.58, 0.78, 17.0, 13.0, -18, 10),
        # extras, evenly spread, not crowded
        (0.50, 0.40, 16.5, 12.5, 6, 11),
        (0.66, 0.62, 16.0, 12.0, -24, 12),
    ]
    shadows = food * 0
    bodies = food * 0
    for nx, ny, rx, ry, ang, seed in oysters:
        sh, body, x, y = _stamp_oyster(nx * w, ny * h, rx, ry, ang * math.pi / 180.0, seed)
        _paste(shadows, sh, x, y)
        _paste(bodies, body, x, y)
    out = food.copy()
    a = shadows[:, :, 3:4] / 255.0
    out[:, :, :3] = out[:, :, :3] * (1.0 - a) + shadows[:, :, :3] * a
    out[:, :, 3] = np.clip(out[:, :, 3] + shadows[:, :, 3] * (1.0 - out[:, :, 3] / 255.0), 0, 255)
    a = bodies[:, :, 3:4] / 255.0
    out[:, :, :3] = out[:, :, :3] * (1.0 - a) + bodies[:, :, :3] * a
    out[:, :, 3] = np.clip(out[:, :, 3] + bodies[:, :, 3] * (1.0 - out[:, :, 3] / 255.0), 0, 255)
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
    food = greens_from_orig()
    food = paint_oysters(food)
    food = draw_ginger_and_scallion(food)
    Image.fromarray(np.clip(food, 0, 255).astype(np.uint8), 'RGBA').save(
        ROOT / 'dish_st_oyster.webp', 'WEBP', quality=90, method=6)
    print('wrote food', ROOT / 'dish_st_oyster.webp', 'opaque%', float((food[:, :, 3] > 12).mean()))
    # v3 amber broth is locked — do not regenerate
    br = np.array(Image.open(ROOT / 'broth_oyster.webp').convert('RGBA')).astype(np.float32)
    print('kept broth', ROOT / 'broth_oyster.webp', 'maxA', float(br[:, :, 3].max()))
    preview(food, br)


if __name__ == '__main__':
    main()
