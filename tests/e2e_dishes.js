// 端到端：每一道菜（炒鍋／炸鍋／蒸籠／燉鍋）都用「真的滑鼠拖放＋點擊」照食譜做一次 → 裝盤 → 端給客人
// 用法：URL=http://localhost:8765/index.html VW=390 VH=664 node tests/e2e_dishes.js   （ONLY=f_shrimp_pepsalt 只測一道）
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 664);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const SHOT = process.env.SHOT || '';
const DAY = process.env.DAY === '1'; // 1＝用正式營業的版面（多鍋、全部食材、出菜檯）做，不用練習廚房
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: [process.env.CANVAS ? '--disable-webgl' : '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(async () => {
    localStorage.clear();
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }); await p.reload(); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => { const S = NMGame.S; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); ['fryer', 'steamer', 'stew', 'cold'].forEach((k) => { if (k in S.up) S.up[k] = 1; }); S.xp = 30000; S.day = 12; S.menuAll = true; S.locs = NM.LOCS.map((_, i) => i); S.iap.pack_harbor = true; S.hints = Object.assign(S.hints || {}, {}); NMGame.save(); });
  const dishes = await p.evaluate(() => NM.DISHES.filter((d) => !d.beer && !d.drink && d.station).map((d) => { const P = NM.dishParts(d); return { id: d.id, st: d.station, ing: d.ing, adds: P.adds, seasons: P.seasons, season: P.seasons[0], name: d.name }; }));
  const sleep = (ms) => p.waitForTimeout(ms);
  const toPage = (x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(), k = r.width / NMPlay.game.config.width; return [r.left + x * k, r.top + y * k]; }, [x, y]);
  const drag = async (a, z) => { const [x0, y0] = await toPage(a.x, a.y), [x1, y1] = await toPage(z.x, z.y); await p.mouse.move(x0, y0); await p.mouse.down(); await sleep(60); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 6 }); await p.mouse.move(x1, y1, { steps: 6 }); await sleep(80); await p.mouse.up(); await sleep(250); };
  const tap = async (a) => { const [x, y] = await toPage(a.x, a.y); await p.mouse.click(x, y); await sleep(160); };
  const binPos = (k, v) => p.evaluate(([k, v]) => {
    const s = NMPlay.scene(); const q = s.bins.find((b) => b.k === k && b.view === v); if (!q) return null;
    Object.values(s.pagers || {}).forEach((pg) => { const i = pg.slots.indexOf(q); if (i >= 0 && Math.floor(i / pg.per) !== pg.page) pg.set(Math.floor(i / pg.per)); });
    return { x: q.zone.x, y: q.zone.y };
  }, [k, v]);
  const unit = (st) => p.evaluate((st) => { const s = NMPlay.scene(); const u = st === 'wok' ? s.woks[0] : st === 'fryer' ? (s.fryers ? s.fryers[0] : s.fryer) : st === 'cold' ? s.coldBoard : s.pots[st][0]; const z = u.zone; return { x: z.x, y: z.y, state: u.state, p: u.food ? u.food.p : null, pEnd: u.food ? u.food.pEnd : null, shakes: u.food ? u.food.shakes : null, season: u.food ? u.food.season : null, burnt: u.burnt }; }, st);
  const waitP = async (st, target) => { await p.evaluate(() => NMPlay.setSpeed(3)); for (let i = 0; i < 200; i++) { const u = await unit(st); if (u.p !== null && u.p >= target) break; await sleep(100); } await p.evaluate(() => NMPlay.setSpeed(1)); };
  const res = [];
  for (const d of dishes) {
    if (ONLY && !ONLY.includes(d.id)) continue;
    const r = { id: d.id, name: d.name, st: d.st, steps: [] };
    try {
      if (DAY) {
        await p.evaluate((st) => { NMGame.S.up.woks = 2; NMGame.startDay(true); }, d.st);
        await p.waitForFunction(() => { const s = NMPlay.scene(); return s?.sys.isActive() && s.mode === 'day' && s.parties.some(x => x.state === 'wait'); }, null, { timeout: 30000 });
        await p.evaluate(({id, st}) => {
          const s = NMPlay.scene(), customer = s.parties.find(x => x.state === 'wait');
          customer.order[0] = id;
          customer.pat = customer.patMax = 180;
          s.switchView(st, true);
        }, d);
      } else {
        await p.evaluate((id) => { NMGame.startPractice(id); }, d.id);
        await p.waitForFunction(id => { const s = NMPlay.scene(); return s?.sys.isActive() && s.cfg.dish === id && s.parties.some((x) => x.state === 'wait'); }, d.id, { timeout: 30000 });
      }
      await sleep(400);
      await p.evaluate(() => NMPlay.setSpeed(1));
      const v = d.st;
      if (v === 'wok') {
        await drag(await binPos(d.ing, 'wok'), await unit('wok')); r.steps.push('ing');
        for (const a of d.adds) { await drag(await binPos(a, 'wok'), await unit('wok')); r.steps.push('add:' + a); }
        await waitP('wok', 0.3);
        for (const sn of d.seasons) { await drag(await binPos(sn, 'wok'), await unit('wok')); r.steps.push('season:' + sn); }
        for (let i = 0; i < 5; i++) await tap(await unit('wok'));
        await waitP('wok', 1.02);
      } else if (v === 'fryer') {
        await drag(await binPos(d.ing, 'fryer'), await unit('fryer')); r.steps.push('ing');
        let u = await unit('fryer'); if (u.state === 'loaded') await tap(u);
        await waitP('fryer', 1.02);
        await tap(await unit('fryer')); r.steps.push('up');
        for (let i = 0; i < 3; i++) await tap(await unit('fryer'));
        r.steps.push('shake' + (await unit('fryer')).shakes);
        if (d.season) { await drag(await binPos(d.season, 'fryer'), await unit('fryer')); r.steps.push('season:' + (await unit('fryer')).season); }
      } else if (v === 'cold') {
        await drag(await binPos(d.ing, 'cold'), await unit('cold')); r.steps.push('ing');
        if (d.season) { await drag(await binPos(d.season, 'cold'), await unit('cold')); r.steps.push('season:' + (await unit('cold')).season); }
      } else {
        await drag(await binPos(d.ing, v), await unit(v)); r.steps.push('ing');
        if (d.season) { await drag(await binPos(d.season, v), await unit(v)); r.steps.push('season'); }
        await waitP(v, 1.02);
      }
      if (process.env.DBG) console.log('WOK', await p.evaluate(() => { const w = NMPlay.scene().woks[0]; return JSON.stringify(w.food ? Object.assign({}, w.food, { addImg: null }) : null); }));
      // 裝盤：從鍋子拖到第一個盤子（使用者回報的那一步）
      const plate = await p.evaluate(() => { const s = NMPlay.scene(), fr = s.plates.filter((x) => !x.dish), q = fr[fr.length - 1]; return { x: q.x, y: q.y }; }); // 最靠近鍋子的空盤
      // 玩家是把「菜」（畫在手指上方 50px）對準盤子，所以手指放開的位置在盤子下方約 48px
      await drag(await unit(v), { x: plate.x, y: plate.y + 48 });
      if (process.env.DBG) console.log('AFTER', await p.evaluate(() => { const s = NMPlay.scene(), w = s.woks[0]; return JSON.stringify({ burnt: w.burnt, p: w.food && w.food.p, say: (s.lastSay || ''), plates: s.plates.map((q) => !!q.dish) }); }));
      const pl = await p.evaluate(() => { const s = NMPlay.scene(), q = s.plates.find((x) => x.dish); return q ? { key: q.dish.key, q: q.dish.q, x: q.x, y: q.y } : null; });
      r.plated = pl ? pl.key : null; r.q = pl && pl.q;
      if (SHOT && pl) await p.screenshot({ path: `${SHOT}e2e_${d.id}.png` });
      if (pl) {
        const t = await p.evaluate(() => { const s = NMPlay.scene(), party = s.parties.find((x) => x.state === 'wait' && x.order.includes(s.plates.find(p => p.dish).dish.key)), t = s.tables[party.t]; return { x: t.x, y: s.L.tableY - 20 }; });
        await drag(pl, t);
        r.served = await p.evaluate(() => NMPlay.scene().st.served);
      }
      r.ok = r.plated === d.id && r.served >= 1;
    } catch (e) { r.err = String(e).slice(0, 200); r.ok = false; }
    res.push(r);
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${d.st.padEnd(7)} ${d.id.padEnd(18)} ${d.name}  plated=${r.plated} q=${r.q} served=${r.served} steps=${r.steps.join(',')}${r.err ? ' ERR ' + r.err : ''}`);
    await p.evaluate(() => { NMPlay.stop(); });
    await sleep(200);
  }
  const fail = res.filter((r) => !r.ok);
  console.log(`\n${res.length - fail.length}/${res.length} dishes cooked+plated+served by real drags. pageErrors=${errs.length}`);
  if (errs.length) console.log(errs.slice(0, 5).join('\n'));
  await b.close();
  process.exit(fail.length || errs.length ? 1 : 0);
})();
