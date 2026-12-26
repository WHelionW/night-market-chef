import os, json, numpy as np
from PIL import Image, ImageDraw, ImageFont
import sys
sys.path.insert(0, '/workspace/qa-ui/v714')
from seg_util import segment_strip, fit_300x480

GROUPS = [
    ('grp1', 5, {1: 'kid', 2: 'granny', 3: 'rschoolgirl'}),
    ('grp2', 5, {1: 'student', 2: 'jptour', 3: 'rnurse'}),
    ('grp3', 4, {1: 'rstudent', 2: 'lady'}),
    ('grp4', 4, {1: 'rcritic', 2: 'engineer'}),
]

def stool_center_x(path):
    """Exact red-stool detector logic matching tools/v7/measure_figs.py."""
    arr = np.array(Image.open(path).convert('RGBA'))
    a = arr[..., 3]
    r, g, b = arr[..., 0].astype(int), arr[..., 1].astype(int), arr[..., 2].astype(int)
    # Red plastic stool pixels in lower half (y > 260)
    red = (a > 128) & (r > 150) & (r - g > 65) & (r - b > 65)
    red[:260, :] = False
    ys, xs = np.where(red)
    if len(xs) < 50: return None, len(xs)
    return float(np.median(xs)), int(len(xs))

edge_bad = []
stool_warn = []
DONE10 = ['kid','granny','rschoolgirl','student','jptour','rnurse','rstudent','lady','rcritic','engineer']

for pose in ['sit', 'eat']:
    for gname, cnt, kmap in GROUPS:
        crops = segment_strip(f'/workspace/qa-ui/v714/raw/{pose}_{gname}.jpg', cnt, kmap)
        for cid, sub in crops.items():
            out_p = f'/workspace/qa-ui/v714/sprites/c_{cid}_{pose}_v714.webp'
            box, bad = fit_300x480(sub, out_p, pose=pose)
            if bad: edge_bad.append(f'{cid}_{pose}')

print("\nStool center check (sit vs eat):")
for cid in DONE10:
    sx, sn = stool_center_x(f'/workspace/qa-ui/v714/sprites/c_{cid}_sit_v714.webp')
    ex, en = stool_center_x(f'/workspace/qa-ui/v714/sprites/c_{cid}_eat_v714.webp')
    diff = abs(sx - ex) if (sx is not None and ex is not None) else 999
    if diff > 15 or sx is None or ex is None: stool_warn.append((cid, sx, ex, diff))
    print(f"  {cid:12s}: sit_x={sx:.1f} ({sn}px)  eat_x={ex:.1f} ({en}px)  diff={diff:.1f}px")

print(f"Edge bad: {edge_bad}")
print(f"Stool warnings (>15px): {stool_warn}")

# Build sit_eat_batch1_v714.png: walk / sit / eat triplets for all 10 + #34 auntie & #34 newres anchors (12 total, 2 rows x 6 cols)
FONT_PATHS = [
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
]
FONT_PATH = next((p for p in FONT_PATHS if os.path.exists(p)), None)
def font(sz): return ImageFont.truetype(FONT_PATH, sz) if FONT_PATH else ImageFont.load_default()

TRIPLETS = [('auntie', True), ('newres', True)] + [(c, False) for c in DONE10]
cell_w, cell_h = 390, 240
cols, rows = 4, 3
W = 36 + cols * cell_w
H = 85 + rows * cell_h
im = Image.new('RGB', (W, H), (253, 251, 247))
dr = ImageDraw.Draw(im)
dr.text((24, 20), "v7.0.14 Batch 1 三姿驗收（walk / sit / eat）— 含 #34 auntie & newres 錨點對照", font=font(24), fill=(45, 32, 24))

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

im.save('/workspace/qa-ui/v714/checks/sit_eat_batch1_v714.png')
print("sit_eat_batch1_v714.png saved!")
