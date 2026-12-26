import os, numpy as np
from PIL import Image
from scipy import ndimage

W, H = 300, 480
MARGIN = 6

def remove_white_bg(rgb_im):
    arr = np.array(rgb_im.convert('RGB')).astype(np.float32)
    dist = np.sqrt(np.sum((255.0 - arr) ** 2, axis=2))
    near_white = dist < 28.0
    labeled, _ = ndimage.label(near_white)
    border_labels = set(np.unique(np.concatenate([
        labeled[0, :], labeled[-1, :], labeled[:, 0], labeled[:, -1]
    ]))) - {0}
    bg_mask = np.isin(labeled, list(border_labels))
    alpha = np.where(bg_mask, 0.0, 255.0)
    ring1 = ndimage.binary_dilation(bg_mask, iterations=1) & (~bg_mask)
    fringe = ring1 & (dist < 65.0)
    alpha[fringe] = np.clip((dist[fringe] - 18.0) / 47.0 * 255.0, 0, 255)
    out_rgb = arr.copy()
    semi = (alpha > 0) & (alpha < 250)
    a_f = np.maximum(alpha[semi] / 255.0, 0.15)[:, None]
    out_rgb[semi] = np.clip((arr[semi] - 255.0 * (1.0 - a_f)) / a_f, 0, 255)
    return np.dstack([out_rgb, alpha]).astype(np.uint8)

def segment_strip(path, expected_count, keep_indices):
    im = Image.open(path).convert('RGB')
    rgba = remove_white_bg(im)
    a = rgba[..., 3]
    col_cnt = (a > 64).sum(axis=0)
    # Try progressively smaller closing kernels until we get exact expected_count
    runs = None
    for k in [5, 3, 1]:
        col_has = col_cnt > 2
        if k > 1:
            col_has = ndimage.binary_closing(col_has, structure=np.ones(k))
        cur, in_r, st = [], False, 0
        for x in range(len(col_has)):
            if col_has[x] and not in_r:
                in_r = True; st = x
            elif not col_has[x] and in_r:
                in_r = False
                if x - st > 60: cur.append((st, x))
        if in_r and len(col_has) - st > 60: cur.append((st, len(col_has)))
        if len(cur) == expected_count:
            runs = cur
            break
    if runs is None:
        # Fallback: split by connected components of foreground > 1% of image area
        lbl, n = ndimage.label(a > 64)
        sizes = ndimage.sum(a > 64, lbl, range(1, n + 1))
        big = sorted([(i+1, sz) for i, sz in enumerate(sizes) if sz > 5000], key=lambda t: t[1], reverse=True)[:expected_count]
        boxes = []
        for l_id, _ in big:
            ys, xs = np.where(lbl == l_id)
            boxes.append((int(xs.min()), int(xs.max())+1, l_id))
        boxes.sort(key=lambda t: t[0])
        print(f"{os.path.basename(path)}: CC-segmented {len(boxes)} figures: {[(b[0],b[1]) for b in boxes]}")
        res = {}
        for idx, cid in keep_indices.items():
            x0, x1, l_id = boxes[idx]
            sub = rgba[:, x0:x1, :].copy()
            sub[lbl[:, x0:x1] != l_id, 3] = 0
            res[cid] = sub
        return res

    print(f"{os.path.basename(path)}: found {len(runs)} figures (expected {expected_count}): {runs}")
    res = {}
    for idx, cid in keep_indices.items():
        x0, x1 = runs[idx]
        sub = rgba[:, x0:x1, :].copy()
        lbl, n = ndimage.label(sub[..., 3] > 32)
        if n > 1:
            sizes = ndimage.sum(sub[..., 3] > 32, lbl, range(1, n + 1))
            max_sz = max(sizes)
            keep_lbls = [i + 1 for i, sz in enumerate(sizes) if sz > max_sz * 0.01]
            sub[~np.isin(lbl, keep_lbls), 3] = 0
        res[cid] = sub
    return res

