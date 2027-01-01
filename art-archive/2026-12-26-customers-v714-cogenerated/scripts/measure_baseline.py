import os, json, re, numpy as np
from PIL import Image

os.makedirs('/workspace/qa-ui/v714_pilot/raw', exist_ok=True)
os.makedirs('/workspace/qa-ui/v714_pilot/refs', exist_ok=True)
os.makedirs('/workspace/qa-ui/v714_pilot/sprites', exist_ok=True)

with open('/workspace/nmc-ui/www/js/data.js') as f:
    txt = f.read()
m = re.search(r'CHAR_HT\s*=\s*\{([^}]+)\}', txt)
ht_map = {k: float(v) for k, v in re.findall(r'([a-z0-9_]+)\s*:\s*([0-9.]+)', m.group(1))}

ROW1 = ['kid','granny','rschoolgirl','rama','student','grandpa','auntie','jptour','newres','rnurse','lizhang','rstudent','lady']
KEPT34 = {'rama','grandpa','auntie','newres','lizhang','tourist'}
CHECK = ROW1 + ['tourist']

def measure_sprite(path, ht):
    im = Image.open(path).convert('RGBA')
    arr = np.array(im)
    a = arr[..., 3]
    ys, xs = np.where(a > 64)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    fig_h = y1 - y0 + 1
    fig_w = x1 - x0 + 1

    r, g, b = arr[..., 0].astype(int), arr[..., 1].astype(int), arr[..., 2].astype(int)
    skin = (a > 180) & (r > 165) & (g > 110) & (b > 70) & (r > g) & (g >= b - 10) & ((r - b) > 20) & ((r - g) < 95)
    head_y_max = y0 + int(fig_h * 0.34)
    skin_head = np.zeros_like(skin)
    skin_head[y0:head_y_max, :] = skin[y0:head_y_max, :]

    row_widths = {}
    for y in range(y0, head_y_max):
        cols = np.where(skin_head[y])[0]
        if len(cols) >= 10:
            row_widths[y] = (int(cols.min()), int(cols.max()), int(cols.max() - cols.min() + 1), len(cols))
    if row_widths:
        max_w = max(v[2] for v in row_widths.values())
        face_ys = sorted([y for y, v in row_widths.items() if v[2] >= max(14, max_w * 0.48)])
        best_block, cur = [], []
        for y in face_ys:
            if not cur or y - cur[-1] <= 3:
                cur.append(y)
            else:
                if len(cur) > len(best_block): best_block = cur
                cur = [y]
        if len(cur) > len(best_block): best_block = cur
        fy0, fy1 = best_block[0], best_block[-1]
        ws = [row_widths[y][2] for y in best_block]
        face_w = float(np.percentile(ws, 85))
        face_h = float(fy1 - fy0 + 1)
    else:
        face_w, face_h, fy0, fy1 = 0, 0, y0, y0

    head_mask = a[y0:max(y0+1, fy1+2), :] > 64
    hy, hx = np.where(head_mask)
    head_w = float(hx.max() - hx.min() + 1) if len(hx) else 0
    head_h = float(fy1 - y0 + 1)

    # Calf width at 79%..87% height
    calf_ws = []
    for frac in np.linspace(0.79, 0.87, 9):
        yy = y0 + int(fig_h * frac)
        row = a[yy] > 128
        runs, in_r, st = [], False, 0
        for x in range(len(row)):
            if row[x] and not in_r:
                in_r = True; st = x
            elif not row[x] and in_r:
                in_r = False
                if x - st >= 5: runs.append(x - st)
        if in_r and len(row) - st >= 5: runs.append(len(row) - st)
        if runs:
            calf_ws.append(min(runs) if len(runs) >= 2 else runs[0] * 0.5)
    calf_w = float(np.median(calf_ws)) if calf_ws else 0

    # Arm width: look at 44%..58% height where arm hangs outside torso (or widest non-torso run)
    arm_ws = []
    for frac in np.linspace(0.45, 0.58, 10):
        yy = y0 + int(fig_h * frac)
        row = a[yy] > 128
        runs, in_r, st = [], False, 0
        for x in range(len(row)):
            if row[x] and not in_r:
                in_r = True; st = x
            elif not row[x] and in_r:
                in_r = False
                if x - st >= 4: runs.append(x - st)
        if in_r and len(row) - st >= 4: runs.append(len(row) - st)
        if len(runs) >= 2:
            # smaller runs are arms
            non_max = sorted(runs)[:-1]
            arm_ws.append(non_max[-1])
    arm_w = float(np.median(arm_ws)) if arm_ws else 0

    sc = ht * (385.0 / fig_h)
    return {
        'ht': ht, 'fig_h': fig_h, 'fig_w': fig_w,
        'faceW': round(face_w * sc, 1), 'faceH': round(face_h * sc, 1),
        'faceArea': round(face_w * sc * face_h * sc, 0),
        'headW': round(head_w * sc, 1), 'headH': round(head_h * sc, 1),
        'armW': round(arm_w * sc, 1), 'calfW': round(calf_w * sc, 1),
    }

