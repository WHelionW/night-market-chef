// One-shot before screenshot of all customers at current (uneven) sizes.
const { chromium } = require('playwright-core');
const OUT = '/workspace/night-market-chef-shots/v5_1/';
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  const r = await p.evaluate(async () => {
    NMGame.startDay(true);
    await new Promise((res) => setTimeout(res, 400));
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    s.tweens.killAll();
    // hide existing parties
    (s.queue || []).forEach((q) => (q.members || []).forEach((m) => m.setVisible(false)));
    (s.tables || []).forEach((t) => (t.party && t.party.members || []).forEach((m) => m.setVisible(false)));
    const chars = NM.ALL_CHARS.slice();
    const helpers = ['helper', 'h_waiter', 'h_cook2', 'h_cashier'].filter((k) => s.textures.exists(k));
    const out = [];
    const measure = (spr, id, pose) => {
      const img = spr.texture.getSourceImage();
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let y0 = c.height, y1 = 0;
      for (let y = 0; y < c.height; y++) {
        for (let i = 0; i < c.width; i++) {
          if (d[(y * c.width + i) * 4 + 3] >= 16) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); break; }
        }
      }
      const bh = y1 >= y0 ? y1 - y0 + 1 : c.height;
      const vis = spr.displayHeight * (bh / c.height);
      out.push({ id, pose, texH: c.height, disp: Math.round(spr.displayHeight), body: bh, vis: Math.round(vis), scale: +spr.scaleX.toFixed(3) });
      return vis;
    };
    const gap = 68, x0 = 40, yWalk = s.L.hud + 210, ySit = s.L.floorY + 12;
    chars.forEach((c, i) => {
      const col = i % 10, row = Math.floor(i / 10);
      const a = s.mkPerson(c, x0 + col * gap);
      a.y = yWalk + row * (s.L.seatH + 30); a.setDepth(400);
      measure(a, c, 'walk');
    });
    chars.forEach((c, i) => {
      const col = i % 10;
      const m = s.mkPerson(c, x0 + col * gap);
      m.y = ySit; m.setDepth(400); s.setPose(m, 'sit');
      measure(m, c, 'sit');
    });
    helpers.forEach((k, i) => {
      const im = s.add.image(x0 + i * 80, ySit, k).setOrigin(0.5, 1).setDepth(400);
      // current helper scale
      if (k === 'h_cook2') { const sc = Math.min(110 / im.width, 170 / im.height); im.setScale(sc); }
      else im.setScale(Math.min(400 / im.width, s.L.seatH / im.height));
      measure(im, k, 'stand');
    });
    return { out, seatH: s.L.seatH, standH: s.standH() };
  });
  await p.screenshot({ path: OUT + 'chars_before_play.png' });
  const walks = r.out.filter((x) => x.pose === 'walk');
  const vis = walks.map((x) => x.vis);
  const mid = vis.slice().sort((a, b) => a - b)[Math.floor(vis.length / 2)];
  console.log('seatH', r.seatH, 'walk vis', walks.map((x) => x.id + ':' + x.vis).join(' '));
  console.log('median', mid, 'min', Math.min(...vis), 'max', Math.max(...vis), 'spread', (Math.max(...vis) - Math.min(...vis)) / mid);
  require('fs').writeFileSync(OUT + 'chars_before_sizes.json', JSON.stringify(r, null, 2));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
