from PIL import Image,ImageDraw
from pathlib import Path
import json,sys,os

F=Path('/workspace/qa-ui/v728')
R=F/'report'
R.mkdir(exist_ok=True)
def font(n=18):
 from PIL import ImageFont
 return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)

sc=1688/1558
sx=780/720

def data(v,t,l):
 return json.loads((F/f'ingame_{v}/t{t}_lv{l}_{v}.json').read_text())
def img(v,t,l):
 return Image.open(F/f'ingame_{v}/t{t}_lv{l}_{v}.png').convert('RGB')
def save(im,n):
 p=R/n
 if p.exists():raise RuntimeError('exists '+str(p))
 im.save(p);print(p)
def overlap(a,b):
 # [x0,x1,y0,y1]
 return max(0,min(a[1],b[1])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[2],b[2]))

def half(tb,d,y):
 tex=tb['tex'].split('_v728_t')[0]
 back={'tbl1':.36,'tbl1_v725_deep':.36,'tbl2':.35,'tbl3':.355,'tbl4':.35,'tbl4_v725_metal':.35}.get(tex,.35)
 t=max(0,min(1,(y-d['topY'])/(d['lipY']-d['topY'])))
 return d['tableW']*(back+(.49-back)*t)

def measure(v):
 allrows=[]
 for t in [3,4,5]:
  for l in range(4):
   d=data(v,t,l)
   r=dict(version=v,tables=t,lv=l,top=d['topY'],lip=d['lipY'],served=0,shown=0,hidden=0,above=0,below=0,outside_x=0,empty=0,no_dish=0,kid_table=0,kid_table_checked=0,kid_margin=None,kid_mouth=0,kid_mouth_checked=0,face_food=0,overlap_pairs=0,shrunk=0,back_rows=0,front_rows=0)
   margins=[]
   for tb in d['tables']:
    food=tb['food'];vis=[f for f in food if f['vis']]
    r['served']+=len(food);r['shown']+=len(vis);r['hidden']+=len(food)-len(vis)
    if food and not vis:r['empty']+=1
    if any(not f['beer'] for f in food) and not any(not f['beer'] for f in vis):r['no_dish']+=1
    for f in vis:
     b=f['op']
     if b[2]<d['topY']-.15:r['above']+=1
     if b[3]>d['lipY']+.15:r['below']+=1
     if f['k']< .999:r['shrunk']+=1
     if f['depth']>=24.19:r['front_rows']+=1
     else:r['back_rows']+=1
     # estimate lateral extent using the midpoint of the item, where round plates are widest
     mid=(b[2]+b[3])/2
     hh=max(half(tb,d,mid),half(tb,d,b[3]-4))
     if b[0]<tb['x']-hh-1 or b[1]>tb['x']+hh+1:r['outside_x']+=1
    for i in range(len(vis)):
     for j in range(i+1,len(vis)):
      if overlap(vis[i]['op'],vis[j]['op'])>1:r['overlap_pairs']+=1
    for m in tb['members']:
     if m['c']=='kid':
      r['kid_table_checked']+=1
      margin=round(d['topY']-m['face'][3],2)
      margins.append(margin)
      if margin<0:r['kid_table']+=1
      r['kid_mouth_checked']+=1
      if any(overlap(f['op'],m['mouth'])>0 for f in vis):r['kid_mouth']+=1
     for f in vis:
      if overlap(f['op'],m['face'])>0:r['face_food']+=1
   r['kid_margin']=min(margins) if margins else None
   allrows.append(r)
 return allrows

def stack(t):
 y0=round(80*sc);y1=round(480*sc);hh=y1-y0
 gap=12;head=36
 out=Image.new('RGB',(780*2+gap*3,4*(hh+head+gap)+gap),(22,22,26))
 d=ImageDraw.Draw(out)
 for l in range(4):
  y=gap+l*(hh+head+gap)
  for i,(v,label) in enumerate([('v727','BEFORE v7.0.27'),('v728','AFTER v7.0.28')]):
   x=gap+i*(780+gap)
   d.text((x+390,y+head//2),f'{label} | {t} tables | Lv{l}',font=font(23),fill=(255,235,150),anchor='mm')
   out.paste(img(v,t,l).crop((0,y0,780,y1)),(x,y+head))
 save(out,f'dining_t{t}_lv0-3_v727_v728.png')

def closeup(l,ti,name):
 panels=[]
 d0=data('v728',3,l)
 cx=d0['tables'][ti]['x']
 box=(round((cx-105)*sx),round(235*sc),round((cx+105)*sx),round(435*sc))
 z=2
 w=(box[2]-box[0])*z;h=(box[3]-box[1])*z
 gap=12;head=42
 out=Image.new('RGB',(w*2+3*gap,h+head+gap*2),(22,22,26))
 d=ImageDraw.Draw(out)
 for i,(v,label) in enumerate([('v727','BEFORE v7.0.27'),('v728','AFTER v7.0.28')]):
  x=gap+i*(w+gap)
  d.text((x+w//2,gap+head//2),f'{label} | 3 tables Lv{l} | table {ti+1}',font=font(22),fill=(255,235,150),anchor='mm')
  out.paste(img(v,3,l).crop(box).resize((w,h),Image.Resampling.NEAREST),(x,gap+head))
 save(out,name)

if __name__=='__main__':
 rows=measure('v727')+measure('v728')
 p=F/'dining_metrics_v727_v728.json'
 if p.exists():raise RuntimeError(str(p))
 p.write_text(json.dumps(rows,indent=2))
 for r in rows:
  print(r['version'],r['tables'],r['lv'],'shown/hidden',r['shown'],r['hidden'],'above',r['above'],'below',r['below'],'outX',r['outside_x'],'empty',r['empty'],'nodish',r['no_dish'],'kid',r['kid_table'],r['kid_margin'],'mouth',r['kid_mouth'],'overlap',r['overlap_pairs'],'shrunk',r['shrunk'])
 for t in [3,4,5]:stack(t)
 closeup(2,2,'closeup_t3_lv2_table3_v727_v728.png')
 closeup(3,1,'closeup_t3_lv3_table2_v727_v728.png')
