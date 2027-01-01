from pathlib import Path
import sys
sys.path.insert(0,'/workspace/qa-ui/v728')
from build_v728 import R,sync

p=R/'tools/play-src/p1.js'
t=p.read_text()
marker="      L.seatY = L.floorY;\n      L.kTop = L.stallBot;"
assert marker in t
insert=r"""      // v7.0.28：整張桌子先往下降 3px，讓小孩的臉完全露在桌面後緣上方；桌子不壓扁。
      // 原桌面太淺，無法讓原尺寸的菜和飲料完整放在桌面上，因此再把桌面往前（向下）加深。
      if (this.mode === 'day' && L.tableTopY != null) {
        const DROP = 3;
        for (const k of ['tableTopY', 'tableLipY', 'tableY', 'tableBottomY']) if (L[k] != null) L[k] += DROP;
        L.tableDrop = (L.tableDrop || 0) + DROP;
        const ratios = { tbl1: [0.144, 0.332], tbl1_v725_deep: [0.1365, 0.3564], tbl2: [0.003, 0.282], tbl3: [0.003, 0.27], tbl4: [0.0, 0.345], tbl4_v725_metal: [0.0, 0.27] }[tl.tex] || [0.0, 0.3];
        const oldDepth = L.tableLipY - L.tableTopY;
        const extra = Math.max(0, Math.ceil(68 - oldDepth));
        L.tableDeep = { tex: tl.tex, top: ratios[0], lip: ratios[1], oldH: L.tableH, extra };
        L.tableLipY += extra;
        L.tableBottomY += extra;
        L.tableY += extra;
        L.tableH += extra;
        L.tableDrop += extra;
      }
"""
t=t.replace(marker,insert+marker,1)

marker2="      // 桌子（不含椅子；椅子在坐姿立繪裡）\n      const tl = D.TABLES[cfg.tableLv || 0];\n      this.tables = L.tableXs.map((x, i) => {\n        const img = this.add.image(x, L.tableBottomY != null ? L.tableBottomY : L.floorY + 8, tl.tex)"
assert marker2 in t
gen=r"""      // 桌子（不含椅子；椅子在坐姿立繪裡）
      const tl = D.TABLES[cfg.tableLv || 0];
      let tableTex = tl.tex;
      if (L.tableDeep && L.tableDeep.extra > 0) {
        const g = L.tableDeep, src = this.textures.get(g.tex).getSourceImage();
        const key = g.tex + '_v728_t' + L.tableXs.length;
        if (!this.textures.exists(key)) {
          // 只加深桌面；前緣與桌腳維持原比例，整段往下移。
          const k = src.height / g.oldH;
          const a = Math.round(g.top * src.height), b = Math.round(g.lip * src.height);
          const add = Math.round(g.extra * k);
          const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height + add;
          const ctx = cv.getContext('2d');
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          if (a > 0) ctx.drawImage(src, 0, 0, src.width, a, 0, 0, src.width, a);
          ctx.drawImage(src, 0, a, src.width, b - a, 0, a, src.width, b - a + add);
          ctx.drawImage(src, 0, b, src.width, src.height - b, 0, b + add, src.width, src.height - b);
          this.textures.addCanvas(key, cv);
        }
        tableTex = key;
      }
      this.tables = L.tableXs.map((x, i) => {
        const img = this.add.image(x, L.tableBottomY != null ? L.tableBottomY : L.floorY + 8, tableTex)"""
t=t.replace(marker2,gen,1)
p.write_text(t)
sync()
