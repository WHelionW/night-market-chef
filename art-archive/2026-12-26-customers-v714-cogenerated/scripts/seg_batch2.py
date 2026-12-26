import os, numpy as np
from PIL import Image, ImageDraw, ImageFont
import sys
sys.path.insert(0, '/workspace/qa-ui/v714')
from seg_util import segment_strip, fit_300x480

GROUPS2 = [
    ('grp5', 5, {1: 'office', 2: 'rtaxi', 3: 'uncle'}),
    ('grp6', 5, {1: 'exch', 2: 'taike', 3: 'rrider'}),
    ('grp7', 4, {1: 'rfisher', 2: 'coach'}),
    ('grp8', 4, {1: 'worker', 2: 'rguard'}),
]
DONE2 = ['office','rtaxi','uncle','exch','taike','rrider','rfisher','coach','worker','rguard']
ALL20 = ['kid','granny','rschoolgirl','student','jptour','rnurse','rstudent','lady','rcritic','engineer'] + DONE2

for pose in ['sit', 'eat']:
    for gname, cnt, kmap in GROUPS2:
        crops = segment_strip(f'/workspace/qa-ui/v714/raw/{pose}_{gname}.jpg', cnt, kmap)
        for cid, sub in crops.items():
            out_p = f'/workspace/qa-ui/v714/sprites/c_{cid}_{pose}_v714.webp'
            fit_300x480(sub, out_p, pose=pose)

def stool_center_x(path):
    arr = np.array(Image.open(path).convert('RGBA'))
    a = arr[..., 3]
    r, g, b = arr[..., 0].astype(int), arr[..., 1].astype(int), arr[..., 2].astype(int)
    red = (a > 128) & (r > 150) & (r - g > 65) & (r - b > 65)
    red[:260, :] = False
    ys, xs = np.where(red)
    if len(xs) < 50: return None, len(xs)
    return float(np.median(xs)), int(len(xs))

edge_bad = []
stool_warn = []
print("\n=== FULL 60-SPRITE EDGE & STOOL AUDIT (20 redrawn chars x 3 poses) ===")
for cid in ALL20:
    for pose in ['walk', 'sit', 'eat']:
        p = f'/workspace/qa-ui/v714/sprites/c_{cid}_{pose}_v714.webp'
        ca = np.array(Image.open(p).convert('RGBA'))[..., 3]
        if (ca[:2,:]>20).any() or (ca[-2:,:]>20).any() or (ca[:,:2]>20).any() or (ca[:,-2:]>20).any():
            edge_bad.append(f'{cid}_{pose}')
    sx, sn = stool_center_x(f'/workspace/qa-ui/v714/sprites/c_{cid}_sit_v714.webp')
    ex, en = stool_center_x(f'/workspace/qa-ui/v714/sprites/c_{cid}_eat_v714.webp')
    diff = abs(sx - ex) if (sx is not None and ex is not None) else 999
    if diff > 15 or sx is None or ex is None: stool_warn.append((cid, sx, ex, diff))
    print(f"  {cid:12s}: sit_x={sx:.1f} ({sn:4d}px)  eat_x={ex:.1f} ({en:4d}px)  diff={diff:4.1f}px")

print(f"\nTOTAL 60 sprites checked -> edge_bad={edge_bad}, stool_warn(>15px)={stool_warn}")

# Build sit_eat_batch2_v714.png: #34 tourist & lizhang + 10 Batch-2 men
FONT_PATHS = [
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
]
FONT_PATH = next((p for p in FONT_PATHS if os.path.exists(p)), None)
def font(sz): return ImageFont.truetype(FONT_PATH, sz) if FONT_PATH else ImageFont.load_default()

TRIPLETS = [('tourist', True), ('lizhang', True)] + [(c, False) for c in DONE2]
cell_w, cell_h, cols, rows = 390, 240, 4, 3
im = Image.new('RGB', (36 + cols * cell_w, 85 + rows * cell_h), (253, 251, 247))
dr = ImageDraw.Draw(im)
dr.text((24, 20), "v7.0.14 Batch 2 三姿驗收（walk / sit / eat）— 含 #34 tourist & lizhang 錨點對照", font=font(24), fill=(45, 32, 24))

for idx, (cid, is34) in enumerate(TRIPLETS):
    r_i, c_i = idx // cols, idx % cols
    x0, y0 = 18 + c_i * cell_w, 72 + r_i * cell_h
    bg = (248, 242, 232) if is34 else (242, 248, 244)
    bd = (200, 175, 145) if is34 else (145, 195, 160)
    dr.rounded_rectangle([x0 + 6, y0 + 6, x0 + cell_w - 6, y0 + cell_h - 6], radius=12, fill=bg, outline=bd, width=2)
    for pi, pose in enumerate(['walk', 'sit', 'eat']):
        p = f'/workspace/nmc-ui/www/assets/c_{cid}_{pose}.webp' if is34 else f'/workspace/qa-ui/v714/sprites/c_{cid}_{pose}_v714.webp'
        sp = Image.open(p).convert('RGBA').resize((118, 189), Image.LANCZOS)
        im.paste(sp, (x0 + 14 + pi * 122, y0 + 12), sp)
    tag = "#34 原版" if is34 else "v7.0.14 新"
    lbl = f"{cid}  ({tag})"
    bb = dr.textbbox((0, 0), lbl, font=font(16))
    dr.text((x0 + cell_w // 2 - (bb[2] - bb[0]) / 2, y0 + cell_h - 32), lbl, font=font(16), fill=(45, 35, 28))

im.save('/workspace/qa-ui/v714/checks/sit_eat_batch2_v714.png')
print("sit_eat_batch2_v714.png saved!")
