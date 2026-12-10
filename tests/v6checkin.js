// 每日簽到：一天只能領一次、紅點、連續天數
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  const r = {};
  r.coins0 = await p.evaluate(() => NMGame.S.coins);
  r.dotHome = await p.evaluate(() => !document.querySelector('#badge-s').classList.contains('hidden'));
  await p.click('[data-act="shop"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { const t = [...document.querySelectorAll('.tabs button')].find((x) => x.dataset.tab === 'iap'); t.click(); });
  await p.waitForTimeout(300);
  r.dotTab = await p.evaluate(() => !!document.querySelector('.tabs button[data-tab="iap"] .dot'));
  await p.screenshot({ path: (process.env.OUT || '/tmp/') + 'checkin_before.png' });
  await p.click('[data-act="checkin"]'); await p.waitForTimeout(400);
  r.coins1 = await p.evaluate(() => NMGame.S.coins);
  r.btnAgain = await p.evaluate(() => !!document.querySelector('[data-act="checkin"]'));
  r.dotTabAfter = await p.evaluate(() => !!document.querySelector('.tabs button[data-tab="iap"] .dot'));
  await p.screenshot({ path: (process.env.OUT || '/tmp/') + 'checkin_after.png' });
  await p.reload(); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  r.coinsReload = await p.evaluate(() => NMGame.S.coins);
  r.dotHomeAfter = await p.evaluate(() => !document.querySelector('#badge-s').classList.contains('hidden'));
  // 模擬昨天簽過第 6 天 → 今天第 7 天 → 天天來店
  r.day7 = await p.evaluate(() => { const S = NMGame.S, d = new Date(); d.setDate(d.getDate() - 1); S.login.last = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; S.login.streak = 6; return S.login.last; });
  console.log(JSON.stringify(r), 'pageErrors', errs.length, errs.slice(0, 2));
  await b.close();
})();
