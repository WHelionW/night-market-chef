# 結算招牌「開張大吉！」「今日收工」：與首頁「熱炒王」、結算等級同一 IZUMOJI 十六島（Uppurui）。
# 每個字必須在字型 cmap 裡（不組合缺字）。字型檔不進 repo。
# 用法：python3 tools/v531/result_sign.py /path/to/IzumojiUppurui-Regular.ttf www/assets
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont
from scipy.ndimage import distance_transform_edt

TF = sys.argv[1]
OUTDIR = sys.argv[2] if len(sys.argv) > 2 else 'www/assets'
RED_D, RED_DD, YEL, WHITE = (122, 6, 12), (70, 0, 4), (255, 214, 0), (255, 253, 246)
SZ = 200
STEP = 196
# 與 grade_letters.py／signboard.py「熱炒王」同一層厚度（字級 200）
GROW_YEL, GROW_DD, GROW_D = 13, 10, 7

def cmap_of(path):
    f = TTFont(path)
    out = set()
    for t in f['cmap'].tables:
        out.update(t.cmap.keys())
    return out

CMAP = cmap_of(TF)

def require_native(txt):
    miss = [c for c in txt if ord(c) not in CMAP]
    if miss:
        raise SystemExit('十六島 missing native glyphs for %r: %s' % (txt, miss))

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

def grow(mask, r):
    a = np.array(mask) > 100
    return Image.fromarray(((distance_transform_edt(~a) <= r) * 255).astype(np.uint8), 'L')

def solid(c, size):
    return Image.new('RGBA', size, c + (255,) if len(c) == 3 else c)

def phrase(txt, name):
    require_native(txt)
    glyphs = [ink_char(ch, SZ) for ch in txt]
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
    phrase('今日收工', 'sign_close.webp')
