// v5 蒸籠／燉鍋：直接放料 → 截圖（蒸煮中、好了）→ 裝盤 → 上錯桌（測送錯菜）
const { chromium } = require('playwright-core');
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v5/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join('|')));
  await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => window.NMPlay && NMPlay.ready);
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForFunction(() => window.NMPlay && NMPlay.ready);
  await p.evaluate(() => { const S = NMGame.S; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); Object.assign(S.up, { fryer: 2, steamer: 4, stew: 2 }); S.xp = 20000; S.day = 12; NMGame.save(); NMGame.startDay(true); });
  await p.waitForTimeout(1500);
  const r = {};
  for (const st of ['steamer', 'stew']) {
    r[st] = await p.evaluate((st) => {
      const s = NMPlay.scene(); s.switchView(st, true);
      const u = s.pots[st]; const ings = st === 'steamer' ? ['clam', 'shrimp', 'squid', 'crab'] : ['clam', 'lamb'];
      return u.map((x, i) => s.potLoad(x, ings[i % ings.length]));
    }, st);
    await p.evaluate((st) => { const s = NMPlay.scene(); s.potSeason(s.pots[st][1], st === 'steamer' ? 'garlic' : 'sesameoil'); }, st);
    await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}pots_${st}_cooking.png` });
    await p.evaluate(() => NMPlay.setSpeed(4));
    await p.waitForFunction((st) => NMPlay.scene().pots[st].every((u) => u.food && u.food.p >= 1), st, { timeout: 60000 }).catch(() => {});
    await p.evaluate(() => NMPlay.setSpeed(1));
    await p.screenshot({ path: `${OUT}pots_${st}_ready.png` });
    r[st + '_plate'] = await p.evaluate((st) => { const s = NMPlay.scene(); const u = s.pots[st][0]; const pl = s.plates.find((q) => !q.dish); const ok = s.platePot(u, pl); return { ok, dish: pl.dish && pl.dish.key, q: pl.dish && pl.dish.q }; }, st);
    await p.evaluate(() => { const s = NMPlay.scene(); s.plates.forEach((q) => q.dish && s.clearPlate(q)); });
  }
  // 送錯菜
  await p.evaluate(() => NMPlay.setSpeed(3));
  await p.waitForFunction(() => NMPlay.scene().parties.some((x) => x.state === 'wait'), null, { timeout: 60000 });
  await p.evaluate(() => NMPlay.setSpeed(1));
  r.wrong = await p.evaluate(() => {
    const s = NMPlay.scene(), party = s.parties.find((x) => x.state === 'wait'), t = s.tables[party.t];
    const bad = NM.DISHES.find((d) => !d.beer && !party.order.includes(d.id));
    const pat0 = party.pat; const ok = s.serve(t, { key: bad.id, ing: bad.ing, q: '完美', img: NM.dishImg(bad) }, () => {}, { x: 300, y: 700 });
    return { ok, wrongN: s.st.wrongN, wrongScore: s.st.wrongScore, patDrop: +(1 - party.pat / pat0).toFixed(2), tipCut: party.tipCut, earned: s.st.earned };
  });
  await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}wrong_dish.png` });
  console.log(JSON.stringify(r)); console.log('ERR', JSON.stringify(errs));
  await b.close();
})();
