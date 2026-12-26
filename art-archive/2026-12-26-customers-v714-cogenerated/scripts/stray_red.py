from PIL import Image
import numpy as np, glob, os
files=sorted(glob.glob('/workspace/nmc-ui/www/assets/c_*_sit.webp')+glob.glob('/workspace/nmc-ui/www/assets/c_*_eat.webp'))
for f in files:
    im=Image.open(f).convert('RGBA')
    arr=np.array(im)
    a=arr[...,3]; r,g,b=[arr[...,k].astype(int) for k in range(3)]
    red=(a>128)&(r>150)&(r-g>70)&(r-b>70)
    band=red.copy(); band[:430,:]=False
    cols=np.where(band.any(0))[0]
    if len(cols)==0:
        print(os.path.basename(f), 'NO RED'); continue
    runs=[]; start=prev=int(cols[0])
    for x in cols[1:]:
        x=int(x)
        if x>prev+2:
            runs.append((start, prev, int(band[:, start:prev+1].sum())))
            start=x
        prev=x
    runs.append((start, prev, int(band[:, start:prev+1].sum())))
    mid=(cols.min()+cols.max())/2
    # largest run by pixel count
    big=max(runs, key=lambda t:t[2])
    bigmid=(big[0]+big[1])/2
    flag='  STRAY' if len(runs)>1 and abs(mid-bigmid)>8 else ''
    if len(runs)>1 or flag:
        print(os.path.basename(f), 'mid', round(mid,1), 'runs', runs, flag)