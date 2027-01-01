import os, json, numpy as np
from PIL import Image
from scipy import ndimage

W, H = 300, 480
MARGIN = 6
TARGET_H = 385

with open('/workspace/qa-ui/v714_pilot/baseline_v713_metrics.json') as f:
    base_data = json.load(f)
ht_map = base_data['ht_map']

def remove_white_bg(rgb_im):
    """Clean flood-fill white background removal with soft anti-aliased edge matting (no white halo)."""
    arr = np.array(rgb_im.convert('RGB')).astype(np.float32)
    h, w, _ = arr.shape
    # Distance from pure white (255,255,255)
    dist = np.sqrt(np.sum((255.0 - arr) ** 2, axis=2))
    # Exterior background seed: pixels near white (dist < 28) connected to border
    near_white = dist < 28.0
    labeled, _ = ndimage.label(near_white)
    border_labels = set(np.unique(np.concatenate([
        labeled[0, :], labeled[-1, :], labeled[:, 0], labeled[:, -1]
    ]))) - {0}
    bg_mask = np.isin(labeled, list(border_labels))

    # Build alpha: 0 on bg_mask, 255 on interior, soft feather on 1-2px transition ring
    alpha = np.where(bg_mask, 0.0, 255.0)
    # Dilate bg_mask by 2px to find boundary pixels that might have JPEG/anti-alias white fringe
    ring = ndimage.binary_dilation(bg_mask, iterations=2) & (~bg_mask)
    # On ring pixels that are fairly bright & low-saturation (white fringe), scale alpha by dist
    # Preserve genuine white clothing (socks/shirt) which are bordered by dark brown outlines!
    # Only feather pixels whose dist < 55 (very close to white) on the immediate 1px outer ring
    ring1 = ndimage.binary_dilation(bg_mask, iterations=1) & (~bg_mask)
    fringe = ring1 & (dist < 65.0)
    alpha[fringe] = np.clip((dist[fringe] - 18.0) / 47.0 * 255.0, 0, 255)

    # Decontaminate RGB on semi-transparent fringe pixels (un-premultiply against white)
    out_rgb = arr.copy()
    semi = (alpha > 0) & (alpha < 250)
    a_f = np.maximum(alpha[semi] / 255.0, 0.15)[:, None]
    out_rgb[semi] = np.clip((arr[semi] - 255.0 * (1.0 - a_f)) / a_f, 0, 255)

    rgba = np.dstack([out_rgb, alpha]).astype(np.uint8)
    return rgba

def segment_strip(path, expected_count, keep_indices):
    """Segment horizontal lineup strip into N connected characters (left to right) and return dict idx->RGBA crop."""
    im = Image.open(path).convert('RGB')
    rgba = remove_white_bg(im)
    a = rgba[..., 3]
    # Project onto x-axis to split characters cleanly
    col_has = (a > 64).sum(axis=0) > 4
    # Close tiny gaps (<= 10px) within a single character
    col_has = ndimage.binary_closing(col_has, structure=np.ones(11))
    runs, in_r, st = [], False, 0
    for x in range(len(col_has)):
        if col_has[x] and not in_r:
            in_r = True; st = x
        elif not col_has[x] and in_r:
            in_r = False
            if x - st > 60: runs.append((st, x))
    if in_r and len(col_has) - st > 60: runs.append((st, len(col_has)))
    print(f"{os.path.basename(path)}: found {len(runs)} figures (expected {expected_count}): {runs}")
    assert len(runs) == expected_count, f"Expected {expected_count}, got {len(runs)}"

    res = {}
    for idx, cid in keep_indices.items():
        x0, x1 = runs[idx]
        sub = rgba[:, x0:x1, :]
        # Remove any tiny disconnected specks
        lbl, n = ndimage.label(sub[..., 3] > 32)
        if n > 1:
            sizes = ndimage.sum(sub[..., 3] > 32, lbl, range(1, n + 1))
            max_sz = max(sizes)
            keep_lbls = [i + 1 for i, sz in enumerate(sizes) if sz > max_sz * 0.01]
            mask = np.isin(lbl, keep_lbls)
            sub = sub.copy()
            sub[~mask, 3] = 0
        res[cid] = sub
    return res

def fit_300x480(rgba, out_path):
    a = rgba[..., 3]
    ys, xs = np.where(a > 64)
    y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
    crop = Image.fromarray(rgba[y0:y1+1, x0:x1+1, :], 'RGBA')
    gw, gh = crop.size
    s = min(TARGET_H / gh, (W - 2 * MARGIN) / gw)
    nw, nh = int(round(gw * s)), int(round(gh * s))
    resized = crop.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    # Feet at y = 471 (same baseline as #34 tourist/auntie/newres)
    ox = (W - nw) // 2
    oy = 471 - nh
    if oy < MARGIN: oy = MARGIN
    canvas.paste(resized, (ox, oy), resized)
    ca = np.array(canvas)[..., 3]
    edge_bad = bool(
        (ca[:2, :] > 20).any() or (ca[-2:, :] > 20).any() or
        (ca[:, :2] > 20).any() or (ca[:, -2:] > 20).any()
    )
    canvas.save(out_path, 'WEBP', quality=95, method=6)
    return (ox, oy, nw, nh), edge_bad

# Segment all 3 strips
crops = {}
crops.update(segment_strip('/workspace/qa-ui/v714_pilot/raw/stripA_pass1.jpg', 5, {1: 'kid', 2: 'granny', 3: 'rschoolgirl'}))
crops.update(segment_strip('/workspace/qa-ui/v714_pilot/raw/stripB_pass1.jpg', 5, {1: 'student', 2: 'jptour', 3: 'rnurse'}))
crops.update(segment_strip('/workspace/qa-ui/v714_pilot/raw/stripC_pass1.jpg', 4, {1: 'rstudent', 2: 'lady'}))

for cid, sub in crops.items():
    out_p = f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_p1.webp'
    box, bad = fit_300x480(sub, out_p)
    print(f"  fitted {cid:12s}: box={box}, edge_bad={bad}")
