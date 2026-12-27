from PIL import Image, ImageDraw, ImageFont
import os
D = '/workspace/night-market-chef-shots/v7/bg-refs/pilot-stall'
SP = D + '/sprites'
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
def font(sz): return ImageFont.truetype(FONT, sz, index=3)

old = Image.open('/workspace/night-market-chef-shots/v7/bg-refs/current/bg_stall.png').convert('RGB')
new = Image.open(D + '/attempt2_warm_raw.jpg').convert('RGB')
assert new.size == (1280, 720)
new.save(D + '/bg_stall_pilot_1280x720.png')
new.save(D + '/bg_stall_pilot_1280x720.webp', quality=92)

# before / after
lab_h = 64
gap = 18
W0, H0 = 1280, 720
canvas = Image.new('RGB', (W0, lab_h*2 + H0*2 + gap + 20), (24, 14, 8))
dr = ImageDraw.Draw(canvas)
dr.text((28, 12), '舊版 bg_stall（路邊攤）', font=font(40), fill=(255, 214, 120))
canvas.paste(old, (0, lab_h))
y2 = lab_h + H0 + gap
dr.text((28, y2 + 12), '新版試畫 bg_stall（台灣騎樓／路邊熱炒攤）', font=font(40), fill=(255, 214, 120))
canvas.paste(new, (0, y2 + lab_h))
canvas.save(D + '/pilot_stall_before_after.png')

# in-game composite, portrait 390x844 -> logical H
def clamp(v, a, b): return max(a, min(b, v))
Wg = 720
H = round(clamp(Wg * 844 / 390, 1240, 1600))
ex = H - 1240
hud = 76
stallH = round(262 + ex * 0.4)
stallBot = hud + stallH
counterH = 40
floorY = stallBot - counterH - 12
seatH = round(stallH * 0.64)
nT = 3
tableXs = [104, 306, 508]
tableSp = 202
print('H', H, 'stallH', stallH, 'stallBot', stallBot, 'floorY', floorY, 'seatH', seatH)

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
    full = Image.new('RGBA', (Wg, H), (26, 13, 8, 255))
    bgr = bg.resize((round(bw), round(bh)), Image.LANCZOS).convert('RGBA')
    full.alpha_composite(bgr, (round(left), round(top)))
    ov = Image.new('RGBA', (Wg, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    od.rectangle((0, hud, Wg, hud + stallH), fill=(0, 0, 0, 56))
    od.rectangle((0, floorY - 30, Wg, stallBot), fill=(0, 0, 0, 64))
    full.alpha_composite(ov)
    # customers behind tables, y = floorY - 26, origin bottom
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
    # crop to visible dining zone: hud .. stallBot
    return full.crop((0, hud, Wg, stallBot + 2)).convert('RGB'), dict(scale=scale, top=top, tableW=tableW, tableH=tableH)

old_c, info_o = compose(old)
new_c, info_n = compose(new)
print(info_o, info_n)
# side by side with labels
lh = 70
pad = 24
cw, ch = old_c.size
out = Image.new('RGB', (cw * 2 + pad * 3, ch + lh + pad), (24, 14, 8))
d2 = ImageDraw.Draw(out)
d2.text((pad, 14), '舊版 bg_stall・遊戲內比例', font=font(38), fill=(255, 214, 120))
d2.text((pad * 2 + cw, 14), '新版試畫 bg_stall・遊戲內比例', font=font(38), fill=(255, 214, 120))
out.paste(old_c, (pad, lh))
out.paste(new_c, (pad * 2 + cw, lh))
out.save(D + '/pilot_stall_ingame_preview.png')
new_c.save(D + '/pilot_stall_ingame_new_only.png')
print(out.size)
