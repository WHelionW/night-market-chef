// 4 口炒鍋／四口工作站截圖：VW=390 VH=844 TAG=woks4 node tests/v51shots.js
const { chromium } = require('playwright-core');
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v5_1/';
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 844);
const URL = process.env.URL || 'http://localhost:8765/index.html';
const TAG = process.env.TAG || 'woks4';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(URL); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 30000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 30000 });
  await p.evaluate(() => {
    const S = NMGame.S;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    Object.assign(S.up, { woks: 3, fryer: 4, steamer: 4, stew: 4, tables: 1 });
    S.xp = 20000; S.coins = 500000; S.day = 12; S.hints = { oil: 1, drag: 1, toss: 1, serve: 1, fire: 1 }; NMGame.save();
  });
  await p.evaluate(() => NMGame.startDay(true));
  await p.waitForTimeout(1200);
  const info = await p.evaluate(() => {
    const s = NMPlay.scene();
    if (s.clearHint) s.clearHint();
    // 四口鍋：不同火力和熟度，熱力條都看得見
    const plan = [
      { k: 'veg', fire: 0, p: 0.35 },
      { k: 'shrimp', fire: 1, p: 0.85, season: 'garlic' },
      { k: 'rice', fire: 2, p: 0.7, add: 'cabbage' },
      { k: 'lamb', fire: 2, p: 1.05, season: 'sacha' },
    ];
    s.woks.forEach((w, i) => {
      const pl = plan[i]; if (!pl || !s.addIng(w, pl.k)) return;
      w.fire = pl.fire; if (pl.season) s.addSeason(w, pl.season);
      if (pl.add) s.addIng(w, pl.add);
      const f = w.food; if (!f) return;
      f.p = pl.p; f.tosses = 3; f.bigTosses = 2;
      if (w.imgs) { w.imgs.raw.setAlpha(Math.max(0, 1 - pl.p)); w.imgs.ok.setAlpha(Math.min(1, pl.p)); }
      s.drawKnob(w);
    });
    const loadPot = (kind, ks) => (s.pots[kind] || []).forEach((u, i) => {
      const k = ks[i]; if (!k || !s.potLoad) return;
      try { s.potLoad(k, u); if (u.food) { u.food.p = 0.4 + i * 0.2; } if (s.drawPot) s.drawPot(u); } catch (e) {}
    });
    (s.fryers || []).forEach((fr, i) => {
      const k = ['shrimp', 'oyster', 'cuttle', 'squid'][i];
      try { s.fryLoad(k, fr); if (fr.food) fr.food.p = 0.5 + i * 0.15; } catch (e) {}
    });
    loadPot('steamer', ['clam', 'shrimp', 'squid', 'crab']);
    loadPot('stew', ['clam', 'oyster', 'lamb', 'lamb']);
    return {
      nWoks: s.woks.length, wokSz: s.woks.map((w) => +w.sz.toFixed(3)),
      nFry: (s.fryers || []).length, frySz: s.fryers[0] && +s.fryers[0].sz.toFixed(3),
      nSteam: (s.pots.steamer || []).length, nStew: (s.pots.stew || []).length,
      potSz: s.pots.steamer[0] && +s.pots.steamer[0].sz.toFixed(3),
      li: s.layoutInfo, workH: s.L.workBot - s.L.workTop, workTop: s.L.workTop,
      pagers: Object.values(s.pagers || {}).map((g) => `${g.id}:${g.pages}p`),
    };
  });
  console.log('INFO', JSON.stringify(info));
  const views = ['wok', 'fryer', 'steamer', 'stew'];
  for (const v of views) {
    await p.evaluate((v) => { const s = NMPlay.scene(); s.views[v] && s.switchView(v, true); }, v);
    await p.waitForTimeout(700);
    const f = `${OUT}${TAG}_${v}_${VW}x${VH}.png`;
    await p.screenshot({ path: f });
    console.log(f);
  }
  console.log('ERRORS', JSON.stringify(errs.slice(0, 6)));
  await b.close();
})();
