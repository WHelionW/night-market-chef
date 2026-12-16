// 未成年不點酒：模擬 60 天 × 每天 400 組客人（瀏覽器內呼叫真正的 makeParty）
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 430, height: 740 } })).newPage();
  await p.goto(process.env.URL || 'http://localhost:8765/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 30000 });
  await p.evaluate(() => NMGame.startDay(true)); await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const s = NMPlay.scene(); NMPlay.pause();
    const all = NM.DISHES.map((d) => d.id);
    const out = { parties: 0, minorParties: 0, minorOnly: 0, beerTotal: 0, beerToMinorOnly: 0, beerOverAdults: 0, minorWithBeerParty: 0, tableLvs: [0, 1, 2, 3] };
    for (let day = 1; day <= 60; day++) for (const lv of [0, 1, 2, 3]) {
      s.cfg.day = day; s.cfg.tableLv = lv; s.cfg.menu = D_menu(day); s.cfg.drinks = (NM.DRINKS || []).map((d) => d.id); s.regSeen = [];
      for (let i = 0; i < 100; i++) {
        const pt = s.makeParty(); out.parties++;
        const minors = pt.chars.filter((c) => NM.isMinor(c)).length, adults = pt.chars.length - minors, beers = pt.order.filter((o) => o === 'beer' || o === 'd_draft').length, alc = pt.order.filter((o) => o === 'beer' || o === 'd_draft' || (NM.DISH[o] && NM.DISH[o].alcohol)).length;
        out.beerTotal += beers;
        if (minors) out.minorParties++;
        if (!adults) { out.minorOnly++; if (alc) out.beerToMinorOnly++; }
        if (beers > adults) out.beerOverAdults++;
        if (minors && beers) out.minorWithBeerParty++;
      }
    }
    function D_menu(day) { return NM.pickMenu(all, day); }
    return out;
  });
  console.log(JSON.stringify(r));
  const pass = r.beerToMinorOnly === 0 && r.beerOverAdults === 0 && r.beerTotal > 0 && r.minorOnly > 0;
  console.log(pass ? 'PASS minors never get beer' : 'FAIL');
  await b.close(); process.exit(pass ? 0 : 1);
})();
