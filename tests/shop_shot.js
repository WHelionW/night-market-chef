// 升級商店截圖：URL=… OUT=prefix node tests/shop_shot.js（廚房分頁＋幫手分頁）
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => { const S = NMGame.S; S.coins = 50000; S.xp = 9000; });
  await p.click('[data-act="shop"]'); await p.waitForTimeout(600);
  await p.screenshot({ path: process.env.OUT + '_kitchen.png' });
  const tabs = await p.$$('.tabs button'); for (const t of tabs) { if ((await t.innerText()).includes('幫手')) { await t.tap(); break; } }
  await p.waitForTimeout(500); await p.screenshot({ path: process.env.OUT + '_helper.png' });
  console.log('pageErrors', errs.length); await b.close();
})();
