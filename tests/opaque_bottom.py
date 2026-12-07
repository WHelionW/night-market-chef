#!/usr/bin/env python3
"""Find the lowest opaque-art row in named regions of a screenshot PNG.
Regions JSON: {regions:[{name,x,y,w,h}, ...], bg?:[r,g,b]}. Prints JSON.
Art is chromatic glass/bottle, not the work-area floor or the slot shadow."""
import json, sys
from PIL import Image

def dist(a, b):
    return abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2])

def is_art(p, bg):
    if dist(p, bg) < 48:
        return False
    lum_p = (p[0] + p[1] + p[2]) / 3
    lum_bg = (bg[0] + bg[1] + bg[2]) / 3
    chroma = max(p) - min(p)
    # ellipse shadow is a darker, gray overlay of the floor
    if lum_p < lum_bg - 8 and chroma < 28:
        return False
    return True

def main():
    png, spec = sys.argv[1], json.loads(sys.argv[2])
    im = Image.open(png).convert('RGB')
    w, h = im.size
    px = im.load()
    bg = spec.get('bg')
    if not bg:
        r0 = spec['regions'][0]
        sx = max(2, r0['x'] - 18); sy = r0['y'] + r0['h'] // 2
        acc = [0, 0, 0]; n = 0
        for yy in range(max(0, sy - 6), min(h, sy + 6)):
            for xx in range(max(0, sx - 4), min(w, sx + 4)):
                p = px[xx, yy]; acc[0] += p[0]; acc[1] += p[1]; acc[2] += p[2]; n += 1
        bg = [acc[0] // max(1, n), acc[1] // max(1, n), acc[2] // max(1, n)]
    out = {'bg': bg, 'items': []}
    for r in spec['regions']:
        x0, y0 = max(0, r['x']), max(0, r['y'])
        x1, y1 = min(w, r['x'] + r['w']), min(h, r['y'] + r['h'])
        bot = None
        for y in range(y1 - 1, y0 - 1, -1):
            hits = 0
            for x in range(x0, x1):
                if is_art(px[x, y], bg):
                    hits += 1
                    if hits >= 4:
                        bot = y; break
            if bot is not None:
                break
        out['items'].append({'name': r['name'], 'bottom': bot, 'box': [x0, y0, x1, y1]})
    bots = [i['bottom'] for i in out['items'] if i['bottom'] is not None]
    out['spread'] = (max(bots) - min(bots)) if bots else None
    print(json.dumps(out))

if __name__ == '__main__':
    main()
