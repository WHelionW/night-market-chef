import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
K=3  # supersample
OUT='/workspace/nmc-t32/art-archive/2026-12-28-t32-hud-bg-counter/candidates/'
ver=sys.argv[1]
def rr(d,box,r,fill=None,outline=None,width=1): d.rounded_rectangle(box,radius=r,fill=fill,outline=outline,width=width)
# strip 720x76
W,H=720,76
im=Image.new('RGB',(W*K,H*K)); px=np.zeros((H*K,W*K,3),np.float32)
top=np.array([34,74,58]); bot=np.array([18,46,36])
for y in range(H*K):
    t=y/(H*K-1); px[y,:]=top*(1-t)+bot*t
rng=np.random.default_rng(7); px+=rng.normal(0,2.2,px.shape[:2])[...,None]
im=Image.fromarray(np.clip(px,0,255).astype(np.uint8))
d=ImageDraw.Draw(im)
# thin gold line above a dark red bottom band
d.rectangle([0,(H-6)*K,W*K,H*K],fill=(122,28,22))
d.rectangle([0,(H-7)*K,W*K,(H-6)*K],fill=(214,166,72))
im.resize((W,H),Image.LANCZOS).save(OUT+f'hud_strip_green_{ver}.png')
# plaque: spans x 8..612, y 7..64 in game px (buttons at right start ~ W-92-23=605)
PW,PH=604,58
p=Image.new('RGBA',(PW*K,PH*K),(0,0,0,0))
# parchment texture
base=np.zeros((PH*K,PW*K,3),np.float32); c1=np.array([246,232,200]); c2=np.array([232,210,168])
for y in range(PH*K):
    t=y/(PH*K-1); base[y,:]=c1*(1-t)+c2*t
n=rng.normal(0,3,base.shape[:2]); base+=n[...,None]
tex=Image.fromarray(np.clip(base,0,255).astype(np.uint8)).convert('RGBA')
mask=Image.new('L',p.size,0); md=ImageDraw.Draw(mask); md.rounded_rectangle([1*K,1*K,PW*K-1*K-1,PH*K-1*K-1],radius=9*K,fill=255)
p.paste(tex,(0,0),mask)
d=ImageDraw.Draw(p)
d.rounded_rectangle([1*K,1*K,PW*K-K-1,PH*K-K-1],radius=9*K,outline=(110,42,26,255),width=int(2.2*K))
d.rounded_rectangle([4.5*K,4.5*K,PW*K-4.5*K,PH*K-4.5*K],radius=6*K,outline=(150,62,36,255),width=int(1.3*K))
# subtle inner shadow
p.resize((PW,PH),Image.LANCZOS).save(OUT+f'hud_plaque_parchment_{ver}.png')
# buttons
def button(kind):
    S=52
    b=Image.new('RGBA',(S*K,S*K),(0,0,0,0)); d=ImageDraw.Draw(b)
    cx=S*K/2; R=24*K
    d.ellipse([cx-R+1*K,cx-R+2*K,cx+R+1*K,cx+R+2*K],fill=(0,0,0,80))
    d.ellipse([cx-R,cx-R,cx+R,cx+R],fill=(214,170,78,255))
    d.ellipse([cx-R+1.2*K,cx-R+1.2*K,cx+R-1.2*K,cx+R-1.2*K],fill=(120,80,28,255))
    Ri=R-2.6*K
    # radial-ish fill: dark green
    d.ellipse([cx-Ri,cx-Ri,cx+Ri,cx+Ri],fill=(26,62,48,255))
    d.ellipse([cx-Ri+1*K,cx-Ri+0.6*K,cx+Ri-1*K,cx+Ri-3*K],fill=(34,78,60,255))
    d.ellipse([cx-Ri,cx-Ri,cx+Ri,cx+Ri],outline=(18,44,34,255),width=int(0.8*K))
    g=(238,206,128,255)
    if kind=='music':
        # eighth note: head + stem + flag, glyph height ~ 24px
        hx,hy=cx-3.2*K,cx+6.2*K
        d.ellipse([hx-5.2*K,hy-3.9*K,hx+5.2*K,hy+3.9*K],fill=g)
        d.rectangle([hx+3.6*K,cx-11*K,hx+6.0*K,hy],fill=g)
        d.polygon([(hx+6.0*K,cx-11*K),(hx+12.5*K,cx-7.2*K),(hx+12.5*K,cx-1.6*K),(hx+10.2*K,cx-4.6*K),(hx+6.0*K,cx-6.4*K)],fill=g)
    else:
        bw=4.2*K; bh=22*K; gap=3.6*K
        for sx in (-1,1):
            x0=cx+sx*(gap/2+bw/2)-bw/2
            d.rounded_rectangle([x0,cx-bh/2,x0+bw,cx+bh/2],radius=1.2*K,fill=g)
    return b.resize((S,S),Image.LANCZOS)
button('music').save(OUT+f'hud_btn_music_{ver}.png')
button('pause').save(OUT+f'hud_btn_pause_{ver}.png')
print('ok')
