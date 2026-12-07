# 結算招牌「開張大吉！」「今天打烊囉」：與首頁「熱炒王」、結算等級同一 IZUMOJI 十六島（Uppurui）。
# 字型沒有「烊／囉」，用同字型「火+羊」「口+羅」組成（字型檔不進 repo）。
# 用法：python3 tools/v531/result_sign.py /path/to/IzumojiUppurui-Regular.ttf www/assets
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import distance_transform_edt

TF = sys.argv[1]
OUTDIR = sys.argv[2] if len(sys.argv) > 2 else 'www/assets'
RED_D, RED_DD, YEL, WHITE = (122, 6, 12), (70, 0, 4), (255, 214, 0), (255, 253, 246)
SZ = 200
STEP = 196
# 與 grade_letters.py／signboard.py「熱炒王」同一層厚度（字級 200）
GROW_YEL, GROW_DD, GROW_D = 13, 10, 7

def FT(sz):
    return ImageFont.truetype(TF, sz)

def ink_char(ch, sz):
    f = FT(sz)
    cw = sz * 2
    g = Image.new('L', (cw, cw), 0)
    ImageDraw.Draw(g).text((sz // 2, sz // 2), ch, font=f, fill=255)
    bb = g.getbbox()
    if not bb:
        raise SystemExit('no glyph for %r in 十六島' % ch)
    return g.crop(bb)

def _fit_h(mask, h, max_w):
    s = h / mask.size[1]
    w = max(1, int(round(mask.size[0] * s)))
    if w > max_w:
        w = max_w
        h = max(1, int(round(mask.size[1] * (max_w / mask.size[0]))))
    return mask.resize((w, h), Image.LANCZOS)

def compose_lr(left, right, sz, left_frac=0.34, overlap=0.08):
    """左偏旁 + 右聲符，墨跡取聯集，排進一個字格。"""
    cell = sz + 28
    acc = np.zeros((cell, cell), dtype=np.uint8)
    L = ink_char(left, sz)
    R = ink_char(right, sz)
    th = int(sz * 0.96)
    lw = int(sz * left_frac)
    rw = int(sz * (1.0 - left_frac + overlap))
    Ls = _fit_h(L, th, lw + 8)
    Rs = _fit_h(R, th, rw)
    ly = (cell - Ls.size[1]) // 2
    ry = (cell - Rs.size[1]) // 2
    lx = 4
    rx = lx + int(sz * left_frac) - int(sz * overlap)
    def stamp(img, x, y):
        a = np.array(img)
        x2, y2 = min(cell, x + a.shape[1]), min(cell, y + a.shape[0])
        acc[y:y2, x:x2] = np.maximum(acc[y:y2, x:x2], a[: y2 - y, : x2 - x])
    stamp(Ls, lx, ly)
    stamp(Rs, rx, ry)
    m = Image.fromarray(acc, 'L')
    bb = m.getbbox()
    return m.crop(bb)

def glyph(ch, sz):
    if ch == '烊':
        return compose_lr('火', '羊', sz, 0.34, 0.10)
    if ch == '囉':
        return compose_lr('口', '羅', sz, 0.30, 0.10)
    return ink_char(ch, sz)

def grow(mask, r):
    a = np.array(mask) > 100
    return Image.fromarray(((distance_transform_edt(~a) <= r) * 255).astype(np.uint8), 'L')

def solid(c, size):
    return Image.new('RGBA', size, c + (255,) if len(c) == 3 else c)

def phrase(txt, name):
    glyphs = [glyph(ch, SZ) for ch in txt]
    pad = GROW_YEL * 3 + 18
    W = pad * 2 + STEP * len(glyphs)
    H = pad * 2 + SZ + 48
    raw = Image.new('L', (W, H), 0)
    y0 = pad + 10
    for i, g in enumerate(glyphs):
        s = min(1.0, (STEP - 10) / g.size[0], (SZ + 10) / g.size[1])
        g2 = g.resize((max(1, int(g.size[0] * s)), max(1, int(g.size[1] * s))), Image.LANCZOS)
        x = pad + i * STEP + (STEP - g2.size[0]) // 2
        y = y0 + (SZ + 10 - g2.size[1]) // 2
        raw.paste(g2, (x, y), g2)
    t = raw
    size = (W, H)
    S = Image.new('RGBA', size, 0)
    sh = Image.fromarray(np.roll(np.array(grow(t, 12)), (6, 4), (0, 1)), 'L').filter(ImageFilter.GaussianBlur(3))
    layers = [
        (sh, (60, 0, 0, 150)),
        (grow(t, GROW_YEL), YEL),
        (grow(t, GROW_DD), RED_DD),
        (grow(t, GROW_D), RED_D),
        (t, WHITE),
    ]
    for mask, col in layers:
        S.alpha_composite(Image.composite(solid(col, size), Image.new('RGBA', size, 0), mask))
    bb = S.getbbox()
    p = 8
    S = S.crop((max(0, bb[0] - p), max(0, bb[1] - p), min(W, bb[2] + p), min(H, bb[3] + p)))
    path = os.path.join(OUTDIR, name)
    S.save(path, 'WEBP', quality=92, method=6)
    print(txt, S.size, path)
    return S

if __name__ == '__main__':
    phrase('開張大吉！', 'sign_open.webp')
    phrase('今天打烊囉', 'sign_close.webp')
