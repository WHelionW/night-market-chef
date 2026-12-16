
import json,sys,numpy as np
from PIL import Image
from scipy import ndimage
def metric(path):
  a=np.array(Image.open(path).convert('RGBA'))[:,:,3]>128
  a=ndimage.binary_fill_holes(ndimage.binary_opening(a,iterations=1))
  lab,n=ndimage.label(a)
  if n>1:
    sizes=ndimage.sum(a,lab,range(1,n+1)); a=lab==(np.argmax(sizes)+1)
  edge=a & ~ndimage.binary_erosion(a); ys,xs=np.nonzero(edge)
  y0,y1=ys.min(),ys.max(); x0,x1=xs.min(),xs.max()
  cx,cy=(x0+x1)/2,(y0+y1)/2; rx,ry=(x1-x0)/2,(y1-y0)/2
  ang=np.arctan2((ys-cy)/ry,(xs-cx)/rx); rr=np.hypot((xs-cx)/rx,(ys-cy)/ry)
  bins=np.linspace(-np.pi,np.pi,181); idx=np.digitize(ang,bins)
  outer=np.array([rr[idx==k].max() if (idx==k).any() else np.nan for k in range(1,181)])
  on=(np.abs(outer-1)*min(rx,ry)<1.6)
  s=np.concatenate([on,on]); best=cur=0
  for v in s:
    cur=cur+1 if v else 0; best=max(best,cur)
  return round(float(np.nanmean(on)),2), min(best,180)*2
for p in sys.argv[1:]:
  print(p.split('/')[-1], *metric(p))
