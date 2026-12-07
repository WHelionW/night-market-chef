#!/usr/bin/env python3
"""Rebuild www/assets/fonts/nmbrush.woff from Yuji Boku (OFL) + the existing
composed glyphs 鑊/囉/啤/烊 (not in the original font).

Usage:
  YUJI_TTF=/path/to/YujiBoku-Regular.ttf python3 tools/subset_nmbrush.py

Downloads Yuji Boku from Google Fonts if YUJI_TTF is unset.
Do not add 值/房/練 (v5.3.4: Japanese forms). 桌/丟/趕 are missing from
Yuji Boku, so they are composed from 卓+木 / 去+丶 / 走+旱.
"""
from __future__ import annotations

import os
import pathlib
import re
import sys
import urllib.request

from fontTools.misc.transform import Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'www/assets/fonts/nmbrush.woff'
OLD = ROOT / 'www/assets/fonts/nmbrush.woff'
YUJI_URL = 'https://raw.githubusercontent.com/google/fonts/main/ofl/yujiboku/YujiBoku-Regular.ttf'
# v5.3.4: these Japanese-looking forms stay out of the subset (系統字)
SKIP = set('值房練')
COMPOSED = set('鑊囉啤烊')  # outlines live in the current nmbrush, not in Yuji Boku


def collect_needed() -> str:
    texts = []
    data = (ROOT / 'www/js/data.js').read_text(encoding='utf8')
    ev = re.search(r'NM\.EVENTS = \[([\s\S]*?)\];', data)
    if ev:
        texts += re.findall(r"'([^']*)'", ev.group(1))
    for p in (ROOT / 'tools/play-src').glob('p*.js'):
        t = p.read_text(encoding='utf8')
        texts += re.findall(r"banner\(`([^`]+)`", t)
        texts += re.findall(r"banner\('([^']+)'", t)
        texts += re.findall(r"TB\([^;]*?['\"]([^'\"]{1,40})['\"]", t)
    texts += [
        '第 1 天　開店囉！', '第 134 天　開店囉！', '第 9999 天　開店囉！',
        '開張大吉！', '今天打烊囉', '新菜教學', '鑊氣！', '教學', '練習', '練習廚房',
        '來電了！趕快開火', '停電了！爐火全熄，爐具暫停 15 秒',
        '升級商店', '店面', '任務',
        'SABCD', '0123456789%+-×x$.,:：；、，！？·　 ',
        '卓木去丶丿走旱',  # parts used to compose 桌/丟/趕
    ]
    chars = set(''.join(texts)) | set(COMPOSED)
    chars -= SKIP
    chars.discard('\n')
    chars = {c for c in chars if ord(c) < 0x1F300 and not (0xFE00 <= ord(c) <= 0xFE0F)}
    return ''.join(sorted(chars, key=ord))


def bounds_of(font, name):
    glyf, g = font['glyf'], font['glyf'][name]
    pen = BoundsPen(glyf)
    g.draw(pen, glyf)
    return pen.bounds


def set_hmtx(font, name, metric):
    font['hmtx'].metrics[name] = metric


def add_simple_from(src, dst, name):
    """Copy a glyph (decomposed) from src into dst."""
    glyf_s = src['glyf']
    pen = TTGlyphPen(glyf_s)
    glyf_s[name].draw(pen, glyf_s)
    dst['glyf'][name] = pen.glyph()
    set_hmtx(dst, name, src['hmtx'].metrics[name])
    order = dst.getGlyphOrder()
    if name not in order:
        dst.setGlyphOrder(order + [name])


def cmap_add(font, uni, name):
    for table in font['cmap'].tables:
        if table.isUnicode():
            table.cmap[uni] = name


def _place(dst, pen, gname, sx, sy, x_align, y_align, from_bottom=True):
    """Draw gname scaled by (sx,sy). x_align is the x of the bbox centre.
    y_align is the bottom of the bbox if from_bottom, else the top."""
    glyf = dst['glyf']
    b = bounds_of(dst, gname)
    cx = (b[0] + b[2]) / 2
    tx = x_align - cx * sx
    if from_bottom:
        ty = y_align - b[1] * sy
    else:
        ty = y_align - b[3] * sy
    tpen = TransformPen(pen, Transform(sx, 0, 0, sy, tx, ty))
    glyf[gname].draw(tpen, glyf)


def _commit_glyph(dst, uni, name, glyph, metric=(1000, 40)):
    dst['glyf'][name] = glyph
    set_hmtx(dst, name, metric)
    order = dst.getGlyphOrder()
    if name not in order:
        dst.setGlyphOrder(order + [name])
    cmap_add(dst, uni, name)


def compose_stack(dst, uni, name, top, bot, top_sy=0.68, bot_sy=0.42, top_sx=0.78, bot_sx=0.72, y_bot=-50, y_top=250):
    """Vertical stack: top glyph above bot glyph (桌 = 卓 over 木)."""
    if not bounds_of(dst, top) or not bounds_of(dst, bot):
        return False
    pen = TTGlyphPen(dst['glyf'])
    _place(dst, pen, bot, bot_sx, bot_sy, 500, y_bot, True)
    _place(dst, pen, top, top_sx, top_sy, 500, y_top, True)
    _commit_glyph(dst, uni, name, pen.glyph())
    return True


