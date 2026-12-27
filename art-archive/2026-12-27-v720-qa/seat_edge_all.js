const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e.message)));
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  const report = [];
  for (const lv of [0,1,2,3]) {
    await p.evaluate((lv) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; NMGame.save(); NMGame.startDay(true); }, lv);
    await p.waitForFunction((lv) => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day' && (s.cfg.tableLv || 0) === lv; }, lv, { timeout: 30000 });
    const r = await p.evaluate(async (lv) => {
      const ALL = 'auntie,coach,engineer,exch,grandpa,granny,jptour,kid,lady,lizhang,newres,office,rama,rcritic,rfisher,rguard,rnurse,rrider,rschoolgirl,rstudent,rtaxi,student,taike,tourist,uncle,worker'.split(',');
      const s = NMPlay.scene();
      if (NMPlay.ensure) await NMPlay.ensure(ALL.flatMap((c) => ['walk','sit','eat'].map((q) => 'c_' + c + '_' + q)));
      const cap = s.tableCap();
      const W = s.scale.width;
      const bad = [];
      let checked = 0, minL = 1e9, maxR = -1e9, minTop = 1e9;
      const opaque = (m) => {
        const img = m.texture.getSourceImage();
        const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
        const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, cv.width, cv.height).data;
        let x0 = cv.width, x1 = 0, y0 = cv.height;
        for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] >= 16) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
        const L = m.x + (x0 - m.originX * cv.width) * m.scaleX;
        const R = m.x + (x1 + 1 - m.originX * cv.width) * m.scaleX;
        const top = m.y + (y0 - m.originY * cv.height) * m.scaleY;
        return { L, R, top };
      };
      for (let n = 1; n <= cap; n++) {
        for (let ti = 0; ti < s.tables.length; ti++) {
          const t = s.tables[ti];
          const seats = s.seatLayout(n, t.x);
          for (const c of ALL) for (const pose of ['sit', 'eat']) {
            seats.forEach((seat, si) => {
              const m = s.mkPerson(c, seat.x);
              s.setPose(m, pose);
              m.y = seat.y;
              const o = opaque(m);
              checked++;
              minL = Math.min(minL, o.L); maxR = Math.max(maxR, o.R); minTop = Math.min(minTop, o.top);
              if (o.L < 0 || o.R > W || o.top < s.L.hud - 2) bad.push({ lv, n, ti, si, c, pose, L: +o.L.toFixed(1), R: +o.R.toFixed(1), top: +o.top.toFixed(1), hud: s.L.hud });
              m.destroy();
            });
          }
        }
      }
      return { lv, cap, tables: s.tables.length, checked, bad: bad.slice(0, 12), badN: bad.length, minL: +minL.toFixed(1), maxR: +maxR.toFixed(1), minTop: +minTop.toFixed(1), hud: s.L.hud, W };
    }, lv);
    report.push(r);
  }
  console.log(JSON.stringify({ report, errs }, null, 1));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
