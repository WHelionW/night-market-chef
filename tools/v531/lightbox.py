# v5.3.2 首頁招牌與開店鈕：台式熱炒店的「紅色燈箱招牌」— 鋁框、背光、白／黃粗字（Reggae One，OFL 1.1）、壓克力字條
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F = '/workspace/nmc-art/fonts/ReggaeOne-NM.ttf'
A = '/workspace/nmc-v532/www/assets/'
RED, RED_D, YEL, WHITE = (206, 20, 26), (120, 8, 12), (255, 222, 74), (255, 252, 244)
def grad_v(W, H, stops):
    ys = np.linspace(0, 1, H)[:, None]; out = np.zeros((H, W, 3))
    for c in range(3):
        out[..., c] = np.interp(ys, [s[0] for s in stops], [s[1][c] for s in stops])
    return Image.fromarray(out.astype(np.uint8), 'RGB')
def rr(W, H, box, r):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).rounded_rectangle(box, r, fill=255); return m
def text_layer(W, H, txt, x, y, sz, step=None, font=F):
    m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m); f = ImageFont.truetype(font, sz)
    step = step or sz
    for i, c in enumerate(txt): d.text((x + i * step, y), c, font=f, fill=255)
    return m
def centered(W, H, txt, cy, sz, step, cx=None):
    w = step * (len(txt) - 1) + sz; cx = W / 2 if cx is None else cx
    return text_layer(W, H, txt, cx - w / 2, cy - sz * 0.62, sz, step)
def metal_frame(S, box, r, t):
    W, H = S.size; x0, y0, x1, y1 = box
    outer = rr(W, H, box, r); inner = rr(W, H, (x0 + t, y0 + t, x1 - t, y1 - t), max(2, r - t))
    ring = Image.fromarray(np.minimum(np.array(outer), 255 - np.array(inner)), 'L')
    al = grad_v(W, H, [(0, (236, 240, 244)), (y0 / H + 0.02, (250, 252, 255)), ((y0 + y1) / 2 / H, (150, 158, 168)), (y1 / H - 0.03, (214, 220, 226)), (1, (120, 126, 134))])
    S.paste(al.convert('RGBA'), (0, 0), ring)
    d = ImageDraw.Draw(S)
    d.rounded_rectangle(box, r, outline=(70, 76, 84, 255), width=2)
    d.rounded_rectangle((x0 + t, y0 + t, x1 - t, y1 - t), max(2, r - t), outline=(60, 64, 70, 255), width=2)
    d.rounded_rectangle((x0 + 3, y0 + 3, x1 - 3, y1 - 3), r - 2, outline=(255, 255, 255, 150), width=1)
def lit_face(S, box, r, base=RED, hot=(255, 70, 52)):
    W, H = S.size; x0, y0, x1, y1 = box
    yy, xx = np.mgrid[0:H, 0:W]; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    d = np.sqrt(((xx - cx) / ((x1 - x0) / 2)) ** 2 + ((yy - cy) / ((y1 - y0) / 2)) ** 2)
    k = np.clip(1 - d * 0.75, 0, 1)[..., None] ** 1.3
    face = (np.array(base)[None, None] * (1 - k) + np.array(hot)[None, None] * k)
    S.paste(Image.fromarray(face.astype(np.uint8), 'RGB').convert('RGBA'), (0, 0), rr(W, H, box, r))
    # 燈管條紋（背光透出來的微弱橫條）＋上緣光澤
    st = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(st)
    for i in range(4):
        yv = y0 + (y1 - y0) * (i + 0.5) / 4; sd.rectangle((x0, yv - 10, x1, yv + 10), fill=(255, 210, 190, 14))
    st = st.filter(ImageFilter.GaussianBlur(9))
    gl = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(gl).rounded_rectangle((x0 + 6, y0 + 4, x1 - 6, y0 + (y1 - y0) * 0.33), r, fill=(255, 255, 255, 34))
    m = rr(W, H, box, r); 
    for L in (st, gl): L.putalpha(Image.fromarray(np.minimum(np.array(L.split()[3]), np.array(m)), 'L')); S.alpha_composite(L)
def glow_text(S, m, col, glow=(255, 190, 140), shadow=RED_D, gr=7):
    g = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(gr))
    S.paste(glow + (255,), (0, 0), g.point(lambda v: v * 0.55))
    S.paste(shadow + (255,), (3, 4), m)
    S.paste(col + (255,), (0, 0), m)
def halo(S, box, r, col=(255, 60, 40), a=110, blur=22):
    W, H = S.size; m = rr(W, H, box, r).filter(ImageFilter.GaussianBlur(blur)).point(lambda v: v * a / 255)
    S.paste(col + (255,), (0, 0), m)
