#!/usr/bin/env python3
"""Split steamer / soup-bowl / claypot art into a back (full vessel) + front lip overlay
so plated food can sit in the inner well, then be occluded by the near rim."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / 'www' / 'assets'
OUT = Path('/opt/cursor/artifacts')
OUT.mkdir(parents=True, exist_ok=True)

# cut: fraction of inner-ellipse ry below center where the front lip starts.
# food well: ellipse of the inner opening, as fractions of image w/h.
CUTS = {
    'vessel_steamer': {'cut': 0.18, 'food': 'dish_s_crab'},
    'vessel_bowl':    {'cut': 0.22, 'food': 'dish_st_clam_garlic'},
    'vessel_claypot': {'cut': 0.10, 'food': 'dish_st_lamb'},
}


def load(name):
    return np.array(Image.open(ROOT / f'{name}.webp').convert('RGBA'))


def inner_ellipse(a):
    """Largest bright-or-dark interior blob treated as the opening, fit as an ellipse."""
    h, w = a.shape[:2]
    alpha = a[:, :, 3] > 24
    ys, xs = np.where(alpha)
    if not len(xs):
        return w / 2, h / 2, w * 0.35, h * 0.22
    # Interior = opaque pixels that are not near the silhouette edge
    from scipy import ndimage
    er = ndimage.binary_erosion(alpha, iterations=6)
    if er.sum() < 80:
        er = ndimage.binary_erosion(alpha, iterations=3)
    # Prefer the upper-middle interior (3/4 view openings sit high)
    yy, xx = np.where(er)
    if not len(xx):
        yy, xx = ys, xs
    # Weight upper half more
    wt = np.clip(1.4 - (yy / max(1, h)), 0.2, 1.4)
    cx = float(np.average(xx, weights=wt))
    cy = float(np.average(yy, weights=wt))
    # Robust radii from interior percentiles
    rx = float(np.percentile(np.abs(xx - cx), 88))
    ry = float(np.percentile(np.abs(yy - cy), 78))
    rx = max(rx, w * 0.22)
    ry = max(ry, h * 0.10)
    return cx, cy, rx, ry


def front_mask(a, cx, cy, rx, ry, cut):
    h, w = a.shape[:2]
    yy, xx = np.ogrid[:h, :w]
    # Below a slightly curved cut following the lower opening ellipse
    # y_cut(x) = cy + ry * cut + extra bulge toward the front (positive y)
    dx = (xx - cx) / max(1, rx)
    ycut = cy + ry * cut + ry * 0.55 * np.clip(1 - dx * dx, 0, 1)
    opaque = a[:, :, 3] > 24
    # Keep the near wall / lip / body; drop the far interior (that's the well)
    front = opaque & (yy >= ycut)
    return front


def apply_mask(a, mask):
    out = a.copy()
    out[:, :, 3] = np.where(mask, a[:, :, 3], 0)
    return out


def save_webp(arr, path):
    Image.fromarray(arr, 'RGBA').save(path, 'WEBP', quality=90, method=6)
    print('wrote', path, arr.shape)


def composite_preview(back, food_name, cx, cy, rx, ry, front, tag):
    food = load(food_name)
    h, w = back.shape[:2]
    fh, fw = food.shape[:2]
    # Fit food into 86% of the inner ellipse
    scale = min((2 * rx * 0.86) / fw, (2 * ry * 0.90) / fh)
    nw, nh = max(1, int(fw * scale)), max(1, int(fh * scale))
    fim = Image.fromarray(food, 'RGBA').resize((nw, nh), Image.Resampling.LANCZOS)
    # Sit slightly below ellipse center so the front lip covers the bottom
    fx = int(cx - nw / 2)
    fy = int(cy - nh / 2 + ry * 0.18)
    canvas = Image.fromarray(back, 'RGBA')
    canvas.alpha_composite(fim, (fx, fy))
    canvas.alpha_composite(Image.fromarray(front, 'RGBA'))
    canvas.save(OUT / f'vessel_in_{tag}.png')
    print('preview', tag, 'well', round(cx), round(cy), round(rx), round(ry))


def main():
    wells = {}
    try:
        from scipy import ndimage  # noqa: F401
    except ImportError:
        import subprocess, sys
        subprocess.check_call([sys.executable, '-m', 'pip', 'install', 'scipy', '-q'])
        from scipy import ndimage  # noqa: F401

    for name, cfg in CUTS.items():
        a = load(name)
        cx, cy, rx, ry = inner_ellipse(a)
        h, w = a.shape[:2]
        wells[name] = {
            'cx': round(cx / w, 4), 'cy': round(cy / h, 4),
            'rx': round(rx / w, 4), 'ry': round(ry / h, 4),
        }
        mask = front_mask(a, cx, cy, rx, ry, cfg['cut'])
        # Feather the cut so the lip isn't a hard seam
        from scipy.ndimage import gaussian_filter
        soft = gaussian_filter(mask.astype(np.float32), 0.8)
        front = a.copy()
        front[:, :, 3] = np.clip(a[:, :, 3] * soft, 0, 255).astype(np.uint8)
        save_webp(front, ROOT / f'{name}_front.webp')
        composite_preview(a, cfg['food'], cx, cy, rx, ry, front, name.replace('vessel_', ''))
        print(name, 'well frac', wells[name], 'front opaque', float((front[:, :, 3] > 24).mean()))

    print('WELLS', wells)


if __name__ == '__main__':
    main()
