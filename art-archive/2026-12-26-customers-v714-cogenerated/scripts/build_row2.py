import os, json, re, numpy as np
from PIL import Image, ImageDraw, ImageFont
import sys
sys.path.insert(0, '/workspace/qa-ui/v714')
from seg_util import segment_strip, fit_300x480
from seg_util import measure_sprite

with open('/workspace/nmc-ui/www/js/data.js') as f:
    txt = f.read()
m = re.search(r'CHAR_HT\s*=\s*\{([^}]+)\}', txt)
ht_map = {k: float(v) for k, v in re.findall(r'([a-z0-9_]+)\s*:\s*([0-9.]+)', m.group(1))}

# Segment all 4 Row-2 strips (using r2B_pass2 for rtaxi/uncle/exch!)
crops = {}
crops.update(segment_strip('/workspace/qa-ui/v714/raw/r2A_pass1.jpg', 5, {1: 'rcritic', 2: 'engineer', 3: 'office'}))
crops.update(segment_strip('/workspace/qa-ui/v714/raw/r2B_pass2.jpg', 5, {1: 'rtaxi', 2: 'uncle', 3: 'exch'}))
crops.update(segment_strip('/workspace/qa-ui/v714/raw/r2C_pass1.jpg', 5, {1: 'taike', 2: 'rrider', 3: 'rfisher'}))
crops.update(segment_strip('/workspace/qa-ui/v714/raw/r2D_pass1.jpg', 5, {1: 'coach', 2: 'worker', 3: 'rguard'}))

for cid, sub in crops.items():
    out_p = f'/workspace/qa-ui/v714/sprites/c_{cid}_walk_v714.webp'
    box, bad = fit_300x480(sub, out_p)
    print(f"  fitted {cid:12s}: box={box}, edge_bad={bad}")

ROW2 = ['rcritic','engineer','office','rtaxi','tourist','uncle','exch','taike','rrider','rfisher','coach','worker','rguard']
KEPT34 = {'tourist'}
NAMES = {
    'rcritic':'美食評論家','engineer':'竹科工程師','office':'上班族','rtaxi':'運將',
    'tourist':'外國觀光客','uncle':'阿伯','exch':'外籍交換學生','taike':'台客',
    'rrider':'外送員','rfisher':'漁夫','coach':'健身教練','worker':'工人','rguard':'保全'
}

print("\n" + "="*106)
print(f"{'ID':12s} {'SRC':5s} {'HT':4s} | {'faceW (13->14)':15s} {'faceH (13->14)':15s} {'fArea (13->14)':16s} | {'armW':11s} {'calfW':11s} | edge")
print('-'*106)
v713_m, v714_m = {}, {}
edge_bad_list = []
for cid in ROW2:
    p13 = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp'
    p14 = p13 if cid in KEPT34 else f'/workspace/qa-ui/v714/sprites/c_{cid}_walk_v714.webp'
    ca = np.array(Image.open(p14).convert('RGBA'))[..., 3]
    eb = bool((ca[:2,:]>20).any() or (ca[-2:,:]>20).any() or (ca[:,:2]>20).any() or (ca[:,-2:]>20).any())
    if eb: edge_bad_list.append(cid)
    b = measure_sprite(p13, ht_map[cid])
    n = measure_sprite(p14, ht_map[cid])
    v713_m[cid] = b
    v714_m[cid] = n
    tag = '#34' if cid in KEPT34 else 'v714'
    if cid in KEPT34:
        print(f"{cid:12s} {tag:5s} {n['ht']:4.2f} | {n['faceW']:15.1f} {n['faceH']:15.1f} {n['faceArea']:16.0f} | {n['armW']:11.1f} {n['calfW']:11.1f} | {'BAD' if eb else 'OK'}")
    else:
        print(f"{cid:12s} {tag:5s} {n['ht']:4.2f} | {b['faceW']:5.1f} -> {n['faceW']:5.1f}  {b['faceH']:5.1f} -> {n['faceH']:5.1f}  {b['faceArea']:6.0f} -> {n['faceArea']:6.0f} | {b['armW']:4.1f}->{n['armW']:4.1f}  {b['calfW']:4.1f}->{n['calfW']:4.1f}  | {'BAD' if eb else 'OK'}")

