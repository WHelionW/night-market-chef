const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
  await p.goto('http://127.0.0.1:8714/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const r = await p.evaluate(async () => {
    const ALL = 'auntie,coach,engineer,exch,grandpa,granny,jptour,kid,lady,lizhang,newres,office,rama,rcritic,rfisher,rguard,rnurse,rrider,rschoolgirl,rstudent,rtaxi,student,taike,tourist,uncle,worker'.split(',');
    const s = NMPlay.scene();
    if (NMPlay.ensure) await NMPlay.ensure(ALL.flatMap((c) => ['walk','sit','eat'].map((q) => 'c_' + c + '_' + q)));
    const seats = []; s.tables.forEach((t) => s.seatPositions(2, t.x).forEach((x) => seats.push(x)));
    const out = [];
    for (const c of ALL) for (const pose of ['sit','eat']) for (const sx of [seats[0], seats[seats.length-1]]) {
      const m = s.mkPerson(c, sx); s.setPose(m, pose);
      const img = m.texture.getSourceImage();
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data;
      let x0 = cv.width, x1 = 0;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] >= 16) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      const L = m.x + (x0 - m.originX * cv.width) * m.scaleX, R = m.x + (x1 + 1 - m.originX * cv.width) * m.scaleX;
      // back to walk: shift must be undone
      s.setPose(m, 'walk'); const wx = m.x;
      out.push({ c, pose, sx: Math.round(sx), L: +L.toFixed(1), R: +R.toFixed(1), shift: +(m.seatShift||0).toFixed(1), walkDx: +(wx - sx).toFixed(1), W: s.scale.width });
      m.destroy();
    }
    return out;
  });
  const bad = r.filter(o => o.L < 0 || o.R > o.W || Math.abs(o.walkDx) > 0.01);
  console.log('checked', r.length, 'bad', JSON.stringify(bad));
  console.log('left seat min L', Math.min(...r.filter(o=>o.sx<100).map(o=>o.L)), 'shifted:', r.filter(o=>o.shift).map(o=>o.c+'/'+o.pose+' +'+o.shift).join(', '));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
