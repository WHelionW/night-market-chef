# v5.3.1 首頁招牌：米白紙招牌 + 紅「台式」藍「熱炒王」（Reggae One，OFL 1.1）+ 直排對聯 + 松枝
import numpy as np, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
F = '/workspace/nmc-art/fonts/ReggaeOne-NM.ttf'
A = '/workspace/night-market-chef/www/assets/'
RED, BLUE, CREAM, INK = (214, 26, 30), (38, 58, 182), (244, 238, 224), (40, 22, 14)
rng = np.random.default_rng(3)
def rough(mask, amt=2.2, seed=0):
    # 墨跡邊緣：用低頻雜訊擾動 alpha 門檻
    r = np.random.default_rng(seed); a = np.array(mask).astype(np.float32) / 255
    from scipy.ndimage import gaussian_filter
    n = gaussian_filter(r.normal(0, 1, a.shape), 1.4); n /= np.abs(n).max()
    b = gaussian_filter(a, amt * 0.6)
    out = np.clip((b + n * 0.16 - 0.5) * 6 + 0.5, 0, 1)
    # 乾筆：少量飛白
    dry = gaussian_filter(r.normal(0, 1, a.shape), (0.6, 5)); dry = (dry > 0.55 * np.abs(dry).max()).astype(np.float32)
    out *= 1 - dry * 0.45
    return Image.fromarray((out * 255).astype(np.uint8), 'L')
def text_mask(W, H, items):
    m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
    for (txt, x, y, sz, step, vertical, rot) in items:
        f = ImageFont.truetype(F, sz)
        for i, c in enumerate(txt):
            random.seed(hash((txt, i)) & 0xffff)
            g = Image.new('L', (int(sz * 1.4), int(sz * 1.4)), 0); ImageDraw.Draw(g).text((sz * 0.2, sz * 0.12), c, font=f, fill=255)
            g = g.rotate(rot + random.uniform(-3, 3), resample=Image.BICUBIC)
            dx, dy = (0, i * step) if vertical else (i * step, random.uniform(-sz * 0.03, sz * 0.03))
            m.paste(255, (int(x + dx), int(y + dy)), g)
    return m
def paper(W, H):
    t = Image.open(A + 'ui_paper.webp').convert('RGB'); P = Image.new('RGB', (W, H))
    for i in range(0, W, t.width):
        for j in range(0, H, t.height): P.paste(t, (i, j))
    return P
