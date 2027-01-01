import numpy as np, glob, os, sys, json
from PIL import Image
from scipy import ndimage as ndi

EAT_EXCLUDE={'auntie','grandpa','lizhang','newres','rama','tourist','granny_none'}

def comps(mask):
 lab,n=ndi.label(mask)
 return lab,ndi.find_objects(lab)

def remove_patches(im,name):
 rgb=im[:,:,:3].astype(np.float32); al=im[:,:,3]
 vis=al>16
 lum=rgb.mean(2); sat=rgb.max(2)-rgb.min(2)
 remove=np.zeros(vis.shape,bool)
 info=[]
 c,pose=name.rsplit('_',1)
 # Enclosed background underneath chopsticks in eating poses.
 if pose=='eat':
   white=vis&(lum>185)&(sat<75)
   lab,sls=comps(white)
   for i,sl in enumerate(sls,1):
     if sl is None: continue
     m=lab==i
     area=int(m.sum())
     if area<40: continue
     y0,y1=sl[0].start,sl[0].stop; x0,x1=sl[1].start,sl[1].stop
     if not (178<=y0<=270 and y1<=275 and x0>=90 and x0<170 and x1<=175): continue
     p=rgb[m]
     med=np.median(p,axis=0)
     # leftover white background is neutral and very bright
     extra=(c=='lady' and 110<=x0<=120 and 210<=y0<=218) or (c=='uncle' and 115<=x0<=123 and 188<=y0<=196)
     if not extra and (med.min()<238 or (med.max()-med.min())>14): continue
     remove |= m
     info.append(('eat',area,[x0,y0,x1,y1]))
 # White remnants in the gaps of the red stools, lower body.
 if pose in ('sit','eat'):
   red=vis&(rgb[:,:,0]>120)&(rgb[:,:,1]<105)&(rgb[:,:,2]<85)&(rgb[:,:,0]-rgb[:,:,1]>85)&(rgb[:,:,0]-rgb[:,:,2]>85)
   white=vis&(lum>125)&(sat<105)&~red
   white[:350]=False
   lab,sls=comps(white)
   for i,sl in enumerate(sls,1):
     if sl is None: continue
     m=lab==i
     area=int(m.sum())
     if area<1: continue
     ring=ndi.binary_dilation(m,iterations=4)&~m
     # surrounding expanded region
     rr=red[ring].sum()
     total=ring.sum()
     outer=(al[ring]<=16).sum()
     # red should dominate the opaque surroundings
     opaque=max(1,int(total-outer))
     darkred=vis&(rgb[:,:,0]<110)&(rgb[:,:,0]>=rgb[:,:,1])&(rgb[:,:,0]-rgb[:,:,2]>=5)
     # stool gaps sit in the right-hand part of the seated sprites; keep sneaker laces on the left.
     cx=(sl[1].start+sl[1].stop)/2
     combined=(red[ring]| (darkred[ring] & ndi.binary_dilation(red,iterations=2)[ring])).sum()
     stool_gap=(cx>=140 and sl[0].start>=378 and rr>=12 and rr/opaque>=0.35 and (combined/opaque>=0.60 or (combined/opaque>=0.45 and np.median(rgb[m].min(axis=1))>210)))
     # Small leftover wedges between legs/feet and the red stool.
     gap_wedge=(c not in ('kid','student','rschoolgirl') and 4<=area<=100 and sl[0].start>=375
                and rr/opaque>=0.25 and np.median(rgb[m].min(axis=1))>150)
     if c=='rschoolgirl' and sl[0].start>=375 and sl[0].start<415 and 4<=area<=100 and rr/opaque>=0.25:
       gap_wedge=True
     if (rr/opaque>0.65 and rr>=6 and (cx>=140 or sl[0].start<380)) or stool_gap or gap_wedge:
       remove |= m
       info.append(('stool',area,[sl[1].start,sl[0].start,sl[1].stop,sl[0].stop]))
 return remove,info

