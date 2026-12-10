// 食譜書：檢查每張卡片中間文字寬度（不可被擠成一字一行），截圖捲到功夫菜
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => { const S = NMGame.S; S.xp = 3000; S.coins = 7749; ['rice_shrimp', 'squid_basil', 'clam_basil'].forEach((k) => { S.owned[k] = 1; }); NMGame.save(); });
  await p.click('[data-act="shop"]');
  const tabs = await p.evaluate(() => [...document.querySelectorAll('.tabs button')].map((t) => t.dataset.tab));
  const bad = [];
  for (const t of tabs) {
    await p.evaluate((t) => document.querySelector(`.tabs button[data-tab="${t}"]`).click(), t); await p.waitForTimeout(150);
    bad.push(...(await p.evaluate((t) => [...document.querySelectorAll('.item > .grow')].filter((g) => g.getBoundingClientRect().width < 150 && g.offsetParent).map((g) => t + ':' + (g.querySelector('h4') || g).innerText.split('\n')[0].slice(0, 12) + ':' + Math.round(g.getBoundingClientRect().width)), t)));
  }
  await p.evaluate(() => document.querySelector('.tabs button[data-tab="recipes"]').click()); await p.waitForTimeout(200);
  await p.evaluate(() => { const k = document.querySelector('.kftag'); if (k) k.closest('.card').scrollIntoView({ block: 'start' }); window.scrollBy && 0; });
  await p.screenshot({ path: process.env.OUT || '/tmp/recipes.png' });
  console.log('tabs', tabs.join(','), 'narrow', JSON.stringify(bad), 'pageErrors', errs.length); await b.close();
})();
