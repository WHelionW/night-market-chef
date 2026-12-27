from PIL import Image, ImageDraw, ImageFont
import os
B = '/workspace/night-market-chef-shots/v7/bg-refs'
D = B + '/v7-bg-final'
RAW = D + '/raw'
FIN = D + '/final'
os.makedirs(FIN, exist_ok=True)
SP = B + '/pilot-stall/sprites'
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
def font(sz): return ImageFont.truetype(FONT, sz, index=3)

picks = {
 'stall': 'stall_lanterns_a.jpg',
 'market': 'market_b.jpg',
 'rechao': 'rechao_b.jpg',
 'harbor': 'harbor_a.jpg',
 'chain': 'chain_b.jpg',
 'hotel': 'hotel_a.jpg',
 'street': 'street_a.jpg',
}
finals = {}
for n, f in picks.items():
    im = Image.open(f'{RAW}/{f}').convert('RGB')
    exp = (1024, 1024) if n == 'street' else (1280, 720)
    assert im.size == exp, (n, im.size)
    w, h = exp
    im.save(f'{FIN}/bg_{n}_{w}x{h}.png')
    im.save(f'{FIN}/bg_{n}_{w}x{h}.webp', quality=92)
    finals[n] = im

labels = {
 'stall': 'bg_stall（路邊攤）',
 'market': 'bg_market（夜市攤位）',
 'rechao': 'bg_rechao（熱炒店）',
 'harbor': 'bg_harbor（海產餐廳）',
 'chain': 'bg_chain（連鎖分店）',
 'hotel': 'bg_hotel（飯店中餐廳）',
 'street': 'bg_street（標題畫面）',
}
order = ['stall','market','rechao','harbor','chain','hotel','street']

# ---- before / after ----
TW, TH = 640, 360   # 16:9 cell; square street fitted inside
pad = 24
gap = 16
title_h = 96
lab_h = 52
col_h = 44
row_h = lab_h + TH + gap
W = pad*3 + TW*2
H = title_h + col_h + row_h*len(order) + pad
canvas = Image.new('RGB', (W, H), (24, 14, 8))
dr = ImageDraw.Draw(canvas)
dr.text((pad, 22), '夜市熱炒王・7 張背景 舊版 vs 新版', font=font(48), fill=(255, 214, 120))
y = title_h
dr.text((pad, y), '舊版', font=font(34), fill=(230, 200, 160))
dr.text((pad*2 + TW, y), '新版', font=font(34), fill=(230, 200, 160))
y += col_h

def fit(im, boxw, boxh):
    im = im.copy()
    k = min(boxw / im.width, boxh / im.height)
    return im.resize((round(im.width*k), round(im.height*k)), Image.LANCZOS)

for n in order:
    old = Image.open(f'{B}/current/bg_{n}.png').convert('RGB')
    new = finals[n]
    dr.text((pad, y + 6), labels[n], font=font(34), fill=(255, 236, 200))
    yy = y + lab_h
    for i, im in enumerate((old, new)):
        f = fit(im, TW, TH)
        x0 = pad + i*(TW + pad)
        # center in cell
        cx = x0 + (TW - f.width)//2
        cy = yy + (TH - f.height)//2
        if f.size != (TW, TH):
            dr.rectangle((x0-2, yy-2, x0+TW+1, yy+TH+1), outline=(90, 60, 36), width=2)
        canvas.paste(f, (cx, cy))
    y += row_h
canvas.save(D + '/all_7_backgrounds_before_after.png')
print('ba', canvas.size)

# ---- in-game composite (same math as approved pilot preview) ----
def clamp(v, a, b): return max(a, min(b, v))
Wg = 720
Hg = round(clamp(Wg * 844 / 390, 1240, 1600))
ex = Hg - 1240
hud = 76
stallH = round(262 + ex * 0.4)
stallBot = hud + stallH
counterH = 40
floorY = stallBot - counterH - 12
seatH = round(stallH * 0.64)
tableXs = [104, 306, 508]
tableSp = 202

