#!/usr/bin/env python3
"""椒鹽中卷 v634: painted redraw (abundant golden rings pile), same magenta-key pipeline
as the other redraws (process_redraw.process), magenta fringe despilled.
Usage: python3 tools/redraw_pepsalt_squid.py /path/to/pepsalt_squid_gen.jpg
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
import process_redraw as pr

ROOT = Path(__file__).resolve().parents[1] / 'www' / 'assets'


def despill(a):
    r, g, b, al = a[:, :, 0], a[:, :, 1], a[:, :, 2], a[:, :, 3]
    purple = ((r + b) / 2 - g > 30) & (b > g + 18) & (b > 60)
    # any magenta/purple leftover (edge or enclosed gaps between rings) is background
    purple = ndimage.binary_dilation(purple, iterations=1) & ((r + b) / 2 - g > 18) & (b > g + 8)
    # dark crimson/purple shadow fringe the generator paints under the pile
    dark = (r < 170) & (g < 60) & (b > g + 22) & (b > 30)
    purple |= ndimage.binary_dilation(dark, iterations=1) & (b > g + 10) & (g < 70)
    edge = ndimage.distance_transform_edt(al > 12) < 10
    a[:, :, 3] = np.where(purple, 0, al)
    tint = np.clip((b - g) / 80.0, 0, 1) * edge
    a[:, :, 2] = b - (b - g) * tint
    dist = ndimage.distance_transform_edt(a[:, :, 3] > 12)
    a[:, :, 3] *= np.clip(dist / 2.0, 0, 1)
    return a


def main(src):
    a = despill(pr.process(src, False, False))
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
    im = im.resize((300, round(300 * im.height / im.width)), Image.LANCZOS)
    out = ROOT / 'dish_f_squid_pepsalt.webp'
    im.save(out, 'WEBP', quality=90, method=6)
    print('wrote', out, im.size)


if __name__ == '__main__':
    main(sys.argv[1])
