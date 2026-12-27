from PIL import Image, ImageDraw, ImageFont
B = '/workspace/night-market-chef-shots/v7/bg-refs'
D = B + '/v7-bg-final'
FIN = D + '/final'
SP = B + '/pilot-stall/sprites'
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
def font(sz): return ImageFont.truetype(FONT, sz, index=3)

finals = {}
for n in ['stall','market','rechao','harbor','chain','hotel']:
    finals[n] = Image.open(f'{FIN}/bg_{n}_1280x720.png').convert('RGB')
finals['street'] = Image.open(f'{FIN}/bg_street_1024x1024.png').convert('RGB')

labels = {
 'stall': 'bg_stall（路邊攤）', 'market': 'bg_market（夜市攤位）', 'rechao': 'bg_rechao（熱炒店）',
 'harbor': 'bg_harbor（海產餐廳）', 'chain': 'bg_chain（連鎖分店）', 'hotel': 'bg_hotel（飯店中餐廳）',
 'street': 'bg_street（標題畫面）',
}
order = ['stall','market','rechao','harbor','chain','hotel','street']

TW, TH = 640, 360
pad = 24; gap = 16; title_h = 96; lab_h = 52; col_h = 44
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
    im = im.copy(); k = min(boxw / im.width, boxh / im.height)
    return im.resize((round(im.width*k), round(im.height*k)), Image.LANCZOS)
for n in order:
    old = Image.open(f'{B}/current/bg_{n}.png').convert('RGB')
    lab = labels[n] + ('・改版 v2' if n == 'harbor' else '')
    dr.text((pad, y + 6), lab, font=font(34), fill=(255, 236, 200))
    yy = y + lab_h
    for i, im in enumerate((old, finals[n])):
        f = fit(im, TW, TH)
        x0 = pad + i*(TW + pad)
        if f.size != (TW, TH):
            dr.rectangle((x0-2, yy-2, x0+TW+1, yy+TH+1), outline=(90, 60, 36), width=2)
        canvas.paste(f, (x0 + (TW - f.width)//2, yy + (TH - f.height)//2))
    y += row_h
canvas.save(D + '/all_7_backgrounds_before_after.png')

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
    full.alpha_composite(bg.resize((round(bw), round(bh)), Image.LANCZOS).convert('RGBA'), (round(left), round(top)))
    ov = Image.new('RGBA', (Wg, Hg), (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    od.rectangle((0, hud, Wg, hud + stallH), fill=(0, 0, 0, 56))
    od.rectangle((0, floorY - 30, Wg, stallBot), fill=(0, 0, 0, 64))
    full.alpha_composite(ov)
    for c, x in [('auntie', tableXs[0]), ('tourist', tableXs[1]), ('auntie', tableXs[2])]:
        im = Image.open(f'{SP}/c_{c}_sit.webp').convert('RGBA')
        s = fig_scale(c, seatH)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        full.alpha_composite(im, (round(x - im.width / 2), round(floorY - 26 - im.height)))
    tableW, tableH = table_dims(tex, tw)
    t = Image.open(f'{SP}/{tex}.webp').convert('RGBA').resize((tableW, tableH), Image.LANCZOS)
    for x in tableXs:
        full.alpha_composite(t, (round(x - tableW / 2), round(floorY + 8 - tableH)))
    cd = ImageDraw.Draw(full); cy0 = stallBot - counterH
    cd.rectangle((0, cy0 - 4, Wg, cy0), fill=(0, 0, 0, 76))
    cd.rectangle((0, cy0, Wg, cy0 + 12), fill=(122, 69, 32, 255))
    cd.rectangle((0, cy0, Wg, cy0 + 4), fill=(168, 100, 46, 255))
    cd.rectangle((0, cy0 + 12, Wg, stallBot), fill=(74, 37, 17, 255))
    return full.crop((0, hud, Wg, stallBot + 2)).convert('RGB')

stores = ['stall','market','rechao','harbor','chain','hotel']
comps = [compose(finals[n]) for n in stores]
cw, ch = comps[0].size
cols, rows, lh, pad2, th2 = 3, 2, 56, 22, 90
W = pad2 + cols*(cw + pad2)
H = th2 + rows*(lh + ch + pad2)
out = Image.new('RGB', (W, H), (24, 14, 8)); d2 = ImageDraw.Draw(out)
d2.text((pad2, 20), '夜市熱炒王・6 個店面等級 新版遊戲內預覽', font=font(44), fill=(255, 214, 120))
for i, (n, c) in enumerate(zip(stores, comps)):
    x = pad2 + (i % cols)*(cw + pad2)
    y = th2 + (i // cols)*(lh + ch + pad2)
    d2.text((x, y + 6), f'{i+1}. {labels[n]}' + ('・改版 v2' if n == 'harbor' else ''), font=font(32), fill=(255, 236, 200))
    out.paste(c, (x, y + lh))
out.save(D + '/all_6_stores_ingame_preview.png')

# ---- dedicated harbor v2 review ----
pad = 28
BW = 1000; BH = 562
title_h = 100; lab_h = 60
comp = compose(finals['harbor'])
CW = 1000; CH = round(comp.height * CW / comp.width)
comp_big = comp.resize((CW, CH), Image.LANCZOS)
W = pad*3 + BW*2
H = title_h + lab_h + BH + 36 + lab_h + CH + pad
rv = Image.new('RGB', (W, H), (24, 14, 8)); d = ImageDraw.Draw(rv)
d.text((pad, 24), '夜市熱炒王・bg_harbor（海產餐廳）改版 v2', font=font(52), fill=(255, 214, 120))
y = title_h
d.text((pad, y), '舊版 bg_harbor', font=font(40), fill=(255, 236, 200))
d.text((pad*2 + BW, y), '新版 bg_harbor（魚缸＋碎冰漁獲展示台）', font=font(40), fill=(255, 236, 200))
y += lab_h
old = Image.open(B + '/current/bg_harbor.png').convert('RGB').resize((BW, BH), Image.LANCZOS)
new = finals['harbor'].resize((BW, BH), Image.LANCZOS)
rv.paste(old, (pad, y)); rv.paste(new, (pad*2 + BW, y))
y += BH + 36
d.text((pad, y), '新版 bg_harbor・遊戲內比例（角色＋紅桌）', font=font(40), fill=(255, 236, 200))
y += lab_h
rv.paste(comp_big, ((W - CW)//2, y))
rv.save(D + '/bg_harbor_v2_review.png')
print('done', rv.size)
