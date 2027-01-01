import subprocess, json, re, glob, os, shutil
import numpy as np
from PIL import Image
os.chdir('/workspace/nmc-ui')
out = subprocess.check_output(['python3', 'tools/v7/measure_figs.py', '.'], text=True).strip().splitlines()[-1]
figs = json.loads(out)
print('=== CHAR_FIG ===')
for k in sorted(figs):
    v = figs[k]
    diff = abs(v[2]-v[3])
    print('%s: %s diff=%s%s' % (k, v, diff, ' CHECK' if diff>12 else ''))
parts = ['%s: [%3d, %3d, %3d, %3d, %3d]' % (k, figs[k][0], figs[k][1], figs[k][2], figs[k][3], figs[k][4]) for k in sorted(figs)]
new_line = '  NM.CHAR_FIG = {' + ', '.join(parts) + '};'
for path in ['www/js/data.js']:
    txt = open(path, encoding='utf-8').read()
    txt2, n = re.subn(r'^  NM\.CHAR_FIG = \{.*\};$', new_line, txt, count=1, flags=re.M)
    assert n==1, path
    open(path,'w',encoding='utf-8').write(txt2)
print('updated www CHAR_FIG')

bad=[]
n_checked=0
for f in sorted(glob.glob('www/assets/c_*_walk.webp')+glob.glob('www/assets/c_*_sit.webp')+glob.glob('www/assets/c_*_eat.webp')):
    n_checked += 1
    a = np.asarray(Image.open(f).convert('RGBA'))[...,3] > 20
    edge = bool(a[:2,:].any() or a[-2:,:].any() or a[:,:2].any() or a[:,-2:].any())
    if edge: bad.append(os.path.basename(f))
print('EDGE', n_checked, 'bad', bad)