import os, numpy as np
from PIL import Image

GROUPS = {
    'grp1': ['kid', 'granny', 'rschoolgirl'],
    'grp2': ['student', 'jptour', 'rnurse'],
    'grp3': ['rstudent', 'lady'],
    'grp4': ['rcritic', 'engineer'],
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
print("Walk identity ref strips built.")
