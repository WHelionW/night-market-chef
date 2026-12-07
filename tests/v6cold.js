// 涼拌小菜料理台：分頁、裝盤（1～3 下、沒有火候）、客人點小菜、上菜。390×664。
// 用法：OUT=/opt/cursor/artifacts node tests/v6cold.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });

  const prices = await p.evaluate(() => {
    const D = NM;
    const ids = ['c_cucumber_sesame', 'c_tofu_soy', 'c_kelp_chili', 'c_dougan', 'c_bamboo_garlic', 'c_kouji_chili'];
    return {
      unlock: { cost: D.UPGRADES.cold.cost(0), rank: D.UPGRADES.cold.rank(0), rankName: D.RANKS[D.UPGRADES.cold.rank(0)].name },
      prices: Object.fromEntries(ids.map((id) => [id, { name: D.DISH[id].name, price: D.DISH[id].price, steps: D.dishSteps(D.DISH[id]) }])),
      tab: D.TABS.find((t) => t.id === 'cold'),
    };
  });

  await p.evaluate(() => {
    const S = NMGame.S, D = NM;
    D.DISHES.filter((d) => d.station === 'cold' || d.station === 'wok').forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    S.up.cold = 1; S.xp = 200; S.day = 8; S.menuAll = true; S.coins = 20000;
    NMGame.save(); NMGame.startDay(true);
  });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.coldBoard && s.st && s.st.time > 0.3; }, null, { timeout: 30000 });
  await p.evaluate(() => { const s = NMPlay.scene(); s.switchView('cold', true); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/cold_tab.png` });

  const assemble = await p.evaluate(() => {
    const s = NMPlay.scene();
    const loaded = s.coldLoad('cucumber');
    const sauced = s.coldSeason('sesame');
    return { loaded, sauced, warn: s.coldBoard.warn.text, ing: s.coldBoard.food && s.coldBoard.food.ing, season: s.coldBoard.food && s.coldBoard.food.season };
  });
  await p.waitForTimeout(350);
  await p.screenshot({ path: `${OUT}/cold_assemble.png` });

  const plated = await p.evaluate(() => {
    const s = NMPlay.scene();
    const pl = s.plates.find((q) => !q.dish);
    const ok = s.plateCold(s.coldBoard, pl);
    return { ok, key: pl && pl.dish && pl.dish.key, q: pl && pl.dish && pl.dish.q };
  });

  await p.evaluate(() => NMPlay.setSpeed(8));
  const order = await p.evaluate(() => {
    const s = NMPlay.scene();
    s.schedule = [];
    s.queue.splice(0);
    s.parties.forEach((x) => { if (x.ticket && x.ticket.destroy) x.ticket.destroy(); x.state = 'gone'; });
    s.parties.splice(0);
    s.tables.forEach((t) => { t.party = null; t.reserved = false; t.dirty = 0; });
    const party = { size: 1, chars: ['office'], order: ['veg', 'c_cucumber_sesame'], got: [false, false], pat: 1e9, patMax: 1e9, qPat: 1e9, state: 'queue', members: [], t: -1, face: 'w', bill: 0 };
    s.spawnParty(party);
    return { queued: s.queue.length, tables: s.tables.map((t) => !!(t.party || t.reserved)) };
  });
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    s.parties.forEach((x) => { if (x.state === 'browse') x.browseT = 0; });
    return s.parties.some((x) => x.state === 'wait' && x.order.includes('c_cucumber_sesame'));
  }, null, { timeout: 25000 });
  await p.evaluate(() => NMPlay.setSpeed(1));
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/cold_order.png` });

  const served = await p.evaluate(() => {
    const s = NMPlay.scene();
    const party = s.parties.find((x) => x.state === 'wait' && x.order.includes('c_cucumber_sesame'));
    const t = s.tables[party.t];
    const pl = s.plates.find((q) => q.dish && q.dish.key === 'c_cucumber_sesame');
    const ok = pl && s.serve(t, pl.dish, () => s.clearPlate(pl), pl);
    return { ok, served: s.st.served, earned: s.st.earned, table: party.t, got: party.got.slice() };
  });
  await p.waitForTimeout(450);
  await p.screenshot({ path: `${OUT}/cold_serve.png` });

  const taps = await p.evaluate(() => {
    const s = NMPlay.scene();
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    const a = s.coldLoad('dougan');
    s.coldTap();
    const pl = s.plates.find((q) => q.dish);
    return { tapLoad: a, key: pl && pl.dish && pl.dish.key, q: pl && pl.dish && pl.dish.q };
  });

  console.log(JSON.stringify({ prices, assemble, plated, order, served, taps, errs }, null, 2));
  if (errs.length) process.exitCode = 1;
  if (!assemble.loaded || !assemble.sauced || plated.key !== 'c_cucumber_sesame' || plated.q !== '完美') process.exitCode = 1;
  if (!served.ok || served.served < 1) process.exitCode = 1;
  if (taps.key !== 'c_dougan') process.exitCode = 1;
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
