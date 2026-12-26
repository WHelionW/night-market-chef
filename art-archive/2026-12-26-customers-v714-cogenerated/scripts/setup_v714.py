import os, json, shutil, re, numpy as np
from PIL import Image

for d in ['raw', 'refs', 'sprites', 'checks']:
    os.makedirs(f'/workspace/qa-ui/v714/{d}', exist_ok=True)

# Copy 8 locked Row-1 v7.0.14 walk sprites
ROW1_NEW = ['kid','granny','rschoolgirl','student','jptour','rnurse','rstudent','lady']
for cid in ROW1_NEW:
    shutil.copy2(
        f'/workspace/qa-ui/v714_pilot/sprites/c_{cid}_walk_v714.webp',
        f'/workspace/qa-ui/v714/sprites/c_{cid}_walk_v714.webp'
    )

with open('/workspace/nmc-ui/www/js/data.js') as f:
    txt = f.read()
m = re.search(r'CHAR_HT\s*=\s*\{([^}]+)\}', txt)
ht_map = {k: float(v) for k, v in re.findall(r'([a-z0-9_]+)\s*:\s*([0-9.]+)', m.group(1))}

# Build Row-2 co-generation anchor reference canvases (1536 x 864, 16:9, pure white)
def make_ref_canvas(left_id, right_id, out_path, pose='walk'):
    W, H = 1536, 864
    canvas = Image.new('RGB', (W, H), (255, 255, 255))
    base_y = 790
    unit_h = 600.0 if pose == 'walk' else 560.0
    for cid, cx in [(left_id, 170), (right_id, W - 170)]:
        im = Image.open(f'/workspace/nmc-ui/www/assets/c_{cid}_{pose}.webp').convert('RGBA')
        arr = np.array(im)
        ys, xs = np.where(arr[..., 3] > 64)
        crop = im.crop((int(xs.min()), int(ys.min()), int(xs.max())+1, int(ys.max())+1))
        th = int(round(unit_h * ht_map[cid]))
        tw = int(round(crop.width * th / crop.height))
        crop = crop.resize((tw, th), Image.LANCZOS)
        canvas.paste(crop, (cx - tw // 2, base_y - th), crop)
    canvas.save(out_path)

make_ref_canvas('newres', 'tourist', '/workspace/qa-ui/v714/refs/ref_r2A_newres_tourist.png', 'walk')
make_ref_canvas('lizhang', 'tourist', '/workspace/qa-ui/v714/refs/ref_r2B_lizhang_tourist.png', 'walk')
make_ref_canvas('tourist', 'lizhang', '/workspace/qa-ui/v714/refs/ref_r2C_tourist_lizhang.png', 'walk')
make_ref_canvas('auntie', 'newres', '/workspace/qa-ui/v714/refs/ref_sit_auntie_newres.png', 'sit')
make_ref_canvas('auntie', 'newres', '/workspace/qa-ui/v714/refs/ref_eat_auntie_newres.png', 'eat')

# Preview #34 sit/eat anchors so we see exact stool & pose framing
prev = Image.new('RGB', (1200, 340), (250, 248, 244))
for i, (cid, pose) in enumerate([('auntie','sit'),('auntie','eat'),('newres','sit'),('newres','eat'),('tourist','sit'),('tourist','eat')]):
    im = Image.open(f'/workspace/nmc-ui/www/assets/c_{cid}_{pose}.webp').convert('RGBA')
    im = im.resize((188, 300), Image.LANCZOS)
    prev.paste(im, (20 + i * 195, 20), im)
prev.save('/workspace/qa-ui/v714/refs/preview_34_siteat.png')
print("Setup & ref canvases ready.")