# Manually verified background gaps between arms, legs, clothing and bag straps.
# Each entry is a seed pixel (x, y) and the approximate area of the unwanted patch.
GAP_SEEDS = {"coach_sit": [[215, 276, 86], [129, 297, 288]], "engineer_sit": [[182, 194, 19], [123, 430, 14]], "exch_sit": [[201, 199, 17], [122, 302, 131]], "granny_sit": [[112, 426, 11]], "jptour_sit": [[221, 295, 22], [115, 410, 92]], "lady_sit": [[220, 289, 133], [107, 425, 35]], "rcritic_sit": [[111, 424, 41]], "rfisher_sit": [[119, 301, 67]], "rguard_sit": [[212, 284, 10], [115, 315, 33]], "rschoolgirl_sit": [[132, 292, 10], [108, 409, 65]], "rstudent_sit": [[113, 424, 645]], "rtaxi_sit": [[112, 305, 13]], "worker_sit": [[124, 304, 138]], "exch_walk": [[186, 182, 17]], "lady_walk": [[182, 251, 41], [189, 283, 131]], "kid_sit": [[120, 395, 328]], "taike_sit": [[135, 293, 125], [208, 271, 15]], "office_sit": [[135, 301, 91]], "coach_eat": [[214, 275, 80]], "engineer_eat": [[123, 429, 12]], "exch_eat": [[196, 198, 13]], "granny_eat": [[112, 426, 11]], "jptour_eat": [[220, 294, 26], [115, 410, 89]], "lady_eat": [[220, 289, 131], [109, 425, 36]], "rcritic_eat": [[111, 423, 42]], "rguard_eat": [[212, 281, 11]], "rstudent_eat": [[114, 424, 633]], "kid_eat": [[120, 397, 326]], "rschoolgirl_eat": [[108, 413, 66]], "taike_eat": [[208, 269, 16]]}

def remove_seeded_gaps(im,name):
 remove=np.zeros(im.shape[:2],bool);info=[]
 if name not in GAP_SEEDS:return remove,info
 rgb=im[:,:,:3].astype(np.int16);al=im[:,:,3]
 w=(al>16)&(rgb.min(2)>190)&((rgb.max(2)-rgb.min(2))<60)
 lab,_=ndi.label(w)
 for x,y,area in GAP_SEEDS[name]:
  k=lab[y,x]
  if k==0:
   print('missing seed',name,x,y);continue
  m=lab==k
  if m.sum()>max(area*2.5,area+30):
   print('oversized seed',name,x,y,int(m.sum()),area);continue
  remove |= m
  ys,xs=np.where(m)
  info.append(('gap',int(m.sum()),[int(xs.min()),int(ys.min()),int(xs.max())+1,int(ys.max())+1]))
 return remove,info

