from PIL import Image,ImageDraw
import sys,os
def pair(name):
 a=Image.open(f'/workspace/nmc-ui/www/assets/c_{name}_v726_clean.webp').convert('RGBA')
 b=Image.open(f'/workspace/qa-ui/v727/fringe/trial/c_{name}_v727_clean.webp').convert('RGBA')
 return a,b
def comp(im,bg,box,z):
 c=Image.new('RGBA',im.size,bg+(255,));c.alpha_composite(im)
 c=c.convert('RGB').crop(box)
 return c.resize((c.width*z,c.height*z),Image.Resampling.NEAREST)
def make(out,items,z=3):
 rows=[]
 for name,box in items:
  a,b=pair(name)
  rows.append((name,[comp(im,bg,box,z) for bg in [(15,15,22),(140,22,28)] for im in (a,b)]))
 # arrange? each row: before dark, after dark, before red, after red
 w=max(sum(t.width for t in ts) for _,ts in rows)
 h=sum(ts[0].height+18 for _,ts in rows)
 im=Image.new('RGB',(w,h),(8,8,8));d=ImageDraw.Draw(im)
 y=0
 for name,ts in rows:
  d.text((3,y+2),name+'   v726 dark | v727 dark | v726 red | v727 red',fill=(255,230,120))
  x=0
  for t in ts:
   im.paste(t,(x,y+18));x+=t.width
  y+=ts[0].height+18
 im.save(out)
if __name__=='__main__':
 make('/tmp/t1.png',[('kid_eat',(95,195,175,258)),('granny_eat',(90,200,155,260))],3)
 make('/tmp/t2.png',[('office_eat',(80,175,180,245)),('lady_eat',(95,205,145,250)),('uncle_eat',(100,185,165,240))],3)
 make('/tmp/t3.png',[('kid_eat',(50,390,245,475)),('student_walk',(50,390,245,475))],2)
