from PIL import Image,ImageDraw
from pathlib import Path
import json,sys
sys.path.insert(0,'/workspace/qa-ui/v727/fringe')
from report_imgs import font
F=Path('/workspace/qa-ui/v727/fringe');R=F/'report'

def get(v,t,l):
 return Image.open(F/f'ingame_{v}/t{t}_lv{l}_{v}.png').convert('RGB')
def save(im,n):
 p=R/n
 if p.exists():raise RuntimeError('exists '+str(p))
 im.save(p)

# Same strip as before_after_feet_ledge_v726.png: 4 tables, Lv2,
# screenshot crop (0,403)-(780,529). Original comparison was 2x; here 4x.
box=(0,403,780,529)
z=4
w,h=780*z,(box[3]-box[1])*z
head=60
out=Image.new('RGB',(w,2*(h+head)+12),(18,18,20))
d=ImageDraw.Draw(out)
for i,(v,label) in enumerate([('before','BEFORE v7.0.26 - 4 tables Lv2 - 4x'),('after','AFTER v7.0.27 - 4 tables Lv2 - 4x')]):
 y=i*(h+head+12)
 d.text((24,y+head//2),label,font=font(34),fill=(255,235,150),anchor='lm')
 c=get(v,4,2).crop(box).resize((w,h),Image.Resampling.NEAREST)
 out.paste(c,(0,y+head))
 gy=y+head+round((425*1688/1558-box[1])*z)
 d.line((0,gy,w-1,gy),fill=(80,255,120),width=2)
 # label below the ledge line, away from feet
 tw=d.textlength('425 ledge top',font=font(30))
 d.rectangle((w-tw-36,gy+12,w-12,gy+56),fill=(35,20,12))
 d.text((w-24,gy+34),'425 ledge top',font=font(30),fill=(80,255,120),anchor='rm')
save(out,'fringe4x_feet_ledge_v726_v727.png')

# Detailed close-ups split across the same strip, also 4x.
sc=1688/1558
summary=[]
for t in [3,4,5]:
 y0=round(150*sc);y1=round(480*sc);hh=y1-y0
 out=Image.new('RGB',(780*2+24,4*(hh+40)+8),(18,18,20));d=ImageDraw.Draw(out)
 for l in range(4):
  y=l*(hh+40)+8
  for i,(v,lab) in enumerate([('before','v726'),('after','v727')]):
   x=8+i*(788)
   d.text((x,y),f'{lab} | {t} tables | Lv{l}',font=font(20),fill=(255,235,150))
   out.paste(get(v,t,l).crop((0,y0,780,y1)),(x,y+30))
   data=json.load(open(F/f'ingame_{v}/t{t}_lv{l}_{v}.json'))
   for tb in data['tables']:
    for m in tb['members']:
     summary.append(dict(version=lab,tables=t,lv=l,char=m['c'],soles=m['soles'],feet_diff=round(m['soles']-data['ledge'],3)))
 save(out,f'fringe_ingame_t{t}_lv0-3_v726_v727.png')
(F/'ingame_feet_v727.json').write_text(json.dumps(summary,indent=1))
for v in ['v726','v727']:
 a=[x for x in summary if x['version']==v]
 print(v,len(a),'nonzero feet',sum(x['feet_diff']!=0 for x in a))