def clean(path,name):
 im=np.array(Image.open(path).convert('RGBA'))
 rgb=im[:,:,:3].astype(np.float32).copy()
 al=im[:,:,3].astype(np.float32).copy()
 patches,info=remove_patches(im,name)
 if name=='lady_eat':
   # Remaining narrow background sliver under the chopsticks, beside the hair.
   rgb0=im[:,:,:3].astype(int)
   box=np.zeros(patches.shape,bool);box[202:217,124:130]=True
   sliver=box&(rgb0.mean(2)>125)&((rgb0.max(2)-rgb0.min(2))<120)
   patches |= sliver
   info.append(('eat',int(sliver.sum()),[124,202,130,217]))

 gaps,ginfo=remove_seeded_gaps(im,name)
 patches |= gaps
 info += ginfo
 # expand patches to their light antialiased rim, stopping at dark ink
 for _ in range(3):
   lum=rgb.mean(2);sat=rgb.max(2)-rgb.min(2)
   grow=ndi.binary_dilation(patches)&~patches&(al>0)&(lum>125)&(sat<120)
   # don't grow stool patches into red
   patches |= grow
 al[patches]=0

 # Remove light fringe outside the ink outline, reachable from transparency.
 total_removed=int(patches.sum())
 for it in range(4):
   vis=al>12
   lum=rgb.mean(2);sat=rgb.max(2)-rgb.min(2)
   d=ndi.distance_transform_edt(vis)
   trans=al<=12
   adjacent=ndi.binary_dilation(trans,structure=np.ones((3,3)))&vis
   # Determine intended light interior: light pixels deeper than 2px,
   # belonging to substantial regions.
   light=vis&(lum>140)&(sat<110)
   # inward reference: sample from deeper pixels
   core=vis&(al>180)&(d>=2.5)
   if core.sum()<20: core=vis&(d>=1.5)
   _,idx=ndi.distance_transform_edt(~core,return_indices=True)
   near=rgb[idx[0],idx[1]]
   nl=near.mean(2);ns=near.max(2)-near.min(2)

   # Find darkest pixel along a short inward neighborhood isn't needed.
   # A white shirt/sneaker has light interior. Its boundary still often has a thin brown outline.
   # Check whether there is a dark outline inward before reaching a light interior.
   
   # local minimum luminance in 5x5
   # Use directional search toward interior via distance gradient.
   h,w=al.shape
   dd=ndi.gaussian_filter(ndi.distance_transform_edt(vis),1)
   gy,gx=np.gradient(dd)
   norm=np.sqrt(gx*gx+gy*gy)+1e-5
   gy/=norm;gx/=norm
   yy,xx=np.mgrid[0:h,0:w]
   samples=[]
   for step in [1,2,3,4,5]:
     sy=np.clip(np.rint(yy+gy*step).astype(int),0,h-1)
     sx=np.clip(np.rint(xx+gx*step).astype(int),0,w-1)
     samples.append(rgb[sy,sx])
   stack=np.stack(samples,axis=0)
   slum=stack.mean(3)
   # minimum of first few inward samples
   min3=slum[:3].min(0)
   inner=np.median(stack[2:5],axis=0)
   il=inner.mean(2)

   pale=vis&(sat<125)
   # 1) light pixel outside a darker outline
   outside_ink=adjacent&pale&(lum>105)&(min3<105)&(lum>min3+35)
   # 2) light neutral edge whose interior is darker or much more saturated
   contrast=adjacent&(lum>120)&(sat<110)&(
      (lum>nl+30) | ((ns>sat+55)&(lum>nl-8))
   )
   # preserve edges if the same light material continues inward and no dark outline separates them
   same=(slum[:3].min(0)>125)&(np.abs(il-lum)<65)&(sat<110)
   cand=(outside_ink|contrast)&~same

   # Also remove very light neutral pixels next to strongly colored outlines (red stool)
   # if the boundary is reddish, compare whiteness.
   drop=cand
   if not drop.any(): break
   al[drop]=0
   total_removed += int(drop.sum())

 # darken remaining light fringe on outer contour by unmatting / decontamination
 vis=al>0
 lum=rgb.mean(2);sat=rgb.max(2)-rgb.min(2)
 d=ndi.distance_transform_edt(al>12)
 edge=vis&(d<=2.2)
 # inner source: pixels not transparent and preferably darker local boundary
 core=(al>200)&(d>=1.8)
 if core.sum()<20: core=al>200
 _,idx=ndi.distance_transform_edt(~core,return_indices=True)
 ref=rgb[idx[0],idx[1]]
 rl=ref.mean(2)

 # For intentional white areas, the outer outline may still be dark.
 # Use nearby dark ink if available within 2 px and the edge is not solid white interior.
 dark=(al>150)&(lum<95)
 if dark.any():
   dist_dark,didx=ndi.distance_transform_edt(~dark,return_indices=True)
   darkref=rgb[didx[0],didx[1]]
 else:
   dist_dark=np.full(al.shape,99.)
   darkref=ref

 changed=np.zeros(al.shape,bool)
 # Light fringe pixels immediately outside dark ink
 m1=edge&(dist_dark<=2.3)&(lum>rl+15)&(sat<140)
 # if reference itself is white, use dark ink only when very close
 use_dark=edge&(dist_dark<=1.5)&(lum>115)&(sat<115)&(rl>130)
 # Don't recolor the interior of white clothing; only the outermost pixel row.
 outer=(al>0)&ndi.binary_dilation(al<=12,structure=np.ones((3,3)))
 use_dark &= outer

 for m,target in [(m1,ref),(use_dark,darkref)]:
   rgb[m]=target[m]
   changed |= m

 # Unmatte remaining semi-transparent pixels against white.
 lum2=im[:,:,:3].astype(np.float32).mean(2)
 semi=(al>0)&(al<245)&(d<=3)
 orig=im[:,:,:3].astype(np.float32)
 de=semi&~changed&(lum< 256)
 # estimate alpha needed to explain original color as mixture of inner color and white
 a=np.clip(al/255.,0.01,1)
 un=(orig-(1-a[:,:,None])*255.)/a[:,:,None]
 un=np.clip(un,0,255)
 sm=de&(orig.mean(2)>rl+12)&((orig.max(2)-orig.min(2))<140)
 rgb[sm]=np.minimum(orig[sm],np.where(un[sm]<orig[sm],un[sm],orig[sm]))
 # if unmatted color is still lighter, blend toward inner reference
 still=sm&(rgb.mean(2)>rl+20)
 rgb[still]=0.25*rgb[still]+0.75*ref[still]

 # Finish the contour: where white shirts, socks, sneakers or grey hair reach the
 # silhouette without dark ink, restore a continuous dark brown ink edge.
 ink=np.array([55.,32.,25.],np.float32)
 vis=al>12
 lum=rgb.mean(2);sat=rgb.max(2)-rgb.min(2)
 cross=np.array([[0,1,0],[1,1,1],[0,1,0]])
 # Treat low-alpha pixels as outside for finding the solid contour.
 solid=al>=128
 boundary=solid&ndi.binary_dilation(~solid,structure=np.ones((3,3)))
 pale=(lum>95)&(sat<135)
 m=boundary&pale
 rgb[m]=ink

 # Semi-transparent outer pixels: unmatting result must not remain light.
 d=ndi.distance_transform_edt(al>12)
 semi2=(al>0)&(d<=2.5)&(rgb.mean(2)>95)&((rgb.max(2)-rgb.min(2))<135)
 # Only decontaminate pixels outside the solid contour, preserving white interiors.
 semi3=(al>0)&(al<128)&(rgb.mean(2)>80)&((rgb.max(2)-rgb.min(2))<150)
 rgb[semi3]=ink

 # If a pale diagonal edge pixel is directly exposed to transparency, ink it too.
 lum=rgb.mean(2);sat=rgb.max(2)-rgb.min(2)
 edge=(al>0)&ndi.binary_dilation(al<=12,structure=np.ones((3,3)))
 m2=edge&(lum>105)&(sat<135)
 rgb[m2]=ink

 # very faint isolated alpha
 al[al<12]=0

 out=np.dstack([np.clip(np.rint(rgb),0,255),np.clip(np.rint(al),0,255)]).astype(np.uint8)
 out[out[:,:,3]==0,:3]=0
 return out, {'patches':info,'removed':total_removed}

def proc(f):
 name=os.path.basename(f)[2:].replace('_v726_clean.webp','')
 out,rep=clean(f,name)
 Image.fromarray(out).save('/workspace/qa-ui/v727/fringe/trial/c_'+name+'_v727_clean.webp',lossless=True,method=3,exact=True)
 return name,rep

if __name__=='__main__':
 from multiprocessing import Pool
 srcs=sorted(glob.glob('/workspace/nmc-ui/www/assets/c_*_v726_clean.webp'))
 only=sys.argv[1:]
 if only: srcs=[f for f in srcs if os.path.basename(f)[2:].replace('_v726_clean.webp','') in only]
 os.makedirs('/workspace/qa-ui/v727/fringe/trial',exist_ok=True)
 report={}
 with Pool(6) as pool:
   for name,rep in pool.map(proc,srcs):
     report[name]=rep
     print(name,rep['removed'],rep['patches'],flush=True)
 json.dump(report,open('/workspace/qa-ui/v727/fringe/trial_report.json','w'),indent=1)
