# 首頁招牌：「台式 熱炒王」用 IZUMOJI 平田（隷書）預先畫成圖片；字型檔不放進 App（授權只允許做成圖片/ロゴ）
import sys
OUT = sys.argv[1] if len(sys.argv) > 1 else '/workspace/nmc-art/hirata/out_'
src = open('/workspace/nmc-v532/tools/v531/lightbox.py').read().split("print(logo(), btn_open())")[0]
src = src.replace("A = '/workspace/nmc-v532/www/assets/'", f"A = '{OUT}'")
exec(src)
from PIL import ImageFont
HF = '/workspace/nmc-art/hirata/z/IzumojiHirata-Regular.ttf'
def hline(W, H, txt, cy, sz, step):
    m = Image.new('L', (W, H), 0); f = ImageFont.truetype(HF, sz); d = ImageDraw.Draw(m)
    w = step * (len(txt) - 1) + sz; x0 = W / 2 - w / 2
    for i, c in enumerate(txt): d.text((x0 + i * step, cy), c, font=f, fill=255, anchor='lm')
    return m
_orig = centered
def centered(W, H, txt, cy, sz, step, cx=None):
    if txt == '台式': return hline(W, H, txt, cy, 128, 138)
    if txt == '熱炒王': return hline(W, H, txt, cy + 4, 206, 214)
    return _orig(W, H, txt, cy, sz, step, cx)
print(logo())
