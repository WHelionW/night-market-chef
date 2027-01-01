from PIL import Image, ImageDraw
import numpy as np
ids=['coach','student','rfisher']
sheet=Image.new('RGB',(3*320, 2*280),(255,255,255))
dr=ImageDraw.Draw(sheet)
for i,c in enumerate(ids):
  for j,p in enumerate(['sit','eat']):
    im=Image.open('/workspace/nmc-ui/www/assets/c_%s_%s.webp'%(c,p)).convert('RGBA')
    arr=np.array(im)
    a=arr[...,3]; r,g,b=[arr[...,k].astype(int) for k in range(3)]
    red=(a>128)&(r>150)&(r-g>70)&(r-b>70)
    band=red.copy(); band[:430,:]=False
    ys,xs=np.where(band)
    # highlight detected red in band
    vis=np.array(im).copy()
    vis[band]=[0,0,255,255]
    crop=Image.fromarray(vis).crop((0,300,300,480)).resize((300,180))
    bg=Image.new('RGBA', crop.size, (255,255,255,255))
    bg.alpha_composite(crop)
    sheet.paste(bg.convert('RGB'), (i*320+10, j*280+30))
    mid=(xs.min()+xs.max())/2
    med=float(np.median(xs))
    dr.text((i*320+10, j*280+8), '%s %s mid=%.0f med=%.0f min=%d max=%d'%(c,p,mid,med,xs.min(),xs.max()), fill=(0,0,0))
    # columns histogram of red rows
    cols=np.where(band.any(0))[0]
    print(c,p,'cols', cols.min(), cols.max(), 'count', len(cols))
    # find gaps
    gaps=[]
    prev=cols[0]
    start=cols[0]
    runs=[]
    for x in cols[1:]:
      if x>prev+1:
        runs.append((int(start), int(prev)))
        start=x
      prev=x
    runs.append((int(start), int(prev)))
    print('  runs', runs)
sheet.save('/workspace/qa-ui/v714/checks/stool_zoom.png')