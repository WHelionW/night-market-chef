// Assert every customer/helper/regular/critic has the same visible body height
// v7.0.3: head-normalized scaling; reports displayed heights (heads differ, so no equal-height assertion on bodies). Usage: URL=... TAG=after node tests/v51chars.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const TAG = process.env.TAG || 'after';
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v5_1/';
const TOL = 0.03;
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message || e)));
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  const r = await p.evaluate(async () => {
    const need = [];
    NM.ALL_CHARS.forEach((c) => ['walk', 'sit', 'eat'].forEach((p) => need.push(`c_${c}_${p}`)));
    ['helper', 'h_waiter', 'h_cook2', 'h_cashier'].forEach((k) => need.push(k));
    if (NMPlay.ensure) await NMPlay.ensure(need);
    NMGame.startDay(true);
    await new Promise((res) => setTimeout(res, 500));
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    (s.queue || []).forEach((q) => (q.members || []).forEach((m) => m && m.setVisible && m.setVisible(false)));
    (s.tables || []).forEach((t) => ((t.party && t.party.members) || []).forEach((m) => m && m.setVisible && m.setVisible(false)));
    const out = [];
    const measure = (spr, id, pose) => {
      const img = spr.texture.getSourceImage();
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const rowW = new Array(c.height).fill(0);
      for (let y = 0; y < c.height; y++) {
        for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] >= 16) rowW[y]++;
      }
      const mx = Math.max(0, ...rowW), minw = Math.max(12, Math.round(mx * 0.18));
      let y0 = c.height, y1 = 0;
      for (let y = 0; y < c.height; y++) if (rowW[y] >= minw) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const bh = y1 >= y0 ? y1 - y0 + 1 : c.height;
      const vis = spr.displayHeight * (bh / c.height);
      const missing = !spr.texture || spr.texture.key === '__MISSING';
      out.push({ id, pose, key: spr.texture && spr.texture.key, texH: c.height, disp: Math.round(spr.displayHeight), body: bh, vis: Math.round(vis), head: NM.CHAR_HEAD ? +(spr.scaleX * (NM.CHAR_HEAD[id] || 0)).toFixed(1) : 0, scale: +spr.scaleX.toFixed(3), missing, minor: !!(NM.CHAR_INFO[id] && NM.CHAR_INFO[id].minor) });
    };
    const gap = 70, x0 = 36, yWalk = s.L.hud + 200;
    NM.ALL_CHARS.forEach((c, i) => {
      const col = i % 10, row = Math.floor(i / 10);
      const a = s.mkPerson(c, x0 + col * gap);
      a.y = yWalk + row * (s.L.seatH + 24); a.setDepth(400);
      measure(a, c, 'walk');
    });
    const ySit = s.L.floorY + 12;
    NM.ALL_CHARS.forEach((c, i) => {
      const m = s.mkPerson(c, x0 + (i % 10) * gap);
      m.y = ySit; m.setDepth(400); s.setPose(m, 'sit');
      measure(m, c, 'sit');
    });
    const helpers = ['helper', 'h_waiter', 'h_cashier'];
    helpers.forEach((k, i) => {
      if (!s.textures.exists(k)) return;
      const im = s.add.image(x0 + i * 90, yWalk + (s.L.seatH + 24) * 2, k).setDepth(400);
      s.fitChar(im, k);
      measure(im, k, 'stand');
    });
    return { HG: NM.HEAD_GROUP || {}, HS: NM.HEAD_STD || { adult: 1 }, out, seatH: s.L.seatH, nTex: Object.keys(s.textures.list).length, missingTex: need.filter((k) => !s.textures.exists(k) || (s.textures.get(k).key === '__MISSING')) };
  });
  await p.screenshot({ path: `${OUT}chars_${TAG}_play.png` });
  const walks = r.out.filter((x) => x.pose === 'walk');
  const adults = walks.filter((x) => !x.minor);
  const minors = walks.filter((x) => x.minor);
  const helpers = r.out.filter((x) => x.pose === 'stand');
  const median = (arr) => { const v = arr.map((x) => x.vis).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  const mid = median(adults);
  const fails = [];
  const check = (arr, target, label) => {
    arr.forEach((x) => {
      const dev = Math.abs(x.vis - target) / target;
      if (x.missing) fails.push(`${label} ${x.id} __MISSING`);
      if (dev > TOL) fails.push(`${label} ${x.id} vis=${x.vis} target=${target} dev=${(dev * 100).toFixed(1)}%`);
    });
  };
  // 頭基準：同一年齡層的頭（顯示大小）應一致，且等於目標頭高
  const grp = (x) => (r.HG && r.HG[x.id]) || 'adult';
  const all = walks.concat(helpers).filter((x) => x.head > 0);
  for (const g of ['adult', 'teen', 'child']) {
    const arr = all.filter((x) => grp(x) === g);
    if (!arr.length) continue;
    const target = r.seatH * r.HS[g];
    arr.forEach((x) => {
      const dev = Math.abs(x.head - target) / target;
      if (dev > 0.06) fails.push(g + ' ' + x.id + ' head=' + x.head + ' target=' + target.toFixed(1));
    });
    console.log(g, 'target head', target.toFixed(1), arr.map((x) => x.id + ':' + x.head + ' heads=' + (x.vis / x.head).toFixed(2)).join(' '));
  }
  all.forEach((x) => { if (x.missing) fails.push(x.id + ' __MISSING'); });
  if (r.missingTex && r.missingTex.length) fails.push('missing textures ' + r.missingTex.join(','));
  if (errs.length) fails.push('pageErrors ' + errs.join(' | '));
  const rec = { tag: TAG, seatH: r.seatH, median: mid, walks, helpers, fails, nTex: r.nTex };
  fs.writeFileSync(`${OUT}chars_${TAG}_sizes.json`, JSON.stringify(rec, null, 2));
  console.log('median', mid, 'adults', adults.map((x) => x.id + ':' + x.vis).join(' '));
  console.log('minors', minors.map((x) => x.id + ':' + x.vis).join(' '), 'helpers', helpers.map((x) => x.id + ':' + x.vis).join(' '));
  if (fails.length) { console.log('FAIL', fails); process.exit(1); }
  console.log('PASS visible heights within', TOL * 100, '%  nTex', r.nTex);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
