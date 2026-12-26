// v7.0.5 客人身形對照（身高基準，取代 7.0.3 的頭基準）：390×664 畫面把所有客人和幫手排成一排排，
// 檢查客人走姿身高（不含帽子）＝ seatH × FIG_BASE.walk × 身高係數（±6%），幫手仍用頭基準；印出每個人的身高是幾個頭，並存對照截圖。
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
    ['helper', 'h_waiter', 'h_cashier'].forEach((k) => need.push(k));
    if (NMPlay.ensure) await NMPlay.ensure(need);
    NMGame.startDay(true);
    await new Promise((res) => setTimeout(res, 600));
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    const W = s.scale.width, H = s.scale.height;
    s.add.rectangle(W / 2, H / 2, W, H, 0xf3e3c3).setDepth(399);
    const all = NM.ALL_CHARS.slice().concat(['helper', 'h_waiter']);
    const perRow = 6, rows = Math.ceil(all.length / perRow);
    const top = 34, rowH = (H - top - 6) / rows;
    const gap = W / perRow;
    s.add.text(W / 2, 6, '客人身形對照（身高基準：同性別、年齡層一樣高）', { fontSize: '12px', color: '#5a2d0c' }).setOrigin(0.5, 0).setDepth(402);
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
    const HNAME = { helper: '清潔阿姨', h_waiter: '外場幫手' };
    const out = [];
    all.forEach((c, i) => {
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
      // v7.0.8：幫手／外場幫手改用身高縮放（fitChar，和客人同一套 FIG_BASE.walk），改檢查身高而不是頭高
      if (HNAME[c]) { const bh = spr.displayHeight * (m.bh / m.th); out.push({ id: c, grp, vis: Math.round(vis), head: +head.toFixed(1), heads: +(vis / head).toFixed(2), target: +(s.L.seatH * NM.HEAD_STD[grp]).toFixed(1), figRel: bh / (s.L.seatH * NM.FIG_BASE.walk), missing: spr.texture.key === '__MISSING' }); } else {
      const fig = NM.CHAR_FIG && NM.CHAR_FIG[c];
      const figRel = fig ? (fig[0] * spr.scaleY) / (s.L.seatH * NM.FIG_BASE.walk * (NM.CHAR_HT[c] || 1)) : null;
      out.push({ id: c, grp, vis: Math.round(vis), head: +head.toFixed(1), heads: +(vis / head).toFixed(2), target: +(s.L.seatH * NM.HEAD_STD[grp]).toFixed(1), figRel, missing: spr.texture.key === '__MISSING' }); }
    });
    return { out, seatH: s.L.seatH };
  });
  fs.mkdirSync(OUT, { recursive: true });
  await p.screenshot({ path: OUT + (process.env.SHOT || 'customer_lineup_390x664.png') });
  const fails = [];
  r.out.forEach((x) => {
    if (x.missing) fails.push(x.id + ' __MISSING');
    if (x.figRel !== null) { if (Math.abs(x.figRel - 1) > TOL) fails.push(x.id + ' height=' + x.figRel.toFixed(3) + ' of target'); }
    else if (Math.abs(x.head - x.target) / x.target > TOL) fails.push(x.id + ' head=' + x.head + ' target=' + x.target);
  });
  if (errs.length) fails.push('pageErrors ' + errs.join(' | '));
  console.log('seatH', r.seatH);
  r.out.forEach((x) => console.log(x.id.padEnd(12), x.grp.padEnd(5), 'vis', String(x.vis).padStart(3), 'head', x.head, '/', x.target, 'heads', x.heads));
  await b.close();
  if (fails.length) { console.log('FAIL', fails); process.exit(1); }
  console.log('PASS v7_lineup', r.out.length, 'figures');
})().catch((e) => { console.error(e); process.exit(1); });
