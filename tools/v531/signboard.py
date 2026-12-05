# v5.3.2b 首頁招牌：參考台灣熱炒／海產店門口的招牌重畫
#  - 平面紅色壓克力燈箱（不是亮面玻璃），內打燈、中間亮邊緣暗
#  - 外圈一排 LED 跑馬燈泡（暖白／琥珀交錯）＋細鋁框、螺絲
#  - 左右兩塊黃底紅字直式側板「現炒」「宵夜」
#  - 主字：白字＋深紅粗描邊＋外圈黃細邊（雙層描邊）；「台式」黃字紅描邊白外框
#  - 下方吊一塊白壓克力字條：綠底「營業中」小牌＋紅字「生猛海鮮・冰啤酒」（紅黃綠配色）
#  - 所有文字一律用「實際墨跡外框」置中（不靠字型 ascent/descent），每個字型各自量
# 用法：python3 signboard.py OUT.webp [標題字型.ttf]
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import distance_transform_edt
UI = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'   # 招牌小字：Noto Sans CJK TC Bold（OFL，台灣字形）
FT = lambda font, sz: ImageFont.truetype(font, sz, index=3) if font.endswith('.ttc') else ImageFont.truetype(font, sz)
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/logo.webp'
TF = sys.argv[2] if len(sys.argv) > 2 else UI
W, H = 760, 501
RED, RED_D, RED_DD, YEL, WHITE, GREEN = (214, 24, 30), (122, 6, 12), (70, 0, 4), (255, 214, 0), (255, 253, 246), (22, 140, 70)

