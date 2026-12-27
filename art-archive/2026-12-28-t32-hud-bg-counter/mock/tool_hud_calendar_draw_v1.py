from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
SS=8
BOLD='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
def font(px):
    return ImageFont.truetype(BOLD, int(round(px*SS)), index=0)

def ink_bbox(img):
    a=np.asarray(img)
    return a

def draw_calendar(W, H, header_h, header_text=None, header_fs=10, num='19', num_fs=22, tian_fs=9.5, tian_mode='below', radius=6, hole=5, shadow=True):
    """returns RGBA image in game px at SS scale, size (W,H) plus shadow pad"""
    pad=6
    cw,ch=int((W+pad*2)*SS), int((H+pad*2)*SS)
    im=Image.new('RGBA',(cw,ch),(0,0,0,0))
    x0,y0=pad*SS,pad*SS
    x1,y1=x0+W*SS,y0+H*SS
    if shadow:
        sh=Image.new('RGBA',(cw,ch),(0,0,0,0)); sd=ImageDraw.Draw(sh)
        sd.rounded_rectangle([x0,y0+2*SS,x1,y1+2*SS],radius*SS,fill=(185,173,152,255))
        im.alpha_composite(sh)
        sh=Image.new('RGBA',(cw,ch),(0,0,0,0)); sd=ImageDraw.Draw(sh)
        sd.rounded_rectangle([x0,y0+3*SS,x1,y1+3.5*SS],radius*SS,fill=(0,0,0,110))
        sh=sh.filter(ImageFilter.GaussianBlur(1.5*SS))
        im.alpha_composite(sh)
    body=Image.new('RGBA',(cw,ch),(0,0,0,0)); bd=ImageDraw.Draw(body)
    bd.rounded_rectangle([x0,y0,x1,y1],radius*SS,fill=(255,253,246,255))
    # header
    hd=Image.new('RGBA',(cw,ch),(0,0,0,0)); hdd=ImageDraw.Draw(hd)
    hdd.rectangle([x0,y0,x1,y0+header_h*SS],fill=(216,18,27,255))
    mask=Image.new('L',(cw,ch),0); md=ImageDraw.Draw(mask)
    md.rounded_rectangle([x0,y0,x1,y1],radius*SS,fill=255)
    body.alpha_composite(hd)
    body.putalpha(Image.fromarray(np.minimum(np.asarray(body.getchannel('A')), np.asarray(mask))))
    d=ImageDraw.Draw(body)
    # holes
    hy=y0+2*SS
    for hx in [x0+10*SS*(W/58), x1-10*SS*(W/58)-hole*SS]:
        d.ellipse([hx,hy,hx+hole*SS,hy+hole*SS],fill=(90,12,12,255))
    # dashed line
    yy=y0+header_h*SS
    dash=3*SS; gap=2.5*SS; xx=x0
    while xx<x1:
        d.line([xx,yy,min(xx+dash,x1),yy],fill=(217,205,182,255),width=max(1,int(1*SS)))
        xx+=dash+gap
    info={}
    if header_text:
        f=font(header_fs)
        # center in header below holes
        cx=(x0+x1)/2
        cy=y0+header_h*SS/2 + 2.0*SS*(H/66.0)
        d.text((cx,cy),header_text,font=f,fill=(255,255,255,255),anchor='mm')
    # number
    fn=font(num_fs)
    ft=font(tian_fs)
    body_top=y0+header_h*SS
    body_bot=y1
    if tian_mode=='below':
        # stack: number then 天, centered in body
        u=H/66.0
        d.text(((x0+x1)/2, y0+(24+11)*u*SS), num, font=fn, fill=(42,26,18,255), anchor='mm')
        d.text(((x0+x1)/2, y0+(50+6.5)*u*SS), '天', font=ft, fill=(122,90,58,255), anchor='mm')
    elif tian_mode=='right':
        nb=fn.getbbox(num); tb=ft.getbbox('天')
        nw=nb[2]-nb[0]; tw=tb[2]-tb[0]
        gap=2*SS
        total=nw+gap+tw
        left=(x0+x1)/2-total/2
        cy=(body_top+body_bot)/2
        d.text((left-nb[0], cy), num, font=fn, fill=(42,26,18,255), anchor='lm')
        # 天 baseline aligned with number baseline
        base = cy + (nb[3]+nb[1])/2 - nb[1] + nb[1]  # placeholder
        d.text((left+nw+gap-tb[0], cy + (nb[3]-nb[1])/2 - (tb[3]-tb[1])/2 + (tb[3]+tb[1])/2 - tb[1] - (tb[3]-tb[1])/2), '天', font=ft, fill=(122,90,58,255), anchor='ls')
    im.alpha_composite(body)
    return im, pad
