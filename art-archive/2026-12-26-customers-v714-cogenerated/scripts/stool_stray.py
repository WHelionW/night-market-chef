from PIL import Image
import numpy as np
pairs=[('coach','sit'),('coach','eat'),('student','sit'),('student','eat'),('rfisher','sit'),('rfisher','eat'),('office','sit')]
sheet=Image.new('RGB',(len(pairs)*250, 200),(255,255,255))
for i,(c,p) in enumerate(pairs):
    im=np.array(Image.open('/workspace/nmc-ui/www/assets/c_%s_%s.webp'%(c,p)).convert('RGBA'))
    a=im[...,3]; r,g,b=[im[...,k].astype(int) for k in range(3)]
    red=(a>128)&(r>150)&(r-g>70)&(r-b>70)
    red[:430,:]=False
    ys,xs=np.where(red)
    print('==',c,p)
    cols=sorted(set(int(x) for x in xs))
    runs=[]; start=prev=cols[0]
    for x in cols[1:]:
        if x>prev+2:
            runs.append((start,prev)); start=x
        prev=x
    runs.append((start,prev))
    for a0,a1 in runs:
        m=red[:,a0:a1+1]
        yy,xx=np.where(m)
        print('  x',a0,a1,'y',int(yy.min()),int(yy.max()),'n',len(yy), 'rgb', im[yy[0], xx[0]+a0, :3].tolist())
    vis=im.copy()
    vis[red]=[0,80,255,255]
    crop=Image.fromarray(vis).crop((30,330,290,478))
    bg=Image.new('RGBA', crop.size, (255,255,255,255)); bg.alpha_composite(crop)
    sheet.paste(bg.convert('RGB'), (i*250+4, 20))
sheet.save('/workspace/qa-ui/v714/checks/stool_stray_zoom.png')