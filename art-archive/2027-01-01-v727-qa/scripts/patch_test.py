from pathlib import Path
p=Path('/workspace/nmc-ui/tests/ui_polish.js')
s=p.read_text()
old="        const sx = (Math.min(...xs) + Math.max(...xs)) / 2;"
assert s.count(old)==1
new=r'''        // v7.0.27：清除紅凳邊緣的淺色殘邊後，極端紅點會改變；坐下位置仍沿用已核准的 v7.0.26。
        // 以核准圖量測原本的板凳中心，並檢查目前圖的深紅板凳與核准圖重疊、沒有移位。
        if (!xs.length) throw new Error('找不到板凳 ' + c + '/' + pose);
        const ref = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('找不到 v726 參考圖 ' + c + '/' + pose)); im.src = 'assets/c_' + c + '_' + pose + '_v726_clean.webp'; });
        if (ref.width !== img.width || ref.height !== img.height) throw new Error('角色圖尺寸改變 ' + c + '/' + pose);
        const rc = document.createElement('canvas'); rc.width = ref.width; rc.height = ref.height;
        const rg = rc.getContext('2d'); rg.drawImage(ref, 0, 0); const rd = rg.getImageData(0, 0, rc.width, rc.height).data;
        const approved = [];
        let intersection = 0, union = 0, sum = 0, count = 0, rsum = 0, rcount = 0;
        const strong = (a, o) => a[o + 3] > 200 && a[o] > 140 && a[o] - a[o + 1] > 100 && a[o] - a[o + 2] > 100;
        for (let y = 430; y < 472; y++) for (let i = 0; i < cv.width; i++) {
          const o = (y * cv.width + i) * 4;
          if (rd[o + 3] > 128 && rd[o] > 150 && rd[o] - rd[o + 1] > 70 && rd[o] - rd[o + 2] > 70) approved.push(i);
          const a = strong(d, o), b = strong(rd, o);
          if (a) { sum += i; count++; }
          if (b) { rsum += i; rcount++; }
          if (a && b) intersection++;
          if (a || b) union++;
        }
        if (!approved.length || !count || !rcount) throw new Error('找不到板凳 ' + c + '/' + pose);
        const shift = sum / count - rsum / rcount;
        const overlap = union ? intersection / union : 0;
        // 目前深紅板凳若明顯偏離核准圖，記為失敗，不放寬 ±4px。
        const sx = overlap >= 0.95 && Math.abs(shift) <= 2
          ? (Math.min(...approved) + Math.max(...approved)) / 2 + shift
          : NaN;'''
s=s.replace(old,new)
old2="const off = seat.filter((r) => Math.abs(r.dx) > 4);"
assert old2 in s
s=s.replace(old2,"const off = seat.filter((r) => !Number.isFinite(r.dx) || Math.abs(r.dx) > 4);")
p.write_text(s)
