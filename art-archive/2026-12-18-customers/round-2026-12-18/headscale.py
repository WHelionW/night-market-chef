import sys, os
sys.path.insert(0,'/workspace/nmc-work/t705/p33tools')
from warp_lib import load, warp
import numpy as np
from PIL import Image
src_dir, out_dir = sys.argv[1], sys.argv[2]
# name: k, neck_y (absolute canvas), sit/eat neck
P = eval(sys.argv[3])
os.makedirs(out_dir, exist_ok=True)
for n,(k,necks) in P.items():
  for p in ['walk','sit','eat']:
    img=load(f'{src_dir}/c_{n}_{p}.webp')
    al=img[...,3]>64; ys=np.nonzero(al.any(1))[0]; top=ys.min()
    sub=al[top:top+70]; xs=np.nonzero(sub)[1]; cx=xs.mean()
    neck=necks[p]
    o=warp(img,cx,neck,k,1.0,10**6,neck)  # body unchanged
    im=Image.fromarray(np.clip(o,0,255).astype(np.uint8))
    # re-normalize: feet to same bottom, scale so visible body height == original body height
    a=np.array(im)[...,3]>16
    ys2=np.nonzero(a.any(1))[0]
    im2=im
    canvas=Image.new('RGBA',(300,480),(0,0,0,0))
    dy=int(ys.max()-ys2.max())
    canvas.paste(im2,(0,dy),im2)
    canvas.save(f'{out_dir}/c_{n}_{p}.webp',quality=95)
    print(n,p,'bottom',ys.max(),'->',ys2.max(),'top',top,'->',ys2.min()+dy)