old_v = [v713_m[c] for c in ROW2 if c not in KEPT34]
new_v = [v714_m[c] for c in ROW2 if c not in KEPT34]
print('-'*106)
print(f"v7.0.13 (12) avg: faceW={np.mean([v['faceW'] for v in old_v]):.1f}, faceH={np.mean([v['faceH'] for v in old_v]):.1f}, faceArea={np.mean([v['faceArea'] for v in old_v]):.0f}, calfW={np.mean([v['calfW'] for v in old_v]):.1f}")
print(f"v7.0.14 (12) avg: faceW={np.mean([v['faceW'] for v in new_v]):.1f}, faceH={np.mean([v['faceH'] for v in new_v]):.1f}, faceArea={np.mean([v['faceArea'] for v in new_v]):.0f}, calfW={np.mean([v['calfW'] for v in new_v]):.1f}")
print(f"Edge bad list: {edge_bad_list}")

with open('/workspace/qa-ui/v714/row2_metrics.json', 'w') as f:
    json.dump({'v713': v713_m, 'v714': v714_m}, f, indent=2)

# Fonts
FONT_PATHS = [
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
]
FONT_PATH = next((p for p in FONT_PATHS if os.path.exists(p)), None)
def font(sz): return ImageFont.truetype(FONT_PATH, sz) if FONT_PATH else ImageFont.load_default()
def draw_centered(dr, cx, y, text, fnt, fill):
    bb = dr.textbbox((0, 0), text, font=fnt)
    dr.text((cx - (bb[2] - bb[0]) / 2, y), text, font=fnt, fill=fill)
def paste_char(canvas, path, cx, base_y, ht, unit_h):
    sp = Image.open(path).convert('RGBA')
    arr = np.array(sp)
    ys, xs = np.where(arr[..., 3] > 64)
    crop = sp.crop((int(xs.min()), int(ys.min()), int(xs.max())+1, int(ys.max())+1))
    th = int(round(unit_h * ht))
    tw = int(round(crop.width * th / crop.height))
    crop = crop.resize((tw, th), Image.LANCZOS)
    canvas.paste(crop, (int(round(cx - tw / 2)), int(round(base_y - th))), crop)

