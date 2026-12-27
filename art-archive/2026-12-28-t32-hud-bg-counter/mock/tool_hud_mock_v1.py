import sys
from PIL import Image, ImageDraw, ImageFont
ver=sys.argv[1]; tag=sys.argv[2]
C='/workspace/nmc-t32/art-archive/2026-12-28-t32-hud-bg-counter/candidates/'
import sys as _s; shot=Image.open(_s.argv[3] if len(_s.argv)>3 else '/workspace/qa-t32/render_bg_v1.png').convert('RGBA')
S=780/720
strip=Image.open(C+f'hud_strip_green_{ver}.png').convert('RGBA').resize((780,int(76*S)),Image.LANCZOS)
shot.paste(strip,(0,0))
pl=Image.open(C+f'hud_plaque_parchment_{ver}.png').convert('RGBA')
shot.alpha_composite(pl.resize((int(pl.width*S),int(pl.height*S)),Image.LANCZOS),(int(8*S),int(7*S)))
F='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
d=ImageDraw.Draw(shot)
def txt(x,y,s,size,col,anchor):
    f=ImageFont.truetype(F,int(size*S)); d.text((x*S,y*S),s,font=f,fill=col,anchor=anchor)
txt(22,30,'第6天',24,(92,40,22),'lm')
txt(22,53,'路邊攤',16,(120,60,34),'lm')
txt(238,30,'3:00',40,(60,26,14),'mm')
coin=Image.open('/workspace/nmc-t32/www/assets/coin.webp').convert('RGBA').resize((int(34*S),int(34*S)),Image.LANCZOS)
shot.alpha_composite(coin,(int((352-17)*S),int((30-17)*S)))
txt(374,30,'$0',30,(120,70,20),'lm')
for kind,cx in (('music',720-92),('pause',720-34)):
    b=Image.open(C+f'hud_btn_{kind}_{ver}.png').convert('RGBA')
    b=b.resize((int(b.width*S),int(b.height*S)),Image.LANCZOS)
    shot.alpha_composite(b,(int((cx-b.width/S/2)*S),int((36-b.height/S/2)*S)))
shot.convert('RGB').save(f'/workspace/qa-t32/mock_full_{tag}.png')
shot.crop((0,0,780,int(90*S))).resize((1170,int(90*S*1.5)),Image.LANCZOS).convert('RGB').save(f'/workspace/qa-t32/mock_hud_zoom_{tag}.png')
