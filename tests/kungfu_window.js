// 功夫菜完美區間：照食譜加料／調味後，進度到綠色起鍋應為「完美」而不是「過熟」
const { chromium } = require('playwright-core');
(async () => {
  const URL = process.env.URL || 'http://localhost:8765/index.html';
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: [process.env.CANVAS ? '--disable-webgl' : '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 1 })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => {
    const S = NMGame.S;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    S.xp = 30000; S.day = 20; S.menuAll = true; S.locs = NM.LOCS.map((_, i) => i); S.iap.pack_harbor = true;
    NMGame.save();
  });
  const dishes = await p.evaluate(() => NM.DISHES.filter((d) => d.kungfu).map((d) => { const P = NM.dishParts(d); return { id: d.id, name: d.name, ing: d.ing, adds: P.adds, seasons: P.seasons }; }));
  const sleep = (ms) => p.waitForTimeout(ms);
  const toPage = (x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(), k = r.width / NMPlay.game.config.width; return [r.left + x * k, r.top + y * k]; }, [x, y]);
  const drag = async (a, z) => { const [x0, y0] = await toPage(a.x, a.y), [x1, y1] = await toPage(z.x, z.y); await p.mouse.move(x0, y0); await p.mouse.down(); await sleep(50); await p.mouse.move(x1, y1, { steps: 8 }); await sleep(60); await p.mouse.up(); await sleep(220); };
  const tap = async (a) => { const [x, y] = await toPage(a.x, a.y); await p.mouse.click(x, y); await sleep(140); };
  const binPos = (k) => p.evaluate((k) => {
    const s = NMPlay.scene(); const q = s.bins.find((b) => b.k === k && b.view === 'wok'); if (!q) return null;
    Object.values(s.pagers || {}).forEach((pg) => { const i = pg.slots.indexOf(q); if (i >= 0 && Math.floor(i / pg.per) !== pg.page) pg.set(Math.floor(i / pg.per)); });
    return { x: q.zone.x, y: q.zone.y };
  }, k);
  const wok = () => p.evaluate(() => { const w = NMPlay.scene().woks[0]; return { x: w.zone.x, y: w.zone.y, p: w.food && w.food.p, pEnd: w.food && w.food.pEnd, pBurn: w.food && w.food.pBurn }; });
  const waitP = async (target) => { await p.evaluate(() => NMPlay.setSpeed(3)); for (let i = 0; i < 200; i++) { const u = await wok(); if (u.p != null && u.p >= target) break; await sleep(80); } await p.evaluate(() => NMPlay.setSpeed(1)); };
  const res = [];
  for (const d of dishes) {
    const r = { id: d.id, name: d.name };
    try {
      await p.evaluate((id) => NMGame.startPractice(id), d.id);
      await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.parties && s.parties.some((x) => x.state === 'wait'); }, null, { timeout: 30000 });
      await sleep(300);
      await drag(await binPos(d.ing), await wok());
      for (const a of d.adds) await drag(await binPos(a), await wok());
      await waitP(0.3);
      for (const sn of d.seasons) await drag(await binPos(sn), await wok());
      for (let i = 0; i < 5; i++) await tap(await wok());
      await waitP(1.05);
      const win = await wok();
      r.p = win.p; r.pEnd = win.pEnd;
      const plate = await p.evaluate(() => { const s = NMPlay.scene(), fr = s.plates.filter((x) => !x.dish), q = fr[fr.length - 1]; return { x: q.x, y: q.y }; });
      await drag(await wok(), { x: plate.x, y: plate.y + 48 });
      const pl = await p.evaluate(() => { const s = NMPlay.scene(), q = s.plates.find((x) => x.dish); return q ? { key: q.dish.key, q: q.dish.q } : null; });
      r.plated = pl && pl.key; r.q = pl && pl.q;
      r.ok = r.plated === d.id && r.q === '完美' && r.pEnd - 1 >= 1.15;
    } catch (e) { r.err = String(e).slice(0, 180); r.ok = false; }
    res.push(r);
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${d.id} ${d.name} q=${r.q} p=${r.p && r.p.toFixed(2)} pEnd=${r.pEnd && r.pEnd.toFixed(2)}${r.err ? ' ' + r.err : ''}`);
    await p.evaluate(() => NMPlay.stop()); await sleep(150);
  }
  const fail = res.filter((x) => !x.ok);
  console.log(`${res.length - fail.length}/${res.length} kungfu perfect. pageErrors=${errs.length}`);
  await b.close();
  process.exit(fail.length || errs.length ? 1 : 0);
})();
