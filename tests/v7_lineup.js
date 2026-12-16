// v7.0 客人身形對照：390×664 畫面把所有客人（含新客人）和幫手排成一排排，
// 檢查每位的可見身高 ÷ 身高倍率都在成人中位數 ±3% 內，並印出每個人在畫面上的頭部高度，存一張對照截圖。
// 用法：URL=http://localhost:8771/index.html OUT=/workspace/night-market-chef-shots/v7/ node tests/v7_lineup.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8080/index.html';
const OUT = process.env.OUT || '/tmp/';
const TOL = 0.03;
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
    ['helper', 'h_waiter', 'h_cashier'].forEach((k) => need.push(k));
    if (NMPlay.ensure) await NMPlay.ensure(need);
    NMGame.startDay(true);
    await new Promise((res) => setTimeout(res, 600));
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    const W = s.scale.width, H = s.scale.height;
    s.add.rectangle(W / 2, H / 2, W, H, 0xf3e3c3).setDepth(399);
    const list = NM.ALL_CHARS.slice();
    const all = list.concat(['helper', 'h_waiter']);
    const perRow = 6, rows = Math.ceil(all.length / perRow);
    const top = 34, rowH = (H - top - 6) / rows;
    const k = Math.min(1, (rowH - 16) / (s.L.seatH * 1.06));
    const gap = W / perRow;
    s.add.text(W / 2, 6, '客人身形對照（新客人：小學生、里長伯、健身教練、竹科工程師）', { fontSize: '12px', color: '#5a2d0c' }).setOrigin(0.5, 0).setDepth(402);
    const out = [];
    const bodyRows = (spr) => {
      const img = spr.texture.getSourceImage();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const rowW = new Array(c.height).fill(0), skinW = new Array(c.height).fill(0);
      for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) {
        const o = (y * c.width + i) * 4;
        if (d[o + 3] >= 16) rowW[y]++;
        const R = d[o], G = d[o + 1], B = d[o + 2];
        if (d[o + 3] >= 128 && R > 200 && G > 140 && G < 215 && B > 90 && B < 190 && R - B > 40) skinW[y]++;
      }
      const mx = Math.max(0, ...rowW), minw = Math.max(12, Math.round(mx * 0.18));
      let y0 = c.height, y1 = 0;
      for (let y = 0; y < c.height; y++) if (rowW[y] >= minw) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const bh = y1 >= y0 ? y1 - y0 + 1 : c.height;
      const lo = y0 + Math.round(0.08 * bh), hi = y0 + Math.round(0.42 * bh);
      let neck = lo;
      for (let y = lo; y < hi; y++) if (rowW[y] < rowW[neck]) neck = y;
      // 臉（膚色）範圍：頭頂到下巴
      let f0 = -1, f1 = -1;
      for (let y = y0; y < y0 + Math.round(0.5 * bh); y++) if (skinW[y] > 3) { if (f0 < 0) f0 = y; f1 = y; }
      return { bh, th: c.height, head: neck - y0, headW: Math.max(...rowW.slice(y0, neck)), face: f1 >= f0 ? f1 - f0 + 1 : 0 };
    };
    const NEW = ['kid', 'lizhang', 'coach', 'engineer'];
    const HNAME = { helper: '清潔阿姨', h_waiter: '外場幫手' };
    all.forEach((c, i) => {
      const col = i % perRow, row = Math.floor(i / perRow);
      const x = gap * (col + 0.5), y = top + rowH * (row + 1) - 14;
      let spr;
      if (HNAME[c]) { spr = s.fitChar(s.add.image(x, y, c), c); }
      else { spr = s.mkPerson(c, x); spr.y = y; }
      spr.setDepth(400 + row);
      const gameScale = spr.scaleX;
      spr.setScale(gameScale * k);
      const m = bodyRows(spr);
      const px = gameScale;   // 遊戲中每 1 貼圖像素對應的顯示像素
      const vis = px * m.bh;
      const hf = HNAME[c] ? ((NM.HELPER_HF && NM.HELPER_HF[c]) || 1) : NM.charHF(c);
      const name = HNAME[c] || NM.CHAR_INFO[c].name;
      s.add.text(x, y + 1, name, { fontSize: '10px', color: NEW.includes(c) ? '#b3261e' : '#3b2a1a', fontStyle: NEW.includes(c) ? 'bold' : 'normal' }).setOrigin(0.5, 0).setDepth(403);
      out.push({ id: c, vis: Math.round(vis), hf, norm: Math.round(vis / hf), head: +(px * m.head).toFixed(1), headW: +(px * m.headW).toFixed(1), face: +(px * m.face).toFixed(1), missing: spr.texture.key === '__MISSING' });
    });
    return { out, seatH: s.L.seatH, k: +k.toFixed(3) };
  });
  fs.mkdirSync(OUT, { recursive: true });
  await p.screenshot({ path: OUT + (process.env.SHOT || 'customer_lineup_390x664.png') });
  const v = r.out.map((x) => x.norm).sort((a, b) => a - b), mid = v[Math.floor(v.length / 2)];
  const fails = [];
  r.out.forEach((x) => { const dev = Math.abs(x.norm - mid) / mid; if (x.missing) fails.push(x.id + ' __MISSING'); if (dev > TOL) fails.push(x.id + ' norm=' + x.norm + ' mid=' + mid); });
  if (errs.length) fails.push('pageErrors ' + errs.join(' | '));
  console.log('seatH', r.seatH, 'k', r.k, 'mid', mid);
  r.out.forEach((x) => console.log(x.id.padEnd(12), 'hf', x.hf, 'vis', x.vis, 'head(top-neck)', x.head, 'headW', x.headW, 'face', x.face));
  await b.close();
  if (fails.length) { console.log('FAIL', fails); process.exit(1); }
  console.log('PASS v7_lineup', r.out.length, 'figures');
})().catch((e) => { console.error(e); process.exit(1); });
