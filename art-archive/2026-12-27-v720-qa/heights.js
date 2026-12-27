
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  const res = {};
  for (const lv of [0,1,2,3]) {
    await p.evaluate((lv) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; NMGame.save(); NMGame.startDay(true); }, lv);
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
    await p.waitForTimeout(500);
    res[lv] = await p.evaluate(() => {
      const s = NMPlay.scene();
      const out = { cap: null };
      for (const c of ['kid','granny','coach','office']) for (const pose of ['sit','eat']) {
        const m = s.mkPerson(c, 300); s.setPose(m, pose);
        out[c + '/' + pose] = +m.displayHeight.toFixed(2);
        m.destroy();
      }
      return out;
    });
  }
  console.log(JSON.stringify(res));
  await b.close();
})();
