import os, json, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT='/workspace/qa-ui/v714/deliverables'
os.makedirs(OUT+'/game', exist_ok=True)
FONT_BOLD='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
FONT_REG='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
f_title=ImageFont.truetype(FONT_BOLD, 28)
f_sub=ImageFont.truetype(FONT_REG, 18)
f_name=ImageFont.truetype(FONT_BOLD, 18)
f_meta=ImageFont.truetype(FONT_REG, 15)
f_stat=ImageFont.truetype(FONT_BOLD, 14)
f_age=ImageFont.truetype(FONT_BOLD, 14)
spec=json.load(open('/workspace/qa-ui/v713_pilot/proportion_spec.json'))
CHARS=sorted(spec['characters'], key=lambda c: (c['ht'], c['id']))
KEPT={'tourist','auntie','grandpa','newres','rama','lizhang'}
AGE_COL={'小學生':(210,130,30),'青少年':(40,130,180),'長者':(125,75,165),'青年':(45,138,84),'中年':(185,68,52)}
W,H=300,480

def draw_centered(dr, cx, y, text, font, fill):
    bb=dr.textbbox((0,0), text, font=font)
    dr.text((cx-(bb[2]-bb[0])/2, y), text, font=font, fill=fill)

def paste_char(canvas, path, ht, cx, base_y):
    im=Image.open(path).convert('RGBA')
    nw, nh=round(W*ht), round(H*ht)
    sc=im.resize((nw, nh), Image.LANCZOS)
    a=np.asarray(sc)[...,3]>20
    ys, xs=np.nonzero(a)
    fx_center=(xs.min()+xs.max())/2.0
    fy_bot=int(ys.max())
    canvas.paste(sc, (round(cx-fx_center), base_y-fy_bot), sc)

def render_lineup_segment(seg, title_str, out_path):
    COL_W=195; PAD_X=28
    OUT_W=PAD_X*2+COL_W*len(seg)
    TOP_H=82
    BASE_Y=TOP_H+425
    OUT_H=BASE_Y+118
    im=Image.new('RGB', (OUT_W, OUT_H), (255,253,250))
    dr=ImageDraw.Draw(im)
    dr.text((PAD_X, 16), title_str, font=f_title, fill=(45,28,18))
    dr.text((PAD_X, 50), '腳底對齊基準線｜#34 同框共繪｜保留 6 位 #34 原版，其餘 20 位重畫', font=f_sub, fill=(105,85,72))
    dr.line([(PAD_X-8, BASE_Y), (OUT_W-PAD_X+8, BASE_Y)], fill=(115,100,90), width=2)
    for idx,c in enumerate(seg):
        cid=c['id']
        cx=PAD_X+idx*COL_W+COL_W//2
        paste_char(im, '/workspace/nmc-ui/www/assets/c_%s_walk.webp'%cid, c['ht'], cx, BASE_Y)
        y0=BASE_Y+8
        draw_centered(dr, cx, y0, c['age'], f_age, AGE_COL.get(c['age'], (80,80,80)))
        draw_centered(dr, cx, y0+20, c['name'], f_name, (35,22,15))
        draw_centered(dr, cx, y0+44, '%s｜×%.2f'%(cid, c['ht']), f_meta, (100,85,75))
        tag='#34 原版' if cid in KEPT else 'v7.0.14 新'
        draw_centered(dr, cx, y0+66, tag, f_stat, (120,85,55) if cid in KEPT else (32,120,68))
    im.save(out_path)

render_lineup_segment(CHARS, 'v7.0.14 全體 26 位客人走路姿勢依身高排序（#34 同框共繪）', OUT+'/walk_lineup_by_height_714.png')
render_lineup_segment(CHARS[0:9], 'v7.0.14 身高排序 1/3', OUT+'/walk_lineup_714_part0.png')
render_lineup_segment(CHARS[9:18], 'v7.0.14 身高排序 2/3', OUT+'/walk_lineup_714_part1.png')
render_lineup_segment(CHARS[18:26], 'v7.0.14 身高排序 3/3', OUT+'/walk_lineup_714_part2.png')

REP='/workspace/nmc-ui/art-archive/2026-12-26-customers-v714-cogenerated/replaced-v713'
COL_B=185; PAD_B=28
BW=PAD_B*2+COL_B*13
BH=1920
ba=Image.new('RGB', (BW, BH), (255,253,250))
bdr=ImageDraw.Draw(ba)
for half_idx, seg in enumerate([CHARS[:13], CHARS[13:]]):
    y_off=half_idx*955
    bdr.text((PAD_B, y_off+14), 'v7.0.13（上排，被取代素材）vs v7.0.14（下排，#34 同框共繪）走路前後對照 %d/2'%(half_idx+1), font=f_title, fill=(45,28,18))
    r1_base=y_off+455
    r2_base=y_off+885
    bdr.text((PAD_B, y_off+54), 'v7.0.13', font=f_name, fill=(170,50,45))
    bdr.line([(PAD_B-6, r1_base), (BW-PAD_B+6, r1_base)], fill=(150,110,110), width=2)
    bdr.text((PAD_B, y_off+478), 'v7.0.14', font=f_name, fill=(42,118,78))
    bdr.line([(PAD_B-6, r2_base), (BW-PAD_B+6, r2_base)], fill=(100,120,110), width=2)
    for idx,c in enumerate(seg):
        cid=c['id']
        cx=PAD_B+idx*COL_B+COL_B//2
        old=os.path.join(REP, 'c_%s_walk.webp'%cid)
        if not os.path.exists(old):
            old='/workspace/nmc-ui/www/assets/c_%s_walk.webp'%cid
        paste_char(ba, old, c['ht'], cx, r1_base)
        paste_char(ba, '/workspace/nmc-ui/www/assets/c_%s_walk.webp'%cid, c['ht'], cx, r2_base)
        draw_centered(bdr, cx, r2_base+8, c['name'], f_name, (35,22,15))
        draw_centered(bdr, cx, r2_base+32, '%s ×%.2f'%(cid, c['ht']), f_meta, (95,80,70))
