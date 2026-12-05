// 各店面背景（營業畫面）390×664：URL=… OUT=prefix node tests/loc_shots.js
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  const n = await p.evaluate(() => NM.LOCS.length);
  for (let i = 0; i < n; i++) {
    await p.evaluate((i) => { const S = NMGame.S; S.loc = i; S.day = 5; NMGame.startDay(true); }, i);
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.st.time > 0.5; }, null, { timeout: 30000 });
    await p.evaluate(() => NMPlay.setSpeed(3)); await p.waitForTimeout(2500); await p.evaluate(() => NMPlay.setSpeed(1));
    await p.screenshot({ path: `${process.env.OUT}_${i}.png` });
    await p.evaluate(() => NMPlay.stop()); await p.waitForTimeout(300);
  }
  console.log('pageErrors', errs.length, errs.slice(0, 2)); await b.close();
})();
