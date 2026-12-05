# v5.3.1 招牌字：用 Reggae One 既有筆畫（幾何裁切 + 合併）組出缺字：鑊 囉 烊 啤；值→値。輸出 ReggaeOne-NM.ttf（同為 OFL 1.1）
import sys, pathops
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
f = TTFont('ReggaeOne-Regular.ttf'); cmap = f.getBestCmap(); gs = f.getGlyphSet()
for _t in list(f.keys()): f[_t]
def gpath(ch, sx=1, dx=0, sy=1, dy=0):
    p = pathops.Path(); gs[cmap[ord(ch)]].draw(TransformPen(p.getPen(), (sx, 0, 0, sy, dx, dy))); return p
def rect(x0, x1):
    r = pathops.Path(); pen = r.getPen(); pen.moveTo((x0, -300)); pen.lineTo((x0, 1100)); pen.lineTo((x1, 1100)); pen.lineTo((x1, -300)); pen.closePath(); return r
def clip(ch, x0, x1, **t):
    return pathops.op(gpath(ch, **t), rect(x0, x1), pathops.PathOp.INTERSECTION)
def build(ch, parts):
    acc = parts[0]
    for p in parts[1:]: acc = pathops.op(acc, p, pathops.PathOp.UNION)
    tp = TTGlyphPen(None); acc.draw(Cu2QuPen(tp, 1.0, reverse_direction=True)); g = tp.glyph()
    gname = 'uni%04X' % ord(ch)
    order = f.getGlyphOrder()
    if gname not in order: order = order + [gname]; f.setGlyphOrder(order)
    f['glyf'].glyphOrder = order; f['glyf'][gname] = g; g.recalcBounds(f['glyf'])
    f['hmtx'].metrics[gname] = (1000, getattr(g, 'xMin', 0))
    if 'vmtx' in f: f['vmtx'].metrics[gname] = (1000, 880 - getattr(g, 'yMax', 880))
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap[ord(ch)] = gname
A = [float(x) for x in sys.argv[1:]] or [390, 360, 330, 410]
build('鑊', [clip('鋼', -100, A[0]), clip('獲', A[1], 1100)])
build('囉', [clip('唱', -100, A[2]), clip('羅', 0, 1100, sx=0.70, dx=300)])
build('啤', [clip('唱', -100, A[2]), clip('碑', A[3], 1100)])
def vclip(ch, y0, y1, **t):
    r = pathops.Path(); pen = r.getPen(); pen.moveTo((-100, y0)); pen.lineTo((1100, y0)); pen.lineTo((1100, y1)); pen.lineTo((-100, y1)); pen.closePath()
    return pathops.op(gpath(ch, **t), r, pathops.PathOp.INTERSECTION)
build('卡', [vclip('上', 380, 1100, sy=0.56, dy=400), vclip('下', -300, 270, sy=0.58, dy=-70)])
build('烊', [clip('炒', -100, 400), clip('洋', 330, 1100)])
build('魷', [clip('鮮', -100, 470), clip('就', 520, 1100)])
build('蚵', [clip('蝦', -100, 400), clip('河', 360, 1100)])
build('螃', [clip('蝦', -100, 400), clip('旁', 0, 1100, sx=0.62, dx=380)])
build('豉', [clip('頭', -100, 470), clip('枝', 450, 1100)])
for t in f['cmap'].tables:
    if not t.isUnicode(): continue
    t.cmap[ord('值')] = cmap[ord('値')]; t.cmap[ord('每')] = cmap[ord('毎')]
    for a, b in zip('黃內戶產說絕緣擊錄溫狀步', '黄内戸産説絶縁撃録温状歩'):
        if ord(b) in cmap: t.cmap[ord(a)] = cmap[ord(b)]
f['maxp'].numGlyphs = len(f.getGlyphOrder())
f.save('ReggaeOne-NM.ttf'); print('saved')