ba.save(OUT+'/walk_before713_after714.png')

ALPHA=sorted(spec['characters'], key=lambda c: c['id'])
COLS=7; ROWS=4; CELL=210; GAP=14; LAB_H=54
FW=28*2+COLS*CELL+(COLS-1)*GAP
FH=76+ROWS*(CELL+LAB_H+GAP)+20
fg=Image.new('RGB', (FW, FH), (255,253,250))
fdr=ImageDraw.Draw(fg)
fdr.text((28, 18), 'v7.0.14 全體 26 位客人五官近看（#34 同框共繪，依實際渲染比例）', font=f_title, fill=(45,28,18))
for idx,c in enumerate(ALPHA):
    cid=c['id']
    r, col=divmod(idx, COLS)
    x=28+col*(CELL+GAP)
    y=76+r*(CELL+LAB_H+GAP)
    im=Image.open('/workspace/nmc-ui/www/assets/c_%s_walk.webp'%cid).convert('RGBA')
    a=np.asarray(im)[...,3]>20
    ys, xs=np.nonzero(a)
    top_y=int(ys.min())
    head_mask=a[top_y:top_y+130, :]
    hys, hxs=np.nonzero(head_mask)
    hcx=int((hxs.min()+hxs.max())/2)
    sz=170
    cx0=max(0, min(W-sz, hcx-sz//2))
    cy0=max(0, top_y-8)
    crop=im.crop((cx0, cy0, min(W, cx0+sz), min(H, cy0+sz)))
    # scale by CHAR_HT so rendered face size is comparable
    sc=c['ht']
    nw, nh=max(1, round(crop.width*sc*1.15)), max(1, round(crop.height*sc*1.15))
    crop=crop.resize((nw, nh), Image.LANCZOS)
    bg=Image.new('RGBA', (CELL, CELL), (250,248,244,255))
    px=max(0, (CELL-nw)//2)
    py=max(0, CELL-nh-4)
    bg.alpha_composite(crop, (px, py))
    fg.paste(bg.convert('RGB'), (x,y))
    fdr.rectangle([x, y, x+CELL-1, y+CELL-1], outline=(220,212,204), width=1)
    draw_centered(fdr, x+CELL//2, y+CELL+6, c['name'], f_name, (35,22,15))
    tag='#34 原版' if cid in KEPT else 'v7.0.14 新'
    draw_centered(fdr, x+CELL//2, y+CELL+30, '%s｜%s'%(cid, tag), f_meta, (110,95,85))
fg.save(OUT+'/faces_grid_714.png')

# seated composite: crop seating bands from 5 groups
bands=[]
for i in range(5):
    im=Image.open(OUT+'/game/groups/seated_%d.png'%i)
    bands.append(im.crop((0, 150, im.width, 620)))
title_h=56
sw=bands[0].width
sh=title_h+sum(b.height for b in bands)+16
comp=Image.new('RGB', (sw, sh), (255,253,250))
cdr=ImageDraw.Draw(comp)
cdr.text((18, 12), 'v7.0.14 遊戲內入座實測（26 位客人坐／吃姿）', font=f_title, fill=(45,28,18))
yy=title_h
for b in bands:
    comp.paste(b, (0, yy))
    yy += b.height
comp.save(OUT+'/game/seated_ingame_714.png')

# leftseat zoom grid 26 chars x sit/eat
ALL='auntie,coach,engineer,exch,grandpa,granny,jptour,kid,lady,lizhang,newres,office,rama,rcritic,rfisher,rguard,rnurse,rrider,rschoolgirl,rstudent,rtaxi,student,taike,tourist,uncle,worker'.split(',')
sample=Image.open(OUT+'/game/left/%s_sit.png'%ALL[0])
cw, ch=sample.size
cols=13
pad=8
lab=22
gw=pad+cols*(cw+pad)
gh=70+2*(ch+lab+pad)+10
grid=Image.new('RGB', (gw, gh), (255,253,250))
gdr=ImageDraw.Draw(grid)
gdr.text((16, 14), 'v7.0.14 最左座位近拍（上：坐姿，下：吃姿）', font=f_title, fill=(45,28,18))
for row, pose in enumerate(['sit','eat']):
    for i,c in enumerate(ALL):
        im=Image.open(OUT+'/game/left/%s_%s.png'%(c, pose))
        x=pad+i*(cw+pad)
        y=62+row*(ch+lab+pad)
        grid.paste(im, (x,y))
        bb=gdr.textbbox((0,0), c, font=f_meta)
        gdr.text((x+cw/2-(bb[2]-bb[0])/2, y+ch+2), c, font=f_meta, fill=(40,30,24))
grid.save(OUT+'/game/leftseat_zoom_714.png')
print('deliverables written')