def ink(txt, font, sz, step=None, vertical=False):
    """把字畫成遮罩並裁到墨跡外框（光學置中用）"""
    f = FT(font, sz); step = step or sz
    n = len(txt); cw = sz * 2
    m = Image.new('L', (cw * n + sz * 2, cw * 2) if not vertical else (cw * 2, cw * n + sz * 2), 0); d = ImageDraw.Draw(m)
    for i, c in enumerate(txt):
        # 每個字自己量墨跡、自己置中在 step 格子裡，避免字型左右側距不一
        g = Image.new('L', (cw, cw), 0); ImageDraw.Draw(g).text((sz // 2, sz // 2), c, font=f, fill=255)
        bb = g.getbbox()
        if not bb: continue
        g = g.crop(bb); gx, gy = g.size
        if vertical: m.paste(g, (cw - gx // 2, sz + i * step + (step - gy) // 2), g)
        else: m.paste(g, (sz + i * step + (step - gx) // 2, cw - gy // 2), g)
    return m.crop(m.getbbox())

def place(canvas, mask, cx, cy):
    L = Image.new('L', canvas, 0); w, h = mask.size; L.paste(mask, (int(round(cx - w / 2)), int(round(cy - h / 2)))); return L

def grow(mask, r):
    a = np.array(mask) > 100
    return Image.fromarray(((distance_transform_edt(~a) <= r) * 255).astype(np.uint8), 'L')

def solid(c): return Image.new('RGBA', (W, H), c + (255,) if len(c) == 3 else c)

def rr(box, r):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).rounded_rectangle(box, r, fill=255); return m

def stack_text(S, layers):
    for mask, col in layers: S.alpha_composite(Image.composite(solid(col), Image.new('RGBA', (W, H), 0), mask))

def logo():
    S = Image.new('RGBA', (W, H), 0)
    BX = (22, 14, 738, 392)               # 招牌外框
    # 外光暈（燈箱背光）
    glow = rr(BX, 18).filter(ImageFilter.GaussianBlur(16)); S.alpha_composite(Image.composite(solid((255, 70, 40, 150)), Image.new('RGBA', (W, H), 0), glow))
    # 吊字條的鍊子
    d = ImageDraw.Draw(S)
    for x in (230, 530): d.line([x, BX[3] - 4, x, 418], fill=(150, 156, 164, 255), width=4)
    # 鋁框
    S.alpha_composite(Image.composite(solid((176, 182, 190)), Image.new('RGBA', (W, H), 0), rr(BX, 14)))
    d.rounded_rectangle(BX, 14, outline=(92, 98, 106, 255), width=3)
    d.rounded_rectangle((BX[0] + 5, BX[1] + 5, BX[2] - 5, BX[3] - 5), 11, outline=(236, 240, 244, 255), width=2)
    # LED 跑馬燈帶（深色底槽＋燈泡）
    LB = (BX[0] + 9, BX[1] + 9, BX[2] - 9, BX[3] - 9)
    d.rounded_rectangle(LB, 9, fill=(46, 10, 10, 255))
    FX = (LB[0] + 20, LB[1] + 20, LB[2] - 20, LB[3] - 20)   # 燈箱面
    bulbs = []
    step = 23
    for x in np.arange(LB[0] + 10, LB[2] - 6, step): bulbs += [(x, LB[1] + 10), (x, LB[3] - 10)]
    for y in np.arange(LB[1] + 10 + step, LB[3] - 10, step): bulbs += [(LB[0] + 10, y), (LB[2] - 10, y)]
    bl = Image.new('RGBA', (W, H), 0); bd = ImageDraw.Draw(bl)
    for i, (x, y) in enumerate(bulbs):
        c = (255, 246, 214) if i % 2 == 0 else (255, 176, 40)
        bd.ellipse([x - 7, y - 7, x + 7, y + 7], fill=c[:3] + (90,))
    S.alpha_composite(bl.filter(ImageFilter.GaussianBlur(4)))
    for i, (x, y) in enumerate(bulbs):
        c = (255, 250, 228) if i % 2 == 0 else (255, 186, 52)
        d.ellipse([x - 4.2, y - 4.2, x + 4.2, y + 4.2], fill=c + (255,)); d.ellipse([x - 1.6, y - 2.6, x + 0.6, y - 0.6], fill=(255, 255, 255, 255))
    # 燈箱面：平面紅壓克力，內打燈（中間亮、四周暗），不放亮面反光帶
    yy, xx = np.mgrid[0:H, 0:W]
    cx, cy = (FX[0] + FX[2]) / 2, (FX[1] + FX[3]) / 2
    r = np.sqrt(((xx - cx) / ((FX[2] - FX[0]) / 2)) ** 2 + ((yy - cy) / ((FX[3] - FX[1]) / 2)) ** 2)
    k = np.clip(r, 0, 1.2)[..., None]
    face = np.array([236, 44, 40]) * (1 - k * 0.42) + np.array([160, 10, 16]) * (k * 0.42)
    faceI = Image.fromarray(np.clip(face, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    S.paste(faceI, (0, 0), rr(FX, 4))
    d.rectangle(FX, outline=(120, 6, 10, 255), width=2)
    # 左右直式黃側板
    SW = 74
    for i, (x0, txt) in enumerate([(FX[0], '現炒'), (FX[2] - SW, '宵夜')]):
        pb = (x0 + 8, FX[1] + 14, x0 + SW - 8, FX[3] - 14)
        d.rounded_rectangle(pb, 4, fill=YEL + (255,)); d.rounded_rectangle(pb, 4, outline=WHITE + (255,), width=3)
        m = ink(txt, UI, 50, 74, vertical=True)
        stack_text(S, [(place((W, H), m, (pb[0] + pb[2]) / 2, (pb[1] + pb[3]) / 2), RED)])
    # 主字
    cxT = W / 2
    top = ink('台式', TF, 98, 108); main = ink('熱炒王', TF, 200, 196)
    s = min(1, 410 / main.size[0]); main = main.resize((int(main.size[0] * s), int(main.size[1] * s)), Image.LANCZOS)
    gap = 22
    total = top.size[1] + gap + main.size[1]
    y0 = cy - total / 2                     # 依「墨跡」把兩行當一組，上下留白相等
    tTop = place((W, H), top, cxT, y0 + top.size[1] / 2)
    tMain = place((W, H), main, cxT, y0 + top.size[1] + gap + main.size[1] / 2)
    # 以「含描邊的完整外形」再校正一次，讓燈箱面上下留白完全相等
    ob = Image.fromarray(np.maximum(np.array(grow(tTop, 10)), np.array(grow(tMain, 13))), 'L').getbbox()
    dy = int(round(cy - (ob[1] + ob[3]) / 2))
    tTop = Image.fromarray(np.roll(np.array(tTop), dy, 0), 'L'); tMain = Image.fromarray(np.roll(np.array(tMain), dy, 0), 'L')
    ob = Image.fromarray(np.maximum(np.array(grow(tTop, 10)), np.array(grow(tMain, 13))), 'L').getbbox()
    print('face', FX[1], FX[3], 'title outline', ob[1], ob[3], 'gap top', ob[1] - FX[1], 'bottom', FX[3] - ob[3], file=sys.stderr)
    sh = Image.fromarray(np.roll(np.array(grow(tMain, 12)), (6, 4), (0, 1)), 'L').filter(ImageFilter.GaussianBlur(3))
    stack_text(S, [(sh, (60, 0, 0, 150)), (grow(tMain, 13), YEL), (grow(tMain, 10), RED_DD), (grow(tMain, 7), RED_D), (tMain, WHITE),
                   (grow(tTop, 10), WHITE), (grow(tTop, 6), RED_D), (tTop, YEL)])
    # 螺絲
    for (x, y) in [(BX[0] + 3, BX[1] + 3), (BX[2] - 3, BX[1] + 3), (BX[0] + 3, BX[3] - 3), (BX[2] - 3, BX[3] - 3)]:
        pass
    # 下方白壓克力字條
    SB = (150, 408, 610, 486)
    d.rounded_rectangle((SB[0] - 4, SB[1] - 4, SB[2] + 4, SB[3] + 4), 8, fill=(150, 156, 164, 255))
    d.rounded_rectangle(SB, 6, fill=WHITE + (255,))
    gb = (SB[0] + 10, SB[1] + 10, SB[0] + 118, SB[3] - 10)
    d.rounded_rectangle(gb, 5, fill=GREEN + (255,))
    stack_text(S, [(place((W, H), ink('營業中', UI, 30, 32), (gb[0] + gb[2]) / 2, (gb[1] + gb[3]) / 2), WHITE)])
    t2 = ink('生猛海鮮・冰啤酒', UI, 38, 40)
    stack_text(S, [(place((W, H), t2, (gb[2] + SB[2]) / 2, (SB[1] + SB[3]) / 2), RED)])
    S.save(OUT, 'WEBP', quality=92, method=6)
    return S
def btn_open(out, BW=520, BH=222):
    # 「開店！」主按鈕：小一號的紅燈箱＋LED 燈泡框，白字深紅／黃雙描邊，墨跡置中
    global W, H
    W0, H0 = W, H; W, H = BW, BH
    S = Image.new('RGBA', (W, H), 0); d = ImageDraw.Draw(S)
    BX = (16, 14, W - 16, H - 18)
    glow = rr(BX, 18).filter(ImageFilter.GaussianBlur(10)); S.alpha_composite(Image.composite(solid((255, 80, 40, 140)), Image.new('RGBA', (W, H), 0), glow))
    S.alpha_composite(Image.composite(solid((176, 182, 190)), Image.new('RGBA', (W, H), 0), rr(BX, 16)))
    d.rounded_rectangle(BX, 16, outline=(92, 98, 106, 255), width=3)
    d.rounded_rectangle((BX[0] + 4, BX[1] + 4, BX[2] - 4, BX[3] - 4), 13, outline=(236, 240, 244, 255), width=2)
    LB = (BX[0] + 8, BX[1] + 8, BX[2] - 8, BX[3] - 8)
    d.rounded_rectangle(LB, 11, fill=(46, 10, 10, 255))
    FX = (LB[0] + 17, LB[1] + 17, LB[2] - 17, LB[3] - 17)
    bulbs = []; st = 21
    for x in np.arange(LB[0] + 14, LB[2] - 8, st): bulbs += [(x, LB[1] + 8.5), (x, LB[3] - 8.5)]
    for y in np.arange(LB[1] + 8.5 + st, LB[3] - 12, st): bulbs += [(LB[0] + 8.5, y), (LB[2] - 8.5, y)]
    bl = Image.new('RGBA', (W, H), 0); bd = ImageDraw.Draw(bl)
    for i, (x, y) in enumerate(bulbs): bd.ellipse([x - 6, y - 6, x + 6, y + 6], fill=((255, 246, 214) if i % 2 == 0 else (255, 176, 40)) + (90,))
    S.alpha_composite(bl.filter(ImageFilter.GaussianBlur(3)))
    for i, (x, y) in enumerate(bulbs):
        c = (255, 250, 228) if i % 2 == 0 else (255, 186, 52)
        d.ellipse([x - 3.6, y - 3.6, x + 3.6, y + 3.6], fill=c + (255,))
    yy, xx = np.mgrid[0:H, 0:W]; cx, cy = (FX[0] + FX[2]) / 2, (FX[1] + FX[3]) / 2
    r = np.sqrt(((xx - cx) / ((FX[2] - FX[0]) / 2)) ** 2 + ((yy - cy) / ((FX[3] - FX[1]) / 2)) ** 2)
    k = np.clip(r, 0, 1.2)[..., None]
    face = np.array([238, 46, 40]) * (1 - k * 0.4) + np.array([160, 10, 16]) * (k * 0.4)
    S.paste(Image.fromarray(np.clip(face, 0, 255).astype(np.uint8), 'RGB').convert('RGBA'), (0, 0), rr(FX, 6))
    m = ink('開店！', TF, 112, 118)
    s2 = min(1, (FX[2] - FX[0] - 60) / m.size[0], (FX[3] - FX[1] - 64) / m.size[1]); m = m.resize((int(m.size[0] * s2), int(m.size[1] * s2)), Image.LANCZOS)
    t = place((W, H), m, cx, cy)
    ob = grow(t, 9).getbbox(); dx, dy = int(round(cx - (ob[0] + ob[2]) / 2)), int(round(cy - (ob[1] + ob[3]) / 2))
    t = Image.fromarray(np.roll(np.roll(np.array(t), dy, 0), dx, 1), 'L'); ob = grow(t, 9).getbbox()
    print('btn face', FX, 'outline', ob, 'gaps L/R', ob[0] - FX[0], FX[2] - ob[2], 'T/B', ob[1] - FX[1], FX[3] - ob[3], file=sys.stderr)
    sh = Image.fromarray(np.roll(np.array(grow(t, 8)), (4, 3), (0, 1)), 'L').filter(ImageFilter.GaussianBlur(2))
    stack_text(S, [(sh, (60, 0, 0, 150)), (grow(t, 9), YEL), (grow(t, 6), RED_DD), (grow(t, 4), RED_D), (t, WHITE)])
    S.save(out, 'WEBP', quality=92, method=6)
    W, H = W0, H0
    return S
if __name__ == '__main__':
    print(logo().size, OUT)
    if len(sys.argv) > 3: btn_open(sys.argv[3])
