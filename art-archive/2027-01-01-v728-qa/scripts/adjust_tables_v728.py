from pathlib import Path
import sys
sys.path.insert(0,'/workspace/qa-ui/v728')
from build_v728 import R,sync

def edit(name, pairs):
 p=R/name;t=p.read_text()
 for a,b in pairs:
  assert a in t,(name,a)
  t=t.replace(a,b,1)
 p.write_text(t)

edit('tools/play-src/p1.js',[
("const extra = Math.max(0, Math.ceil(68 - oldDepth));",
"""const extra = Math.max(0, Math.ceil(63 - oldDepth));
        // Lv3 桌布下垂的部分縮短，加深桌面後客人的腳仍看得到。
        const clothEnd = 0.48;
        const clothCut = tl.tex === 'tbl4_v725_metal' ? Math.max(0, Math.round((clothEnd - ratios[1]) * L.tableH - 10)) : 0;"""),
("""        L.tableDeep = { tex: tl.tex, top: ratios[0], lip: ratios[1], oldH: L.tableH, extra };
        L.tableLipY += extra;
        L.tableBottomY += extra;
        L.tableY += extra;
        L.tableH += extra;
        L.tableDrop += extra;""",
"""        L.tableDeep = { tex: tl.tex, top: ratios[0], lip: ratios[1], oldH: L.tableH, extra, clothEnd, clothCut };
        L.tableLipY += extra;
        L.tableBottomY += extra - clothCut;
        L.tableY += extra;
        L.tableH += extra - clothCut;
        L.tableDrop += extra - clothCut;"""),
("""          const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height + add;
          const ctx = cv.getContext('2d');
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          if (a > 0) ctx.drawImage(src, 0, 0, src.width, a, 0, 0, src.width, a);
          ctx.drawImage(src, 0, a, src.width, b - a, 0, a, src.width, b - a + add);
          ctx.drawImage(src, 0, b, src.width, src.height - b, 0, b + add, src.width, src.height - b);""",
"""          const cut = Math.round((g.clothCut || 0) * k);
          const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height + add - cut;
          const ctx = cv.getContext('2d');
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          if (a > 0) ctx.drawImage(src, 0, 0, src.width, a, 0, 0, src.width, a);
          ctx.drawImage(src, 0, a, src.width, b - a, 0, a, src.width, b - a + add);
          if (cut > 0) {
            const c = Math.round(g.clothEnd * src.height);
            ctx.drawImage(src, 0, b, src.width, c - b, 0, b + add, src.width, c - b - cut);
            ctx.drawImage(src, 0, c, src.width, src.height - c, 0, c + add - cut, src.width, src.height - c);
          } else ctx.drawImage(src, 0, b, src.width, src.height - b, 0, b + add, src.width, src.height - b);""")
]);

edit('tools/play-src/p5.js',[
("""          let overlap = 0;
          for (let a = 0; a < slots.length; a++) for (let b = a + 1; b < slots.length; b++) {
            const ox = Math.max(0, Math.min(cand[a] + slots[a].o.w, cand[b] + slots[b].o.w) - Math.max(cand[a], cand[b]));
            const oy = Math.max(0, Math.min(slots[a].top + slots[a].o.h, slots[b].top + slots[b].o.h) - Math.max(slots[a].top, slots[b].top));
            overlap += ox * oy;
          }""",
"""          let overlap = 0;
          const covered = slots.map(() => 0);
          for (let a = 0; a < slots.length; a++) for (let b = a + 1; b < slots.length; b++) {
            const ox = Math.max(0, Math.min(cand[a] + slots[a].o.w, cand[b] + slots[b].o.w) - Math.max(cand[a], cand[b]));
            const oy = Math.max(0, Math.min(slots[a].top + slots[a].o.h, slots[b].top + slots[b].o.h) - Math.max(slots[a].top, slots[b].top));
            overlap += ox * oy;
            // 後排在後面；同一排時右邊的畫在上面
            const behind = slots[a].row === 'front' && slots[b].row === 'back' ? b : a;
            covered[behind] += ox * oy;
          }
          if (slots.some((s, j) => covered[j] > s.o.w * s.o.h * (s.o.f.beer ? 0.28 : 0.25))) continue;""")
]);
sync()
