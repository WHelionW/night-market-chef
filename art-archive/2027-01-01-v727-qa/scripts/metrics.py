import numpy as np
from PIL import Image
from scipy import ndimage as ndi

def fringe_mask(a):
 a=np.asarray(a)
 rgb=a[:,:,:3].astype(float);al=a[:,:,3]
 vis=al>16
 lum=rgb.mean(2);sat=rgb.max(2)-rgb.min(2)
 d=ndi.distance_transform_edt(vis)
 # broad definition: outer edge pixels that are light/neutral and lighter than nearby inward pixels
 h,w=al.shape
 # local darkness: nearest dark ink
 dark=vis&(lum<100)
 dd,di=ndi.distance_transform_edt(~dark,return_indices=True)
 outer=vis&ndi.binary_dilation(~vis,structure=np.ones((3,3)))
 # determine interior color at depth >=3
 core=vis&(d>=3)&(al>180)
 if core.sum()<10:core=vis&(d>=1.5)
 _,idx=ndi.distance_transform_edt(~core,return_indices=True)
 inn=rgb[idx[0],idx[1]]
 il=inn.mean(2)
 light=(al>16)&(d<=4)&(lum>145)&(sat<100)
 # reaches transparent background through light pixels without crossing dark ink
 reach=ndi.binary_propagation(light&outer,mask=light)
 fringe=reach&(
   (il<lum-28) |
   ((dd<=1.5)&(il<155)) |
   ((al<220)&(lum>165)&(il<lum-12))
 )
 return fringe

def count(path):
 a=np.array(Image.open(path).convert('RGBA'))
 m=fringe_mask(a)
 return int(m.sum()),int(m[340:].sum())
