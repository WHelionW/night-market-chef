// 首頁（特殊日橫幅）截圖＋檢查底部按鈕在畫面內
const { chromium } = require('playwright-core');
(async () => {
  const VW = +(process.env.VW || 390), VH = +(process.env.VH || 664);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => { NMGame.S.day = 10; NMGame.save(); }); await p.reload(); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const g = (s) => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.top), Math.round(q.bottom)]; }; return { ev: g('.evchip'), menu: g('.today-menu'), logo: g('.logo-img'), chef: g('.chef'), open: g('#btn-start'), row: g('.menu-row'), vh: innerHeight }; });
  await p.screenshot({ path: process.env.OUT || '/tmp/home_ev.png' });
  console.log(JSON.stringify(r), 'pageErrors', errs.length); await b.close();
})();
