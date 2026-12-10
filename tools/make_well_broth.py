#!/usr/bin/env python3
"""Regenerate broth sprites to fill NM.VESSEL_WELL. Does not touch dish food art."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1] / 'www' / 'assets'
ART = Path('/opt/cursor/artifacts')

# Keep in sync with NM.VESSEL_WELL
WELLS = {
    'vessel_bowl':    {'cx': 0.50, 'cy': 0.445, 'rx': 0.390, 'ry': 0.275},
    'vessel_claypot': {'cx': 0.50, 'cy': 0.318, 'rx': 0.342, 'ry': 0.190},
}

BROTH = {
    'broth_clam':         {'vessel': 'vessel_bowl',    'core': (226, 188, 118), 'mid': (198, 150, 78),  'edge': (168, 118, 58),  'hi': (255, 240, 200), 'depth': 0.08},
    'broth_oyster':       {'vessel': 'vessel_bowl',    'core': (232, 196, 128), 'mid': (208, 168, 96),  'edge': (176, 136, 74),  'hi': (255, 240, 200), 'depth': 0.07, 'opacity': 220},
    'broth_lamb':         {'vessel': 'vessel_claypot', 'core': (92, 38, 16),    'mid': (62, 24, 10),    'edge': (32, 14, 8),    'hi': (168, 92, 40),  'depth': 0.18},
    'broth_lamb_sesame':  {'vessel': 'vessel_claypot', 'core': (196, 108, 32),  'mid': (150, 70, 18),   'edge': (92, 36, 10),   'hi': (232, 168, 72),  'depth': 0.16},
}


def make_broth(cfg):
    v = np.array(Image.open(ROOT / f"{cfg['vessel']}.webp").convert('RGBA'))
    h, w = v.shape[:2]
    well = WELLS[cfg['vessel']]
    cx, cy, rx, ry = well['cx'] * w, well['cy'] * h, well['rx'] * w, well['ry'] * h
    yy, xx = np.ogrid[:h, :w]
    nr = ((xx - cx) / max(1, rx)) ** 2 + ((yy - cy) / max(1, ry)) ** 2
    t = np.sqrt(np.clip(nr, 0, 1.2))
    core = np.array(cfg['core'], dtype=np.float32)
    mid = np.array(cfg['mid'], dtype=np.float32)
    edge = np.array(cfg['edge'], dtype=np.float32)
    a1 = np.clip(t / 0.45, 0, 1)
    a2 = np.clip((t - 0.45) / 0.40, 0, 1)
    col = core * (1 - a1)[..., None] + mid * a1[..., None]
    col = col * (1 - a2)[..., None] + edge * a2[..., None]
    depth = cfg.get('depth', 0.16)
    ylin = np.linspace(0, 1, h)[:, None]
    col *= ((1 - depth) + depth * np.clip((ylin - (well['cy'] - 0.18)) * 2.2, 0, 1))[..., None]
    hx, hy = cx - rx * 0.22, cy - ry * 0.28
    hn = ((xx - hx) / max(1, rx * 0.42)) ** 2 + ((yy - hy) / max(1, ry * 0.28)) ** 2
    hi = np.exp(-hn * 2.8) * np.clip(1.05 - t, 0, 1)
    hic = np.array(cfg['hi'], dtype=np.float32)
    col = col * (1 - 0.45 * hi[..., None]) + hic * (0.45 * hi[..., None])
    alpha = np.clip((1.02 - t) / 0.08, 0, 1)
    alpha = np.where(nr <= 1.0, alpha, 0.0)
    alpha = ndimage.gaussian_filter(alpha, 0.8)
    out = np.zeros((h, w, 4), dtype=np.float32)
    out[:, :, :3] = col
    out[:, :, 3] = np.clip(alpha * cfg.get('opacity', 245), 0, 245)
    return out


def punch_oyster_disc():
    """Strip baked soup-bowl rim from 鮮蚵湯; keep oysters + scallion."""
    p = ROOT / 'dish_st_oyster.webp'
    a = np.array(Image.open(p).convert('RGBA')).astype(np.float32)
    rgb, al = a[:, :, :3], a[:, :, 3]
    lum = 0.3 * rgb[:, :, 0] + 0.59 * rgb[:, :, 1] + 0.11 * rgb[:, :, 2]
    sat = rgb.max(2) - rgb.min(2)
    opaque = al > 20
    if opaque.sum() < 40:
        return
    dist_in = ndimage.distance_transform_edt(opaque)
    maxd = float(dist_in.max()) or 1.0
    outer = opaque & (dist_in < maxd * 0.28)
    pale = (lum > 155) & (sat < 70)
    green = (rgb[:, :, 1] > rgb[:, :, 0] + 8) & (rgb[:, :, 1] > rgb[:, :, 2])
    al = np.where(outer & pale & (~green), 0, al)
    dist = ndimage.distance_transform_edt(al > 12)
    al *= np.clip(dist / 2.5, 0, 1)
    a[:, :, 3] = np.clip(al, 0, 255)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').save(p, 'WEBP', quality=90, method=6)
    print('punched oyster disc', p, 'outer pale', int((outer & pale).sum()))


def main():
    for name, cfg in BROTH.items():
        if name == 'broth_oyster':
            print('skip broth_oyster — clear soup is tools/clear_oyster_broth.py')
            continue
        arr = make_broth(cfg)
        out = ROOT / f'{name}.webp'
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA').save(out, 'WEBP', quality=90, method=6)
        print('wrote', out, 'opaque%', float((arr[:, :, 3] > 12).mean()))
    # 鮮蚵湯改畫小牡蠣散在湯裡，不再打圓盤。


if __name__ == '__main__':
    main()
