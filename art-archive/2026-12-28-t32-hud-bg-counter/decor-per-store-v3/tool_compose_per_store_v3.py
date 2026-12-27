import sys; sys.path.insert(0,'/workspace/qa-t32/decor'); sys.path.insert(0,'/workspace/qa-t32/perstore/v3')
from shelf import shelf, put, P, K
from erase import erase_ledge
from PIL import Image, ImageDraw, ImageFilter

STYLES={
 'wood': dict(top=(176,108,52), mid=(128,74,36), front=(78,40,19), edge=(34,16,7), br=(58,30,14)),
 'steel': dict(top=(226,230,234), mid=(170,176,182), front=(112,118,126), edge=(52,56,62), br=(70,74,80)),
 'hotel': dict(top=(150,96,48), mid=(104,62,30), front=(62,34,16), edge=(28,14,6), br=(150,112,50)),
 'harbor': dict(top=(120,92,64), mid=(86,64,44), front=(52,38,26), edge=(24,16,10), br=(40,30,22)),
}
def shelf2(im, x0, x1, top, style, th=8, brackets=False):
    c=STYLES[style]
    d=ImageDraw.Draw(im,'RGBA')
    X0,X1,T=P(x0),P(x1),P(top); H=P(th)
    sh=Image.new('RGBA', im.size,(0,0,0,0)); sd=ImageDraw.Draw(sh)
    sd.rectangle([X0+P(2),T+H, X1+P(2), T+H+P(6)], fill=(0,0,0,120))
    sh=sh.filter(ImageFilter.GaussianBlur(P(2)))
    im.paste(Image.alpha_composite(im.convert('RGBA'), sh).convert('RGB'),(0,0))
    d=ImageDraw.Draw(im,'RGBA')
    if brackets:
     for bx in (x0+8, x1-14):
        bx0=P(bx)
        d.polygon([(bx0, T+H),(bx0+P(6),T+H),(bx0+P(6),T+H+P(10)),(bx0,T+H+P(15))], fill=c['br']+(255,))
    d.rectangle([X0,T,X1,T+P(3)], fill=c['top']+(255,))
    d.rectangle([X0,T+P(3),X1,T+P(5)], fill=c['mid']+(255,))
    d.rectangle([X0,T+P(5),X1,T+H], fill=c['front']+(255,))
    d.line([X0,T+H,X1,T+H], fill=c['edge']+(255,), width=max(1,P(1)))
    d.line([X0,T,X0,T+H], fill=c['edge']+(255,), width=max(1,P(1)))
    d.line([X1,T,X1,T+H], fill=c['edge']+(255,), width=max(1,P(1)))
