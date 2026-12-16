# 結算頁主按鈕「第 N 天開店」：與首頁「開店！」、結算招牌同一 IZUMOJI 十六島（Uppurui）＋同樣的白字／深紅／黃邊。
# 字型授權不可散布，所以只預先畫成圖：第、天開店、0～9 各一張，畫面上依天數組合（www/assets/dayo_*.webp）。
# 每張圖高度相同、字都置中在同一個框裡，並排時中線自然對齊。每個字都必須在字型 cmap 裡（不組合缺字）。
# 用法：python3 tools/v7/day_open_label.py /path/to/IzumojiUppurui-Regular.ttf [www/assets]
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'v531'))
sys.argv = [sys.argv[0], sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'www/assets']
import numpy as np
from PIL import Image, ImageFilter
import result_sign as R

BOX_H = R.SZ + 10
DIGIT_H = 0.80          # 數字墨高 ÷ 中文字框高
PAD = R.GROW_YEL * 3 + 18

def piece(txt, name, step=R.STEP, digit=False):
    R.require_native(txt)
    glyphs = [R.ink_char(ch, R.SZ) for ch in txt]
    cells = []
    for g in glyphs:
        if digit:
            s = (BOX_H * DIGIT_H) / g.size[1]
        else:
            s = min(1.0, (step - 10) / g.size[0], BOX_H / g.size[1])
        cells.append(g.resize((max(1, int(g.size[0] * s)), max(1, int(g.size[1] * s))), Image.LANCZOS))
    widths = [c.size[0] + 4 if digit else step for c in cells]
    W = PAD * 2 + sum(widths)
    H = PAD * 2 + BOX_H
    raw = Image.new('L', (W, H), 0)
    x = PAD
    for c, w in zip(cells, widths):
        raw.paste(c, (x + (w - c.size[0]) // 2, PAD + (BOX_H - c.size[1]) // 2), c)
        x += w
    size = (W, H)
    S = Image.new('RGBA', size, 0)
    sh = Image.fromarray(np.roll(np.array(R.grow(raw, 12)), (6, 4), (0, 1)), 'L').filter(ImageFilter.GaussianBlur(3))
    for mask, col in [(sh, (60, 0, 0, 150)), (R.grow(raw, R.GROW_YEL), R.YEL), (R.grow(raw, R.GROW_DD), R.RED_DD), (R.grow(raw, R.GROW_D), R.RED_D), (raw, R.WHITE)]:
        S.alpha_composite(Image.composite(R.solid(col, size), Image.new('RGBA', size, 0), mask))
    # 只裁左右（高度固定，並排時上下對齊）
    bb = S.getbbox()
    S = S.crop((max(0, bb[0] - 4), PAD - R.GROW_YEL - 6, min(W, bb[2] + 4), PAD + BOX_H + R.GROW_YEL + 12))
    S = S.resize((max(1, S.size[0] // 2), max(1, S.size[1] // 2)), Image.LANCZOS)   # 一半解析度就夠按鈕用
    path = os.path.join(R.OUTDIR, name)
    S.save(path, 'WEBP', quality=90, method=6)
    print(txt, S.size, path)

if __name__ == '__main__':
    piece('第', 'dayo_di.webp')
    piece('天開店', 'dayo_tkd.webp')
    for d in '0123456789':
        piece(d, 'dayo_%s.webp' % d, digit=True)
