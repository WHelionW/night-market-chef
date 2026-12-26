"""把產生的角色圖（洋紅底）去背、縮放並對齊到原素材 300x480 畫布。
走姿：身高（不含帽子用整體 bbox）與腳底中心對齊原圖；坐／吃姿：以紅色板凳對齊原圖板凳。
用法：python3 fit_generated.py <generated.jpg> <original.webp> <pose> <out.webp> [height_scale]
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

def key(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    # magenta-ness: r and b high, g low
    m = np.minimum(r, b) - g
    alpha = np.clip((150 - m) / 70.0, 0, 1)   # m>=150 fully bg, m<=80 fully fg
    # despill: where partially transparent, pull r/b down toward g-ish
    spill = np.clip(np.minimum(r, b) - np.maximum(g, 0) - 40, 0, None) * (1 - alpha) * 0 
    out = np.dstack([im, alpha * 255])
    # remove magenta tint from edge pixels
    edge = (alpha > 0) & (alpha < 1)
    k = np.minimum(r, b)
    for ch in (0, 2):
        c = out[..., ch]
        c[edge] = np.minimum(c[edge], g[edge] + (c[edge] - g[edge]) * alpha[edge])
    # drop small specks
    fg = alpha > 0.5
    lab, n = nd.label(fg)
    if n > 1:
        sizes = nd.sum(fg, lab, range(1, n + 1))
        keep = np.isin(lab, 1 + np.nonzero(sizes >= max(200, sizes.max() * 0.01))[0])
        out[..., 3] *= nd.binary_dilation(keep, iterations=2)
    return out

def bbox(a, th=64):
    ys = np.nonzero((a > th).any(1))[0]; xs = np.nonzero((a > th).any(0))[0]
    return xs.min(), ys.min(), xs.max(), ys.max()

def stool(img):
    r, g, b, al = [img[..., i].astype(np.float32) for i in range(4)]
    red = (al > 100) & (r > g + 60) & (r > b + 50) & (r > 150) & (g < 110)
    H = img.shape[0]
    red[: int(H * 0.6)] = False
    lab, n = nd.label(red)
    if n == 0: return None
    sizes = nd.sum(red, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.nonzero(sizes >= sizes.max() * 0.08)[0])
    ys, xs = np.nonzero(keep)
    return xs.min(), ys.min(), xs.max(), ys.max()

def place(src, scale, dx, dy, W=300, H=480):
    im = Image.fromarray(np.clip(src, 0, 255).astype(np.uint8), 'RGBA')
    # premultiply to avoid dark fringes when resizing
    nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    im = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    canvas.alpha_composite(im, (round(dx), round(dy))) if dx >= 0 and dy >= 0 else canvas.paste(im, (round(dx), round(dy)), im)
    return canvas

def fit(gen, orig, pose, hs=1.0):
    g = key(gen)
    o = np.asarray(Image.open(orig).convert('RGBA'))
    if pose == 'walk':
        ox0, oy0, ox1, oy1 = bbox(o[..., 3]); gx0, gy0, gx1, gy1 = bbox(g[..., 3])
        s = (oy1 - oy0) * hs / (gy1 - gy0)
        # feet centre: centre of lowest 25px
        def footc(a, y1):
            xs = np.nonzero((a[y1 - 25:y1 + 1] > 64).any(0))[0]; return (xs.min() + xs.max()) / 2
        ocx, gcx = footc(o[..., 3], oy1), footc(g[..., 3], gy1)
        return place(g, s, ocx - gcx * s, oy1 - gy1 * s)
    # 坐／吃姿：整體高度對齊原圖，板凳腳（底部 12% 的紅色像素）中心 x 對齊原圖板凳
    def stoolx(img):
        a = img[..., 3]; x0, y0, x1, y1 = bbox(a)
        band = img[y1 - int((y1 - y0) * .12):y1 + 1].astype(np.float32)
        r, g, b, al = [band[..., i] for i in range(4)]
        red = (al > 100) & (r > g + 60) & (r > b + 50) & (r > 140)
        xs = np.nonzero(red.any(0))[0]
        return (xs.min() + xs.max()) / 2 if len(xs) else (x0 + x1) / 2
    ox0, oy0, ox1, oy1 = bbox(o[..., 3]); gx0, gy0, gx1, gy1 = bbox(g[..., 3])
    s = (oy1 - oy0) * hs / (gy1 - gy0)
    ocx, gcx = stoolx(o), stoolx(g)
    return place(g, s, ocx - gcx * s, oy1 - gy1 * s)

if __name__ == '__main__':
    gen, orig, pose, out = sys.argv[1:5]
    hs = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
    fit(gen, orig, pose, hs).save(out, quality=95, method=6)
    print('ok', out)
