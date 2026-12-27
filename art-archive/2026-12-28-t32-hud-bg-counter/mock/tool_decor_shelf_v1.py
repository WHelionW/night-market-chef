from PIL import Image, ImageDraw, ImageFilter
import numpy as np
K=780/720
AS='/workspace/nmc-t32/www/assets/'
CUR={'ricecooker':(34.1,36.0),'fan':(24.2,36.9),'tv':(38.5,36.0),'luckycat':(26.4,36.8),'cardpay':(52.2,36.0)}
def P(g): return int(round(g*K))
def shelf(im, x0, x1, top, th=9, brackets=True):
    d=ImageDraw.Draw(im,'RGBA')
    X0,X1,T=P(x0),P(x1),P(top)
    H=P(th)
    # shadow under shelf on wall
    sh=Image.new('RGBA', im.size,(0,0,0,0)); sd=ImageDraw.Draw(sh)
    sd.rectangle([X0+P(2),T+H, X1+P(2), T+H+P(7)], fill=(0,0,0,120))
    sh=sh.filter(ImageFilter.GaussianBlur(P(2)))
    im.paste(Image.alpha_composite(im.convert('RGBA'), sh).convert('RGB'),(0,0))
    d=ImageDraw.Draw(im,'RGBA')
    # brackets
    if brackets:
        for bx in (x0+10, x1-16):
            bx0=P(bx)
            d.polygon([(bx0, T+H),(bx0+P(6),T+H),(bx0+P(6),T+H+P(12)),(bx0,T+H+P(18))], fill=(58,30,14,255))
    # board: front face
    d.rectangle([X0,T,X1,T+P(3)], fill=(168,100,46,255))      # top surface highlight
    d.rectangle([X0,T+P(3),X1,T+P(5)], fill=(122,69,32,255))
    d.rectangle([X0,T+P(5),X1,T+H], fill=(74,37,17,255))      # front edge
    d.line([X0,T+H,X1,T+H], fill=(30,14,6,255), width=max(1,P(1)))
    d.line([X0,T,X0,T+H], fill=(40,20,8,255), width=max(1,P(1)))
    d.line([X1,T,X1,T+H], fill=(40,20,8,255), width=max(1,P(1)))

def put(im, key, cx, bottom, scale, shadow=True):
    w,h=CUR[key]; w*=scale; h*=scale
    a=Image.open(AS+key+'.webp').convert('RGBA')
    tw,th=P(w),P(h)
    a=a.resize((tw,th), Image.LANCZOS)
    x=P(cx-w/2); y=P(bottom)-th
    if shadow:
        s=Image.new('RGBA', im.size,(0,0,0,0)); sd=ImageDraw.Draw(s)
        sd.ellipse([x+P(2), P(bottom)-P(3), x+tw+P(2), P(bottom)+P(3)], fill=(0,0,0,110))
        s=s.filter(ImageFilter.GaussianBlur(P(1.5)))
        im.paste(Image.alpha_composite(im.convert('RGBA'), s).convert('RGB'),(0,0))
    im.paste(a,(x,y),a)
    return (cx-w/2, cx+w/2, bottom-h, bottom)
