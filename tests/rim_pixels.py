#!/usr/bin/env python3
"""Compare pass-slot screenshots with vs without food on the front-rim band.

Exit 0 if every pair's rim pixels match; prints FAIL lines otherwise.
Usage: python3 tests/rim_pixels.py /path/to/dir
Expects <id>_with.png, <id>_without.png, and reads vessel wells from data.js
via the sidecar <id>_meta.json {front, cx, cy, rx, ry, vessel}.
"""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'www' / 'assets'


def load_rgba(p):
    return np.array(Image.open(p).convert('RGBA'))


def rim_mask(h, w, meta):
    front_name = meta.get('front')
    cx, cy, rx, ry = meta['cx'], meta['cy'], meta['rx'], meta['ry']
    yy, xx = np.ogrid[:h, :w]
    nr = ((xx - cx * w) / max(1, rx * w)) ** 2 + ((yy - cy * h) / max(1, ry * h)) ** 2
    # annulus just outside the inner opening (the visible lip)
    annulus = (nr >= 1.0) & (nr <= 1.20) & (yy >= cy * h - 2)
    mask = annulus
    if front_name:
        fp = ROOT / f'{front_name}.webp'
        if fp.exists():
            fr = np.array(Image.open(fp).convert('RGBA').resize((w, h), Image.NEAREST))
            mask = mask | (fr[:, :, 3] > 80)
    return mask


def compare(with_p, without_p, meta):
    a = load_rgba(with_p)
    b = load_rgba(without_p)
    if a.shape != b.shape:
        return f'shape {a.shape} != {b.shape}'
    h, w = a.shape[:2]
    mask = rim_mask(h, w, meta)
    n = int(mask.sum())
    if n < 20:
        return f'rim band too small ({n} px)'
    da = np.abs(a[:, :, :3].astype(int) - b[:, :, :3].astype(int)).max(2)
    hit = da[mask]
    # antialias fringe on the lip: allow a few mismatched pixels
    bad = int((hit > 14).sum())
    frac = bad / n
    mx = int(hit.max()) if len(hit) else 0
    if frac > 0.035 and bad > 18:
        return f'{bad}/{n} rim px differ (max Δ={mx}, {frac:.1%})'
    return None


def main():
    d = Path(sys.argv[1] if len(sys.argv) > 1 else '/opt/cursor/artifacts/rim')
    fails = []
    metas = sorted(d.glob('*_meta.json'))
    if not metas:
        print('FAIL no rim meta in', d)
        sys.exit(1)
    for mp in metas:
        meta = json.loads(mp.read_text())
        id_ = mp.name.replace('_meta.json', '')
        err = compare(d / f'{id_}_with.png', d / f'{id_}_without.png', meta)
        if err:
            fails.append(f'{id_}: {err}')
            print('FAIL', id_, err)
        else:
            print('ok', id_)
    if fails:
        print(f'{len(fails)} rim failures')
        sys.exit(1)
    print(f'{len(metas)} dishes rim-ok')


if __name__ == '__main__':
    main()
