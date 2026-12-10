// v4 報告用截圖：走路進場、坐下、盤子上桌、桌上留錢、火柱
const { chromium } = require('playwright-core');
const OUT = '/workspace/night-market-chef-shots/v4/';
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 430, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 30000 });
  await p.evaluate(() => { const S = NMGame.S; ['cabbage', 'shrimp', 'veg_garlic', 'hardclam_basil', 'f_shrimp_pepsalt', 'chive_chili'].forEach((d) => { S.owned[d] = 1; S.learned[d] = 1; }); Object.assign(S.up, { woks: 1, fryer: 1, tables: 2, fridge: 1 }); S.day = 12; S.xp = 900; NMGame.save(); NMGame.startDay(true); });
  // 等第一組客人走進來（走到一半時截圖）
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s.parties.length + s.queue.length > 0 || [...s.tables].some((t) => t.reserved); }, null, { timeout: 30000 });
  await p.waitForFunction(() => NMPlay.scene().tables.some((t) => t.reserved), null, { timeout: 30000 });
  await p.waitForTimeout(350); await p.screenshot({ path: OUT + 'v4_walk_in.png' });
  await p.evaluate(() => NMPlay.setSpeed(3)); await p.waitForTimeout(9000); await p.evaluate(() => NMPlay.setSpeed(1));
  await p.screenshot({ path: OUT + 'v4_seated_fullbody.png' });
  // 上菜：用真的流程做菜、裝盤、上桌
  await p.waitForFunction(() => NMPlay.scene().parties.some((x) => x.state === 'wait'), null, { timeout: 40000 });
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.parties.filter((x) => x.state === 'wait').forEach((pt) => pt.order.forEach((o, k) => {
      if (o === 'beer' || o === 'd_draft') { s.serve(s.tables[pt.t], { key: o, beer: true, draft: o === 'd_draft' ? 'ok' : undefined }, () => {}, { x: 360, y: 900 }); return; }
      const d = NM.DISH[o]; const pl = s.plates.find((q) => !q.dish) || s.plates[0];
      if (d.station === 'fryer') { pl.dish = null; }
      const w = s.woks[0]; s.clearWok && s.clearWok(w); w.food = null; w.burnt = false;
      s.addIng(w, d.ing); if (d.season) s.addSeason(w, d.season); w.food.tosses = 3; w.food.p = 1.05;
      s.plateFood(w, pl); s.serve(s.tables[pt.t], pl.dish, () => s.clearPlate(pl), pl);
    }));
  });
  await p.waitForTimeout(500); await p.screenshot({ path: OUT + 'v4_plates_on_table.png' });
  await p.evaluate(() => NMPlay.setSpeed(3)); await p.waitForTimeout(4500); await p.evaluate(() => NMPlay.setSpeed(1));
  await p.screenshot({ path: OUT + 'v4_cash_on_table.png' });
  // 火柱（中途截圖）
  await p.evaluate(() => { const s = NMPlay.scene(); const w = s.woks[1]; if (!w.food) s.addIng(w, 'veg'); s.addOil(w); });
  await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'v4_oil_flame_mid.png' });
  // 炸物分頁、飲料分頁
  await p.waitForTimeout(800);
  await p.evaluate(() => NMPlay.scene().switchView('fryer')); await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'v4_tab_fryer.png' });
  await p.evaluate(() => NMPlay.scene().switchView('drinks')); await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'v4_tab_drinks.png' });
  await p.evaluate(() => NMPlay.scene().switchView('wok')); await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'v4_tab_wok_layout.png' });
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();
