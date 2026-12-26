
import os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT='/workspace/qa-ui/v715/deliverables'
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
CHANGED=set('coach office taike rcritic engineer lady jptour rnurse student rfisher uncle worker'.split())
AGE_COL={'小學生':(210,130,30),'青少年':(40,130,180),'長者':(125,75,165),'青年':(45,138,84),'中年':(185,68,52)}
W,H=300,480
AS='/workspace/nmc-ui/www/assets'
OLD='/workspace/nmc-ui/art-archive/2026-12-27-customers-v715-face-diversity/replaced-v714'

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

def tag_of(cid):
    if cid in KEPT: return '#34 原版'
    if cid in CHANGED: return 'v7.0.15 五官'
    return 'v7.0.14 保留'

def render_lineup_segment(seg, title_str, out_path):
    COL_W=195; PAD_X=28
    OUT_W=PAD_X*2+COL_W*len(seg)
    TOP_H=82
    BASE_Y=TOP_H+425
    OUT_H=BASE_Y+118
    im=Image.new('RGB', (OUT_W, OUT_H), (255,253,250))
    dr=ImageDraw.Draw(im)
    dr.text((PAD_X, 16), title_str, font=f_title, fill=(45,28,18))
    dr.text((PAD_X, 50), '腳底對齊基準線｜身材沿用 v7.0.14｜只改 12 位的頭、髮型與五官', font=f_sub, fill=(105,85,72))
    dr.line([(PAD_X-8, BASE_Y), (OUT_W-PAD_X+8, BASE_Y)], fill=(115,100,90), width=2)
    for idx,c in enumerate(seg):
        cid=c['id']
        cx=PAD_X+idx*COL_W+COL_W//2
        paste_char(im, AS+'/c_%s_walk.webp'%cid, c['ht'], cx, BASE_Y)
        y0=BASE_Y+8
        draw_centered(dr, cx, y0, c['age'], f_age, AGE_COL.get(c['age'], (80,80,80)))
        draw_centered(dr, cx, y0+20, c['name'], f_name, (35,22,15))
        draw_centered(dr, cx, y0+44, '%s｜×%.2f'%(cid, c['ht']), f_meta, (100,85,75))
        tag=tag_of(cid)
        col=(120,85,55) if cid in KEPT else ((32,120,68) if cid in CHANGED else (70,90,120))
        draw_centered(dr, cx, y0+66, tag, f_stat, col)
    im.save(out_path)

render_lineup_segment(CHARS[0:9], 'v7.0.15 身高排序 1/3', OUT+'/walk_lineup_715_part0.png')
render_lineup_segment(CHARS[9:18], 'v7.0.15 身高排序 2/3', OUT+'/walk_lineup_715_part1.png')
render_lineup_segment(CHARS[18:26], 'v7.0.15 身高排序 3/3', OUT+'/walk_lineup_715_part2.png')

ALPHA=sorted(spec['characters'], key=lambda c: c['id'])
COLS=7; ROWS=4; CELL=210; GAP=14; LAB_H=54
FW=28*2+COLS*CELL+(COLS-1)*GAP
FH=76+ROWS*(CELL+LAB_H+GAP)+20
fg=Image.new('RGB', (FW, FH), (255,253,250))
fdr=ImageDraw.Draw(fg)
fdr.text((28, 18), 'v7.0.15 全體 26 位客人五官近看（只改 12 位的頭、身體沿用）', font=f_title, fill=(45,28,18))
for idx,c in enumerate(ALPHA):
    cid=c['id']
    r, col=divmod(idx, COLS)
    x=28+col*(CELL+GAP)
    y=76+r*(CELL+LAB_H+GAP)
    im=Image.open(AS+'/c_%s_walk.webp'%cid).convert('RGBA')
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
    draw_centered(fdr, x+CELL//2, y+CELL+30, '%s｜%s'%(cid, tag_of(cid)), f_meta, (110,95,85))
fg.save(OUT+'/faces_grid_715.png')

# before/after 12 close-ups
IDS='coach office taike rcritic engineer lady jptour rnurse student rfisher uncle worker'.split()
cw, ch = 250, 250
ba=Image.new('RGB', (40+6*cw, 90+4*ch), (255,253,250))
bdr=ImageDraw.Draw(ba)
bdr.text((24, 16), 'v7.0.15 十二位五官前後對照（上：v7.0.14，下：v7.0.15）', font=f_title, fill=(45,28,18))
for i,cid in enumerate(IDS):
    col=i%6
    block=i//6
    for r, path in enumerate([OLD+'/c_%s_walk.webp'%cid, AS+'/c_%s_walk.webp'%cid]):
        im=Image.open(path).convert('RGBA')
        a=np.asarray(im)[...,3]>20
        ys, xs=np.nonzero(a)
        top_y=int(ys.min())
        head_mask=a[top_y:top_y+150, :]
        hys, hxs=np.nonzero(head_mask)
        hcx=int((hxs.min()+hxs.max())/2)
        sz=190
        cx0=max(0, min(W-sz, hcx-sz//2))
        cy0=max(0, top_y-6)
        crop=im.crop((cx0, cy0, min(W, cx0+sz), min(H, cy0+sz))).resize((220,220), Image.LANCZOS)
        bg=Image.new('RGBA', (230,230), (250,248,244,255))
        bg.alpha_composite(crop, (5,5))
        x=24+col*cw
        y=70+block*2*ch + r*ch
        ba.paste(bg.convert('RGB'), (x, y))
        lab='v7.0.14' if r==0 else 'v7.0.15'
        bdr.text((x+4, y+4), lab, font=f_stat, fill=(160,50,40) if r==0 else (30,110,60))
    bdr.text((24+col*cw+70, 70+block*2*ch + 2*ch - 22), cid, font=f_name, fill=(40,28,18))
ba.save(OUT+'/faces_before714_after715_12.png')

# sit/eat triplets
tw, th = 210, 330
trip=Image.new('RGB', (30+12*tw, 80+3*th+30), (255,253,250))
tdr=ImageDraw.Draw(trip)
tdr.text((20, 16), 'v7.0.15 十二位走／坐／吃（新五官，身體沿用 v7.0.14）', font=f_title, fill=(45,28,18))
for i,cid in enumerate(IDS):
    for r,pose in enumerate(['walk','sit','eat']):
        im=Image.open(AS+'/c_%s_%s.webp'%(cid, pose)).convert('RGBA')
        bg=Image.new('RGBA', im.size, (250,248,244,255)); bg.alpha_composite(im)
        bg=bg.resize((190, 304), Image.LANCZOS)
        x=20+i*tw
        y=64+r*th
        trip.paste(bg.convert('RGB'), (x, y))
        tdr.text((x+4, y+2), pose, font=f_stat, fill=(90,70,50))
    tdr.text((20+i*tw+50, 64+3*th), cid, font=f_name, fill=(40,28,18))
trip.save(OUT+'/sit_eat_12_v715.png')
print('deliverables written')
