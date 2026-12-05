#!/usr/bin/env python3
"""Crop character webps to alpha, punch leftover magenta, scale visible
body (head-to-toe, ignoring thin props like a mop) to CHAR_BODY_H, and
pad to a uniform canvas with feet at the bottom."""
from __future__ import annotations
from collections import defaultdict, deque
from pathlib import Path
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'www' / 'assets'
CANVAS_W, CANVAS_H = 300, 480
BODY_H = 380
FOOT_PAD = 8
ALPHA_THR = 16

def is_magenta(rgb: np.ndarray) -> np.ndarray:
    r = rgb[..., 0].astype(np.int16)
    g = rgb[..., 1].astype(np.int16)
    b = rgb[..., 2].astype(np.int16)
    dist = np.abs(r - 255) + np.abs(g - 0) + np.abs(b - 255)
    strong = dist < 90
    chroma = (r + b - 2 * g) > 200
    bright = np.maximum(r, b) > 90
    return strong | (chroma & bright)

def punch(arr: np.ndarray) -> np.ndarray:
    h, w, _ = arr.shape
    trans = (arr[..., 3] < ALPHA_THR) | is_magenta(arr[..., :3])
    vis = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        q.append((0, x)); q.append((h - 1, x))
    for y in range(h):
        q.append((y, 0)); q.append((y, w - 1))
    while q:
        y, x = q.popleft()
        if y < 0 or x < 0 or y >= h or x >= w or vis[y, x]:
            continue
        if not trans[y, x]:
            continue
        vis[y, x] = True
        q.append((y - 1, x)); q.append((y + 1, x)); q.append((y, x - 1)); q.append((y, x + 1))
    out = arr.copy()
    out[vis, 3] = 0
    out[out[..., 3] == 0, :3] = 0
    return out

def alpha_bbox(a: np.ndarray, thr: int = ALPHA_THR):
    ys, xs = np.where(a >= thr)
    if len(xs) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1

def body_yrange(a: np.ndarray):
    row = (a >= ALPHA_THR).sum(axis=1)
    mx = int(row.max()) if row.size else 0
    if mx == 0:
        return None
    minw = max(12, int(mx * 0.18))
    ys = np.where(row >= minw)[0]
    if len(ys) == 0:
        ys = np.where(row > 0)[0]
    return int(ys[0]), int(ys[-1])

def load_clean(path: Path):
    im = Image.open(path).convert('RGBA')
    arr = punch(np.array(im))
    return arr

def process_group(items: list[tuple[str, Path, np.ndarray]], scale: float, out_dir: Path):
    info = []
    for name, path, arr in items:
        a = arr[..., 3]
        box = alpha_bbox(a)
        if not box:
            print('skip empty', path)
            continue
        x0, y0, x1, y1 = box
        crop = arr[y0:y1, x0:x1]
        ch, cw = crop.shape[:2]
        sc = scale
        new_w = max(1, int(round(cw * sc)))
        new_h = max(1, int(round(ch * sc)))
        # fit vertically if props would clip
        max_h = CANVAS_H - FOOT_PAD
        if new_h > max_h:
            sc = max_h / ch
            new_w = max(1, int(round(cw * sc)))
            new_h = max(1, int(round(ch * sc)))
        max_w = CANVAS_W - 4
        if new_w > max_w:
            sc2 = max_w / new_w
            new_w = max(1, int(round(new_w * sc2)))
            new_h = max(1, int(round(new_h * sc2)))
        spr = Image.fromarray(crop, 'RGBA').resize((new_w, new_h), Image.Resampling.LANCZOS)
        canvas = Image.new('RGBA', (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
        x = (CANVAS_W - new_w) // 2
        y = CANVAS_H - FOOT_PAD - new_h
        if y < 0:
            y = 0
        canvas.alpha_composite(spr, (x, y))
        dest = out_dir / path.name
        canvas.save(dest, 'WEBP', quality=90, method=6, exact=True)
        by = body_yrange(np.array(canvas)[..., 3])
        bh = (by[1] - by[0] + 1) if by else 0
        info.append((path.name, arr.shape[1], arr.shape[0], new_w, new_h, bh, dest.stat().st_size))
        print(f'  {path.name:28} {arr.shape[1]}x{arr.shape[0]} -> {CANVAS_W}x{CANVAS_H} body={bh} bytes={dest.stat().st_size}')
    return info

def main():
    files = []
    for p in sorted(ASSETS.glob('c_*_walk.webp')):
        files.append(p)
    for p in sorted(ASSETS.glob('c_*_sit.webp')):
        files.append(p)
    for p in sorted(ASSETS.glob('c_*_eat.webp')):
        files.append(p)
    for p in sorted(ASSETS.glob('h_*.webp')):
        files.append(p)
    helper = ASSETS / 'helper.webp'
    if helper.exists():
        files.append(helper)

    loaded = []
    for p in files:
        arr = load_clean(p)
        loaded.append((p.stem, p, arr))

    groups = defaultdict(list)
    for stem, p, arr in loaded:
        if stem.startswith('c_'):
            # c_<id>_<pose>
            parts = stem.split('_')
            pose = parts[-1]
            cid = '_'.join(parts[1:-1])
            groups[('char', cid)].append((pose, p, arr))
        else:
            groups[('help', stem)].append(('stand', p, arr))

    print(f'canvas {CANVAS_W}x{CANVAS_H} body target {BODY_H}  n={len(loaded)}')
    for key, items in sorted(groups.items()):
        # scale from walk (or the only stand sprite)
        ref = None
        for pose, p, arr in items:
            if pose in ('walk', 'stand'):
                ref = arr
                break
        if ref is None:
            ref = items[0][2]
        yr = body_yrange(ref[..., 3])
        if not yr:
            print('no body', key)
            continue
        src_h = yr[1] - yr[0] + 1
        scale = BODY_H / src_h
        print(f'{key[0]} {key[1]:16} src_body={src_h} scale={scale:.3f}')
        process_group([(p.name, p, arr) for _, p, arr in items], scale, ASSETS)

if __name__ == '__main__':
    main()
