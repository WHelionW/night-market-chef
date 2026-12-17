from PIL import Image
import numpy as np, sys
def load(p): return np.array(Image.open(p).convert('RGBA')).astype(np.float32)
def save(a,p): Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(p)
def sample(img, sy, sx):
    H,W=img.shape[:2]
    sy=np.clip(sy,0,H-1); sx=np.clip(sx,0,W-1)
    y0=np.floor(sy).astype(int); x0=np.floor(sx).astype(int)
    y1=np.minimum(y0+1,H-1); x1=np.minimum(x0+1,W-1)
    fy=(sy-y0)[...,None]; fx=(sx-x0)[...,None]
    # premultiplied
    im=img.copy(); im[...,:3]*=im[...,3:4]/255
    a=im[y0,x0]*(1-fx)+im[y0,x1]*fx; b=im[y1,x0]*(1-fx)+im[y1,x1]*fx
    o=a*(1-fy)+b*fy
    al=o[...,3:4]/255
    o[...,:3]=np.where(al>0.003,o[...,:3]/np.maximum(al,1e-3),0)
    return o
def warp(img, cx, neck, k, s, split, anchor):
    """head (above neck) scaled by k around (cx,neck); rows neck..split stretched by s vertically,
    anchored at 'anchor' y (that row stays). rows below split unchanged."""
    H,W=img.shape[:2]
    Y,X=np.mgrid[0:H,0:W].astype(np.float32)
    # destination geometry
    newNeck = anchor + (neck-anchor)*s if neck<anchor else neck
    sy=Y.copy(); sx=X.copy()
    # region: dest rows between newNeck and split  -> source neck..split
    m=(Y>=newNeck)&(Y<split)
    sy[m]=neck+(Y[m]-newNeck)* (split-neck)/(split-newNeck)
    # head: dest rows above newNeck
    m=Y<newNeck
    sy[m]=neck+(Y[m]-newNeck)/k
    sx[m]=cx+(X[m]-cx)/k
    return sample(img,sy,sx)
if __name__=='__main__':
    c=sys.argv[1]; k=float(sys.argv[2]); s=float(sys.argv[3])
    A='/workspace/nmc-ui/www/assets/'
    outs=[]
    for p in ['walk','sit','eat']:
        img=load(A+'c_%s_%s.webp'%(c,p))
        al=img[...,3]>64
        ys=np.nonzero(al.any(1))[0]
        # head center x: rows top..top+60
        top=ys.min()
        sub=al[top:top+70]; xs=np.nonzero(sub)[1]; cx=xs.mean()
        neck=int(sys.argv[4])
        if p=='walk': split=int(sys.argv[5]); anchor=ys.max()
        else: split=int(sys.argv[6]); anchor=split
        o=warp(img,cx,neck,k,s,split,anchor)
        outs.append(o)
    S=Image.new('RGBA',(900,480),(230,220,200,255))
    for i,o in enumerate(outs):
        im=Image.fromarray(np.clip(o,0,255).astype(np.uint8)); S.alpha_composite(im,(i*300,0))
    S.save('/workspace/qa-ui/warp/%s_%.2f_%.2f.png'%(c,k,s))
