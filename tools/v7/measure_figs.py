# 客人身形量測：輸出 data.js 的 NM.CHAR_FIG（[走姿身高, 坐姿身高, 坐姿板凳中心 x, 吃姿板凳中心 x, 坐姿可見頂端 y（含帽子）]，身高不含帽子，帽子高度取自 tools/measure_heads.md）
# 用法：python3 tools/v7/measure_figs.py .
from PIL import Image
import numpy as np, re, glob, os, json, sys
root=sys.argv[1] if len(sys.argv)>1 else '.'
md=open(os.path.join(root,'tools/measure_heads.md')).read()
top={m.group(1):int(m.group(2)) for m in re.finditer(r'^\|(\w+)\|(\d+)\|',md,re.M)}
A=os.path.join(root,'www/assets')
chars=sorted(set(os.path.basename(f)[2:-9] for f in glob.glob(A+'/c_*_sit.webp')))
def vis(fn):
    a=np.array(Image.open(fn).convert('RGBA'))
    ys=np.nonzero(a[...,3]>=16)[0]; return a, ys.min(), ys.max()
out={}
for c in chars:
    hat=top.get(c,0); hat=hat if hat>10 else 0
    a,wt,wb=vis(A+'/c_%s_walk.webp'%c)
    res=[int(wb-wt+1-hat)]
    for p in ['sit','eat']:
        a,st,sb=vis(A+'/c_%s_%s.webp'%(c,p))
        band=a[430:472]
        r,g,b,al=[band[...,i].astype(int) for i in range(4)]
        m=(al>128)&(r>150)&(r-g>70)&(r-b>70)
        xs=np.nonzero(m)[1]
        cx=int(round((xs.min()+xs.max())/2)) if len(xs)>20 else 150
        if p=='sit': res+=[int(sb-st+1-hat), cx]; vtop=int(st)
        else: res+=[cx]
    out[c]=res+[vtop]
print(json.dumps(out).replace(' ',''))
