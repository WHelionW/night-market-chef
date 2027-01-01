// v7.0.5 介面調整驗收（擁有者 12/17）：
//  1 常客頭上／點單卡不再寫「常客 OOO」  2+5 坐姿大小一致、板凳對齊座位  3 結算頁數字放大、「本日收入」在金幣前、「第 N 天開店」十六島字圖
//  4 客人留言：不同客人的頭像、台詞不重複  7 調味料拖曳大小一致（麻油不再特別大）
// 用法：URL=http://localhost:8080/index.html node tests/ui_polish.js
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://localhost:8080/index.html';
const fails = [], ok = (c, m) => { if (!c) fails.push(m); console.log((c ? '✓ ' : '✗ ') + m); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const page = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(String(e.message)));
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
    return p;
  };
  const start = async (p, day) => {
    await p.evaluate((day) => { const S = NMGame.S; S.day = day; S.xp = 4000; S.coins = 9000; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); }, day);
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  };
  // ---- 1 常客標籤 ----
  let p = await page();
  await start(p, 6);
  await p.evaluate(async () => {
    const s = NMPlay.scene();
    s.queue.forEach((q) => q.members.forEach((m) => m.destroy())); s.queue = [];
    if (NMPlay.ensure) await NMPlay.ensure(['c_worker_walk', 'c_worker_sit', 'c_worker_eat']);
    const reg = Object.assign({}, NM.REGULARS[0], { aff: 0 });
    const pt = s.makeParty(); pt.reg = reg; pt.chars = [reg.char]; pt.size = 1; pt.order = pt.order.slice(0, 1); pt.got = [false];
    s.spawnParty(pt); window.__regParty = pt;
  });
  await p.waitForFunction(() => window.__regParty.state === 'wait', null, { timeout: 30000 });
  const lab = await p.evaluate(() => {
    const s = NMPlay.scene(), pt = window.__regParty, name = pt.reg.name;
    const texts = s.children.list.filter((o) => o.type === 'Text' && o.visible).map((o) => o.text);
    const tk = pt.ticket ? pt.ticket.list.filter((o) => o.type === 'Text').map((o) => o.text) : [];
    return { name, overhead: texts.filter((t) => /常客/.test(t) && t.includes(name)), tk, regTag: !!pt.regTag };
  });
  ok(lab.overhead.length === 0 && !lab.regTag, '1 常客頭上沒有「常客 ' + lab.name + '」標籤');
  ok(lab.tk.length > 0 && !lab.tk.some((t) => t.includes(lab.name)), '1 點單卡沒有常客名字（' + lab.tk.slice(0, 2).join(' ') + '）');
  // ---- 2+5 坐姿 ----
  const seat = await p.evaluate(async () => {
    const s = NMPlay.scene();
    const chars = Object.keys(NM.CHAR_FIG);
    if (NMPlay.ensure) await NMPlay.ensure(chars.flatMap((c) => ['walk', 'sit', 'eat'].map((q) => 'c_' + c + '_' + q)));
    const t = s.tables[1], x0 = t.x, out = [];
    for (const c of chars) {
      for (const pose of ['sit', 'eat']) {
        const m = s.mkPerson(c, x0); s.setPose(m, pose); m.y = s.L.floorY;
        const img = m.texture.getSourceImage(), cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
        const g = cv.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, cv.width, cv.height).data; const xs = [];
        for (let y = 430; y < 472; y++) for (let i = 0; i < cv.width; i++) { const o = (y * cv.width + i) * 4; if (d[o + 3] > 128 && d[o] > 150 && d[o] - d[o + 1] > 70 && d[o] - d[o + 2] > 70) xs.push(i); }
        // v7.0.27：清除紅凳邊緣的淺色殘邊後，極端紅點會改變；坐下位置仍沿用已核准的 v7.0.26。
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
          : NaN;
        const stoolX = m.x + (sx - m.originX * img.width) * m.scaleX;
        const f = NM.CHAR_FIG[c], k = NM.CHAR_HT[c] || 1;
        out.push({ c, pose, tex: m.texture.key, dx: stoolX - x0, rel: (f[1] * m.scaleY) / (s.L.seatH * NM.FIG_BASE.sit * k), seatedH: (f[1] * m.scaleY) / s.L.seatH, k });
        m.destroy();
      }
    }
    return out;
  });
  const miss = seat.filter((r) => !r.tex.startsWith('c_'));
  ok(!miss.length, '2 所有客人坐姿圖都載入（' + seat.length / 2 + ' 種）');
  const off = seat.filter((r) => !Number.isFinite(r.dx) || Math.abs(r.dx) > 4);
  ok(!off.length, '2 板凳中心對齊座位 ±4px' + (off.length ? '：' + off.map((r) => r.c + '/' + r.pose + ' ' + r.dx.toFixed(1)).join(', ') : ''));
  const bad = seat.filter((r) => Math.abs(r.rel - 1) > 0.065);
  ok(!bad.length, '5 坐姿高度＝目標 ±6.5%（不含帽子，依性別／年齡係數）' + (bad.length ? '：' + bad.map((r) => r.c + ' ' + r.rel.toFixed(3)).join(', ') : ''));
  const adults = seat.filter((r) => r.k === 1 && r.pose === 'sit').map((r) => r.seatedH);
  ok(Math.max(...adults) / Math.min(...adults) < 1.14, '5 成人坐姿高度差 < 14%（' + Math.min(...adults).toFixed(3) + '～' + Math.max(...adults).toFixed(3) + ' seatH）');
  await p.context().close();
  // ---- 7 調味料拖曳 ----
  p = await page();
  await start(p, 8);
  await p.waitForTimeout(1000);
  const ks = await p.evaluate(() => { const s = NMPlay.scene(); return s.bins.filter((q) => q.view === (s.view || 'wok') && (NM.SEASON[q.k] || q.k === 'oil') && !q.c._pageOff).map((q) => q.k); });
  const sizes = [];
  for (const k of ks) {
    const bin = await p.evaluate((k) => { const s = NMPlay.scene(); const r = NMPlay.game.canvas.getBoundingClientRect(), sc = r.width / 720; const q = s.bins.find((x) => x.k === k && x.view === (s.view || 'wok')); return { x: r.left + q.x * sc, y: r.top + q.y * sc }; }, k);
    await p.mouse.move(bin.x, bin.y); await p.mouse.down();
    for (let i = 1; i <= 6; i++) { await p.mouse.move(bin.x - i * 18, bin.y - i * 12); await p.waitForTimeout(16); }
    await p.waitForTimeout(250);
    const g = await p.evaluate(() => { const d = NMPlay.scene().drag; if (!d || !d.ghost) return null; const im = d.ghost.list[0]; return Math.max(im.displayWidth, im.displayHeight) * d.ghost.scaleX; });
    await p.mouse.up(); await p.waitForTimeout(150); await p.evaluate(() => { const s = NMPlay.scene(); if (s.drag) s.cancelDrag(); });
    sizes.push([k, g]);
  }
  const vals = sizes.map((x) => x[1]).filter(Boolean);
  ok(sizes.length >= 4 && vals.length === sizes.length, '7 調味料都拿得起來（' + sizes.map((x) => x[0]).join('、') + '）');
  // v7.0.8：細長瓶（麻油、沙拉油）拖曳時刻意縮小到高度上限 SEASON_DRAG_BOTTLE_H，只檢查其他調味料最長邊一致，且瓶子不高於上限
  const bottle = (k) => k === 'oil' || k === 'sesame';
  const others = sizes.filter((x) => !bottle(x[0])).map((x) => x[1]).filter(Boolean);
  const bottles = sizes.filter((x) => bottle(x[0])).map((x) => x[1]).filter(Boolean);
  ok(!bottles.length || bottles.every((v) => v <= Math.max(...others) * 1.08), '7 拖曳中的細長瓶不高於其他調味料（' + sizes.filter((x) => bottle(x[0])).map((x) => x[0] + ' ' + Math.round(x[1] || 0)).join('、') + '）');
  ok(others.length && Math.max(...others) / Math.min(...others) < 1.08, '7 拖曳中的調味料最長邊一致（' + sizes.filter((x) => !bottle(x[0])).map((x) => x[0] + ' ' + Math.round(x[1] || 0)).join('、') + '）');
  // ---- 3+4 結算頁 ----
  await p.evaluate(() => {
    const s = NMPlay.scene();
    Object.assign(s.st, { earned: 1770, served: 14, ordered: 14, tipIn: 350, perfect: 11, wokhei: 4, maxCombo: 4, beer: 4 });
    s.st.dishStats = { chive_chili: { n: 3, perfect: 3 }, veg: { n: 4, perfect: 4 } };
    s.st.mist = { cabbage: { meh: 1 } };
    s.st.guests = [
      { c: 'taike', reg: 'axiong', angry: false, wait: 6, patR: 0.9, srv: [{ k: 'chive_chili', q: '完美', wok: true }, { k: 'beer', beer: true }], wrong: false, order: ['chive_chili', 'beer'] },
      { c: 'jptour', reg: null, angry: false, wait: 8, patR: 0.85, srv: [{ k: 'veg', q: '完美', wok: true }], wrong: false, order: ['veg'] },
      { c: 'worker', reg: null, angry: false, wait: 7, patR: 0.5, srv: [{ k: 'cabbage', q: '普通' }], wrong: false, order: ['cabbage'] },
      { c: 'taike', reg: null, angry: false, wait: 7, patR: 0.8, srv: [], wrong: false, order: [] },
    ];
    s.closeDay('打烊囉');
  });
  await p.waitForSelector('#scr-result.active .panel.result', { timeout: 20000 });
  await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const btn = document.querySelector('#scr-result [data-act=next]'), br = btn.getBoundingClientRect();
    const imgs = [...btn.querySelectorAll('.dayo img')]; const rs = imgs.map((i) => i.getBoundingClientRect());
    const l = Math.min(...rs.map((x) => x.left)), rr = Math.max(...rs.map((x) => x.right)), t = Math.min(...rs.map((x) => x.top)), bb = Math.max(...rs.map((x) => x.bottom));
    const money = [...document.querySelector('.result .big-money').children].map((e) => e.tagName + (e.className ? '.' + e.className : ''));
    const cm = [...document.querySelectorAll('#scr-result .cmt')].map((e) => ({ t: e.textContent.trim(), f: e.querySelector('img').getAttribute('src').split('?')[0] }));
    return { aria: btn.getAttribute('aria-label'), day: NMGame.S.day, n: imgs.length, loaded: imgs.every((i) => i.complete && i.naturalWidth > 0), dx: (l + rr) / 2 - (br.left + br.right) / 2, dy: (t + bb) / 2 - (br.top + br.bottom) / 2, inside: l >= br.left && rr <= br.right && t >= br.top && bb <= br.bottom,
      money, score: parseFloat(getComputedStyle(document.querySelector('.score-line .num')).fontSize), num: parseFloat(getComputedStyle(document.querySelector('.big-money .num')).fontSize), cm };
  });
  ok(r.aria === '第' + r.day + '天開店' && r.n === String(r.day).length + 2 && r.loaded, '3 主按鈕「' + r.aria + '」十六島字圖 ' + r.n + ' 張都載入');
  ok(Math.abs(r.dx) <= 1.5 && Math.abs(r.dy) <= 1.5 && r.inside, '3 按鈕字置中（dx ' + r.dx.toFixed(1) + '，dy ' + r.dy.toFixed(1) + '）');
  ok(r.money[0] === 'SMALL' && r.money[1] === 'IMG.ic' && r.money[2] === 'B.num', '3 「本日收入」在金幣前（' + r.money.join(' ') + '）');
  ok(r.score >= 40 && r.num >= 40, '3 評分與收入數字放大（' + r.score + 'px／' + r.num + 'px）');
  ok(r.cm.length >= 2 && new Set(r.cm.map((x) => x.f)).size === r.cm.length && new Set(r.cm.map((x) => x.t)).size === r.cm.length, '4 客人留言 ' + r.cm.length + ' 句：頭像、台詞都不重複（' + r.cm.map((x) => x.f.replace('assets/', '')).join('、') + '）');
  // 句庫：同一天 30 次抽樣不出現重複句，且至少 8 種不同的句子
  const pool = await p.evaluate(() => { const all = new Set(); let dup = 0; const st = { dishStats: { veg: { n: 2, perfect: 2 } }, mist: { clam: { burnt: 1 } }, wokhei: 4, beer: 4, lost: 1, guests: [{ c: 'uncle', srv: [{ k: 'veg', q: '完美', wok: true }], order: ['veg'], patR: 0.9, wait: 5 }, { c: 'kid', srv: [], order: ['clam'], patR: 0.3, wait: 70 }, { c: 'rtaxi', srv: [{ k: 'beer', beer: true }], order: ['beer'], patR: 0.8, wait: 9 }, { c: 'coach', angry: true, srv: [], order: ['clam'], patR: 0, wait: 80 }] };
    for (let i = 0; i < 30; i++) { const r = NM.comments(st, { wait: 0.6, calm: 0.8, clean: 1 }, { avgWait: 40 }); if (new Set(r.map((x) => x.t)).size !== r.length || new Set(r.map((x) => x.c)).size !== r.length) dup++; r.forEach((x) => all.add(x.t)); }
    return { dup, n: all.size }; });
  ok(pool.dup === 0 && pool.n >= 8, '4 句庫多樣（30 次抽樣 ' + pool.n + ' 種句子、重複 ' + pool.dup + ' 次）');
  ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  if (fails.length) { console.log('FAIL ui_polish', fails.length); process.exit(1); }
  console.log('PASS ui_polish');
})().catch((e) => { console.error(e); process.exit(1); });