# 1. row2_lineup_v714_vs_v713.png
col_w, pad_x = 192, 36
W = pad_x * 2 + 13 * col_w
H = 1080
im = Image.new('RGB', (W, H), (253, 251, 247))
dr = ImageDraw.Draw(im)
dr.text((pad_x, 20), "v7.0.13（上排）vs v7.0.14（下排）— 下排 13 位角色系列化風格與臉型／肢體體積對照", font=font(28), fill=(45, 32, 24))
dr.text((pad_x, 66), "v7.0.13（舊：臉型偏窄小、風格分歧）", font=font(20), fill=(175, 58, 48))
base1, unit_h = 465, 340.0
dr.line([(pad_x, base1), (W - pad_x, base1)], fill=(215, 205, 195), width=2)
for i, cid in enumerate(ROW2):
    cx = pad_x + i * col_w + col_w // 2
    paste_char(im, f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp', cx, base1, ht_map[cid], unit_h)

dr.text((pad_x, 505), "v7.0.14（新：同框對齊 #34 錨點重畫 12 位，全體 13 位單一畫風與圓潤比例）", font=font(20), fill=(36, 128, 72))
base2 = 915
dr.line([(pad_x, base2), (W - pad_x, base2)], fill=(215, 205, 195), width=2)
for i, cid in enumerate(ROW2):
    cx = pad_x + i * col_w + col_w // 2
    p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp' if cid in KEPT34 else f'/workspace/qa-ui/v714/sprites/c_{cid}_walk_v714.webp'
    paste_char(im, p, cx, base2, ht_map[cid], unit_h)
    tag = "#34原版" if cid in KEPT34 else "v7.0.14新"
    tag_col = (120, 85, 55) if cid in KEPT34 else (32, 120, 68)
    draw_centered(dr, cx, base2 + 12, NAMES[cid], font(20), (40, 30, 24))
    draw_centered(dr, cx, base2 + 40, f"{cid} ×{ht_map[cid]:.2f}", font(15), (95, 82, 72))
    draw_centered(dr, cx, base2 + 64, tag, font(15), tag_col)
    m = v714_m[cid]
    draw_centered(dr, cx, base2 + 88, f"臉寬{m['faceW']:.0f} 腿寬{m['calfW']:.0f}", font(14), (110, 96, 86))
im.save('/workspace/qa-ui/v714/checks/row2_lineup_v714_vs_v713.png')

# 2 & 3. row2_part0.png & row2_part1.png
def make_half(cids, title, out_path):
    cw, px = 235, 36
    ww, hh = px * 2 + len(cids) * cw, 650
    cim = Image.new('RGB', (ww, hh), (253, 251, 247))
    cdr = ImageDraw.Draw(cim)
    cdr.text((px, 20), title, font=font(26), fill=(45, 32, 24))
    by, uh = 500, 395.0
    cdr.line([(px, by), (ww - px, by)], fill=(210, 198, 186), width=2)
    for i, cid in enumerate(cids):
        cx = px + i * cw + cw // 2
        p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp' if cid in KEPT34 else f'/workspace/qa-ui/v714/sprites/c_{cid}_walk_v714.webp'
        paste_char(cim, p, cx, by, ht_map[cid], uh)
        tag = "#34原版" if cid in KEPT34 else "v7.0.14新"
        tag_col = (120, 85, 55) if cid in KEPT34 else (32, 120, 68)
        draw_centered(cdr, cx, by + 14, NAMES[cid], font(22), (40, 30, 24))
        draw_centered(cdr, cx, by + 46, f"{cid} ×{ht_map[cid]:.2f}｜{tag}", font(16), tag_col)
        m = v714_m[cid]
        draw_centered(cdr, cx, by + 74, f"臉寬 {m['faceW']:.0f}px｜腿寬 {m['calfW']:.0f}px", font(15), (105, 92, 82))
    cim.save(out_path)

make_half(ROW2[:7], "v7.0.14 下排放大檢視（1/2：前 7 位，含 #34 外國觀光客錨點）", '/workspace/qa-ui/v714/checks/row2_part0.png')
make_half(ROW2[7:], "v7.0.14 下排放大檢視（2/2：後 6 位）", '/workspace/qa-ui/v714/checks/row2_part1.png')

# 4. row2_faces_v714.png
cell_w, cell_h, cols, rows = 220, 250, 7, 2
fim = Image.new('RGB', (40 + cols * cell_w, 95 + rows * cell_h), (253, 251, 247))
fdr = ImageDraw.Draw(fim)
fdr.text((24, 22), "v7.0.14 下排 13 位角色臉部特寫（依 NM.CHAR_HT 同比例縮放，標示 #34 原版 vs v7.0.14 新畫）", font=font(24), fill=(45, 32, 24))
for idx, cid in enumerate(ROW2):
    r_i, c_i = idx // cols, idx % cols
    x0, y0 = 20 + c_i * cell_w, 80 + r_i * cell_h
    cx = x0 + cell_w // 2
    card_col = (248, 242, 232) if cid in KEPT34 else (240, 248, 242)
    bd_col = (200, 175, 145) if cid in KEPT34 else (140, 195, 158)
    fdr.rounded_rectangle([x0 + 8, y0 + 6, x0 + cell_w - 8, y0 + cell_h - 8], radius=14, fill=card_col, outline=bd_col, width=2)
    p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp' if cid in KEPT34 else f'/workspace/qa-ui/v714/sprites/c_{cid}_walk_v714.webp'
    sp = Image.open(p).convert('RGBA')
    arr = np.array(sp)
    ys, xs = np.where(arr[..., 3] > 64)
    fy0, fy1 = int(ys.min()), int(ys.max())
    fig_h = fy1 - fy0 + 1
    head_h_px = int(fig_h * 0.34)
    _, hxs = np.where(arr[fy0:fy0+head_h_px, :, 3] > 64)
    hcrop = sp.crop((max(0, int(hxs.min())-8), max(0, fy0-6), min(sp.width, int(hxs.max())+9), min(sp.height, fy0+head_h_px)))
    sc = ht_map[cid] * (385.0 / fig_h) * 1.05
    nw, nh = int(round(hcrop.width * sc)), int(round(hcrop.height * sc))
    hcrop = hcrop.resize((nw, nh), Image.LANCZOS)
    px_i = int(round(cx - nw / 2))
    py_i = max(y0 + 12, y0 + 152 - nh)
    fim.paste(hcrop, (px_i, py_i), hcrop)
    tag = "#34 原版" if cid in KEPT34 else "v7.0.14 新"
    tag_col = (130, 88, 48) if cid in KEPT34 else (28, 125, 68)
    draw_centered(fdr, cx, y0 + 166, f"{NAMES[cid]} ({cid})", font(17), (40, 30, 24))
    draw_centered(fdr, cx, y0 + 192, f"{tag}｜×{ht_map[cid]:.2f}", font(15), tag_col)
    m = v714_m[cid]
    draw_centered(fdr, cx, y0 + 214, f"臉寬 {m['faceW']:.0f} × 高 {m['faceH']:.0f}", font(14), (100, 88, 78))
fim.save('/workspace/qa-ui/v714/checks/row2_faces_v714.png')
print("All 4 Row-2 QA sheets built!")
