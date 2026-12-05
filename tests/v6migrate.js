// v5.3.4 存檔 → v6：做一份 v5.3.4 的存檔，換成 v6 讀取，再開一天做幾道菜、簽到
const { chromium } = require('playwright-core');
const OLD = process.env.OLD || 'http://localhost:8777/index.html', NEW = process.env.NEW || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, serviceWorkers: 'block' });
  let p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('old:' + e.message));
  await p.goto(OLD); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  const save = await p.evaluate(() => { const S = NMGame.S; S.coins = 12345; S.xp = 5000; S.day = 9; S.up.fryer = 1; S.up.woks = 1; S.owned.squid_basil = 1; S.learned && (S.learned.squid_basil = 1); S.login.streak = 3; NMGame.save(); return localStorage.getItem('nmchef_save_v3'); });
  await p.close();
  const p2 = await ctx.newPage(); p2.on('pageerror', (e) => errs.push('new:' + e.message));
  await p2.goto(NEW); await p2.evaluate((s) => { localStorage.clear(); localStorage.setItem('nmchef_save_v3', s); }, save); await p2.reload();
  await p2.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  const r = await p2.evaluate(() => { const S = NMGame.S; return { coins: S.coins, xp: S.xp, day: S.day, fryer: S.up.fryer, owned: !!S.owned.squid_basil, streak: S.login.streak }; });
  // 簽到
  r.checkin = await p2.evaluate(() => { const c0 = NMGame.S.coins; document.querySelector('[data-act="shop"]').click(); document.querySelector('.tabs button[data-tab="iap"]').click(); const bt = document.querySelector('[data-act="checkin"]'); if (!bt) return 'nobtn'; bt.click(); const again = !!document.querySelector('[data-act="checkin"]'); return { got: NMGame.S.coins - c0, again }; });
  await p2.evaluate(() => { const bk = document.querySelector('[data-act="back"],[data-act="home"]'); if (bk) bk.click(); });
  // 開一天，讓遊戲跑 40 秒（自動客人進場）
  await p2.evaluate(() => NMGame.startDay(true));
  await p2.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.st.time > 0.5; }, null, { timeout: 30000 });
  await p2.waitForTimeout(3000);
  r.dayRunning = await p2.evaluate(() => { const s = NMPlay.scene(); return { parties: (s.parties || []).length, menu: (s.cfg.menu || []).length }; });
  console.log(JSON.stringify(r), 'pageErrors', errs.length, errs.slice(0, 3));
  await b.close();
})();
