# 結算 S/A/B/C/D：用與首頁「熱炒王」相同的 IZUMOJI 十六島（Uppurui）預先畫成圖片。
# 字型檔不可進 repo（授權不可散布）；只輸出 webp。
# 用法：python3 tools/v531/grade_letters.py /path/to/IzumojiUppurui-Regular.ttf www/assets
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import distance_transform_edt

TF = sys.argv[1]
OUTDIR = sys.argv[2] if len(sys.argv) > 2 else 'www/assets'
RED_D, RED_DD, YEL, WHITE = (122, 6, 12), (70, 0, 4), (255, 214, 0), (255, 253, 246)
W = H = 280

def ink(txt, font, sz):
    f = ImageFont.truetype(font, sz)
    cw = sz * 2
    g = Image.new('L', (cw, cw), 0)
    ImageDraw.Draw(g).text((sz // 2, sz // 2), txt, font=f, fill=255)
    bb = g.getbbox()
    if not bb:
        raise SystemExit('no glyph for %r' % txt)
    return g.crop(bb)

def place(mask, cx, cy):
    L = Image.new('L', (W, H), 0)
    w, h = mask.size
    L.paste(mask, (int(round(cx - w / 2)), int(round(cy - h / 2))), mask)
    return L

def grow(mask, r):
    a = np.array(mask) > 100
    return Image.fromarray(((distance_transform_edt(~a) <= r) * 255).astype(np.uint8), 'L')

def solid(c):
    return Image.new('RGBA', (W, H), c + (255,) if len(c) == 3 else c)

def stack_text(S, layers):
    for mask, col in layers:
        S.alpha_composite(Image.composite(solid(col), Image.new('RGBA', (W, H), 0), mask))

def letter(ch):
    m = ink(ch, TF, 200)
    s = min(1, 200 / max(m.size))
    m = m.resize((max(1, int(m.size[0] * s)), max(1, int(m.size[1] * s))), Image.LANCZOS)
    t = place(m, W / 2, H / 2)
    ob = grow(t, 13).getbbox()
    dx = int(round(W / 2 - (ob[0] + ob[2]) / 2))
    dy = int(round(H / 2 - (ob[1] + ob[3]) / 2))
    t = Image.fromarray(np.roll(np.roll(np.array(t), dy, 0), dx, 1), 'L')
    sh = Image.fromarray(np.roll(np.array(grow(t, 12)), (6, 4), (0, 1)), 'L').filter(ImageFilter.GaussianBlur(3))
    S = Image.new('RGBA', (W, H), 0)
    # 與 signboard.py「熱炒王」同一層：陰影、黃外框、深紅、紅、白字
    stack_text(S, [
        (sh, (60, 0, 0, 150)),
        (grow(t, 13), YEL),
        (grow(t, 10), RED_DD),
        (grow(t, 7), RED_D),
        (t, WHITE),
    ])
    bb = S.getbbox()
    pad = 8
    S = S.crop((max(0, bb[0] - pad), max(0, bb[1] - pad), min(W, bb[2] + pad), min(H, bb[3] + pad)))
    path = os.path.join(OUTDIR, 'grade_%s.webp' % ch)
    S.save(path, 'WEBP', quality=92, method=6)
    print(ch, S.size, path)
    return path

if __name__ == '__main__':
    for ch in 'SABCD':
        letter(ch)
