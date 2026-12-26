import os, json, shutil, numpy as np
from PIL import Image, ImageDraw, ImageFont
import sys
sys.path.insert(0, '/workspace/qa-ui/v714_pilot')
from segment_pass1 import segment_strip, fit_300x480
from measure_baseline import measure_sprite

with open('/workspace/qa-ui/v714_pilot/baseline_v713_metrics.json') as f:
    base_data = json.load(f)
ht_map = base_data['ht_map']
v713_m = base_data['metrics']

# Segment Pass 2 (kid, rschoolgirl, student, rnurse)
crops2 = {}
crops2.update(segment_strip('/workspace/qa-ui/v714_pilot/raw/stripD_pass2.jpg', 4, {1: 'kid', 2: 'rschoolgirl'}))
crops2.update(segment_strip('/workspace/qa-ui/v714_pilot/raw/stripE_pass2.jpg', 4, {1: 'student', 2: 'rnurse'}))

for cid, sub in crops2.items():
    out_p = f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_p2.webp'
    box, bad = fit_300x480(sub, out_p)
    print(f"  fitted p2 {cid:12s}: box={box}, edge_bad={bad}")

# Assemble final v7.0.14 sprites (all 8 redrawn)
FINAL_SRC = {
    'kid': 'p2', 'granny': 'p1', 'rschoolgirl': 'p2', 'student': 'p2',
    'jptour': 'p1', 'rnurse': 'p2', 'rstudent': 'p1', 'lady': 'p1'
}
for cid, ver in FINAL_SRC.items():
    shutil.copy2(
        f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_{ver}.webp',
        f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_v714.webp'
    )

ROW1 = ['kid','granny','rschoolgirl','rama','student','grandpa','auntie','jptour','newres','rnurse','lizhang','rstudent','lady']
KEPT34 = {'rama','grandpa','auntie','newres','lizhang'}
NAMES = {
    'kid':'小學生','granny':'阿嬤','rschoolgirl':'國中生','rama':'阿嬤(常客)',
    'student':'高中生','grandpa':'老伯','auntie':'菜市場阿姨','jptour':'日本觀光客',
    'newres':'新住民媽媽','rnurse':'護理師','lizhang':'里長伯','rstudent':'大學生','lady':'小資女'
}

# Edge check + Measure all 13 Row-1 sprites
print("\n" + "="*104)
print(f"{'ID':12s} {'SRC':5s} {'HT':4s} | {'faceW (13->14)':15s} {'faceH (13->14)':15s} {'fArea (13->14)':16s} | {'armW':11s} {'calfW':11s} | edge")
print('-'*104)
v714_m = {}
edge_bad_list = []
for cid in ROW1:
    p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp' if cid in KEPT34 else f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_v714.webp'
    ca = np.array(Image.open(p).convert('RGBA'))[..., 3]
    eb = bool((ca[:2,:]>20).any() or (ca[-2:,:]>20).any() or (ca[:,:2]>20).any() or (ca[:,-2:]>20).any())
    if eb: edge_bad_list.append(cid)
    m = measure_sprite(p, ht_map[cid])
    v714_m[cid] = m
    b = v713_m[cid]
    tag = '#34' if cid in KEPT34 else 'v714'
    if cid in KEPT34:
        print(f"{cid:12s} {tag:5s} {m['ht']:4.2f} | {m['faceW']:15.1f} {m['faceH']:15.1f} {m['faceArea']:16.0f} | {m['armW']:11.1f} {m['calfW']:11.1f} | {'BAD' if eb else 'OK'}")
    else:
        print(f"{cid:12s} {tag:5s} {m['ht']:4.2f} | {b['faceW']:5.1f} -> {m['faceW']:5.1f}  {b['faceH']:5.1f} -> {m['faceH']:5.1f}  {b['faceArea']:6.0f} -> {m['faceArea']:6.0f} | {b['armW']:4.1f}->{m['armW']:4.1f}  {b['calfW']:4.1f}->{m['calfW']:4.1f}  | {'BAD' if eb else 'OK'}")

kept_v = [v714_m[c] for c in ROW1 if c in KEPT34]
new_v = [v714_m[c] for c in ROW1 if c not in KEPT34]
old_v = [v713_m[c] for c in ROW1 if c not in KEPT34]
print('-'*104)
print(f"Kept #34 (5) avg: faceW={np.mean([v['faceW'] for v in kept_v]):.1f}, faceH={np.mean([v['faceH'] for v in kept_v]):.1f}, faceArea={np.mean([v['faceArea'] for v in kept_v]):.0f}, calfW={np.mean([v['calfW'] for v in kept_v]):.1f}")
print(f"v7.0.13  (8) avg: faceW={np.mean([v['faceW'] for v in old_v]):.1f}, faceH={np.mean([v['faceH'] for v in old_v]):.1f}, faceArea={np.mean([v['faceArea'] for v in old_v]):.0f}, calfW={np.mean([v['calfW'] for v in old_v]):.1f}")
print(f"v7.0.14  (8) avg: faceW={np.mean([v['faceW'] for v in new_v]):.1f}, faceH={np.mean([v['faceH'] for v in new_v]):.1f}, faceArea={np.mean([v['faceArea'] for v in new_v]):.0f}, calfW={np.mean([v['calfW'] for v in new_v]):.1f}")
print(f"Edge bad list: {edge_bad_list}")

