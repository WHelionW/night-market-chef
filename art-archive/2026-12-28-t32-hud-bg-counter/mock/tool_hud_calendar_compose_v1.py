import sys; sys.path.insert(0,'/workspace/qa-t32/cal')
from draw_cal import *
from PIL import ImageDraw
K=780/720
AFTER='/workspace/nmc-t32/art-archive/2026-12-28-t32-hud-bg-counter/mock/runtime_after_n3_eat_v5.png'
BASE='/workspace/qa-t32/rt_calbase.png'
def base_clean():
    a=Image.open(AFTER).convert('RGBA'); b=Image.open(BASE).convert('RGBA')
    a.paste(b.crop((0,0,130,100)),(0,0))
    return a
def paste_game(dst, im, pad, gx, gy):
    # im is SS scale of (W+2pad) ; gx,gy = game coords of calendar top-left
    w=im.width/SS; h=im.height/SS
    tw=int(round(w*K)); th=int(round(h*K))
    r=im.resize((tw,th), Image.LANCZOS)
    dst.alpha_composite(r,(int(round((gx-pad)*K)), int(round((gy-pad)*K))))
def text_game(dst, gx, gy, s, fs, fill, anchor='lm'):
    S2=4
    big=Image.new('RGBA',(int(200*K*S2), int(60*K*S2)),(0,0,0,0))
    d=ImageDraw.Draw(big)
    f=ImageFont.truetype(BOLD,int(round(fs*K*S2)))
    d.text((10, big.height/2), s, font=f, fill=fill, anchor='lm')
    sm=big.resize((big.width//S2,big.height//S2), Image.LANCZOS)
    # anchor lm at (10/S2? ) 
    ox=10/S2
    dst.alpha_composite(sm,(int(round(gx*K-ox)), int(round(gy*K-sm.height/2))))
