from PIL import Image, ImageDraw
import numpy as np
ids=['coach','student','rfisher','office','kid','taike','rtaxi','exch']
sheet=Image.new('RGB',(len(ids)*160, 540),(250,248,244))
dr=ImageDraw.Draw(sheet)
for i,c in enumerate(ids):
  for j,p in enumerate(['sit','eat']):
    im=Image.open(f'/workspace/nmc-ui/www/assets/c_{c}_{p}.webp').convert('RGBA')
    bg=Image.new('RGBA', im.size, (250,248,244,255)); bg.alpha_composite(im)
    arr=np.array(im)
    a=arr[...,3]; r,g,b=[arr[...,k].astype(int) for k in range(3)]
    red=(a>128)&(r>150)&(r-g>70)&(r-b>70)
    red[:430,:]=False
    ys,xs=np.where(red)
    vis=bg.convert('RGB').resize((150,240))
    sheet.paste(vis,(i*160+5, 20+j*255))
    if len(xs):
      cx=(xs.min()+xs.max())/2
      med=float(np.median(xs))
      print(c,p,'min',int(xs.min()),'max',int(xs.max()),'mid',round(cx,1),'med',round(med,1),'n',len(xs))
      # mark mid on resized: scale 150/300=0.5
      x=i*160+5+int(cx*0.5)
      dr.line([(x, 20+j*255+200),(x, 20+j*255+240)], fill=(0,80,255), width=2)
sheet.save('/workspace/qa-ui/v714/checks/stool_check.png')