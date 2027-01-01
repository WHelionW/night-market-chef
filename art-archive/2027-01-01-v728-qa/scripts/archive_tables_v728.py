from pathlib import Path
import json,shutil,sys
from PIL import Image

R=Path('/workspace/nmc-ui')
F=Path('/workspace/qa-ui/v728')
A=R/'art-archive/2027-01-01-v728-qa'

def cp(src,dst):
 src=Path(src);dst=Path(dst)
 if dst.exists():raise RuntimeError('exists '+str(dst))
 dst.parent.mkdir(parents=True,exist_ok=True)
 if src.is_dir():shutil.copytree(src,dst)
 else:shutil.copy2(src,dst)

ratios={'tbl1_v725_deep':[0.1365,0.3564],'tbl2':[0.003,0.282],'tbl3':[0.003,0.27],'tbl4_v725_metal':[0.0,0.27]}
import math
for t in [3,4,5]:
 for l in range(4):
  before=json.loads((F/f'ingame_v727/t{t}_lv{l}_v727.json').read_text())
  after=json.loads((F/f'ingame_v728/t{t}_lv{l}_v728.json').read_text())
  tex=before['tables'][0]['tex']
  src=Image.open(R/f'www/assets/{tex}.webp').convert('RGBA')
  old=A/'old/tables_v727'/f'{tex}.webp'
  if not old.exists():cp(R/f'www/assets/{tex}.webp',old)
  oldH=before['tables'][0]['imgH']
  extra=math.ceil(63-(before['lipY']-before['topY']))
  cutg=0
  if tex=='tbl4_v725_metal':cutg=max(0,round((.48-ratios[tex][1])*oldH-10))
  k=src.height/oldH
  a=round(ratios[tex][0]*src.height);b=round(ratios[tex][1]*src.height)
  add=round(extra*k);cut=round(cutg*k)
  out=Image.new('RGBA',(src.width,src.height+add-cut))
  if a>0:out.paste(src.crop((0,0,src.width,a)),(0,0))
  out.paste(src.crop((0,a,src.width,b)).resize((src.width,b-a+add),Image.Resampling.BICUBIC),(0,a))
  if cut:
   c=round(.48*src.height)
   out.paste(src.crop((0,b,src.width,c)).resize((src.width,c-b-cut),Image.Resampling.BICUBIC),(0,b+add))
   out.paste(src.crop((0,c,src.width,src.height)),(0,c+add-cut))
  else:out.paste(src.crop((0,b,src.width,src.height)),(0,b+add))
  p=A/'new/runtime_tables_v728'/f'{tex}_v728_t{t}.webp'
  p.parent.mkdir(parents=True,exist_ok=True)
  if p.exists():raise RuntimeError(str(p))
  out.save(p,lossless=True)

for v,dst in [('trial1','intermediate/trial1_v728'),('trial2','intermediate/trial2_v728'),('v728','ingame/after_v728')]:
 cp(F/f'ingame_{v}',A/dst)
cp(F/'report',A/'compare')
cp(F/'dining_metrics_v727_v728.json',A/'dining_metrics_v727_v728.json')
for n in ['apply_tables_v728.py','apply_layout_v728.py','layout_v728.js.txt','adjust_tables_v728.py','report_v728.py','archive_tables_v728.py']:
 cp(F/n,A/'scripts'/n)
for p in sorted(F.glob('*.png')):
 cp(p,A/'intermediate/inspection'/p.name)
print('archived')
