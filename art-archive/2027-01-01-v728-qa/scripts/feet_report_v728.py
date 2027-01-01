from PIL import Image,ImageDraw
from pathlib import Path
import sys,json
sys.path.insert(0,'/workspace/qa-ui/v727/fringe')
from report_imgs import font
F=Path('/workspace/qa-ui/v728')
after=sys.argv[1]
suffix=sys.argv[2]
R=F/'report';R.mkdir(exist_ok=True)
sc=1688/1558
for t,l in [(3,2),(4,2),(5,2)]:
 # tighter strip than previous image, still 4x screenshot pixels
 box=(0,425,780,480)
 w,h=780*4,(box[3]-box[1])*4
 head=50
 out=Image.new('RGB',(w,2*(h+head)+12),(18,18,20))
 d=ImageDraw.Draw(out)
 for i,(v,label) in enumerate([('v727','BEFORE v7.0.27'),(after,'AFTER v7.0.28')]):
  y=i*(h+head+12)
  d.text((20,y+head//2),f'{label} - {t} tables Lv{l} - 4x',font=font(32),fill=(255,235,150),anchor='lm')
  im=Image.open(F/f'ingame_{v}/t{t}_lv{l}_{v}.png').convert('RGB')
  out.paste(im.crop(box).resize((w,h),Image.Resampling.NEAREST),(0,y+head))
  gy=y+head+round((425*sc-box[1])*4)
  # mark the ledge top below the line so the soles remain visible
  for x in range(8,w,40):
   d.line((x,gy+8,x,gy+22),fill=(80,255,120),width=3)
  d.line((0,gy+22,w-1,gy+22),fill=(80,255,120),width=2)
  label2='425 = brown ledge top (marked below)'
  tw=d.textlength(label2,font=font(28))
  d.rectangle((w-tw-36,gy+29,w-12,gy+65),fill=(35,20,12))
  d.text((w-24,gy+47),label2,font=font(28),fill=(80,255,120),anchor='rm')
 p=R/f'feet4x_t{t}_lv{l}_v727_v728_{suffix}.png'
 if p.exists():raise RuntimeError(str(p))
 out.save(p)
 print(p)
