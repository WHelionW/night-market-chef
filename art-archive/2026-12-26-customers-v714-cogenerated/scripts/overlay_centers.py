from PIL import Image, ImageDraw
import numpy as np
items=[
 ('coach','sit',167.5,163.5),('coach','eat',200.0,163.0),
 ('student','sit',182.0,160.5),('student','eat',200.5,160.5),
 ('rfisher','sit',185.0,186.0),('rfisher','eat',169.5,185.0),
 ('rschoolgirl','sit',187.5,159.5),('tourist','sit',149.0,162.0),
]
sheet=Image.new('RGB',(4*230, 2*400),(250,248,244))
dr=ImageDraw.Draw(sheet)
for i,(c,p,det,seat) in enumerate(items):
    im=Image.open('/workspace/nmc-ui/www/assets/c_%s_%s.webp'%(c,p)).convert('RGBA')
    bg=Image.new('RGBA', im.size,(250,248,244,255)); bg.alpha_composite(im)
    d=ImageDraw.Draw(bg)
    d.line([(det,0),(det,479)], fill=(0,90,255,255), width=2)
    d.line([(seat,0),(seat,479)], fill=(0,170,60,255), width=2)
    col,row=i%4,i//4
    sheet.paste(bg.convert('RGB').resize((210,336)), (col*230+10, row*400+24))
    dr.text((col*230+10, row*400+6), '%s %s blue=det green=seat'%(c,p), fill=(20,20,20))
sheet.save('/workspace/qa-ui/v714/checks/stool_centers_overlay.png')