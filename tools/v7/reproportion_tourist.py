import sys, os, json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from warp_lib import load, warp, sample
import numpy as np
from PIL import Image, ImageDraw
A='/workspace/nmc-ui/www/assets/'
OUT=sys.argv[1] if len(sys.argv)>1 else '/workspace/qa-ui/warp/new'
os.makedirs(OUT,exist_ok=True)
# head table: crown offset from visible top, chin offset
HT={'auntie':(8,100,92),'coach':(6,100,94),'engineer':(4,98,94),'grandpa':(2,100,98),'granny':(8,100,92),'kid':(28,112,84),'lady':(2,92,90),'lizhang':(4,100,96),'office':(3,102,99),'rama':(6,102,96),'rcritic':(4,100,96),'rfisher':(28,112,84),'rguard':(40,118,78),'rnurse':(4,96,92),'rrider':(36,114,78),'rschoolgirl':(4,98,94),'rstudent':(4,86,82),'rtaxi':(4,104,100),'student':(6,96,90),'taike':(4,88,84),'tourist':(4,80,76),'uncle':(4,104,100),'worker':(34,112,78),'newres':(4,96,92),'jptour':(4,96,92),'exch':(6,96,90)}
ids=list(HT)
R=5.07
# horizontal build factor (width of body below neck), 1 = unchanged
WX={'uncle':0.76,'rfisher':0.88,'rtaxi':0.90}
params={}
def bbox(img):
    al=img[...,3]>64; ys=np.nonzero(al.any(1))[0]; return ys.min(), ys.max()
res={}
for c in ids:
    crown,chin,hh=HT[c]
    ratio=hh and (385/hh)
    k=min(1.0, ratio/R) if c!='tourist' else 1.0
    # restore height: stretch body
    s=1.0
    for p in ['walk','sit','eat']:
        img=load(A+'c_%s_%s.webp'%(c,p))
        top,bot=bbox(img)
        if c=='tourist':
            Image.fromarray(img.astype(np.uint8)).save(OUT+'/c_%s_%s.webp'%(c,p),quality=95); continue
        # neck: chin in canvas + 10
        # table offsets relative to visible top? check: tourist crown offset 4, visible top 88 -> crown 92? table says 頭頂 y 距圖頂. tourist walk top 87. offset 4 -> 91. ok relative to top.
        neck = top + chin + 10
        sub=img[top:top+int(hh*0.8),:,3]>64
        xs=np.nonzero(sub)[1]; cx=xs.mean()
        bodyH = bot-neck
        s = 1 + (1-k)*hh/bodyH
        if p=='walk':
            split=bot+1; anchor=bot
        else:
            split=346; anchor=346
        o=warp(img,cx,neck,k,s,split,anchor)
        # width adjust
        wx=WX.get(c,1.0)
        if wx!=1.0:
            H,W=o.shape[:2]; Y,X=np.mgrid[0:H,0:W].astype(np.float32)
            nn = anchor+(neck-anchor)*s
            band=o[int(nn)+30:int(nn)+110,:,3]>64
            bx=np.nonzero(band)[1]; bcx=(bx.min()+bx.max())/2
            sx=bcx+(X-bcx)/wx
            # only below neck smoothly
            nn = anchor+(neck-anchor)*s
            t=np.clip((Y-nn)/20,0,1)
            sx=X*(1-t)+sx*t
            o=sample(o,Y,sx)
        res.setdefault(c,[]).append(o)
        params[c]=dict(k=round(k,3),s=round(float(s),3),neck=int(neck))
    if c!='tourist':
        for p,o in zip(['walk','sit','eat'],res[c]):
            Image.fromarray(np.clip(o,0,255).astype(np.uint8)).save(OUT+'/c_%s_%s.webp'%(c,p),quality=95)
json.dump(params,open(OUT+'/params.json','w'),indent=0)
print(json.dumps(params))
