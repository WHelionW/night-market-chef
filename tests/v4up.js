// 升級全開截圖：幫手、裝飾、飲料、二廚、自動料理機、店面背景
const { chromium } = require('playwright-core');
const OUT = '/workspace/night-market-chef-shots/v4/';
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message + ' ' + e.stack)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 30000 });
  const out = [];
  for (const loc of [1, 2, 3]) {
    await p.evaluate((loc) => { const S = NMGame.S; Object.keys(NM.UPGRADES).forEach((k) => (S.up[k] = NM.UPGRADES[k].max)); S.up.woks = 2; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); S.day = 40; S.xp = 99999; S.locs = [0, 1, 2, 3, 4, 5]; S.loc = loc; NMGame.save(); NMGame.startDay(true); }, loc);
    await p.waitForTimeout(1500);
    await p.evaluate(() => NMPlay.setSpeed(3)); await p.waitForTimeout(9000);
    await p.screenshot({ path: `${OUT}v4_upgrades_loc${loc}.png` });
    if (loc === 2) { await p.evaluate(() => NMPlay.scene().switchView('drinks', true)); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}v4_drinks_fridge.png` }); await p.evaluate(() => NMPlay.scene().switchView('wok', true)); }
    out.push(await p.evaluate(() => { const s = NMPlay.scene(); return { orders: s.parties.map((x) => x.order.join(',')), cook: s.U.cook && s.U.cook.allow, mach: s.U.mach && s.U.mach.allow, earned: s.st.earned, plates: s.plates.map((q) => q.dish && q.dish.key + ':' + q.dish.q) }; }));
  }
  console.log(JSON.stringify(out, null, 1), errs);
  await b.close();
})();
