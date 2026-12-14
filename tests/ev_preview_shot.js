// 特殊日預告視窗截圖（看廣告領好禮 → 預覽明天）
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => { NMGame.S.day = +(process_day = 10); NMGame.save(); window.Monet.showRewarded = () => Promise.resolve(true); });
  await p.click('[data-act="shop"]'); await p.evaluate(() => document.querySelector('.tabs button[data-tab="iap"]').click()); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('[data-adr="preview"]').click()); await p.waitForTimeout(700);
  const t = await p.evaluate(() => { const m = document.querySelector('.evbox'); if (!m) return 'DBG ' + (document.querySelector('.modal-box, #modal') || {}).innerHTML + ' adr=' + !!document.querySelector('[data-adr="preview"]') + ' day=' + NMGame.S.day; return m ? m.innerText.replace(/\n/g, '|') : null; });
  await p.screenshot({ path: process.env.OUT || '/tmp/evprev.png' });
  console.log(JSON.stringify(t), 'pageErrors', errs.length, errs.slice(0, 2)); await b.close();
})();
