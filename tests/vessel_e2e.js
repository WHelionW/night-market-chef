// 出菜器皿端到端：每道菜在每個店面驗證器皿；真的做菜→裝盤→上桌收款；洗碗再裝；切台；4 格滿；存檔重載；食譜書／點單。
// 用法：URL=http://localhost:8765/index.html node tests/vessel_e2e.js
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 844);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: process.env.CANVAS ? ['--disable-webgl'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const pageErrors = []; const cons = [];
  p.on('pageerror', (e) => pageErrors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') cons.push(m.text()); });
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });

  const fail = (m) => { console.error('FAIL', m); process.exitCode = 1; };
  const sleep = (ms) => p.waitForTimeout(ms);
  const unlock = () => p.evaluate(() => {
    const S = NMGame.S;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    Object.assign(S.up, { fryer: 1, steamer: 1, stew: 1, cold: 1, plates: 2, porcelain: 0, dishwasher: 1, woks: 1 });
    S.xp = 30000; S.day = 12; S.menuAll = true; S.locs = NM.LOCS.map((_, i) => i); S.iap.pack_harbor = true;
    S.hints = Object.assign(S.hints || {}, { drag: 1, oil: 1, toss: 1, plate: 1, tab: 1, season: 1 });
    NMGame.save();
  });
  await unlock();

  const playLive = () => p.waitForFunction(() => {
    const s = NMPlay.scene();
    return !!(s && s.sys && s.sys.isActive() && s.plates && s.plates[0] && s.plates[0].img && s.plates[0].img.active && s.st && s.st.time > 0.2 && s.st.time < 12);
  }, null, { timeout: 30000 });
  const startDayLive = async () => {
    await p.evaluate(() => { if (NMPlay.stop) NMPlay.stop(); NMGame.startDay(true); });
    await playLive();
  };
  const startPracticeLive = async (id) => {
    await p.evaluate((id) => { if (NMPlay.stop) NMPlay.stop(); NMGame.startPractice(id); }, id);
    await p.waitForFunction(() => {
      const s = NMPlay.scene();
      return !!(s && s.sys && s.sys.isActive() && s.parties && s.parties.some((x) => x.state === 'wait') && s.plates && s.plates[0] && s.plates[0].img && s.plates[0].img.active);
    }, null, { timeout: 30000 });
  };

  const dishes = await p.evaluate(() => NM.DISHES.filter((d) => !d.beer && !d.drink && d.station).map((d) => {
    const P = NM.dishParts(d);
    return { id: d.id, st: d.station, ing: d.ing, adds: P.adds, seasons: P.seasons, name: d.name, vessel: NM.vesselOf(d) };
  }));
  const locs = await p.evaluate(() => NM.LOCS.map((l, i) => ({ i, id: l.id, name: l.name })));

  // ---- 每個店面 × 每一道菜：putOnPlate（版面／器皿；做菜本體與店面無關）----
  let storeN = 0;
  for (const loc of locs) {
    await p.evaluate((i) => { NMGame.S.loc = i; NMGame.save(); }, loc.i);
    await startDayLive();
    const eligible = await p.evaluate(() => {
      const locIdx = NMGame.S.loc || 0;
      return NM.DISHES.filter((d) => !d.beer && !d.drink && d.station && ((NM.DISH_LOC[d.id] || 0) <= locIdx)).map((d) => d.id);
    });
    const r = await p.evaluate((ids) => {
      const s = NMPlay.scene();
      s.paused = true; s.time.timeScale = 0;
      try { s.tweens.killAll(); } catch (e) {}
      const fails = [];
      ids.forEach((id) => {
        const d = NM.DISH[id], q = s.plates[0];
        if (q.dish) s.clearPlate(q);
        s.putOnPlate(q, { key: id, ing: d.ing, season: d.season, q: '完美', tosses: 3, wokhei: false, img: NM.dishImg(d) });
        const want = NM.vesselTex(NM.vesselOf(d) || 'plate', s.cfg.porcelain);
        const got = q.vesselKey || (q.img && q.img.texture && q.img.texture.key);
        if (got !== want) fails.push(`${id} vessel ${got} != ${want}`);
        if (!q.food || !q.food.active) fails.push(`${id} missing food`);
        const kind = NM.vesselOf(d) || 'plate';
        if (kind !== 'plate' && !(q.front && q.front.active)) fails.push(`${id} missing front`);
        if (kind === 'plate' && q.front) fails.push(`${id} plate has front`);
        const wantBroth = NM.brothTex(d);
        if (wantBroth && !(q.broth && q.broth.active && q.broth.texture.key === wantBroth)) fails.push(`${id} missing broth`);
        if (!wantBroth && q.broth) fails.push(`${id} unexpected broth`);
        if (q.lbl && Math.abs(q.lbl.x - q.x) > 1) fails.push(`${id} pill`);
        s.clearPlate(q);
        if (q.dish || q.food || q.lbl || q.front || q.broth) fails.push(`${id} leftover after clear`);
        if ((q.vesselKey || q.img.texture.key) !== 'plate') fails.push(`${id} empty slot not plate`);
      });
      return { n: ids.length, fails };
    }, eligible);
    storeN += r.n;
    (r.fails || []).forEach((m) => fail(`store ${loc.id}: ${m}`));
    console.log(`STORE ${loc.name} ${r.n} dishes ok`);
    await p.evaluate(() => NMPlay.stop());
  }

  // ---- 真的做菜：每一道 → 裝盤 → 端給客人 → 有入帳 ----
  const toPage = (x, y) => p.evaluate(([x, y]) => {
    const c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(), k = r.width / NMPlay.game.config.width;
    return [r.left + x * k, r.top + y * k];
  }, [x, y]);
  const drag = async (a, z) => {
    const [x0, y0] = await toPage(a.x, a.y), [x1, y1] = await toPage(z.x, z.y);
    await p.mouse.move(x0, y0); await p.mouse.down(); await sleep(50);
    await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 5 });
    await p.mouse.move(x1, y1, { steps: 5 }); await sleep(60); await p.mouse.up(); await sleep(220);
  };
  const tap = async (a) => { const [x, y] = await toPage(a.x, a.y); await p.mouse.click(x, y); await sleep(140); };
  const binPos = (k, v) => p.evaluate(([k, v]) => {
    const s = NMPlay.scene(); const q = s.bins.find((b) => b.k === k && b.view === v); if (!q) return null;
    Object.values(s.pagers || {}).forEach((pg) => { const i = pg.slots.indexOf(q); if (i >= 0 && Math.floor(i / pg.per) !== pg.page) pg.set(Math.floor(i / pg.per)); });
    return { x: q.zone.x, y: q.zone.y };
  }, [k, v]);
  const unit = (st) => p.evaluate((st) => {
    const s = NMPlay.scene();
    const u = st === 'wok' ? s.woks[0] : st === 'fryer' ? (s.fryers ? s.fryers[0] : s.fryer) : st === 'cold' ? s.coldBoard : s.pots[st][0];
    const z = u.zone; return { x: z.x, y: z.y, state: u.state, p: u.food ? u.food.p : null, shakes: u.food ? u.food.shakes : null, season: u.food ? u.food.season : null };
  }, st);
  const waitP = async (st, target) => {
    await p.evaluate(() => NMPlay.setSpeed(3));
    for (let i = 0; i < 200; i++) { const u = await unit(st); if (u.p !== null && u.p >= target) break; await sleep(80); }
    await p.evaluate(() => NMPlay.setSpeed(1));
  };

  const cookRes = [];
  for (const d of dishes) {
    if (ONLY && !ONLY.includes(d.id)) continue;
    const r = { id: d.id, name: d.name, st: d.st, vessel: d.vessel };
    try {
      await startPracticeLive(d.id);
      await sleep(250);
      const v = d.st;
      if (v === 'wok') {
        await drag(await binPos(d.ing, 'wok'), await unit('wok'));
        for (const a of d.adds) await drag(await binPos(a, 'wok'), await unit('wok'));
        await waitP('wok', 0.3);
        for (const sn of d.seasons) await drag(await binPos(sn, 'wok'), await unit('wok'));
        for (let i = 0; i < 5; i++) await tap(await unit('wok'));
        await waitP('wok', 1.02);
      } else if (v === 'fryer') {
        await drag(await binPos(d.ing, 'fryer'), await unit('fryer'));
        let u = await unit('fryer'); if (u.state === 'loaded') await tap(u);
        await waitP('fryer', 1.02);
        await tap(await unit('fryer'));
        for (let i = 0; i < 3; i++) await tap(await unit('fryer'));
        if (d.seasons[0]) await drag(await binPos(d.seasons[0], 'fryer'), await unit('fryer'));
      } else if (v === 'cold') {
        await drag(await binPos(d.ing, 'cold'), await unit('cold'));
        if (d.seasons[0]) await drag(await binPos(d.seasons[0], 'cold'), await unit('cold'));
      } else {
        await drag(await binPos(d.ing, v), await unit(v));
        if (d.seasons[0]) await drag(await binPos(d.seasons[0], v), await unit(v));
        await waitP(v, 1.02);
      }
      const bubble = await p.evaluate((id) => {
        const s = NMPlay.scene(), party = s.parties.find((x) => x.state === 'wait'), d = NM.DISH[id];
        const ic = party && party.icons && party.icons[0], plated = ic && ic.parts && ic.parts[0];
        const v = plated && plated.vessel, f = plated && plated.food;
        return {
          order: party && party.order && party.order[0],
          vessel: v && v.texture && v.texture.key,
          want: NM.vesselTex(NM.vesselOf(d) || 'plate', s.cfg.porcelain),
          food: f && f.texture && f.texture.key,
          foodWant: NM.dishImg(d),
        };
      }, d.id);
      r.bubbleOk = !!(bubble && bubble.order === d.id && bubble.vessel === bubble.want && bubble.food === bubble.foodWant);
      if (!r.bubbleOk) r.bubble = bubble;

      const plate = await p.evaluate(() => { const s = NMPlay.scene(), fr = s.plates.filter((x) => !x.dish), q = fr[fr.length - 1]; return { x: q.x, y: q.y }; });
      await drag(await unit(v), { x: plate.x, y: plate.y + 48 });
      const pl = await p.evaluate(() => {
        const s = NMPlay.scene(), q = s.plates.find((x) => x.dish);
        if (!q) return null;
        const d = NM.DISH[q.dish.key];
        return { key: q.dish.key, vessel: q.vesselKey, want: NM.vesselTex(NM.vesselOf(d) || 'plate', s.cfg.porcelain), food: q.food && q.food.texture.key, x: q.x, y: q.y };
      });
      r.plated = pl && pl.key; r.vesselOk = !!(pl && pl.vessel === pl.want);
      if (pl) {
        const t = await p.evaluate(() => { const s = NMPlay.scene(), party = s.parties.find((x) => x.state === 'wait'), t = s.tables[party.t]; return { x: t.x, y: s.L.tableY - 20 }; });
        await drag({ x: pl.x, y: pl.y }, t);
        const after = await p.evaluate(() => {
          const s = NMPlay.scene();
          return { served: s.st.served, empty: s.plates.every((q) => !q.dish), grade: s.lastGrade && s.lastGrade.q, stars: s.lastGrade && s.lastGrade.stars };
        });
        r.served = after.served; r.paid = !!after.grade; r.cleared = after.empty; r.grade = after.grade;
      }
      r.ok = r.plated === d.id && r.served >= 1 && r.vesselOk && r.paid && r.cleared && r.bubbleOk;
    } catch (e) { r.err = String(e).slice(0, 180); r.ok = false; }
    cookRes.push(r);
    console.log(`${r.ok ? 'PASS' : 'FAIL'} cook ${d.st.padEnd(7)} ${d.id.padEnd(18)} ${d.name} vessel=${r.vesselOk} plated=${r.plated} served=${r.served}${r.err ? ' ' + r.err : ''}`);
    await p.evaluate(() => NMPlay.stop());
    await sleep(120);
  }
  cookRes.filter((r) => !r.ok).forEach((r) => fail(`cook ${r.id} ${r.err || ''}`));

  // ---- 洗碗再裝：沒有殘留 sprite、沒有雙器皿 ----
  await unlock();
  await startDayLive();
  const replate = await p.evaluate(() => {
    const s = NMPlay.scene(); s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    const count = () => {
      let food = 0, lbl = 0, front = 0, broth = 0;
      s.plates.forEach((q) => { if (q.food && q.food.active) food++; if (q.lbl && q.lbl.active) lbl++; if (q.front && q.front.active) front++; if (q.broth && q.broth.active) broth++; });
      return { food, lbl, front, broth, dishes: s.plates.filter((q) => q.dish).length };
    };
    const d = NM.DISH.c_cucumber_sesame;
    s.putOnPlate(s.plates[0], { key: d.id, ing: d.ing, season: d.season, q: '完美', tosses: 3, wokhei: false, img: NM.dishImg(d) });
    const afterFirst = count();
    s.clearPlate(s.plates[0]);
    const afterClear = count();
    if (s.dishes) { s.dishes.dirty = 1; s.dishes.clean = 4; s.washPlate(true); }
    s.putOnPlate(s.plates[0], { key: d.id, ing: d.ing, season: d.season, q: '完美', tosses: 3, wokhei: false, img: NM.dishImg(d) });
    const afterRe = count();
    const vN = s.plates.filter((q) => q.img && q.img.active).length;
    return { afterFirst, afterClear, afterRe, vN, vessel: s.plates[0].vesselKey };
  });
  if (replate.afterFirst.food !== 1 || replate.afterFirst.dishes !== 1) fail('replate first ' + JSON.stringify(replate.afterFirst));
  if (replate.afterClear.food !== 0 || replate.afterClear.lbl !== 0 || replate.afterClear.front !== 0 || replate.afterClear.broth !== 0 || replate.afterClear.dishes !== 0) fail('leftover after clear ' + JSON.stringify(replate.afterClear));
  if (replate.afterRe.food !== 1 || replate.afterRe.dishes !== 1) fail('replate second ' + JSON.stringify(replate.afterRe));
  if (replate.vN !== 4) fail('vessel sprites on pass ' + replate.vN + ' (want 4 empty+filled slots, one each)');

  // ---- 4 格裝滿再上菜；切料理台菜還在；真的端出去入帳 ----
  await startDayLive();
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.sys && s.sys.isActive() && s.mode === 'day' && s.plates && s.plates.length === 4 && s.parties && s.parties.some((x) => x.state === 'wait'); }, null, { timeout: 30000 });
  const fourKeys = ['veg_garlic', 'c_tofu_soy', 's_clam', 'st_clam_garlic'];
  const four = await p.evaluate((keys) => {
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    const party = s.parties.find((x) => x.state === 'wait');
    if (!party) return { err: 'no waiting party' };
    party.order = keys.slice(); party.got = keys.map(() => false);
    if (party.ticket && party.ticket.destroy) party.ticket.destroy();
    s.makeTicket(party); s.layoutTickets();
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    keys.forEach((id, i) => {
      const d = NM.DISH[id];
      s.putOnPlate(s.plates[i], { key: id, ing: d.ing, season: d.season, q: '完美', tosses: 3, wokhei: false, img: NM.dishImg(d) });
    });
    const before = s.plates.map((q) => q.dish && q.dish.key);
    s.switchView('fryer', true);
    const after = s.plates.map((q) => q.dish && q.dish.key);
    const vessels = s.plates.map((q) => q.vesselKey);
    const bubbles = (party.icons || []).map((ic) => {
      const plated = ic.parts && ic.parts[0];
      return plated && plated.vessel && plated.vessel.texture && plated.vessel.texture.key;
    });
    return { before, after, vessels, same: before.join() === after.join(), t: party.t, bubbles };
  }, fourKeys);
  if (four.err) fail('four-slot ' + four.err);
  if (!four.same) fail('switching station dropped plated food ' + JSON.stringify(four));
  if (four.bubbles.filter(Boolean).length !== 4) fail('order bubbles missing vessels ' + JSON.stringify(four.bubbles));
  const table = await p.evaluate((ti) => { const s = NMPlay.scene(), t = s.tables[ti]; return { x: t.x, y: s.L.tableY - 20 }; }, four.t);
  const slots = await p.evaluate(() => NMPlay.scene().plates.map((q) => ({ x: q.x, y: q.y, key: q.dish && q.dish.key })));
  await p.evaluate(() => { const s = NMPlay.scene(); s.paused = false; s.time.timeScale = 1; });
  for (const sl of slots) {
    if (!sl.key) continue;
    await drag({ x: sl.x, y: sl.y }, table);
  }
  const served4 = await p.evaluate(() => {
    const s = NMPlay.scene();
    const party = s.parties.find((x) => x.t === s.tables.find((t) => t.party).t) || s.parties[0];
    return {
      nPlated: s.plates.filter((q) => q.dish).length,
      served: s.st.served,
      bill: party && party.bill,
      empty: s.plates.every((q) => !q.dish),
      vessels: s.plates.map((q) => q.vesselKey || (q.img && q.img.texture && q.img.texture.key)),
    };
  });
  if (served4.served < 4 || served4.bill <= 0 || !served4.empty) fail('need 4 served+paid ' + JSON.stringify(served4));
  if (served4.vessels.some((v) => v !== 'plate')) fail('empty slots not plate after 4-serve ' + JSON.stringify(served4.vessels));

  // ---- 共用餐具池：盤／碗／蒸籠／砂鍋／炒飯都扣 1、洗回 1；髒堆疊畫對應器皿 ----
  await startDayLive();
  const pool = await p.evaluate(() => {
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    const d = s.dishes;
    if (!d) return { err: 'no dishes pool' };
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    d.clean = 8; d.dirty = 0; d.dirtyKinds = [];
    const keys = ['veg', 'st_clam_garlic', 's_crab', 'st_lamb'];
    const wantKind = { veg: 'plate', st_clam_garlic: 'bowl', s_crab: 'steamer', st_lamb: 'claypot' };
    const plated = keys.map((id, i) => {
      const rec = NM.DISH[id];
      const ok = s.havePlate(true);
      s.putOnPlate(s.plates[i], { key: id, ing: rec.ing, season: rec.season, q: '完美', tosses: 3, wokhei: false, img: NM.dishImg(rec) });
      return { id, ok, kind: s.plates[i].vesselKind, want: wantKind[id], clean: d.clean };
    });
    const afterPlate = { clean: d.clean, dirty: d.dirty, kinds: plated.map((x) => x.kind) };
    keys.forEach((_, i) => {
      const vk = s.plates[i].vesselKind;
      s.clearPlate(s.plates[i]);
      s.plateDirty(vk);
    });
    const afterDirty = { clean: d.clean, dirty: d.dirty, dirtyKinds: (d.dirtyKinds || []).slice() };
    const stackTex = (s.sink && s.sink.stack && s.sink.stack.list || []).map((im) => im.texture && im.texture.key);
    while (d.dirty > 0) s.washPlate(true);
    const afterWash = { clean: d.clean, dirty: d.dirty, dirtyKinds: (d.dirtyKinds || []).slice() };
    const rice = NM.DISH.rice_garlic;
    const riceOk = s.havePlate(true);
    s.putOnPlate(s.plates[0], { key: rice.id, ing: rice.ing, season: rice.season, q: '完美', tosses: 3, wokhei: false, img: NM.dishImg(rice) });
    const riceKind = s.plates[0].vesselKind;
    const afterRice = { clean: d.clean, kind: riceKind };
    const lbl = s.sink && s.sink.cleanLbl && s.sink.cleanLbl.text;
    return { plated, afterPlate, afterDirty, afterWash, afterRice, riceOk, stackTex, lbl };
  });
  if (pool.err) fail('pool ' + pool.err);
  if (pool.afterPlate.clean !== 4) fail('mixed plate should consume 4 from 8 ' + JSON.stringify(pool.afterPlate));
  if (pool.plated.some((x) => x.kind !== x.want || !x.ok)) fail('mixed vessels ' + JSON.stringify(pool.plated));
  if (pool.afterDirty.dirty !== 4 || pool.afterDirty.clean !== 4) fail('dirty pool ' + JSON.stringify(pool.afterDirty));
  if (pool.afterDirty.dirtyKinds.join() !== 'plate,bowl,steamer,claypot') fail('dirtyKinds ' + JSON.stringify(pool.afterDirty.dirtyKinds));
  if ((pool.stackTex || []).slice(0, 4).join() !== 'plate,vessel_bowl,vessel_steamer,vessel_claypot') fail('dirty stack art ' + JSON.stringify(pool.stackTex));
  if (pool.afterWash.clean !== 8 || pool.afterWash.dirty !== 0) fail('wash return ' + JSON.stringify(pool.afterWash));
  if (!pool.riceOk || pool.afterRice.kind !== 'plate' || pool.afterRice.clean !== 7) fail('fried rice shares pool + plate ' + JSON.stringify(pool.afterRice));
  if (pool.lbl !== '乾淨餐具') fail('sink label ' + pool.lbl);

  // ---- 打烊再開一天：出菜檯清空、器皿是空盤 ----
  await p.evaluate(() => { const s = NMPlay.scene(); s.closeDay('打烊測試'); });
  await p.waitForTimeout(2200);
  await startDayLive();
  const newDay = await p.evaluate(() => {
    const s = NMPlay.scene();
    return {
      empty: s.plates.every((q) => !q.dish && !q.food && !q.lbl),
      vessels: s.plates.map((q) => q.vesselKey || (q.img && q.img.texture && q.img.texture.key)),
      day: NMGame.S.day, served: s.st.served,
    };
  });
  if (!newDay.empty) fail('new day leftover ' + JSON.stringify(newDay));
  if (newDay.vessels.some((v) => v !== 'plate')) fail('new day vessels ' + JSON.stringify(newDay.vessels));
  if (newDay.served !== 0) fail('new day served not 0 ' + JSON.stringify(newDay));

  // ---- 存檔重載：舊存檔沒有 vessel 欄 ----
  const saveBlob = await p.evaluate(() => {
    NMPlay.stop();
    const raw = JSON.parse(localStorage.getItem('nmchef_save_v3'));
    delete raw.vessel;
    Object.keys(raw.owned || {}).forEach((k) => { if (raw.owned[k] && typeof raw.owned[k] === 'object') delete raw.owned[k].vessel; });
    localStorage.setItem('nmchef_save_v3', JSON.stringify(raw));
    return raw;
  });
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  const loaded = await p.evaluate(() => {
    const S = NMGame.S;
    const d = NM.DISH.veg;
    return { coins: S.coins, day: S.day, vessel: NM.vesselOf(d), infer: NM.inferVessel({ station: 'wok', ing: 'veg' }), asset: NM.ASSET_V };
  });
  if (loaded.vessel !== 'plate' || loaded.infer !== 'plate') fail('old save vessel infer ' + JSON.stringify(loaded));
  if (loaded.asset !== '714') fail('ASSET_V ' + loaded.asset);
  console.log('reload ok', loaded.day, 'saveKeys', Object.keys(saveBlob).slice(0, 8).join(','));

  // ---- 食譜書／升級卡／練習菜單：器皿＋食物 ----
  await p.evaluate(() => { const btn = document.querySelector('[data-act="recipes"]'); if (btn) btn.click(); });
  await sleep(400);
  const book = await p.evaluate(() => {
    const plated = document.querySelectorAll('#scr-shop .dimg.plated').length;
    const vsl = document.querySelectorAll('#scr-shop .dimg.plated img.vsl').length;
    const food = document.querySelectorAll('#scr-shop .dimg.plated img.food').length;
    const srcs = [...document.querySelectorAll('#scr-shop .dimg.plated img.food')].slice(0, 8).map((im) => (im.getAttribute('src') || ''));
    const vslSrcs = [...document.querySelectorAll('#scr-shop .dimg.plated img.vsl')].slice(0, 8).map((im) => (im.getAttribute('src') || ''));
    return { plated, vsl, food, tab: document.body.innerText.includes('食譜'), srcs, vslSrcs };
  });
  if (book.plated < 10 || book.vsl < 10 || book.food !== book.vsl) fail('recipe book icons ' + JSON.stringify(book));
  if (book.srcs.some((s) => /vessel_|\/plate\.webp/.test(s))) fail('recipe food src is a vessel ' + book.srcs.join(','));
  if (!book.vslSrcs.some((s) => /vessel_|plate\.webp/.test(s))) fail('recipe vessels missing ' + book.vslSrcs.join(','));

  await p.evaluate(() => { const t = document.querySelector('[data-tab="kitchen"]'); if (t) t.click(); });
  await sleep(200);
  const kitchen = await p.evaluate(() => document.body.innerText.includes('盤子升級') && document.body.innerText.includes('出菜盤'));
  if (!kitchen) fail('kitchen upgrade cards missing porcelain/plates');

  await p.evaluate(() => { const b = document.querySelector('[data-act="home"]'); if (b) b.click(); });
  await sleep(200);
  await p.evaluate(() => { const b = document.querySelector('[data-act="practice"]'); if (b) b.click(); });
  await sleep(300);
  const prac = await p.evaluate(() => {
    const plated = document.querySelectorAll('.dimg.plated').length;
    const vsl = document.querySelectorAll('.dimg.plated img.vsl').length;
    return { plated, vsl, text: document.body.innerText.includes('練習') };
  });
  if (prac.plated < 8 || prac.vsl !== prac.plated) fail('practice menu icons ' + JSON.stringify(prac));

  const noise = /Failed to load resource|service worker|AudioContext|favicon|Download the React/i;
  const consReal = cons.filter((t) => !noise.test(t));
  if (pageErrors.length) fail('pageErrors ' + pageErrors.join(' | '));
  if (consReal.length) fail('console ' + consReal.join(' | '));

  const okCook = cookRes.filter((r) => r.ok).length;
  console.log(JSON.stringify({
    storesChecked: storeN, dishes: dishes.length, cooked: `${okCook}/${cookRes.length}`,
    replate, fourSlots: served4, pool, newDay, book, prac, kitchen,
    pageErrors: pageErrors.length, consoleErrors: consReal.length, consoleAll: cons.length,
  }, null, 2));
  await b.close();
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error(e); process.exit(1); });
