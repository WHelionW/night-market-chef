from pathlib import Path
import json,shutil,sys
sys.path.insert(0,'/workspace/qa-ui/v728')
from build_v728 import R,sync
from PIL import Image
import numpy as np

A=R/'art-archive/2027-01-01-v728-qa'
A.mkdir(exist_ok=True)
def cpdir(src,dst):
 if dst.exists():raise RuntimeError('exists '+str(dst))
 shutil.copytree(src,dst)
cpdir(Path('/workspace/qa-ui/v728/ingame_v727'),A/'old/baseline_v727')
(A/'old/renders_v727').mkdir(parents=True)
shutil.copy2('/workspace/qa-ui/v727/fringe/report/fringe4x_feet_ledge_v726_v727.png',A/'old/renders_v727/fringe4x_feet_ledge_v726_v727.png')
shutil.copy2('/workspace/qa-ui/v728/feet_all_v727.json',A/'old/feet_all_v727.json')

pads={}
for p in sorted((R/'www/assets').glob('c_*_v727_clean.webp')):
 if '_sit_' not in p.name and '_eat_' not in p.name:continue
 a=np.array(Image.open(p).convert('RGBA'))
 bot=int(np.where((a[:,:,3]>128).any(1))[0][-1])
 pads[p.name.replace('_v727_clean.webp','')]=int(a.shape[0]-1-bot)

p=R/'tools/play-src/p5.js';t=p.read_text()
s=t.index('    // v7.0.23：坐姿／吃姿圖底部');e=t.index('    keepSeatInside(m, pose)')
rows=[f"{k}: {v}" for k,v in pads.items()]
lines=', '.join(rows)
new='''    // v7.0.28：逐張圖記錄鞋底到畫布底部的距離（鞋底＝最低的不透明像素，alpha > 128）。
    // 人物大小不變，只調整每張貼圖的腳底偏移。
    footPad(key) {
      this._footPad = this._footPad || {};
      const measured = { '''+lines+''' };
      if (measured[key] !== undefined) return measured[key];
      if (this._footPad[key] !== undefined) return this._footPad[key];
      let pad = 0;
      try {
        const src = this.textures.get(key).getSourceImage();
        const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let bot = -1;
        for (let y = c.height - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 128) { bot = y; break; }
        pad = bot >= 0 ? c.height - 1 - bot : 0;
        if (bot < 0) return pad;
      } catch (e) { return 0; }
      this._footPad[key] = pad;
      return pad;
    }
    alignSeatFeet(m) {
      if (!m || !m.texture || !/_sit$|_eat$/.test(m.texture.key) || m.seatRank === undefined) return;
      // v7.0.28：可見鞋底的下緣對齊咖啡色橫條上緣（stallBot - counterH）
      const ledgeTop = this.L.stallBot - this.L.counterH;
      m.y = ledgeTop + this.footPad(m.texture.key) * m.scaleY;
    }
'''
p.write_text(t[:s]+new+t[e:])

t=p.read_text()
old="this.tweens.add({ targets: m, y: m.y - 4, duration: 200, yoyo: true, repeat: Math.round(dur / 400), delay: i * 80 });"
assert old in t
t=t.replace(old, '/* v7.0.28：吃東西時腳底維持在咖啡色橫條上緣，不再往上跳動 */ this.alignSeatFeet(m);')
p.write_text(t)

p=R/'tools/play-src/p9.js';t=p.read_text()
old="this.tweens.add({ targets: m, y: m.y - 10, duration: 160, yoyo: true, repeat: 1, delay: i * 60 })"
assert old in t
t=t.replace(old, "(m.seatRank !== undefined && (m.texture.key.endsWith('_sit') || m.texture.key.endsWith('_eat')) ? this.alignSeatFeet(m) : this.tweens.add({ targets: m, y: m.y - 10, duration: 160, yoyo: true, repeat: 1, delay: i * 60 }))")
p.write_text(t)

p=R/'tools/play-src/p1.js';t=p.read_text()
old="      cg.fillStyle(0x000000, 0.3); cg.fillRect(0, cy0 - 4, W, 4);"
assert old in t
t=t.replace(old,"""      // v7.0.28：橫條上方的陰影畫在客人後面，不再把鞋底壓暗，讓鞋底看起來貼著咖啡色橫條。
      const ledgeShadow = this.add.graphics().setDepth(19.5);
      ledgeShadow.fillStyle(0x000000, 0.3); ledgeShadow.fillRect(0, cy0 - 4, W, 4);""")
p.write_text(t)

for name in ['package.json','www/index.html','www/sw.js','www/js/data.js','www/css/style.css','android/app/build.gradle','ios/App/App.xcodeproj/project.pbxproj','tests/vessel_e2e.js','tests/v6cold_labels.js']:
 q=R/name;t=q.read_text();o=t
 t=t.replace('7.0.27','7.0.28').replace('nmchef-v7-0-27','nmchef-v7-0-28').replace('?v=727','?v=728')
 if name in ['www/sw.js','www/js/data.js','tests/vessel_e2e.js','tests/v6cold_labels.js']:
   t=t.replace("'727'","'728'")
 t=t.replace('ASSET_V not 727','ASSET_V not 728')
 assert t!=o,name
 q.write_text(t)
sync()
