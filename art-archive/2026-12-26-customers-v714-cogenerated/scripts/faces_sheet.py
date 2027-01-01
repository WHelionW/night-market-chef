from PIL import Image, ImageDraw
import glob, os
faces = sorted(glob.glob('/workspace/nmc-ui/www/assets/face_*.webp'))
cols = 6
cell = 140
rows = (len(faces)+cols-1)//cols
im = Image.new('RGB', (cols*cell+20, rows*(cell+28)+20), (250,248,244))
dr = ImageDraw.Draw(im)
for i,f in enumerate(faces):
    r,c = divmod(i, cols)
    sp = Image.open(f).convert('RGBA').resize((120,120))
    x,y = 10+c*cell, 10+r*(cell+28)
    bg = Image.new('RGBA', (120,120), (255,255,255,255))
    bg.alpha_composite(sp)
    im.paste(bg.convert('RGB'), (x,y))
    dr.text((x, y+122), os.path.basename(f).replace('.webp',''), fill=(40,30,20))
im.save('/workspace/qa-ui/v714/checks/faces_assets_714.png')
print(len(faces))