def logo():
    W, H = 1000, 640; S = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bx0, by0, bx1, by1 = 40, 70, W - 40, H - 40
    # 陰影
    sh = Image.new('L', (W, H), 0); ImageDraw.Draw(sh).rounded_rectangle((bx0 + 6, by0 + 14, bx1 + 6, by1 + 16), 30, fill=170); sh = sh.filter(ImageFilter.GaussianBlur(14))
    S.paste((10, 4, 2, 255), (0, 0), sh)
    # 木框（深棕）+ 紙面
    fr = Image.new('L', (W, H), 0); ImageDraw.Draw(fr).rounded_rectangle((bx0, by0, bx1, by1), 30, fill=255)
    S.paste((92, 30, 18, 255), (0, 0), fr)
    pm = Image.new('L', (W, H), 0); ImageDraw.Draw(pm).rounded_rectangle((bx0 + 12, by0 + 12, bx1 - 12, by1 - 12), 20, fill=255)
    S.paste(paper(W, H).convert('RGBA'), (0, 0), pm)
    d = ImageDraw.Draw(S)
    # 紅色細雙框（招牌）
    d.rounded_rectangle((bx0 + 24, by0 + 24, bx1 - 24, by1 - 24), 14, outline=RED + (255,), width=5)
    d.rounded_rectangle((bx0 + 34, by0 + 34, bx1 - 34, by1 - 34), 10, outline=RED + (150,), width=2)
    # 對聯（直排）
    cs = 40
    for txt, x, col in (('歡迎光臨', bx0 + 50, BLUE), ('銘謝惠顧', bx1 - 50 - cs, RED)):
        m = rough(text_mask(W, H, [(txt, x - cs * 0.2, by0 + 92, cs, cs * 1.12, True, 0)]), 1.2, seed=len(txt) + x)
        S.paste(col + (255,), (0, 0), m)
    # 主標
    m1 = rough(text_mask(W, H, [('台式', 312, by0 + 34, 150, 160, False, -2)]), 2.4, 11)
    m2 = rough(text_mask(W, H, [('熱炒王', 112, by0 + 196, 226, 232, False, 1)]), 2.8, 12)
    for m, col in ((m1, RED), (m2, BLUE)):
        o = m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.2))
        S.paste((255, 250, 238, 255), (0, 0), o)  # 米白描邊，讓字浮起來
        S.paste(col + (255,), (0, 0), m)
    # 小紅印「本店招牌」
    st = Image.new('RGBA', (150, 70), (0, 0, 0, 0)); sd = ImageDraw.Draw(st)
    sd.rounded_rectangle((2, 2, 147, 67), 8, fill=RED + (255,))
    f = ImageFont.truetype(F, 30); sd.text((14, 14), '本店招牌', font=f, fill=CREAM + (255,))
    st = st.rotate(-6, expand=True, resample=Image.BICUBIC); S.alpha_composite(st, (676, by0 + 60))
    # 松枝（左上、右上）
    pine = Image.open(A + 'ui_pine.webp').convert('RGBA'); pine = pine.resize((230, int(230 * pine.height / pine.width)), Image.LANCZOS)
    S.alpha_composite(pine.rotate(14, expand=True, resample=Image.BICUBIC), (0, 0))
    S.alpha_composite(pine.transpose(Image.FLIP_LEFT_RIGHT).rotate(-14, expand=True, resample=Image.BICUBIC), (W - 270, 0))
    bb = S.getbbox(); S = S.crop(bb)
    S = S.resize((760, int(760 * S.height / S.width)), Image.LANCZOS)
    S.save(A + 'logo.webp', 'WEBP', quality=86, method=6); return S.size
def btn_open():
    W, H = 640, 280; S = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(S)
    sh = Image.new('L', (W, H), 0); ImageDraw.Draw(sh).rounded_rectangle((26, 34, W - 18, H - 14), 34, fill=160); sh = sh.filter(ImageFilter.GaussianBlur(10)); S.paste((10, 4, 2, 255), (0, 0), sh)
    d.rounded_rectangle((20, 20, W - 24, H - 30), 34, fill=(120, 14, 16, 255))
    d.rounded_rectangle((20, 12, W - 24, H - 40), 34, fill=RED + (255,))
    d.rounded_rectangle((36, 28, W - 40, H - 56), 24, outline=CREAM + (255,), width=5)
    hl = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(hl).rounded_rectangle((24, 14, W - 28, 66), 30, fill=(255, 140, 120, 70)); S.alpha_composite(hl)
    m = rough(text_mask(W, H, [('開店！', 82, 12, 138, 142, False, -1)]), 2.2, 21)
    o = m.filter(ImageFilter.MaxFilter(5)); S.paste((80, 6, 8, 255), (4, 6), o)
    S.paste(CREAM + (255,), (0, 0), m)
    bb = S.getbbox(); S = S.crop(bb); S = S.resize((520, int(520 * S.height / S.width)), Image.LANCZOS)
    S.save(A + 'btn_open.webp', 'WEBP', quality=88, method=6); return S.size
print(logo(), btn_open())
for n in ('logo', 'btn_open'):
    im = Image.open(A + n + '.webp'); bg = Image.new('RGBA', (im.width + 40, im.height + 40), (40, 22, 14, 255)); bg.alpha_composite(im, (20, 20)); bg.save(f'/tmp/{n}_new.png')
