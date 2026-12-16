// v7.0.3 客人身形對照（頭基準）：390×664 畫面把所有客人和幫手排成一排排，
// 檢查同一年齡層的頭（顯示大小）一致且等於目標頭高（±6%），印出每個人的身高是幾個頭，並存對照截圖。
// 用法：URL=http://localhost:8771/index.html OUT=/workspace/night-market-chef-shots/v7/ node tests/v7_lineup.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8080/index.html';
const OUT = process.env.OUT || '/tmp/';
const TOL = 0.06;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message || e)));
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  const r = await p.evaluate(async () => {
    const need = [];
    NM.ALL_CHARS.forEach((c) => need.push('c_' + c + '_walk'));
    ['helper', 'h_waiter', 'h_cook2', 'h_cashier'].forEach((k) => need.push(k));
    if (NMPlay.ensure) await NMPlay.ensure(need);
    NMGame.startDay(true);
    await new Promise((res) => setTimeout(res, 600));
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    const W = s.scale.width, H = s.scale.height;
    s.add.rectangle(W / 2, H / 2, W, H, 0xf3e3c3).setDepth(399);
    const perRow = 6;
    // v7.0.5：依身高帶分組排列（成年男性、成年女性、長者、青少年、兒童、幫手）
    const BANDS = [
      ['成年男性', ['tourist', 'office', 'taike', 'uncle', 'coach', 'engineer', 'rfisher', 'rtaxi', 'rguard', 'rrider', 'worker', 'migrant', 'exch', 'rstudent']],
      ['成年女性', ['lady', 'rnurse', 'rcritic', 'newres', 'jptour', 'krtour', 'backpack']],
      ['長者', ['lizhang', 'grandpa', 'auntie', 'granny', 'rama']],
      ['青少年', ['student', 'rschoolgirl']],
      ['兒童', ['kid']],
      ['幫手', ['helper', 'h_waiter', 'h_cook2']],
    ];
    const known = new Set(BANDS.flatMap((b) => b[1]));
    NM.ALL_CHARS.forEach((c) => { if (!known.has(c)) BANDS[0][1].push(c); });
    const slots = [];
    BANDS.forEach(([label, ids]) => {
      while (slots.length % perRow) slots.push(null);
      slots.push({ bandStart: label });
      ids.forEach((c) => slots.push({ c }));
    });
    const rows = Math.ceil(slots.length / perRow);
    const top = 34, rowH = (H - top - 6) / rows;
    const gap = W / perRow;
    s.add.text(W / 2, 6, '客人身形對照 v7.0.5（同齡頭一樣大；以外國觀光客為骨架基準）', { fontSize: '12px', color: '#5a2d0c' }).setOrigin(0.5, 0).setDepth(402);
    const bodyH = (spr) => {
      const img = spr.texture.getSourceImage();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const rowW = new Array(c.height).fill(0);
      for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] >= 16) rowW[y]++;
      const mx = Math.max(0, ...rowW), minw = Math.max(12, Math.round(mx * 0.18));
      let y0 = c.height, y1 = 0;
      for (let y = 0; y < c.height; y++) if (rowW[y] >= minw) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { bh: y1 >= y0 ? y1 - y0 + 1 : c.height, th: c.height };
    };
    const NEW = ['kid', 'lizhang', 'coach', 'engineer'];
    const HNAME = { helper: '清潔阿姨', h_waiter: '外場幫手', h_cook2: '二廚' };
    const out = [];
    slots.forEach((sl, i) => {
      if (!sl || !sl.c) { if (sl && sl.bandStart) s.add.text(4, top + rowH * Math.floor(i / perRow) + 1, '【' + sl.bandStart + '】', { fontSize: '9px', color: '#8a4b12', fontStyle: 'bold' }).setDepth(403); if (sl && sl.band) s.add.text(6, top + rowH * Math.floor(i / perRow) + 2, '【' + sl.band + '】', { fontSize: '10px', color: '#8a4b12', fontStyle: 'bold' }).setDepth(403); return; }
      const c = sl.c;
      const col = i % perRow, row = Math.floor(i / perRow);
      const x = gap * (col + 0.5), y = top + rowH * (row + 1) - 14;
      let spr;
      if (HNAME[c]) { spr = s.fitChar(s.add.image(x, y, c), c); }
      else { spr = s.mkPerson(c, x); spr.y = y; }
      spr.setDepth(400 + row);
      const m = bodyH(spr);
      const vis = spr.displayHeight * (m.bh / m.th);
      const head = spr.scaleX * (NM.CHAR_HEAD[c] || 0);
      const grp = NM.HEAD_GROUP[c] || 'adult';
      const name = HNAME[c] || NM.CHAR_INFO[c].name;
      s.add.text(x, y + 1, name, { fontSize: '10px', color: NEW.includes(c) ? '#b3261e' : '#3b2a1a', fontStyle: NEW.includes(c) ? 'bold' : 'normal' }).setOrigin(0.5, 0).setDepth(403);
      out.push({ id: c, grp, vis: Math.round(vis), head: +head.toFixed(1), heads: +(vis / head).toFixed(2), target: +(s.L.seatH * NM.HEAD_STD[grp]).toFixed(1), missing: spr.texture.key === '__MISSING' });
    });
    return { out, seatH: s.L.seatH };
  });
  fs.mkdirSync(OUT, { recursive: true });
  await p.screenshot({ path: OUT + (process.env.SHOT || 'customer_lineup_390x664.png') });
  const fails = [];
  r.out.forEach((x) => {
    if (x.missing) fails.push(x.id + ' __MISSING');
    if (Math.abs(x.head - x.target) / x.target > TOL) fails.push(x.id + ' head=' + x.head + ' target=' + x.target);
  });
  if (errs.length) fails.push('pageErrors ' + errs.join(' | '));
  console.log('seatH', r.seatH);
  r.out.forEach((x) => console.log(x.id.padEnd(12), x.grp.padEnd(5), 'vis', String(x.vis).padStart(3), 'head', x.head, '/', x.target, 'heads', x.heads));
  await b.close();
  if (fails.length) { console.log('FAIL', fails); process.exit(1); }
  console.log('PASS v7_lineup', r.out.length, 'figures');
})().catch((e) => { console.error(e); process.exit(1); });
