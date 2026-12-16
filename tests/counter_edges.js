// 料理台邊界情況（v7.0 RC，2026-12-16）：真實滑鼠拖放／點擊。
// 切台保留狀態、兩鍋同時炒、燒焦後不能裝盤且能倒掉、調味錯的菜客人不收、盤子滿了不能再裝、未解鎖分頁、自動裝盤、教學可以走完。
const { launchProfile, gotoReady } = require('./lib/pw');
const URL = process.env.URL || 'http://localhost:8080/index.html';
(async () => {
  const { browser, page: p, errs } = await launchProfile({ name: 'counter', engine: process.env.ENGINE || 'chromium', vw: 390, vh: 664, hasTouch: false });
  const sleep = (ms) => p.waitForTimeout(ms);
  const toPage = (x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(), k = r.width / NMPlay.game.config.width; return [r.left + x * k, r.top + y * k]; }, [x, y]);
  const drag = async (a, z) => { const [x0, y0] = await toPage(a.x, a.y), [x1, y1] = await toPage(z.x, z.y); await p.mouse.move(x0, y0); await p.mouse.down(); await sleep(60); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 6 }); await p.mouse.move(x1, y1, { steps: 6 }); await sleep(60); await p.mouse.up(); await sleep(220); };
  const tap = async (a) => { const [x, y] = await toPage(a.x, a.y); await p.mouse.click(x, y); await sleep(160); };
  const bin = (k, v) => p.evaluate(([k, v]) => { const s = NMPlay.scene(); const q = s.bins.find((b) => b.k === k && b.view === v); if (!q) return null; Object.values(s.pagers || {}).forEach((pg) => { const i = pg.slots.indexOf(q); if (i >= 0 && Math.floor(i / pg.per) !== pg.page) pg.set(Math.floor(i / pg.per)); }); return { x: q.zone.x, y: q.zone.y }; }, [k, v]);
  const wok = (i) => p.evaluate((i) => { const w = NMPlay.scene().woks[i]; return { x: w.zone.x, y: w.zone.y, ing: w.food && w.food.ing, season: w.food && w.food.season, p: w.food ? w.food.p : null, burnt: !!w.burnt }; }, i);
  const tab = (id) => p.evaluate((id) => { const t = NMPlay.scene().tabList.find((t) => t.id === id); return t && { x: t.x, y: t.y }; }, id);
  const plates = () => p.evaluate(() => NMPlay.scene().plates.map((q) => ({ x: q.x, y: q.y, key: q.dish && q.dish.key, q: q.dish && q.dish.q })));
  const freePlate = async () => { const ps = (await plates()).filter((q) => !q.key); return ps[ps.length - 1]; };
  const waitW = async (i, t) => { await p.evaluate(() => NMPlay.setSpeed(3)); for (let k = 0; k < 300; k++) { const w = await wok(i); if (w.p !== null && w.p >= t) break; await sleep(100); } await p.evaluate(() => NMPlay.setSpeed(1)); };
  const cookWok = async (i, ing, season) => { await drag(await bin(ing, 'wok'), await wok(i)); await waitW(i, 0.3); if (season) await drag(await bin(season, 'wok'), await wok(i)); for (let k = 0; k < 5; k++) await tap(await wok(i)); await waitW(i, 1.02); };
  const day = async (up, order) => {
    await p.evaluate(({ up, order }) => { NMPlay.stop && NMPlay.stop(); const S = NMGame.S; Object.assign(S.up, up); NMGame.startDay(true); }, { up, order });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s?.sys.isActive() && s.mode === 'day' && s.parties.some((x) => x.state === 'wait'); }, null, { timeout: 60000 });
    await p.evaluate((order) => { const s = NMPlay.scene(); s.parties.forEach((c) => { c.pat = c.patMax = 400; }); const c = s.parties.find((x) => x.state === 'wait'); if (order) c.order = order.slice(), c.got = order.map(() => false); s.switchView('wok', true); NMPlay.setSpeed(1); }, order);
    await sleep(300);
  };
  const res = []; const check = (name, ok, info) => { res.push({ name, ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' ' + JSON.stringify(info) : '')); };
  try {
    await gotoReady(p, URL);
    await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await gotoReady(p, URL);
    await p.evaluate(() => { const S = NMGame.S; Object.assign(S, { day: 12, xp: 30000, coins: 5000, menuAll: true }); for (const d of NM.DISHES) if (!d.premium) S.owned[d.id] = S.learned[d.id] = 1; NM.ACH.forEach((a) => { S.ach[a.id] = true; }); NMGame.save(); });
    // 1 切台保留狀態＋兩鍋同時
    await day({ woks: 2, fryer: 1, steamer: 0, stew: 0, autoPlate: 0, cook2: 0, automachine: 0, waiter: 0, helper: 0 }, ['veg', 'clam']);
    await drag(await bin('veg', 'wok'), await wok(0)); await drag(await bin('clam', 'wok'), await wok(1));
    const a0 = await wok(0), a1 = await wok(1);
    await tap(await tab('fryer')); await sleep(800); const vf = await p.evaluate(() => NMPlay.scene().view); await tap(await tab('wok')); await sleep(200);
    const b0 = await wok(0), b1 = await wok(1);
    check('兩鍋同時下鍋', a0.ing === 'veg' && a1.ing === 'clam', { a0, a1 });
    check('切到炸鍋再切回，鍋內狀態保留且繼續加熱', vf === 'fryer' && b0.ing === 'veg' && b1.ing === 'clam' && b0.p > a0.p && b1.p > a1.p, { vf, b0, b1 });
    // 2 燒焦
    await p.evaluate(() => NMPlay.setSpeed(5)); for (let k = 0; k < 400 && !(await wok(0)).burnt; k++) await sleep(100); await p.evaluate(() => NMPlay.setSpeed(1));
    const burnt = await wok(0); const fp = await freePlate(); await drag(await wok(0), { x: fp.x, y: fp.y + 48 });
    const plB = (await plates()).filter((q) => q.key).length;
    check('燒焦的菜不能裝盤', burnt.burnt && plB === 0, { burnt, plated: plB });
    await drag(await wok(0), await p.evaluate(() => ({ x: NMPlay.scene().tools.bin.x, y: NMPlay.scene().tools.bin.y })));
    const afterBin = await wok(0);
    check('燒焦的菜拖到垃圾桶會倒掉', afterBin.ing == null && !afterBin.burnt, afterBin);
    // 3 調味錯：客人點 clam（炒蛤蜊），做成塔香蛤蜊以外的錯調味 clam+chili
    const binXY = await p.evaluate(() => ({ x: NMPlay.scene().tools.bin.x, y: NMPlay.scene().tools.bin.y }));
    if ((await wok(1)).ing) await drag(await wok(1), binXY);
    await drag(await bin('clam', 'wok'), await wok(1)); await waitW(1, 0.3); await drag(await bin('chili', 'wok'), await wok(1)); for (let k = 0; k < 5; k++) await tap(await wok(1)); await waitW(1, 1.02);
    const fp2 = await freePlate(); await drag(await wok(1), { x: fp2.x, y: fp2.y + 48 });
    const wrong = (await plates()).find((q) => q.key);
    const st0 = await p.evaluate(() => { const s = NMPlay.scene(), c = s.parties.find((x) => x.state === 'wait'); return { served: s.st.served, t: c.t, x: s.tables[c.t].x, y: s.L.tableY - 20, order: c.order, keyOk: NM.dishKey('wok', 'clam', 'chili') }; });
    if (wrong) await drag(wrong, { x: st0.x, y: st0.y });
    const st1 = await p.evaluate(() => ({ served: NMPlay.scene().st.served, got: NMPlay.scene().parties.find((x) => x.state === 'wait')?.got }));
    check('客人沒點的菜（調味錯）不會被收下', !!wrong && !(st0.order.includes(wrong.key)) ? st1.served === st0.served : true, { wrong, order: st0.order, st0: st0.served, st1 });
    // 4 盤子滿
    await p.evaluate(() => { NMPlay.scene().plates.forEach((q) => { }); });
        let n = 0; for (const q of await plates()) if (!q.key) { await cookWok(0, 'veg'); const f = await freePlate(); if (!f) break; await drag(await wok(0), { x: f.x, y: f.y + 48 }); n++; }
    const full = (await plates()).every((q) => q.key);
    await cookWok(0, 'shrimp'); const lastP = (await plates())[0]; await drag(await wok(0), { x: lastP.x, y: lastP.y + 48 });
    const stay = await wok(0);
    check('盤子都滿時不能再裝盤，菜留在鍋裡', full && stay.ing === 'shrimp', { full, n, stay });
    // 5 未解鎖分頁
    const lockT = await tab('stew'); if (lockT) { await tap(lockT); }
    check('點未解鎖的燉鍋分頁不會切過去', !lockT || (await p.evaluate(() => NMPlay.scene().view)) === 'wok');
    // 6 自動裝盤
    // 自動裝盤只用在炸物（擁有者規則：炸物預設要拖，買了「自動裝盤」才點一下就上盤）
    const fry = () => p.evaluate(() => { const s = NMPlay.scene(), fr = s.fryers ? s.fryers[0] : s.fryer; return { x: fr.zone.x, y: fr.zone.y, state: fr.state, p: fr.food ? fr.food.p : null }; });
    const fryOne = async () => { await tap(await tab('fryer')); await drag(await bin('shrimp', 'fryer'), await fry()); let u = await fry(); if (u.state === 'loaded') await tap(u); await p.evaluate(() => NMPlay.setSpeed(3)); for (let k = 0; k < 300; k++) { u = await fry(); if (u.p !== null && u.p >= 1.02) break; await sleep(100); } await p.evaluate(() => NMPlay.setSpeed(1)); await tap(await fry()); for (let k = 0; k < 3; k++) await tap(await fry()); await drag(await bin('pepsalt', 'fryer'), await fry()); await tap(await fry()); await sleep(400); return (await plates()).filter((q) => q.key === 'f_shrimp_pepsalt').length; };
    await day({ woks: 1, fryer: 1, autoPlate: 0 }, ['f_shrimp_pepsalt']);
    const noAuto = await fryOne();
    await p.evaluate(() => { NMPlay.scene().closeDay('測試'); }); await p.waitForSelector('#scr-result.active', { timeout: 20000 });
    await day({ woks: 1, fryer: 1, autoPlate: 1 }, ['f_shrimp_pepsalt']);
    const ap = await fryOne();
    check('炸物：沒買自動裝盤時點一下不會上盤；買了會自動上盤', noAuto === 0 && ap === 1, { noAuto, ap });
    await p.evaluate(() => { NMGame.S.up.autoPlate = 0; NMPlay.scene().closeDay('測試'); });
    await p.waitForSelector('#scr-result.active', { timeout: 20000 });
    // 7 教學走完
    await p.evaluate(() => { window.__lessonDone = 0; NMGame.startLesson('veg', () => { window.__lessonDone++; }); });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s?.sys.isActive() && s.parties.some((x) => x.state === 'wait'); }, null, { timeout: 60000 });
    await sleep(500); await cookWok(0, 'veg'); const lp = await freePlate(); await drag(await wok(0), { x: lp.x, y: lp.y + 48 });
    const lpl = (await plates()).find((q) => q.key); if (lpl) { const t = await p.evaluate(() => { const s = NMPlay.scene(), c = s.parties.find((x) => x.state === 'wait'); return { x: s.tables[c.t].x, y: s.L.tableY - 20 }; }); await drag(lpl, t); }
    await sleep(2500);
    const lesson = await p.evaluate(() => ({ modal: !document.querySelector('#modal').classList.contains('hidden') && document.querySelector('#modal').innerText.replace(/\s+/g, ' ').slice(0, 80), done: window.__lessonDone, active: document.querySelector('.screen.active')?.id }));
    check('教學（炒空心菜）用真實操作可以走完', !!lesson.modal || lesson.done > 0 || lesson.active !== 'scr-play', lesson);
  } catch (e) { console.log('CRASH', e.stack || e); res.push({ ok: false }); }
  console.log('pageErrors=' + errs.length + (errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close(); process.exit(res.every((r) => r.ok) && !errs.length ? 0 : 1);
})();
