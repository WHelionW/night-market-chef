from PIL import Image
import numpy as np, glob, os, json
ids=sorted(set(os.path.basename(f)[2:-9] for f in glob.glob('/workspace/nmc-ui/www/assets/c_*_sit.webp')))
def redmask(arr):
    a=arr[...,3]; r,g,b=[arr[...,k].astype(int) for k in range(3)]
    return (a>128)&(r>150)&(r-g>70)&(r-b>70)
print('id pose det_mid seat_mid seat_y n')
rows={}
for c in ids:
  rows[c]=[]
  for p in ['sit','eat']:
    arr=np.array(Image.open('/workspace/nmc-ui/www/assets/c_%s_%s.webp'%(c,p)).convert('RGBA'))
    red=redmask(arr)
    band=red.copy(); band[:430]=False
    xs=np.where(band)[1]
    det=(xs.min()+xs.max())/2 if len(xs)>20 else 150
    # seat band: search rows 340-420 for widest red span that is stool seat
    best=None
    for y in range(330, 425):
        cols=np.where(red[y])[0]
        if len(cols)<20: continue
        span=cols.max()-cols.min()+1
        if best is None or span>best[0]:
            best=(span, y, (cols.min()+cols.max())/2, int(cols.min()), int(cols.max()))
    seat=best[2] if best else None
    rows[c].append((p, round(det,1), None if seat is None else round(seat,1), None if best is None else best[1], None if best is None else best[0]))
    print(c, p, 'det', round(det,1), 'seat', None if seat is None else round(seat,1), 'y', None if best is None else best[1], 'span', None if best is None else best[0])