def fit_300x480(rgba, out_path, pose='walk'):
    a = rgba[..., 3]
    ys, xs = np.where(a > 64)
    y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
    crop = Image.fromarray(rgba[y0:y1+1, x0:x1+1, :], 'RGBA')
    gw, gh = crop.size
    target_h = 385 if pose == 'walk' else 365
    s = min(target_h / gh, (W - 2 * MARGIN) / gw)
    nw, nh = int(round(gw * s)), int(round(gh * s))
    resized = crop.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ox = (W - nw) // 2
    oy = (471 if pose == 'walk' else 468) - nh
    if oy < MARGIN: oy = MARGIN
    canvas.paste(resized, (ox, oy), resized)
    ca = np.array(canvas)[..., 3]
    edge_bad = bool(
        (ca[:2, :] > 20).any() or (ca[-2:, :] > 20).any() or
        (ca[:, :2] > 20).any() or (ca[:, -2:] > 20).any()
    )
    canvas.save(out_path, 'WEBP', quality=95, method=6)
    return (ox, oy, nw, nh), edge_bad

def measure_sprite(path, ht):
    im = Image.open(path).convert('RGBA')
    arr = np.array(im)
    a = arr[..., 3]
    ys, xs = np.where(a > 64)
    y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
    fig_h = y1 - y0 + 1
    r, g, b = arr[..., 0].astype(int), arr[..., 1].astype(int), arr[..., 2].astype(int)
    # Include both light/warm peachy-tan AND deep warm brown skin (for exch!)
    skin_light = (a > 180) & (r > 165) & (g > 110) & (b > 70) & (r > g) & (g >= b - 10) & ((r - b) > 20) & ((r - g) < 95)
    skin_dark  = (a > 180) & (r > 115) & (r <= 185) & (g > 65) & (g < 130) & (b > 30) & (b < 85) & (r > g + 20) & (g > b + 15)
    skin = skin_light | skin_dark
    head_y_max = y0 + int(fig_h * 0.34)
    skin_head = np.zeros_like(skin)
    skin_head[y0:head_y_max, :] = skin[y0:head_y_max, :]
    row_widths = {}
    for y in range(y0, head_y_max):
        cols = np.where(skin_head[y])[0]
        if len(cols) >= 10:
            row_widths[y] = (int(cols.min()), int(cols.max()), int(cols.max() - cols.min() + 1), len(cols))
    if row_widths:
        max_w = max(v[2] for v in row_widths.values())
        face_ys = sorted([y for y, v in row_widths.items() if v[2] >= max(14, max_w * 0.48)])
        best_block, cur = [], []
        for y in face_ys:
            if not cur or y - cur[-1] <= 3: cur.append(y)
            else:
                if len(cur) > len(best_block): best_block = cur
                cur = [y]
        if len(cur) > len(best_block): best_block = cur
        fy0, fy1 = best_block[0], best_block[-1]
        face_w = float(np.percentile([row_widths[y][2] for y in best_block], 85))
        face_h = float(fy1 - fy0 + 1)
    else:
        face_w, face_h = 0.0, 0.0

    calf_ws = []
    for frac in np.linspace(0.79, 0.87, 9):
        yy = y0 + int(fig_h * frac)
        row = a[yy] > 128
        runs, in_r, st = [], False, 0
        for x in range(len(row)):
            if row[x] and not in_r: in_r = True; st = x
            elif not row[x] and in_r:
                in_r = False
                if x - st >= 5: runs.append(x - st)
        if in_r and len(row) - st >= 5: runs.append(len(row) - st)
        if runs: calf_ws.append(min(runs) if len(runs) >= 2 else runs[0] * 0.5)
    calf_w = float(np.median(calf_ws)) if calf_ws else 0.0

    arm_ws = []
    for frac in np.linspace(0.45, 0.58, 10):
        yy = y0 + int(fig_h * frac)
        row = a[yy] > 128
        runs, in_r, st = [], False, 0
        for x in range(len(row)):
            if row[x] and not in_r: in_r = True; st = x
            elif not row[x] and in_r:
                in_r = False
                if x - st >= 4: runs.append(x - st)
        if in_r and len(row) - st >= 4: runs.append(len(row) - st)
        if len(runs) >= 2: arm_ws.append(sorted(runs)[-2])
    arm_w = float(np.median(arm_ws)) if arm_ws else 0.0

    sc = ht * (385.0 / fig_h)
    return {
        'ht': ht, 'fig_h': fig_h,
        'faceW': round(face_w * sc, 1), 'faceH': round(face_h * sc, 1),
        'faceArea': round(face_w * sc * face_h * sc, 0),
        'armW': round(arm_w * sc, 1), 'calfW': round(calf_w * sc, 1),
    }
