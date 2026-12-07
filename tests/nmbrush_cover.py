#!/usr/bin/env python3
"""Fail if NMBrush is missing any glyph used in Phaser banners / remaining brush UI."""
from __future__ import annotations

import pathlib
import re
import sys

from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
FONT = ROOT / 'www/assets/fonts/nmbrush.woff'
# v5.3.4: Japanese-looking forms stay out of the subset on purpose
SKIP = set('值房練')
# emoji / VS16 never belong in this Latin+CJK subset
SKIP_RANGES = [(0xFE00, 0xFE0F), (0x1F300, 0x1FAFF)]


def skip_char(ch: str) -> bool:
    o = ord(ch)
    if ch in SKIP or ch in ' \n\t':
        return True
    return any(a <= o <= b for a, b in SKIP_RANGES)


def collect():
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
        '升級商店', '店面', '任務', 'SABCD',
        '0123456789%+-×',
    ]
    return texts


def main():
    font = TTFont(str(FONT))
    cmap = font.getBestCmap()
    missing = {}
    skipped = {}
    for s in collect():
        miss = ''.join(ch for ch in s if not skip_char(ch) and ord(ch) not in cmap)
        sk = ''.join(ch for ch in s if skip_char(ch) and ch not in ' \n\t')
        if miss:
            missing[s] = miss
        if sk:
            skipped[s] = sk
    print('nmbrush', FONT.stat().st_size, 'bytes', len(cmap), 'glyphs')
    if skipped:
        print('intentional skip (值/房/練 or emoji):')
        for s, sk in skipped.items():
            print(' ', repr(sk), 'in', s)
    if missing:
        print('MISSING from NMBrush:')
        for s, miss in missing.items():
            print(' ', repr(miss), 'in', s)
        sys.exit(1)
    print('all banner / remaining-brush strings covered')


if __name__ == '__main__':
    main()
