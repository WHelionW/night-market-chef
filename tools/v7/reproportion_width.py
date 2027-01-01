import sys
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from warp_lib import load, sample
import numpy as np
from PIL import Image
from scipy import ndimage as nd
WX={'uncle':0.76,'rfisher':0.88,'rtaxi':0.90}
def stoolmask(img):
    r,g,b,al=[img[...,i] for i in range(4)]
    red=(al>40)&(r>g+45)&(r>b+45)&(g<75)&(r>70)
    red[:334]=False
    lab,n=nd.label(red)
    keep=np.zeros_like(red)
    for i in range(1,n+1):
        ys,xs=np.nonzero(lab==i)
        if len(ys)>200 and ys.max()>400: keep|=lab==i
    keep=nd.binary_closing(keep,iterations=2)
    # fill holes
    keep=nd.binary_fill_holes(keep)
    keep[:334]=False
    return keep
for c,wx in WX.items():
  for p in ['sit','eat']:
    img=load('new/c_%s_%s.webp'%(c,p))
    st=stoolmask(img)
    person=img.copy(); person[st,3]=0
    H,W=img.shape[:2]; Y,X=np.mgrid[0:H,0:W].astype(np.float32)
    band=person[230:330,:,3]>64; bx=np.nonzero(band)[1]; bcx=(bx.min()+bx.max())/2
    sx=bcx+(X-bcx)/wx
    t=np.clip((Y-200)/20,0,1)
    sx=X*(1-t)+sx*t
    wp=sample(person,Y,sx)
    base=np.zeros_like(img); base[st]=img[st]
    B=Image.fromarray(np.clip(base,0,255).astype(np.uint8))
    B.alpha_composite(Image.fromarray(np.clip(wp,0,255).astype(np.uint8)))
    B.save('new3/c_%s_%s.webp'%(c,p),quality=95)
    print(c,p,int(st.sum()))
