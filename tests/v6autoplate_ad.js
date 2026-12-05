// 自動裝盤：一般價／看廣告 75 折價（使用者指定的唯一升級廣告折扣）
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => { const S = NMGame.S; S.xp = 30000; S.up.fryer = 1; S.coins = 20000; NMGame.save(); });
  await p.click('[data-act="shop"]'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => { const c = document.querySelector('[data-up="autoPlate"]'); return { full: c.querySelector('[data-buy]').textContent.trim(), ad: c.querySelector('[data-buyad]') && c.querySelector('[data-buyad]').textContent.trim(), others: document.querySelectorAll('[data-buyad]').length }; });
  await p.evaluate(() => document.querySelector('[data-up="autoPlate"]').scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: (process.env.OUT || '/tmp/') + 'autoplate_ad.png' });
  await p.evaluate(() => { window.Monet.showRewarded = () => Promise.resolve(true); });
  const c0 = await p.evaluate(() => NMGame.S.coins);
  await p.click('[data-buyad="autoPlate"]'); await p.waitForTimeout(400);
  r.paid = c0 - (await p.evaluate(() => NMGame.S.coins)); r.lv = await p.evaluate(() => NMGame.S.up.autoPlate); r.cfg = await p.evaluate(() => NMGame.baseCfg ? NMGame.baseCfg().autoPlate : 'n/a');
  console.log(JSON.stringify(r), 'pageErrors', errs.length, errs.slice(0, 2));
  await b.close();
})();
