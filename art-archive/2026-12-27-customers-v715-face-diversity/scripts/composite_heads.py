import numpy as np
from PIL import Image
from scipy import ndimage
import os

AS='/workspace/nmc-ui/www/assets'
IDS='coach office taike rcritic engineer lady jptour rnurse student rfisher uncle worker'.split()
OUT='/workspace/qa-ui/v715/sprites/comp'

def load(p):
    return np.array(Image.open(p).convert('RGBA'))

def is_hair(arr):
    r,g,b,a=[arr[...,i].astype(int) for i in range(4)]
    # dark brown / black hair, not red stool, not skin
    dark=(r<95)&(g<70)&(b<60)&(r>=g-4)&(g>=b-8)
    return (a>80)&dark

def shift(arr, dx, dy):
    if dx==0 and dy==0:
        return arr
    out=np.zeros_like(arr)
    H,W=arr.shape[:2]
    src_y0=max(0,-dy); src_y1=min(H,H-dy)
    dst_y0=src_y0+dy; dst_y1=src_y1+dy
    src_x0=max(0,-dx); src_x1=min(W,W-dx)
    dst_x0=src_x0+dx; dst_x1=src_x1+dx
    out[dst_y0:dst_y1, dst_x0:dst_x1]=arr[src_y0:src_y1, src_x0:src_x1]
    return out

def align_dx(old, new):
    mo=old[...,3]>64; mn=new[...,3]>64
    ys=np.where(mo)[0]
    y1=ys.max(); y0=ys.min()
    band0=y1-int((y1-y0)*0.22)
    def cx(m):
        sub=m[band0:y1+1]
        yy,xx=np.where(sub)
        return xx.mean() if len(xx) else 0
    return int(round(cx(mo)-cx(mn)))

def composite(old, new, cut):
    dx=align_dx(old, new)
    new=shift(new, dx, 0)
    out=old.copy()
    H,W=old.shape[:2]
    # replace everything above cut with new
    out[:cut]=new[:cut]
    # hair below cut
    oh=is_hair(old)
    nh=is_hair(new)
    # new hair connected to new content above cut
    seed=np.zeros((H,W), bool)
    seed[:cut]=new[:cut, :, 3]>80
    # restrict seed to hair-ish or head; connectivity through hair pixels
    hair_or_above=nh.copy()
    hair_or_above[:cut]=new[:cut,:,3]>80
    lbl,n=ndimage.label(hair_or_above)
    keep=set(np.unique(lbl[:cut][seed[:cut]]))-{0}
    new_conn=np.isin(lbl, list(keep)) & nh
    # old hair connected to old head above cut
    old_above=np.zeros((H,W), bool)
    old_above[:cut]=old[:cut,:,3]>80
    hair_or_above_o=oh.copy()
    hair_or_above_o[:cut]=old[:cut,:,3]>80
    lbl,n=ndimage.label(hair_or_above_o)
    keep=set(np.unique(lbl[:cut][old_above[:cut]]))-{0}
    old_conn=np.isin(lbl, list(keep)) & oh

    below=np.zeros((H,W), bool); below[cut:]=True
    # add new hair below cut
    add=new_conn & below & (new[...,3]>80)
    # dilate slightly? no
    for c in range(4):
        out[...,c]=np.where(add, new[...,c], out[...,c])

    # remove old hair below cut that is not covered by new silhouette
    new_sil=new[...,3]>40
    # old hair below cut, connected, and outside new opaque, and not replaced by add
    remove=old_conn & below & (~new_sil) & (~add)
    # also old hair below cut that lies where new is background-ish and old hair is exposed
    # If new hair covers, keep new. If old hair is inside new silhouette but new pixel is clothing, don't delete clothing.
    # Only delete old hair outside new silhouette.
    out[remove]=0

    # If old hair below cut is inside new silhouette but new is hair, use new hair
    replace_hair=old_conn & below & nh & (new[...,3]>80)
    for c in range(4):
        out[...,c]=np.where(replace_hair, new[...,c], out[...,c])

    return out, dx, int(add.sum()), int(remove.sum())

def edge_bad(arr):
    a=arr[...,3]
    return bool((a[:2]>20).any() or (a[-2:]>20).any() or (a[:,:2]>20).any() or (a[:,-2:]>20).any())

if __name__=='__main__':
    cuts={'sit':221, 'eat':214}
    for pose,cut in cuts.items():
        for cid in IDS:
            old=load(f'{AS}/c_{cid}_{pose}.webp')
            new=load(f'/workspace/qa-ui/v715/sprites/gen/c_{cid}_{pose}_gen.webp')
            out,dx,added,removed=composite(old,new,cut)
            path=f'{OUT}/c_{cid}_{pose}.webp'
            Image.fromarray(out).save(path,'WEBP',quality=95,method=6)
            print(pose, cid, 'dx', dx, 'added', added, 'removed', removed, 'edge', edge_bad(out))
