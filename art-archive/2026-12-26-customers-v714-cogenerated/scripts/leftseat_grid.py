from PIL import Image, ImageDraw, ImageFont
OUT='/workspace/qa-ui/v714/deliverables/game'
ALL='auntie,coach,engineer,exch,grandpa,granny,jptour,kid,lady,lizhang,newres,office,rama,rcritic,rfisher,rguard,rnurse,rrider,rschoolgirl,rstudent,rtaxi,student,taike,tourist,uncle,worker'.split(',')
f=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', 22)
fm=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 14)
sample=Image.open(OUT+'/left/%s_sit.png'%ALL[0])
cw,ch=sample.size
cols=13
pad=8
lab=22
rows_spec=[('sit', ALL[:13]), ('sit', ALL[13:]), ('eat', ALL[:13]), ('eat', ALL[13:])]
gw=pad+cols*(cw+pad)
gh=64+len(rows_spec)*(ch+lab+pad)+8
grid=Image.new('RGB', (gw, gh), (255,253,250))
dr=ImageDraw.Draw(grid)
dr.text((16, 12), 'v7.0.14 最左座位近拍（坐姿 26 位＋吃姿 26 位）', font=f, fill=(45,28,18))
for ri,(pose, ids) in enumerate(rows_spec):
    y=58+ri*(ch+lab+pad)
    for i,c in enumerate(ids):
        im=Image.open(OUT+'/left/%s_%s.png'%(c, pose))
        x=pad+i*(cw+pad)
        grid.paste(im, (x,y))
        label='%s %s'%(c, '坐' if pose=='sit' else '吃')
        bb=dr.textbbox((0,0), label, font=fm)
        dr.text((x+cw/2-(bb[2]-bb[0])/2, y+ch+2), label, font=fm, fill=(40,30,24))
grid.save(OUT+'/leftseat_zoom_714.png')
print(grid.size, 'cells', sum(len(ids) for _,ids in rows_spec))