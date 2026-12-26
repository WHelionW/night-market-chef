import os, re, numpy as np
from PIL import Image

with open('/workspace/nmc-ui/www/js/data.js') as f:
    txt = f.read()
m = re.search(r'CHAR_HT\s*=\s*\{([^}]+)\}', txt)
ht_map = {k: float(v) for k, v in re.findall(r'([a-z0-9_]+)\s*:\s*([0-9.]+)', m.group(1))}

def make_ref(left_id, right_id, out_path, pose):
    W, H = 1536, 864
    canvas = Image.new('RGB', (W, H), (255, 255, 255))
    base_y, unit_h = 790, 560.0
    for cid, cx in [(left_id, 175), (right_id, W - 175)]:
        im = Image.open(f'/workspace/nmc-ui/www/assets/c_{cid}_{pose}.webp').convert('RGBA')
        arr = np.array(im)
        ys, xs = np.where(arr[..., 3] > 64)
        crop = im.crop((int(xs.min()), int(ys.min()), int(xs.max())+1, int(ys.max())+1))
        th = int(round(unit_h * ht_map[cid]))
        tw = int(round(crop.width * th / crop.height))
        crop = crop.resize((tw, th), Image.LANCZOS)
        canvas.paste(crop, (cx - tw // 2, base_y - th), crop)
    canvas.save(out_path)

make_ref('tourist', 'lizhang', '/workspace/qa-ui/v714/refs/ref_sit_tourist_lizhang.png', 'sit')
make_ref('tourist', 'lizhang', '/workspace/qa-ui/v714/refs/ref_eat_tourist_lizhang.png', 'eat')

GROUPS = {
    'grp5': ['office', 'rtaxi', 'uncle'],
    'grp6': ['exch', 'taike', 'rrider'],
    'grp7': ['rfisher', 'coach'],
    'grp8': ['worker', 'rguard'],
}
for gname, cids in GROUPS.items():
    W = len(cids) * 320 + 40
    H = 440
    im = Image.new('RGB', (W, H), (255, 255, 255))
    for i, cid in enumerate(cids):
        sp = Image.open(f'/workspace/qa-ui/v714/sprites/c_{cid}_walk_v714.webp').convert('RGBA')
        arr = np.array(sp)
        ys, xs = np.where(arr[..., 3] > 64)
        crop = sp.crop((int(xs.min()), int(ys.min()), int(xs.max())+1, int(ys.max())+1))
        th = 380
        tw = int(round(crop.width * th / crop.height))
        crop = crop.resize((tw, th), Image.LANCZOS)
        cx = 20 + i * 320 + 160
        im.paste(crop, (cx - tw // 2, 415 - th), crop)
    im.save(f'/workspace/qa-ui/v714/refs/ref_walk_{gname}.png')
print("Batch 2 refs ready.")
