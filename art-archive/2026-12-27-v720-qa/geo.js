const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  const out = [];
  for (const lv of [0,1,2,3]) {
    await p.evaluate((lv) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; NMGame.save(); NMGame.startDay(true); }, lv);
    await p.waitForFunction((lv) => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day' && (s.cfg.tableLv || 0) === lv; }, lv, { timeout: 30000 });
    const r = await p.evaluate(async () => {
      const s = NMPlay.scene(); s.paused = true;
      const ALL = Object.keys(NM.CHAR_HT);
      if (NMPlay.ensure) await NMPlay.ensure(ALL.flatMap(c => ['sit','eat'].map(q => 'c_' + c + '_' + q)));
      const L = s.L;
      const meas = {};
      for (const c of ALL) {
        const m = s.mkPerson(c, 300); s.setPose(m, 'sit'); m.y = L.floorY;
        const img = m.texture.getSourceImage();
        const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
        const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, cv.width, cv.height).data;
        let y0 = cv.height, x0 = cv.width, x1 = 0, y1 = 0;
        for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y*cv.width+x)*4+3] > 40) { y0 = Math.min(y0,y); y1 = Math.max(y1,y); x0 = Math.min(x0,x); x1 = Math.max(x1,x); }
        // head: top opaque; face bottom approx? find skin region
        const top = m.y + (y0 - m.originY * cv.height) * m.scaleY;
        const bot = m.y + (y1 - m.originY * cv.height) * m.scaleY;
        meas[c] = { top: +top.toFixed(1), bot: +bot.toFixed(1), h: +(bot-top).toFixed(1), w: +((x1-x0)*m.scaleX).toFixed(1), scale: +m.scaleY.toFixed(3), depth: m.depth };
        m.destroy();
      }
      return { lv: L.tableLv, cap: s.tableCap(), tables: s.tables.map(t => ({ x: t.x, depth: t.img ? t.img.depth : null })), tableSp: L.tableSp, floorY: L.floorY, seatH: L.seatH, tableTopY: L.tableTopY, tableLipY: L.tableLipY, tableY: L.tableY, tableH: L.tableH, tableW: L.tableW, hud: L.hud, meas };
    });
    out.push(r);
  }
  console.log(JSON.stringify(out));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
