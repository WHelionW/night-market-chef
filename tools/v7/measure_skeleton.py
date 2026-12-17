"""量測走姿圖的頭身比與骨架比例（剪影推估；與外國觀光客 tourist 比較用）。
head     = 頭頂（剪影頂端，帽子另扣 HAT 表）到下巴（頭部欄位內剪影最窄處，即脖子）
shoulder = 肩線（脖子下方、頭部欄位兩側各延伸後剪影寬度達軀幹最大寬 85%）距頭頂 ÷ 身高
leg      = 胯下（由腳底往上、兩腿仍分開的最高列）到腳底 ÷ 身高
用法：python3 measure_skeleton.py <dir> [--draw out.png] ids...
"""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

HAT = {}   # 帽子高度（像素）由 HAT_FRAC × 剪影頂端到下巴推估：戴帽者頭頂改用帽緣
def seg(r, c):
    if not r[c]:
        xs = np.nonzero(r)[0]
        if not len(xs): return 0, 0
        c = xs[np.argmin(abs(xs - c))]
    l = c
    while l > 0 and r[l - 1]: l -= 1
    rr = c
    while rr < len(r) - 1 and r[rr + 1]: rr += 1
    return l, rr

def measure(path):
    a = np.asarray(Image.open(path).convert('RGBA'))[..., 3] > 110
    a = nd.binary_opening(a, iterations=1)
    ys = np.nonzero(a.any(1))[0]; top, bot = int(ys[0]), int(ys[-1]); H = bot - top + 1
    band = a[top:top + int(H * .08)]
    hx = np.nonzero(band.any(0))[0]; hc = int((hx.min() + hx.max()) / 2)
    widths = []
    for y in range(top, top + int(H * .45)):
        l, r = seg(a[y], hc); widths.append(r - l + 1 if r >= l else 0)
    widths = np.array(widths, float)
    headw = widths[: int(H * .2)].max()
    # neck: first local minimum below the widest head row where width < 0.75*headw and next rows widen
    wi = int(np.argmax(widths[: int(H * .22)]))
    neck = None
    for y in range(wi + 5, len(widths) - 6):
        if widths[y] <= widths[y - 3:y + 4].min() and widths[y] < headw * 0.8 and widths[y + 6] > widths[y] * 1.15:
            neck = y; break
    if neck is None: neck = wi + int(np.argmin(widths[wi:int(H * .35)]))
    tmax = widths[neck:].max()
    sh = neck + int(np.nonzero(widths[neck:] >= tmax * .85)[0][0])
    crotch = None
    for y in range(bot - 12, top + int(H * .4), -1):
        row = a[y, max(0, hc - 70):hc + 70]
        lab, n = nd.label(row)
        sizes = nd.sum(row, lab, range(1, n + 1)) if n else []
        big = sum(1 for s in sizes if s >= 10)
        if big >= 2: crotch = y
        elif crotch is not None and crotch - y > 3: break
    if crotch is None: crotch = bot
    return dict(H=H, head=int(neck), ratio=round(H / max(1, neck), 2), shoulder=round(sh / H, 3),
                shoulderw=round(tmax / H, 3), leg=round((bot - crotch) / H, 3), top=top, bot=bot, crotch=int(crotch), hc=hc)

if __name__ == '__main__':
    args = sys.argv[1:]; d = args.pop(0); draw = None
    if args and args[0] == '--draw': args.pop(0); draw = args.pop(0)
    out = {}; tiles = []
    for c in args:
        p = os.path.join(d, 'c_%s_walk.webp' % c)
        if not os.path.exists(p): p = os.path.join(d, '%s.webp' % c)
        if not os.path.exists(p): continue
        m = measure(p); out[c] = m
        if draw:
            im = Image.open(p).convert('RGBA'); bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im)
            g = ImageDraw.Draw(bg); t = m['top']
            for yy, col in [(t, (0, 0, 255)), (t + m['head'], (255, 0, 0)), (t + int(m['shoulder'] * m['H']), (0, 160, 0)), (m['crotch'], (255, 0, 255)), (m['bot'], (0, 0, 0))]:
                g.line([(0, yy), (300, yy)], fill=col, width=2)
            g.text((4, 4), '%s %.2f' % (c, m['ratio']), fill=(0, 0, 0))
            tiles.append(bg.crop((20, 60, 280, 480)).convert('RGB'))
    if draw and tiles:
        n = len(tiles); cols = 10; rows = (n + cols - 1) // cols
        sh = Image.new('RGB', (260 * cols, 420 * rows), (255, 255, 255))
        for i, t in enumerate(tiles): sh.paste(t, ((i % cols) * 260, (i // cols) * 420))
        sh.save(draw)
    print(json.dumps(out))