def logo():
    W, H = 1000, 660; S = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bx = (50, 40, W - 50, H - 130)
    halo(S, (bx[0] - 6, bx[1] - 6, bx[2] + 6, bx[3] + 6), 26)
    sh = rr(W, H, (bx[0] + 6, bx[1] + 16, bx[2] + 6, bx[3] + 18), 26).filter(ImageFilter.GaussianBlur(12)); S.paste((10, 4, 2, 255), (0, 0), sh.point(lambda v: v * 0.7))
    metal_frame(S, bx, 26, 18)
    face = (bx[0] + 18, bx[1] + 18, bx[2] - 18, bx[3] - 18)
    lit_face(S, face, 10)
    d = ImageDraw.Draw(S)
    for (x, y) in ((bx[0] + 9, bx[1] + 9), (bx[2] - 9, bx[1] + 9), (bx[0] + 9, bx[3] - 9), (bx[2] - 9, bx[3] - 9)):
        d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(196, 202, 210, 255), outline=(80, 86, 94, 255), width=2); d.line((x - 3, y, x + 3, y), fill=(80, 86, 94, 255), width=2)
    glow_text(S, centered(W, H, '台式', face[1] + 92, 120, 136), YEL)
    glow_text(S, centered(W, H, '熱炒王', face[1] + 262, 210, 224), WHITE)
    # 壓克力字條（白底紅字）：掛在燈箱下面
    sx0, sy0, sx1, sy1 = 210, bx[3] + 22, W - 210, bx[3] + 104
    for x in (sx0 + 40, sx1 - 40): d.rectangle((x - 3, bx[3] - 4, x + 3, sy0 + 6), fill=(150, 156, 164, 255))
    ss = rr(W, H, (sx0 + 4, sy0 + 8, sx1 + 4, sy1 + 10), 10).filter(ImageFilter.GaussianBlur(6)); S.paste((10, 4, 2, 255), (0, 0), ss.point(lambda v: v * 0.6))
    d.rounded_rectangle((sx0, sy0, sx1, sy1), 10, fill=(255, 251, 236, 255), outline=(176, 182, 190, 255), width=3)
    d.rounded_rectangle((sx0 + 8, sy0 + 8, sx1 - 8, sy0 + 26), 6, fill=(255, 255, 255, 120))
    S.paste(RED + (255,), (0, 0), centered(W, H, '熱炒・海鮮・冰啤酒', (sy0 + sy1) / 2 + 2, 50, 56))
    bb = S.getbbox(); S = S.crop(bb); S = S.resize((760, int(760 * S.height / S.width)), Image.LANCZOS)
    S.save(A + 'logo.webp', 'WEBP', quality=88, method=6); return S.size
def btn_open():
    W, H = 640, 280; S = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bx = (34, 34, W - 34, H - 44)
    halo(S, bx, 40, col=(255, 214, 90), a=150, blur=14)       # 黃色 LED 外光
    sh = rr(W, H, (bx[0] + 4, bx[1] + 14, bx[2] + 4, bx[3] + 14), 40).filter(ImageFilter.GaussianBlur(9)); S.paste((10, 4, 2, 255), (0, 0), sh.point(lambda v: v * 0.6))
    metal_frame(S, bx, 40, 12)
    face = (bx[0] + 12, bx[1] + 12, bx[2] - 12, bx[3] - 12)
    lit_face(S, face, 30)
    d = ImageDraw.Draw(S)
    # LED 燈珠邊
    x0, y0, x1, y1 = face[0] + 14, face[1] + 12, face[2] - 14, face[3] - 12
    led = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(led)
    for x in np.arange(x0 + 10, x1 - 4, 22):
        for y in (y0, y1): ld.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(255, 236, 150, 255))
    for y in np.arange(y0 + 22, y1 - 10, 22):
        for x in (x0, x1): ld.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(255, 236, 150, 255))
    S.alpha_composite(led.filter(ImageFilter.GaussianBlur(3))); S.alpha_composite(led)
    glow_text(S, centered(W, H, '開店！', (face[1] + face[3]) / 2 + 4, 116, 120), WHITE, gr=6)
    bb = S.getbbox(); S = S.crop(bb); S = S.resize((520, int(520 * S.height / S.width)), Image.LANCZOS)
    S.save(A + 'btn_open.webp', 'WEBP', quality=88, method=6); return S.size
print(logo(), btn_open())
bg = Image.open('/workspace/nmc-v532/www/assets/bg_street.webp').convert('RGBA').resize((900, 760))
for n, y in (('logo', 20), ('btn_open', 560)):
    im = Image.open(A + n + '.webp'); bg.alpha_composite(im if n == 'logo' else im.resize((300, int(300 * im.height / im.width))), ((900 - (im.width if n == 'logo' else 300)) // 2, y))
bg.save('/workspace/nmc-art/v532/preview1.png')
