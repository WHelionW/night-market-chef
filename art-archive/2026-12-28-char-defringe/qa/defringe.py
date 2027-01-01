import numpy as np
from PIL import Image
from scipy import ndimage

def local_inward(rgb, src, radius=6):
    """For every pixel, median-like color of nearest source pixels via distance transform,
    then smooth by averaging source colors in a window, ignoring non-source."""
    _, idx = ndimage.distance_transform_edt(~src, return_indices=True)
    base = rgb[idx[0], idx[1]]
    # window average of source colors
    w = src.astype(np.float32)
    cnt = ndimage.uniform_filter(w, size=radius*2+1)
    acc = np.stack([ndimage.uniform_filter(rgb[:,:,c]*w, size=radius*2+1) for c in range(3)], 2)
    avg = acc / np.maximum(cnt, 1e-4)[:,:,None]
    # if window empty, fall back to nearest
    empty = cnt < 1e-4
    avg[empty] = base[empty]
    return avg

def defringe(path):
    im = np.array(Image.open(path).convert('RGBA')).astype(np.float32)
    al = im[:,:,3].copy()
    rgb = im[:,:,:3].copy()
    vis = al > 16
    lum = rgb.mean(2)
    sat = rgb.max(2) - rgb.min(2)
    d = ndimage.distance_transform_edt(vis)

    # large intentional pale regions (shirts, socks, white hair, eyes)
    pale_all = vis & (lum > 175) & (sat < 70)
    lab, n = ndimage.label(pale_all)
    big = np.zeros_like(pale_all)
    for i in range(1, n+1):
        m = lab == i
        if int(m.sum()) >= 180:
            big |= m
    big = ndimage.binary_dilation(big, iterations=1) & vis & (lum > 150)

    # interior source: opaque, not on the outer 2px rim, not pale-fringe
    interior = (al > 220) & (d >= 3.0)
    src = interior & ~((lum > 190) & (sat < 55) & ~big)
    if src.sum() < 40:
        src = interior
    inward = local_inward(rgb, src, radius=5)
    ilum = inward.mean(2)
    isat = inward.max(2) - inward.min(2)

    # fringe: near boundary, clearly lighter than local inward color
    near = vis & (d <= 4.5) & ~big
    lighter = lum > ilum + 22
    cand = near & lighter & (lum > 130) & ((sat < 95) | (lum > 200))
    # also colored-but-washed edge that is much lighter and less saturated than inward
    washed = near & (lum > ilum + 35) & (sat + 15 < isat) & (lum > 120)
    cand = cand | washed

    out_rgb = rgb.copy()
    out_al = al.copy()

    # outermost thin fringe: remove if very light and thin
    drop = cand & (d <= 1.8) & (lum > ilum + 40)
    out_al[drop] = 0
    recolor = cand & ~drop
    out_rgb[recolor] = inward[recolor]

    # semi-transparent light halo
    semi = (al > 8) & (al < 230) & (d <= 2.8) & ~big
    halo = semi & (lum > 150) & (sat < 85) & (lum > ilum + 15)
    out_al[halo & (al < 140)] = 0
    keep_halo = halo & (al >= 140) & (out_al > 0)
    out_rgb[keep_halo] = inward[keep_halo]

    out = np.dstack([out_rgb, out_al])
    out = np.clip(np.round(out), 0, 255).astype(np.uint8)
    out[out[:,:,3] == 0, :3] = 0
    return out, int(cand.sum()), int(drop.sum()), int(halo.sum())