with open('/workspace/qa-ui/v714_pilot/v714_metrics.json', 'w') as f:
    json.dump({'v713': v713_m, 'v714': v714_m}, f, indent=2)

# Font helper (Traditional Chinese)
FONT_PATHS = [
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
]
FONT_PATH = next((p for p in FONT_PATHS if os.path.exists(p)), None)
def font(sz):
    return ImageFont.truetype(FONT_PATH, sz) if FONT_PATH else ImageFont.load_default()

def draw_centered(dr, cx, y, text, fnt, fill):
    bb = dr.textbbox((0, 0), text, font=fnt)
    tw = bb[2] - bb[0]
    dr.text((cx - tw / 2, y), text, font=fnt, fill=fill)

def paste_char(canvas, path, cx, base_y, ht, unit_h):
    sp = Image.open(path).convert('RGBA')
    arr = np.array(sp)
    ys, xs = np.where(arr[..., 3] > 64)
    crop = sp.crop((int(xs.min()), int(ys.min()), int(xs.max())+1, int(ys.max())+1))
    th = int(round(unit_h * ht))
    tw = int(round(crop.width * th / crop.height))
    crop = crop.resize((tw, th), Image.LANCZOS)
    canvas.paste(crop, (int(round(cx - tw / 2)), int(round(base_y - th))), crop)

# 1. row1_lineup_v714_vs_v713.png
col_w = 188
pad_x = 36
W = pad_x * 2 + 13 * col_w
H = 1040
im = Image.new('RGB', (W, H), (253, 251, 247))
dr = ImageDraw.Draw(im)

dr.text((pad_x, 20), "v7.0.13（上排）vs v7.0.14 Pilot（下排）— 上排 13 位角色系列化風格與臉型／肢體體積對照", font=font(28), fill=(45, 32, 24))

# Row 1: v7.0.13
dr.text((pad_x, 66), "v7.0.13（舊：8 位重畫角臉窄、四肢偏細，與 5 位 #34 原版交雜）", font=font(20), fill=(175, 58, 48))
base1 = 445
unit_h = 355.0
dr.line([(pad_x, base1), (W - pad_x, base1)], fill=(215, 205, 195), width=2)
for i, cid in enumerate(ROW1):
    cx = pad_x + i * col_w + col_w // 2
    p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp'
    paste_char(im, p, cx, base1, ht_map[cid], unit_h)

# Row 2: v7.0.14
dr.text((pad_x, 488), "v7.0.14 Pilot（新：同框對齊 #34 錨點重畫 8 位，全體 13 位單一畫風與圓潤比例）", font=font(20), fill=(36, 128, 72))
base2 = 885
dr.line([(pad_x, base2), (W - pad_x, base2)], fill=(215, 205, 195), width=2)
for i, cid in enumerate(ROW1):
    cx = pad_x + i * col_w + col_w // 2
    p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp' if cid in KEPT34 else f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_v714.webp'
    paste_char(im, p, cx, base2, ht_map[cid], unit_h)
    tag = "#34原版" if cid in KEPT34 else "v7.0.14新"
    tag_col = (120, 85, 55) if cid in KEPT34 else (32, 120, 68)
    draw_centered(dr, cx, base2 + 12, NAMES[cid], font(20), (40, 30, 24))
    draw_centered(dr, cx, base2 + 40, f"{cid} ×{ht_map[cid]:.2f}", font(15), (95, 82, 72))
    draw_centered(dr, cx, base2 + 64, tag, font(15), tag_col)
    m = v714_m[cid]
    draw_centered(dr, cx, base2 + 88, f"臉寬{m['faceW']:.0f} 腿寬{m['calfW']:.0f}", font(14), (110, 96, 86))

im.save('/workspace/qa-ui/v714_pilot/row1_lineup_v714_vs_v713.png')