def compose_side(dst, uni, name, left, right,
                 left_sx=0.48, left_sy=0.94, right_sx=0.56, right_sy=0.74,
                 left_x=250, right_x=680, y_left=-70, y_right=40):
    """Left-right 形聲 (趕 ≈ 走 + 旱), non-uniform scale so it fills the em box."""
    if not bounds_of(dst, left) or not bounds_of(dst, right):
        return False
    pen = TTGlyphPen(dst['glyf'])
    _place(dst, pen, left, left_sx, left_sy, left_x, y_left, True)
    _place(dst, pen, right, right_sx, right_sy, right_x, y_right, True)
    _commit_glyph(dst, uni, name, pen.glyph())
    return True


def compose_mark(dst, uni, name, base, mark, base_s=0.86, mark_sx=0.42, mark_sy=0.42, y_base=-50, y_mark_top=860, mark_x=500):
    """Put a small mark above a base (丟 ≈ 丿 over 去)."""
    if not bounds_of(dst, base) or not bounds_of(dst, mark):
        return False
    pen = TTGlyphPen(dst['glyf'])
    _place(dst, pen, base, base_s, base_s, 500, y_base, True)
    _place(dst, pen, mark, mark_sx, mark_sy, mark_x, y_mark_top, False)
    _commit_glyph(dst, uni, name, pen.glyph(), src_metric_or_default(dst, base))
    return True


def src_metric_or_default(font, name):
    return font['hmtx'].metrics.get(name, (1000, 20))


def ensure_yuji() -> pathlib.Path:
    env = os.environ.get('YUJI_TTF')
    if env and pathlib.Path(env).is_file():
        return pathlib.Path(env)
    cached = pathlib.Path('/tmp/yuji/YujiBoku-Regular.ttf')
    if cached.is_file() and cached.stat().st_size > 100000:
        return cached
    cached.parent.mkdir(parents=True, exist_ok=True)
    print('downloading Yuji Boku …', file=sys.stderr)
    urllib.request.urlretrieve(YUJI_URL, cached)
    return cached


def main():
    needed = collect_needed()
    yuji_path = ensure_yuji()
    yuji = TTFont(yuji_path)
    yc = dict(yuji.getBestCmap())  # copy — subset() mutates the font cmap
    old = TTFont(str(OLD))
    oc = dict(old.getBestCmap())

    HOLES_COMPOSE = set('桌丟趕')  # never copy prior compose; always rebuild
    from_yuji = ''.join(c for c in needed if ord(c) in yc)
    from_old = ''.join(c for c in needed if ord(c) in oc and ord(c) not in yc and c not in HOLES_COMPOSE)
    holes = ''.join(c for c in needed if ord(c) not in yc and c not in from_old and c not in ' ')
    print('needed', len(needed), 'from_yuji', len(from_yuji), 'from_old', from_old, 'holes', holes)

    opts = Options()
    opts.flavor = 'woff'
    opts.layout_features = []          # no locl (Japanese forms)
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    opts.hinting = False
    opts.drop_tables = ['GSUB', 'GPOS', 'GDEF', 'BASE', 'JSTF', 'DSIG', 'vmtx', 'vhea']
    sub = Subsetter(opts)
    sub.populate(text=from_yuji + ' ')
    sub.subset(yuji)
    yuji.flavor = 'woff'

    # copy composed 鑊囉啤烊 (and any other old-only) from current nmbrush
    for ch in from_old:
        src_name = oc[ord(ch)]
        add_simple_from(old, yuji, src_name)
        cmap_add(yuji, ord(ch), src_name)

    full = TTFont(str(yuji_path))

    def need_parts(*chars):
        for ch in chars:
            n = yc.get(ord(ch))
            if not n:
                return False
            if n not in yuji['glyf']:
                add_simple_from(full, yuji, n)
                cmap_add(yuji, ord(ch), n)
        return True

    # 桌/丟/趕 are not in Yuji Boku (Japanese font); compose from parts
    if need_parts('卓', '木'):
        compose_stack(yuji, ord('桌'), 'uni684C', yc[ord('卓')], yc[ord('木')])
        print('composed 桌')
    if need_parts('去', '丿'):
        # 丿 is a full-body stroke; squash it into a top-left dash over 去
        compose_mark(yuji, ord('丟'), 'uni4E1F', yc[ord('去')], yc[ord('丿')],
                     base_s=0.78, mark_sx=0.42, mark_sy=0.28, y_base=-60, y_mark_top=880, mark_x=310)
        print('composed 丟')
    if need_parts('走', '旱'):
        compose_side(yuji, ord('趕'), 'uni8D95', yc[ord('走')], yc[ord('旱')])
        print('composed 趕')

    yuji['maxp'].numGlyphs = len(yuji.getGlyphOrder())
    yuji.flavor = 'woff'
    tmp = OUT.with_suffix('.woff.tmp')
    yuji.save(str(tmp))
    tmp.replace(OUT)
    final = TTFont(str(OUT))
    fc = final.getBestCmap()
    missing = ''.join(c for c in needed if ord(c) not in fc and c not in ' \u3000💡')
    print('wrote', OUT, 'bytes', OUT.stat().st_size, 'glyphs', len(fc), 'still missing', missing or '∅')
    if missing:
        sys.exit(1)


if __name__ == '__main__':
    main()
