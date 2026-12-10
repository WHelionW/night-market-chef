const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.click('[data-act="shop"]'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('.tabs button[data-tab="iap"]').click()); await p.waitForTimeout(300);
  const ov = await p.evaluate(() => { const bs = [...document.querySelectorAll('[data-settheme]')].map((x) => x.getBoundingClientRect()); let o = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], c = bs[j]; if (a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom) o++; } document.querySelector('.card.themes').scrollIntoView({ block: 'center' }); return { n: bs.length, overlaps: o }; });
  await p.waitForTimeout(200); await p.screenshot({ path: process.env.OUT || '/tmp/theme.png' });
  console.log(JSON.stringify(ov), 'pageErrors', errs.length); await b.close();
})();