# 2 & 3. Phone-readable half-row crops: row1_part0.png (first 7) & row1_part1.png (last 6)
def make_half_crop(cids, title, out_path):
    cw = 230
    px = 36
    ww = px * 2 + len(cids) * cw
    hh = 630
    cim = Image.new('RGB', (ww, hh), (253, 251, 247))
    cdr = ImageDraw.Draw(cim)
    cdr.text((px, 20), title, font=font(26), fill=(45, 32, 24))
    by = 480
    uh = 415.0
    cdr.line([(px, by), (ww - px, by)], fill=(210, 198, 186), width=2)
    for i, cid in enumerate(cids):
        cx = px + i * cw + cw // 2
        p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp' if cid in KEPT34 else f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_v714.webp'
        paste_char(cim, p, cx, by, ht_map[cid], uh)
        tag = "#34原版" if cid in KEPT34 else "v7.0.14新"
        tag_col = (120, 85, 55) if cid in KEPT34 else (32, 120, 68)
        draw_centered(cdr, cx, by + 14, NAMES[cid], font(22), (40, 30, 24))
        draw_centered(cdr, cx, by + 46, f"{cid} ×{ht_map[cid]:.2f}｜{tag}", font(16), tag_col)
        m = v714_m[cid]
        draw_centered(cdr, cx, by + 74, f"臉寬 {m['faceW']:.0f}px｜腿寬 {m['calfW']:.0f}px", font(15), (105, 92, 82))
    cim.save(out_path)

make_half_crop(ROW1[:7], "v7.0.14 Pilot 上排放大檢視（1/2：前 7 位，含 3 位 #34 原版）", '/workspace/qa-ui/v714_pilot/row1_part0.png')
make_half_crop(ROW1[7:], "v7.0.14 Pilot 上排放大檢視（2/2：後 6 位，含 2 位 #34 原版）", '/workspace/qa-ui/v714_pilot/row1_part1.png')

# 4. row1_faces_v714.png: Close-up face grid at rendered scale (all 13, 7 on row 1, 6 on row 2)
cell_w, cell_h = 220, 250
cols = 7
rows = 2
fw = 40 + cols * cell_w
fh = 95 + rows * cell_h
fim = Image.new('RGB', (fw, fh), (253, 251, 247))
fdr = ImageDraw.Draw(fim)
fdr.text((24, 22), "v7.0.14 Pilot 上排 13 位角色臉部特寫（依 NM.CHAR_HT 同比例縮放，標示 #34 原版 vs v7.0.14 新畫）", font=font(24), fill=(45, 32, 24))

for idx, cid in enumerate(ROW1):
    r_i, c_i = idx // cols, idx % cols
    x0 = 20 + c_i * cell_w
    y0 = 80 + r_i * cell_h
    cx = x0 + cell_w // 2
    # Card bg
    card_col = (248, 242, 232) if cid in KEPT34 else (240, 248, 242)
    bd_col = (200, 175, 145) if cid in KEPT34 else (140, 195, 158)
    fdr.rounded_rectangle([x0 + 8, y0 + 6, x0 + cell_w - 8, y0 + cell_h - 8], radius=14, fill=card_col, outline=bd_col, width=2)

    p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp' if cid in KEPT34 else f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_v714.webp'
    sp = Image.open(p).convert('RGBA')
    arr = np.array(sp)
    ys, xs = np.where(arr[..., 3] > 64)
    fy0, fy1 = int(ys.min()), int(ys.max())
    fig_h = fy1 - fy0 + 1
    # Crop head region (top 36% of figure) and scale strictly by ht_map[cid] so rendered face size is directly comparable!
    head_h_px = int(fig_h * 0.36)
    hx_slice = arr[fy0:fy0+head_h_px, :, 3] > 64
    _, hxs = np.where(hx_slice)
    hx0, hx1 = max(0, int(hxs.min()) - 8), min(sp.width, int(hxs.max()) + 9)
    hcrop = sp.crop((hx0, max(0, fy0 - 6), hx1, min(sp.height, fy0 + head_h_px)))
    # Uniform pixel scale proportional to ht * (385 / fig_h) * 1.15
    sc = ht_map[cid] * (385.0 / fig_h) * 1.12
    nw, nh = int(round(hcrop.width * sc)), int(round(hcrop.height * sc))
    hcrop = hcrop.resize((nw, nh), Image.LANCZOS)
    # Place centered horizontally, aligned near card top
    px_i = int(round(cx - nw / 2))
    py_i = y0 + 150 - nh
    if py_i < y0 + 12: py_i = y0 + 12
    fim.paste(hcrop, (px_i, py_i), hcrop)

    tag = "#34 原版" if cid in KEPT34 else "v7.0.14 新"
    tag_col = (130, 88, 48) if cid in KEPT34 else (28, 125, 68)
    draw_centered(fdr, cx, y0 + 166, f"{NAMES[cid]} ({cid})", font(17), (40, 30, 24))
    draw_centered(fdr, cx, y0 + 192, f"{tag}｜×{ht_map[cid]:.2f}", font(15), tag_col)
    m = v714_m[cid]
    draw_centered(fdr, cx, y0 + 214, f"臉寬 {m['faceW']:.0f} × 高 {m['faceH']:.0f}", font(14), (100, 88, 78))

fim.save('/workspace/qa-ui/v714_pilot/row1_faces_v714.png')
print("All 4 deliverables generated successfully!")
