const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 30000 });
  await p.evaluate(() => NMGame.startDay(true)); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const s = NMPlay.scene(); s.paused = true; s.time.timeScale = 0;
    const cs = NM.CHARS, out = [];
    // 上排：走路；下排：坐→吃（同一人換姿勢）
    cs.forEach((c, i) => {
      const x = 40 + i * 71;
      const a = s.mkPerson(c, x); a.y = s.L.hud + 200; a.setDepth(300); out.push([c, 'walk', Math.round(a.displayHeight)]);
      const m = s.mkPerson(c, x); m.y = s.L.floorY + 10; m.setDepth(300); s.setPose(m, i % 2 ? 'eat' : 'sit'); out.push([c, i % 2 ? 'eat' : 'sit', Math.round(m.displayHeight)]);
    });
    return out;
  });
  await p.screenshot({ path: '/workspace/night-market-chef-shots/v4/v4_customers_same_size.png', clip: { x: 0, y: 0, width: 390, height: 420 } });
  console.log(JSON.stringify(r), errs);
  await b.close();
})();
