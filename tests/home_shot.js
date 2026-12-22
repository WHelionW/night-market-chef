const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW||390), height: +(process.env.VH||664) }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto(process.env.URL); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 }); await p.waitForTimeout(1200);
  await p.screenshot({ path: process.env.OUT });
  const r = await p.evaluate(() => ['.logo-img', '#btn-start', '.slogan', '.chef', '.menu-row'].map((s) => { const e = document.querySelector(s); if (!e) return s + ': none'; const b = e.getBoundingClientRect(); return `${s}: y=${Math.round(b.top)} h=${Math.round(b.height)} x=${Math.round(b.left)} w=${Math.round(b.width)}`; }));
  console.log(r.join('\n')); await b.close();
})();
