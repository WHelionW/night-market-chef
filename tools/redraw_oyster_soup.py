#!/usr/bin/env python3
"""鮮蚵湯 v632: painted redraw matching 蒜頭蛤蜊湯 (same gen + magenta-key pipeline).

Source: generated sprite on flat magenta (see process_redraw.py), keyed with the
same process(); magenta fringe despilled; resized to the clam-soup width (400px).
Usage: python3 tools/redraw_oyster_soup.py /path/to/oyster_gen.jpg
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
    purple = ((r + b) / 2 - g > 35) & (b > g + 25)
    edge = ndimage.distance_transform_edt(al > 12) < 10
    a[:, :, 3] = np.where(purple & edge, 0, al)
    # pull remaining magenta tint toward neutral amber
    tint = np.clip((b - g) / 80.0, 0, 1) * edge
    a[:, :, 2] = b - (b - g) * tint
    dist = ndimage.distance_transform_edt(a[:, :, 3] > 12)
    a[:, :, 3] *= np.clip(dist / 2.0, 0, 1)
    return a


def main(src):
    a = despill(pr.process(src, True, True))
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
    im = im.resize((400, round(400 * im.height / im.width)), Image.LANCZOS)
    out = ROOT / 'dish_st_oyster.webp'
    im.save(out, 'WEBP', quality=90, method=6)
    print('wrote', out, im.size)


if __name__ == '__main__':
    main(sys.argv[1])