def table_dims(tex, w):
    src = Image.open(f'{SP}/{tex}.webp')
    tableH = round(min(w * src.height / src.width, seatH * 0.48))
    tableW = round(max(tableH * src.width / src.height, w * 0.9))
    if tableW > tableSp - 12:
        k = (tableSp - 12) / tableW
        tableW = round(tableW * k); tableH = round(tableH * max(k, 0.8))
    maxW = min(tableSp - 8, 2 * (tableXs[0] - 4), 2 * (Wg - 4 - tableXs[-1]))
    k = min(1.5, maxW / tableW)
    if k > 1:
        tableW = round(tableW * k); tableH = round(tableH * k)
    return tableW, tableH

def fig_scale(c, seatH):
    FIG = {'tourist': [386, 384, 149, 146, 88], 'auntie': [386, 360, 151, 150, 112]}
    HT = {'tourist': 1.00, 'auntie': 0.92}
    f = FIG[c]; k = HT[c]
    walk = (seatH * 0.966 * k) / f[0]
    sit = (seatH * 0.893 * k) / f[1]
    return max(walk * 0.94, min(walk * 1.06, sit))

def compose(bg, tex='tbl1', tw=120):
    bg = bg.convert('RGB')
    scale = max(Wg / bg.width, (stallH + 20) / bg.height)
    bw, bh = bg.width * scale, bg.height * scale
    bottom = stallBot + 6
    top = bottom - bh
    left = Wg / 2 - bw / 2
    full = Image.new('RGBA', (Wg, Hg), (26, 13, 8, 255))
    bgr = bg.resize((round(bw), round(bh)), Image.LANCZOS).convert('RGBA')
    full.alpha_composite(bgr, (round(left), round(top)))
    ov = Image.new('RGBA', (Wg, Hg), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    od.rectangle((0, hud, Wg, hud + stallH), fill=(0, 0, 0, 56))
    od.rectangle((0, floorY - 30, Wg, stallBot), fill=(0, 0, 0, 64))
    full.alpha_composite(ov)
    seats = [('auntie', tableXs[0]), ('tourist', tableXs[1]), ('auntie', tableXs[2])]
    for c, x in seats:
        im = Image.open(f'{SP}/c_{c}_sit.webp').convert('RGBA')
        s = fig_scale(c, seatH)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        full.alpha_composite(im, (round(x - im.width / 2), round(floorY - 26 - im.height)))
    tableW, tableH = table_dims(tex, tw)
    t = Image.open(f'{SP}/{tex}.webp').convert('RGBA').resize((tableW, tableH), Image.LANCZOS)
    for x in tableXs:
        full.alpha_composite(t, (round(x - tableW / 2), round(floorY + 8 - tableH)))
    cd = ImageDraw.Draw(full)
    cy0 = stallBot - counterH
    cd.rectangle((0, cy0 - 4, Wg, cy0), fill=(0, 0, 0, 76))
    cd.rectangle((0, cy0, Wg, cy0 + 12), fill=(122, 69, 32, 255))
    cd.rectangle((0, cy0, Wg, cy0 + 4), fill=(168, 100, 46, 255))
    cd.rectangle((0, cy0 + 12, Wg, stallBot), fill=(74, 37, 17, 255))
    return full.crop((0, hud, Wg, stallBot + 2)).convert('RGB')

stores = ['stall','market','rechao','harbor','chain','hotel']
comps = [compose(finals[n]) for n in stores]
cw, ch = comps[0].size
cols = 3
rows = 2
lh = 56
pad = 22
title_h = 90
W = pad + cols*(cw + pad)
H = title_h + rows*(lh + ch + pad)
out = Image.new('RGB', (W, H), (24, 14, 8))
d2 = ImageDraw.Draw(out)
d2.text((pad, 20), '夜市熱炒王・6 個店面等級 新版遊戲內預覽', font=font(44), fill=(255, 214, 120))
for i, (n, c) in enumerate(zip(stores, comps)):
    col = i % cols
    row = i // cols
    x = pad + col*(cw + pad)
    y = title_h + row*(lh + ch + pad)
    d2.text((x, y + 6), f'{i+1}. {labels[n]}', font=font(32), fill=(255, 236, 200))
    out.paste(c, (x, y + lh))
out.save(D + '/all_6_stores_ingame_preview.png')
print('ingame', out.size, 'cell', cw, ch)