print(f"{'ID':12s} {'SRC':5s} {'HT':4s} | {'faceW':6s} {'faceH':6s} {'fArea':6s} | {'headW':6s} {'headH':6s} | {'armW':5s} {'calfW':5s}")
print('-'*82)
out = {}
for cid in CHECK:
    p = f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp'
    m = measure_sprite(p, ht_map[cid])
    tag = '#34' if cid in KEPT34 else 'v713'
    out[cid] = m
    print(f"{cid:12s} {tag:5s} {m['ht']:4.2f} | {m['faceW']:6.1f} {m['faceH']:6.1f} {m['faceArea']:6.0f} | {m['headW']:6.1f} {m['headH']:6.1f} | {m['armW']:5.1f} {m['calfW']:5.1f}")

kept_vals = [out[c] for c in KEPT34]
v713_vals = [out[c] for c in ROW1 if c not in KEPT34]
print('-'*82)
print(f"#34 avg  (6): faceW={np.mean([v['faceW'] for v in kept_vals]):.1f}, faceH={np.mean([v['faceH'] for v in kept_vals]):.1f}, faceArea={np.mean([v['faceArea'] for v in kept_vals]):.0f}, calfW={np.mean([v['calfW'] for v in kept_vals]):.1f}")
print(f"v713 avg (8): faceW={np.mean([v['faceW'] for v in v713_vals]):.1f}, faceH={np.mean([v['faceH'] for v in v713_vals]):.1f}, faceArea={np.mean([v['faceArea'] for v in v713_vals]):.0f}, calfW={np.mean([v['calfW'] for v in v713_vals]):.1f}")

with open('/workspace/qa-ui/v714_pilot/baseline_v713_metrics.json', 'w') as f:
    json.dump({'ht_map': ht_map, 'metrics': out}, f, indent=2)

# Build 3 co-generation anchor reference canvases (1536 x 864, 16:9, pure white background)
def make_ref_canvas(left_id, right_id, out_path):
    W, H = 1536, 864
    canvas = Image.new('RGB', (W, H), (255, 255, 255))
    base_y = 790
    unit_h = 620.0 # height for ht=1.00
    for cid, cx in [(left_id, 175), (right_id, W - 175)]:
        im = Image.open(f'/workspace/nmc-ui/www/assets/c_{cid}_walk.webp').convert('RGBA')
        arr = np.array(im)
        ys, xs = np.where(arr[..., 3] > 64)
        crop = im.crop((int(xs.min()), int(ys.min()), int(xs.max())+1, int(ys.max())+1))
        th = int(round(unit_h * ht_map[cid]))
        tw = int(round(crop.width * th / crop.height))
        crop = crop.resize((tw, th), Image.LANCZOS)
        canvas.paste(crop, (cx - tw // 2, base_y - th), crop)
    canvas.save(out_path)

make_ref_canvas('rama', 'auntie', '/workspace/qa-ui/v714_pilot/refs/ref_stripA_rama_auntie.png')
make_ref_canvas('auntie', 'newres', '/workspace/qa-ui/v714_pilot/refs/ref_stripB_auntie_newres.png')
make_ref_canvas('newres', 'lizhang', '/workspace/qa-ui/v714_pilot/refs/ref_stripC_newres_lizhang.png')
print('Ref canvases built.')
