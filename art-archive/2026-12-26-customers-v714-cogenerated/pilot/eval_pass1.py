import os, json, numpy as np
from PIL import Image, ImageDraw, ImageFont

with open('/workspace/qa-ui/v714_pilot/baseline_v713_metrics.json') as f:
    base_data = json.load(f)
ht_map = base_data['ht_map']
v713_m = base_data['metrics']

ROW1 = ['kid','granny','rschoolgirl','rama','student','grandpa','auntie','jptour','newres','rnurse','lizhang','rstudent','lady']
KEPT34 = {'rama','grandpa','auntie','newres','lizhang'}

# Import measure_sprite from measure_baseline.py
import sys
sys.path.insert(0, '/workspace/qa-ui/v714_pilot')
from measure_baseline import measure_sprite

print(f"{'ID':12s} {'SRC':5s} {'HT':4s} | {'faceW':11s} {'faceH':11s} {'fArea':13s} | {'armW':10s} {'calfW':10s}")
print('-'*96)
p1_m = {}
for cid in ROW1:
    if cid in KEPT34:
        p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp'
        tag = '#34'
    else:
        p = f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_p1.webp'
        tag = 'p1'
    m = measure_sprite(p, ht_map[cid])
    p1_m[cid] = m
    b = v713_m[cid]
    if cid in KEPT34:
        print(f"{cid:12s} {tag:5s} {m['ht']:4.2f} | {m['faceW']:11.1f} {m['faceH']:11.1f} {m['faceArea']:13.0f} | {m['armW']:10.1f} {m['calfW']:10.1f}")
    else:
        print(f"{cid:12s} {tag:5s} {m['ht']:4.2f} | {b['faceW']:4.1f}->{m['faceW']:4.1f}  {b['faceH']:4.1f}->{m['faceH']:4.1f}  {b['faceArea']:5.0f}->{m['faceArea']:5.0f} | {b['armW']:4.1f}->{m['armW']:4.1f} {b['calfW']:4.1f}->{m['calfW']:4.1f}")

# Render quick Pass-1 blind-test lineup of all 13 Row-1 chars
W = 13 * 165 + 40
H = 440
im = Image.new('RGB', (W, H), (252, 250, 246))
dr = ImageDraw.Draw(im)
base_y = 385
unit_h = 340.0
dr.line([(20, base_y), (W - 20, base_y)], fill=(210, 200, 190), width=2)
for i, cid in enumerate(ROW1):
    p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp' if cid in KEPT34 else f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_p1.webp'
    sp = Image.open(p).convert('RGBA')
    arr = np.array(sp)
    ys, xs = np.where(arr[..., 3] > 64)
    crop = sp.crop((int(xs.min()), int(ys.min()), int(xs.max())+1, int(ys.max())+1))
    th = int(round(unit_h * ht_map[cid]))
    tw = int(round(crop.width * th / crop.height))
    crop = crop.resize((tw, th), Image.LANCZOS)
    cx = 20 + i * 165 + 82
    im.paste(crop, (cx - tw // 2, base_y - th), crop)
    lbl = f"{cid}{'*' if cid in KEPT34 else ''}"
    dr.text((cx - len(lbl)*3, base_y + 10), lbl, fill=(60, 45, 35))
im.save('/workspace/qa-ui/v714_pilot/preview_pass1_row1.png')
