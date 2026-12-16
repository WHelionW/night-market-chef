// v7.0 客人身形對照：390×664 畫面把所有客人（含新客人）和幫手排成一排排，
// 檢查每位的可見身高 ÷ NM.charHF(c) 都在成人中位數 ±3% 內，並存一張對照截圖。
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
    need.push('helper');
    if (NMPlay.ensure) await NMPlay.ensure(need);
    NMGame.startDay(true);
    await new Promise((res) => setTimeout(res, 600));
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    const W = s.scale.width, H = s.scale.height;
    s.add.rectangle(W / 2, H / 2, W, H, 0xf3e3c3).setDepth(399);
    const list = NM.ALL_CHARS.slice();
    const perRow = 6, rows = Math.ceil((list.length + 1) / perRow);
    const top = 34, rowH = (H - top - 6) / rows;
    const k = Math.min(1, (rowH - 16) / (s.L.seatH * 1.05));
    const gap = W / perRow;
    s.add.text(W / 2, 6, '客人身形對照（新客人：小學生、里長伯、健身教練、竹科工程師）', { fontSize: '12px', color: '#5a2d0c' }).setOrigin(0.5, 0).setDepth(402);
    const out = [];
    const bodyRows = (spr) => {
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
    list.concat(['helper']).forEach((c, i) => {
      const col = i % perRow, row = Math.floor(i / perRow);
      const x = gap * (col + 0.5), y = top + rowH * (row + 1) - 14;
      let spr;
      if (c === 'helper') { spr = s.fitChar(s.add.image(x, y, 'helper'), 'helper'); }
      else { spr = s.mkPerson(c, x); spr.y = y; }
      spr.setDepth(400 + row);
      const gameScale = spr.scaleX;
      spr.setScale(gameScale * k);
      const m = bodyRows(spr);
      const vis = spr.displayHeight * (m.bh / m.th) / k;   // 遊戲中實際可見身高（排除對照圖縮放 k）
      const hf = c === 'helper' ? 1 : NM.charHF(c);
      const name = c === 'helper' ? '幫手' : NM.CHAR_INFO[c].name;
      s.add.text(x, y + 1, name, { fontSize: '10px', color: NEW.includes(c) ? '#b3261e' : '#3b2a1a', fontStyle: NEW.includes(c) ? 'bold' : 'normal' }).setOrigin(0.5, 0).setDepth(403);
      out.push({ id: c, vis: Math.round(vis), hf, norm: Math.round(vis / hf), missing: spr.texture.key === '__MISSING' });
    });
    return { out, seatH: s.L.seatH, k: +k.toFixed(3) };
  });
  fs.mkdirSync(OUT, { recursive: true });
  await p.screenshot({ path: OUT + 'customer_lineup_390x664.png' });
  const v = r.out.map((x) => x.norm).sort((a, b) => a - b), mid = v[Math.floor(v.length / 2)];
  const fails = [];
  r.out.forEach((x) => { const dev = Math.abs(x.norm - mid) / mid; if (x.missing) fails.push(x.id + ' __MISSING'); if (dev > TOL) fails.push(x.id + ' norm=' + x.norm + ' mid=' + mid); });
  if (errs.length) fails.push('pageErrors ' + errs.join(' | '));
  console.log('seatH', r.seatH, 'k', r.k, 'mid', mid);
  console.log(r.out.map((x) => x.id + ':' + x.vis + '(x' + x.hf + ')').join(' '));
  await b.close();
  if (fails.length) { console.log('FAIL', fails); process.exit(1); }
  console.log('PASS v7_lineup', r.out.length, 'figures');
})().catch((e) => { console.error(e); process.exit(1); });
