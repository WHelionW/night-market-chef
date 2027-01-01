from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys,glob,os
sys.path.insert(0,'/workspace/qa-ui/v727/fringe')
from view import pair,comp

R=Path('/workspace/qa-ui/v727/fringe/report')
R.mkdir(exist_ok=True)
def font(n=18):
 for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
  if os.path.exists(p):return ImageFont.truetype(p,n)
 return ImageFont.load_default()
DARK=(15,15,22);RED=(140,22,28)

def zoom(out,items,z=4):
 # columns: v726 dark, v727 dark, v726 red, v727 red
 headers=['v726 / dark','v727 / dark','v726 / red','v727 / red']
 pad=8;lh=28
 wmax=max((b[2]-b[0])*z for _,b in items)
 hs=[(b[3]-b[1])*z for _,b in items]
 outim=Image.new('RGB',(4*wmax+5*pad,pad+sum(h+2*lh+pad for h in hs)),(24,24,28))
 d=ImageDraw.Draw(outim);y=pad
 for name,b in items:
  a,c=pair(name)
  d.text((pad,y+2),name+'   (4x)' if z==4 else name,font=font(18),fill=(255,235,150))
  y+=lh
  for i,(im,bg) in enumerate([(a,DARK),(c,DARK),(a,RED),(c,RED)]):
   x=pad+i*(wmax+pad)
   d.text((x,y+2),headers[i],font=font(17),fill=(235,235,235))
   outim.paste(comp(im,bg,b,z),(x,y+lh))
  y+=lh+(b[3]-b[1])*z+pad
 p=R/out
 if p.exists():raise RuntimeError(p)
 outim.save(p)

def chargrid(ch):
 fs=sorted(glob.glob(f'/workspace/qa-ui/v727/fringe/trial/c_{ch}_*_v727_clean.webp'))
 ns=[os.path.basename(f)[2:].replace('_v727_clean.webp','') for f in fs]
 order={'walk':0,'sit':1,'eat':2,'a':3,'h':4,'w':5}
 ns.sort(key=lambda n:order[n.rsplit('_',1)[1]])
 tw,th=220,370
 headers=['v726 / dark','v727 / dark','v726 / red','v727 / red']
 out=Image.new('RGB',(4*tw+5*8,40+len(ns)*(th+24)+8),(24,24,28))
 d=ImageDraw.Draw(out)
 for i,h in enumerate(headers):
  d.text((8+i*(tw+8)+tw/2,20),h,font=font(17),fill='white',anchor='mm')
 for j,n in enumerate(ns):
  a,b=pair(n)
  y=40+j*(th+24)
  d.text((8,y+2),n,font=font(16),fill=(255,235,150))
  bb=a.getchannel('A').getbbox()
  box=(max(0,bb[0]-4),max(0,bb[1]-4),min(a.width,bb[2]+4),min(a.height,bb[3]+4))
  # use a consistent full-body frame for walk/sit/eat
  if n.rsplit('_',1)[1] in ('walk','sit','eat'):
   box=(min(45,box[0]),min(110,box[1]),max(250,box[2]),max(475,box[3]))
  for i,(im,bg) in enumerate([(a,DARK),(b,DARK),(a,RED),(b,RED)]):
   x=8+i*(tw+8)
   tile=Image.new('RGB',(tw,th),bg)
   c=comp(im,bg,box,1)
   scale=min(tw/c.width,th/c.height)
   c=c.resize((round(c.width*scale),round(c.height*scale)),Image.Resampling.NEAREST)
   tile.paste(c,((tw-c.width)//2,th-c.height))
   out.paste(tile,(x,y+24))
 p=R/f'cmp_{ch}_v726_v727.png'
 if p.exists():raise RuntimeError(p)
 out.save(p)

if __name__=='__main__':
 zoom('fringe4x_kid_hand_v726_v727.png',[('kid_eat',(75,180,175,255))])
 zoom('fringe4x_granny_hand_shoulder_v726_v727.png',[('granny_eat',(75,175,200,270)),('granny_sit',(65,245,185,335))])
 zoom('fringe4x_office_shirt_v726_v727.png',[('office_eat',(80,175,245,265))])
 zoom('fringe4x_hair_v726_v727.png',[('granny_sit',(90,115,210,190)),('auntie_sit',(85,115,210,190)),('lady_sit',(90,115,210,190))])
 zoom('fringe4x_lower_body_v726_v727.png',[
  ('kid_sit',(50,365,245,475)),
  ('coach_sit',(50,365,245,475)),
  ('office_sit',(50,365,245,475)),
  ('rstudent_sit',(50,345,245,475)),
  ('granny_sit',(50,365,245,475))])
 chars=sorted({os.path.basename(f)[2:].rsplit('_v727_clean',1)[0].rsplit('_',1)[0] for f in glob.glob('/workspace/qa-ui/v727/fringe/trial/*.webp')})
 for ch in chars:chargrid(ch)
 print(len(chars))
