from PIL import Image
import numpy as np
im = np.asarray(Image.open('attempt1_raw.jpg').convert('RGB')).astype(float)
out = im.copy()
x0,x1,y0,y1 = 299, 326, 308, 407
reg = im[y0:y1, x0:x1]
lum = reg.mean(axis=2)
thr = np.percentile(lum, 70) * 0.72
mask = lum < thr
m = mask.copy()
for dy in (-2,-1,0,1,2):
    for dx in (-2,-1,0,1,2):
        m |= np.roll(np.roll(mask, dy, 0), dx, 1)
m[:2,:]=False; m[-2:,:]=False; m[:, :2]=False; m[:, -2:]=False
filled = reg.copy()
known = ~m
for it in range(80):
    if known.all(): break
    newk = known.copy()
    for y in range(filled.shape[0]):
        for x in range(filled.shape[1]):
            if known[y,x]: continue
            vals=[]
            for dy in (-1,0,1):
                for dx in (-1,0,1):
                    yy,xx=y+dy,x+dx
                    if 0<=yy<filled.shape[0] and 0<=xx<filled.shape[1] and known[yy,xx]:
                        vals.append(filled[yy,xx])
            if vals:
                filled[y,x]=np.mean(vals,axis=0); newk[y,x]=True
    known=newk
rng=np.random.default_rng(1)
noise=rng.normal(0,2.0,filled.shape)
filled = np.where(m[...,None], filled+noise, filled)
out[y0:y1, x0:x1]=filled
Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save('attempt1_fixed_strip.png')
print('mask px', int(m.sum()))
im2=Image.open('attempt1_fixed_strip.png')
im2.crop((200,240,420,440)).resize((660,600), Image.LANCZOS).save('/tmp/sign2.png')
