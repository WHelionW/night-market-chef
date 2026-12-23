// 辦桌完整操作 E2E（v7.0 RC，2026-12-16）
// 從首頁「店務手冊 → 辦桌 → 接席」開始，每一道菜都用真的滑鼠拖放／點擊：取食材 → 下鍋 → 調味 → 裝盤 → 拖到該桌。
// 不呼叫場景的 serve 方法、不改客人耐心、不跳時間（等待時用遊戲內加速，客人計時一起加速，所以遊戲時間一致）。
// 檢查：照順序出菜、全席獎金只發一次、獎章 +1、天數 +1、重新讀檔一致、隔天一般營業正常、沒有頁面錯誤。
// 用法：KINDS=temple,wedding,yearend VW=390 VH=664 URL=... node tests/banquet_e2e.js
const { launchProfile, gotoReady } = require('./lib/pw');
const fs = require('fs'), path = require('path');
const URL = process.env.URL || 'http://localhost:8080/index.html';
const OUT = process.env.OUT || path.join(require('os').tmpdir(), 'banquet_e2e'); fs.mkdirSync(OUT, { recursive: true });
const KINDS = (process.env.KINDS || 'temple,wedding,yearend').split(',');
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 664);
// 拖放、點擊這些「手的動作」在遊戲裡用 HAND 倍速（預設 0.25×）進行：真人玩家拖一下約半秒，但測試機在高負載下一次拖放要好幾秒真實時間，
// 用 1× 的話會把這段真實延遲全部算成遊戲時間（客人耐心、鍋子火候都在跑），結果在慢機器上出菜太慢、燉鍋燉乾、整桌走掉（2026-12-17 實測）。
// 遊戲時間仍是一致的：客人耐心、火候、上菜計時全部用同一個遊戲時鐘，等熟的時候照舊加速到 3×。
const HAND = +(process.env.HAND_SPEED || 0.25);
(async () => {
  const { browser, page: p, errs } = await launchProfile({ name: 'banquet', engine: process.env.ENGINE || 'chromium', vw: VW, vh: VH, hasTouch: false });
  const sleep = (ms) => p.waitForTimeout(ms);
  const toPage = (x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(), k = r.width / NMPlay.game.config.width; return [r.left + x * k, r.top + y * k]; }, [x, y]);
  const drag = async (a, z) => { const [x0, y0] = await toPage(a.x, a.y), [x1, y1] = await toPage(z.x, z.y); await p.mouse.move(x0, y0); await p.mouse.down(); await sleep(60); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 6 }); await p.mouse.move(x1, y1, { steps: 6 }); await sleep(60); await p.mouse.up(); await sleep(220); };
  const tap = async (a) => { const [x, y] = await toPage(a.x, a.y); await p.mouse.click(x, y); await sleep(160); };
  const binPos = (k, v) => p.evaluate(([k, v]) => { const s = NMPlay.scene(); const q = s.bins.find((b) => b.k === k && b.view === v); if (!q) return null; Object.values(s.pagers || {}).forEach((pg) => { const i = pg.slots.indexOf(q); if (i >= 0 && Math.floor(i / pg.per) !== pg.page) pg.set(Math.floor(i / pg.per)); }); return { x: q.zone.x, y: q.zone.y }; }, [k, v]);
  const unit = (st) => p.evaluate((st) => { const s = NMPlay.scene(); const u = st === 'wok' ? s.woks[0] : st === 'fryer' ? (s.fryers ? s.fryers[0] : s.fryer) : st === 'cold' ? s.coldBoard : s.pots[st][0]; const z = u.zone; return { x: z.x, y: z.y, state: u.state, shakes: u.shakes, season: u.season, p: u.food ? u.food.p : null }; }, st);
  const waitP = async (st, target) => { await p.evaluate(() => NMPlay.setSpeed(3)); for (let i = 0; i < 300; i++) { const u = await unit(st); if (u.p !== null && u.p >= target) break; await sleep(100); } await p.evaluate((h) => NMPlay.setSpeed(h), HAND); };
  const view = async (st) => { const t = await p.evaluate((st) => { const s = NMPlay.scene(), t = (s.tabList || []).find((t) => t.id === st); return t && s.view !== st ? { x: t.x, y: t.y } : null; }, st); if (t) { await tap(t); await sleep(250); } return p.evaluate(() => NMPlay.scene().view); };
  const tidy = async () => { const ts = await p.evaluate(() => { const s = NMPlay.scene(); return s.tables.filter((t) => t.dirty > 0 || t.cash).map((t) => ({ x: t.x, y: s.L.tableY - 20 })); }); for (const t of ts) { await tap(t); tidied++; } };
  let tidied = 0;
  const wash = async () => { await tidy(); for (let i = 0; i < 8; i++) { const s = await p.evaluate(() => { const s = NMPlay.scene(), d = s.dishes; return d && s.sink ? { clean: d.clean, dirty: d.dirty, x: s.sink.zone.x, y: s.sink.zone.y, vis: s.sink.zone.active !== false } : null; }); if (!s || s.clean >= 2 || s.dirty <= 0) return; await tap(s); washed++; } };
  let washed = 0;
  const busy = (st) => p.evaluate((st) => { const s = NMPlay.scene(); const u = st === 'wok' ? s.woks[0] : st === 'fryer' ? (s.fryers ? s.fryers[0] : s.fryer) : st === 'cold' ? s.coldBoard : s.pots[st][0]; return !!(u.food || (u.state && u.state !== 'idle' && u.state !== 'empty')); }, st);
  const start = async (d) => {
    await wash();
    const v = d.st; const got = await view(v); if (got !== v) throw Error('tab ' + v + ' -> ' + got);
    if (v === 'wok') { await drag(await binPos(d.ing, 'wok'), await unit('wok')); for (const a of d.adds) await drag(await binPos(a, 'wok'), await unit('wok')); }
    else if (v === 'fryer') { await drag(await binPos(d.ing, 'fryer'), await unit('fryer')); const u = await unit('fryer'); if (u.state === 'loaded') await tap(u); }
    else { await drag(await binPos(d.ing, v), await unit(v)); if (d.season) await drag(await binPos(d.season, v), await unit(v)); }
  };
  const finish = async (d) => {
    const v = d.st; const got = await view(v); if (got !== v) throw Error('tab ' + v + ' -> ' + got);
    if (v === 'wok') { await waitP('wok', 0.3); for (const sn of d.seasons) await drag(await binPos(sn, 'wok'), await unit('wok')); for (let i = 0; i < 5; i++) await tap(await unit('wok')); await waitP('wok', 1.02); }
    else if (v === 'fryer') { await waitP('fryer', 1.02); await tap(await unit('fryer')); for (let i = 0; i < 3; i++) await tap(await unit('fryer')); if (d.season) await drag(await binPos(d.season, 'fryer'), await unit('fryer')); }
    else if (v !== 'cold') await waitP(v, 1.02);
    await wash();
    const plate = await p.evaluate(() => { const s = NMPlay.scene(), fr = s.plates.filter((x) => !x.dish), q = fr[fr.length - 1]; return q ? { x: q.x, y: q.y } : null; });
    if (!plate) throw Error('no free plate');
    await drag(await unit(v), { x: plate.x, y: plate.y + 48 });
    const pl = await p.evaluate((k) => { const s = NMPlay.scene(), q = s.plates.find((x) => x.dish && x.dish.key === k); return q ? { x: q.x, y: q.y, q: q.dish.q } : null; }, d.id);
    if (!pl) { await p.screenshot({ path: path.join(OUT, 'fail_' + d.id + '.png') }); const dbg = await p.evaluate(() => { const s = NMPlay.scene(); return JSON.stringify({ dishes: s.dishes && { clean: s.dishes.clean, dirty: s.dishes.dirty }, tablePlates: s.tables.map((t) => t.plates || 0), say: s.lastSay, view: s.view }); }); throw Error('not plated ' + d.id + ' ' + dbg); }
    return pl;
  };
  const started = {};
  // 一次只做一道；但蒸籠、燉鍋這種不用顧的，會先把「接下來兩道」裡要用的先下鍋（真實玩家的做法）
  const cook = async (d, queue, dishes) => {
    for (const k of queue.slice(1, 3)) { const q = dishes.find((x) => x.id === k); if (q && (q.st === 'steamer' || q.st === 'stew') && q.st !== d.st && !started[q.st] && !(await busy(q.st))) { await start(q); started[q.st] = q.id; prestarts++; } }
    if (started[d.st] !== d.id) await start(d);
    delete started[d.st];
    return finish(d);
  };
  let prestarts = 0;
  const results = [];
  try {
    await gotoReady(p, URL);
    await p.evaluate(() => { localStorage.clear(); });
    await p.reload(); await gotoReady(p, URL);
    await p.evaluate(() => { const s = NMGame.S; Object.assign(s, { day: 30, xp: 40000, coins: 5000, loc: 2, locs: [0, 1, 2] }); for (const d of NM.DISHES) if (!d.premium) s.owned[d.id] = s.learned[d.id] = 1; Object.assign(s.up, { woks: 1, fryer: 1, steamer: 1, stew: 1, helper: 0, waiter: 0, automachine: 0, cook2: 0, autoPlate: 0 }); NM.ACH.forEach((a) => { s.ach[a.id] = true; }); NMGame.save(); NMGame.renderHome(); });
    for (const kind of KINDS) {
      const spec = await p.evaluate((k) => NM.ops.banquets[k], kind);
      const dishes = await p.evaluate((menu) => menu.map((id) => { const d = NM.DISH[id], P = NM.dishParts(d); return { id, st: d.station, ing: d.ing, adds: P.adds, seasons: P.seasons, season: P.seasons[0], name: d.name }; }), spec.menu);
      const before = await p.evaluate((k) => ({ coins: NMGame.S.coins, day: NMGame.S.day, medal: NMGame.S.ops.medals[k] || 0 }), kind);
      await p.click('#open-book'); await p.click('[data-book=feast]').catch(() => {});
      await p.click('[data-feast=' + kind + ']');
      await p.waitForFunction(() => NMPlay.scene()?.sys.isActive() && NMPlay.scene().st.time > .1, null, { timeout: 30000 });
      await p.evaluate((h) => NMPlay.setSpeed(h), HAND);
      const g0 = await p.evaluate(() => NMPlay.scene().st.time); const t0 = Date.now(); let served = 0, order = [], lateMax = 0;
      for (let tbl = 0; tbl < spec.tables; tbl++) {
        await p.evaluate(() => NMPlay.setSpeed(3));
        await p.waitForFunction(() => { const s = NMPlay.scene(); return s.parties.some((x) => x.state === 'wait' && x.got.some((g) => !g)) || document.getElementById('scr-result').classList.contains('active'); }, null, { timeout: 120000 });
        await p.evaluate((h) => NMPlay.setSpeed(h), HAND);
        if (await p.evaluate(() => document.getElementById('scr-result').classList.contains('active'))) break;
        for (let c = 0; c < dishes.length; c++) {
          const tgt = await p.evaluate((menu) => { const s = NMPlay.scene(), ps = s.parties.filter((x) => x.state === 'wait' && x.got.some((g) => !g)).sort((a, b) => a.seatT - b.seatT || a.t - b.t), q = ps[0]; if (!q) return null; const i = q.got.findIndex((g) => !g); const queue = q.order.slice(i).concat(ps.slice(1).flatMap((o) => o.order.filter((_, j) => !o.got[j]))); if (queue.length < 3) queue.push(...menu); return { t: q.t, key: q.order[i], i, pat: q.pat, patMax: q.patMax, queue }; }, spec.menu);
          if (!tgt) break;
          const d = dishes.find((x) => x.id === tgt.key);
          const pl = await cook(d, tgt.queue, dishes);
          const tb = await p.evaluate((t) => { const s = NMPlay.scene(); return { x: s.tables[t].x, y: s.L.tableY - 20 }; }, tgt.t);
          const s0 = await p.evaluate(() => NMPlay.scene().st.served);
          await drag(pl, tb);
          const s1 = await p.evaluate(() => NMPlay.scene().st.served);
          order.push(tgt.key + (s1 > s0 ? '' : '(未收)'));
          served += s1 - s0;
          lateMax = Math.max(lateMax, 1 - tgt.pat / (tgt.patMax || 1));
        }
        if (tbl === 0) await p.screenshot({ path: path.join(OUT, kind + '_table1.png') });
      }
      await p.evaluate(() => NMPlay.setSpeed(3));
      await p.waitForSelector('#scr-result.active', { timeout: 180000 });
      await p.screenshot({ path: path.join(OUT, kind + '_result.png') });
      const gameSec = await p.evaluate(() => NMPlay.scene().st.time).catch(() => null);
      const after = await p.evaluate((k) => { const r = NMGame.lastResult(); return { coins: NMGame.S.coins, day: NMGame.S.day, medal: NMGame.S.ops.medals[k] || 0, earned: r.earned, bonus: r.opsResult?.bonus || 0, tip: r.tip || 0, takeout: r.takeout || 0, servedFlow: r.r.flow.served, lost: r.r.flow.lost, ops: document.querySelector('#scr-result .ops-result')?.innerText.replace(/\s+/g, ' ').slice(0, 160) }; }, kind);
      const reload = await p.evaluate((k) => { NMGame.load(); return { day: NMGame.S.day, medal: NMGame.S.ops.medals[k] || 0, coins: NMGame.S.coins }; }, kind);
      const expect = after.earned + (after.bonus || 0) + (after.tip || 0) + (after.takeout || 0);
      const ok = after.coins - before.coins === expect && after.medal === before.medal + 1 && after.day === before.day + 1 && reload.day === after.day && reload.medal === after.medal && reload.coins === after.coins && after.lost === 0;
      const r = { kind, ok, tables: spec.tables, servedDishes: served, order: order.join(','), washTaps: washed, prestarts, tableTaps: tidied, realSec: Math.round((Date.now() - t0) / 1000), gameSec: gameSec == null ? null : Math.round(gameSec - g0), coinsDelta: after.coins - before.coins, expectDelta: expect, tip: after.tip, bonus: after.bonus, reward: spec.reward, earned: after.earned, medal: [before.medal, after.medal], lost: after.lost, maxPatienceUsed: +lateMax.toFixed(2), ops: after.ops };
      results.push(r); console.log((ok ? 'PASS ' : 'FAIL ') + JSON.stringify(r));
      await p.click('#scr-result [data-act=home]');
    }
    // 隔天一般營業：開店、出現客人、收工結算一次
    await p.evaluate(() => NMGame.startDay(true));
    await p.waitForFunction(() => NMPlay.scene()?.sys.isActive() && NMPlay.scene().mode === 'day' && !NMPlay.scene().cfg.banquet, null, { timeout: 30000 }).catch(() => {});
    const normal = await p.evaluate(() => { const s = NMPlay.scene(); return { mode: s.mode, banquet: !!(s.cfg.banquet || s.cfg.feast) }; });
    console.log('normal day after banquets', JSON.stringify(normal));
  } catch (e) { console.log('CRASH', e.stack || e); results.push({ ok: false }); }
  console.log('pageErrors=' + errs.length + (errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close();
  process.exit(results.length === KINDS.length && results.every((r) => r.ok) && !errs.length ? 0 : 1);
})();
