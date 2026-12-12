// 裝盤拖放：熟菜對準盤子（菜畫在手指上方 50px）、滿盤改落到空盤、沒有乾淨盤子要有提示並彈回
// 用法：URL=http://localhost:8765/index.html VW=390 VH=664 node tests/plate_drop.js
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 664);
const assert = (c, m) => { if (!c) { console.error('FAIL', m); throw new Error(m); } };

(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: process.env.CANVAS ? ['--disable-webgl'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => {
    const S = NMGame.S;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    Object.assign(S.up, { fryer: 1, steamer: 1, stew: 1, plates: 0 });
    S.xp = 8000; S.day = 12; S.menuAll = true; S.locs = NM.LOCS.map((_, i) => i);
    NMGame.save();
  });

  const sleep = (ms) => p.waitForTimeout(ms);
  const toPage = (x, y) => p.evaluate(([x, y]) => {
    const c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(), k = r.width / NMPlay.game.config.width;
    return [r.left + x * k, r.top + y * k];
  }, [x, y]);
  const drag = async (a, z) => {
    const [x0, y0] = await toPage(a.x, a.y), [x1, y1] = await toPage(z.x, z.y);
    await p.mouse.move(x0, y0); await p.mouse.down(); await sleep(50);
    await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 6 });
    await p.mouse.move(x1, y1, { steps: 6 }); await sleep(60); await p.mouse.up(); await sleep(280);
  };
  const bootDay = async () => {
    await p.evaluate(() => { NMPlay.stop(); NMGame.startDay(true); });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.woks && s.st && s.st.time > 0.3; }, null, { timeout: 30000 });
    await sleep(200);
  };
  const cook = async (st) => p.evaluate((st) => {
    const s = NMPlay.scene();
    s.lastSay = '';
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    if (s.dishes) { s.dishes.clean = Math.max(4, s.dishes.clean); s.dishes.dirty = 0; s.refreshSink && s.refreshSink(); }
    s.switchView(st === 'wok' ? 'wok' : st, true);
    if (st === 'wok') {
      const w = s.woks[0]; if (w.food) s.clearWok(w);
      s.addIng(w, 'veg'); w.food.p = 1.05; w.food.tosses = 3; w.food.season = 'garlic';
      return { x: w.x, y: w.y, p: w.food.p };
    }
    if (st === 'fryer') {
      const fr = s.fryers[0]; if (fr.food) s.clearFry(fr);
      s.fryLoad('shrimp', fr); fr.state = 'up'; fr.food.p = 1.05; fr.food.shakes = 3; fr.food.season = 'pepsalt';
      return { x: fr.basket.x, y: fr.basket.y, p: fr.food.p };
    }
    const u = s.pots[st][0]; if (u.food) s.clearPot(u);
    s.potLoad(u, st === 'stew' ? 'lamb' : 'clam'); u.food.p = 1.05;
    return { x: u.x, y: u.y, p: u.food.p };
  }, st);
  const plates = () => p.evaluate(() => {
    const s = NMPlay.scene();
    return {
      L: { passTop: s.L.passTop, workTop: s.L.workTop, passH: s.L.passH, counterY: s.L.counterY },
      plates: s.plates.map((q) => ({ i: q.i, x: q.x, y: q.y, dish: q.dish ? q.dish.key : null })),
      clean: s.dishes ? s.dishes.clean : null,
      say: s.lastSay || '',
      food: !!(s.woks[0] && s.woks[0].food) || !!(s.fryers[0] && s.fryers[0].food)
        || !!(s.pots.steamer[0] && s.pots.steamer[0].food) || !!(s.pots.stew[0] && s.pots.stew[0].food),
    };
  });
  const hit = (st, x, y) => p.evaluate(([st, x, y]) => {
    const s = NMPlay.scene();
    const t = s.dropTarget(x, y, { r: { type: st === 'fryer' ? 'fry' : st === 'wok' ? 'wok' : 'pot', i: 0, st } });
    return t ? { kind: t.kind, i: t.p ? t.p.i : (t.w ? t.w.i : null) } : null;
  }, [st, x, y]);

  const results = [];
  const pass = (name, extra) => { results.push({ name, ok: true }); console.log('PASS', name, extra || ''); };
  const fail = (name, extra) => { results.push({ name, ok: false, extra }); console.log('FAIL', name, extra || ''); throw new Error(name + ' ' + (extra || '')); };

  await bootDay();

  // --- 1) dropTarget：手指在盤子下方 50px（對準「菜」）應命中盤子，不能命中鍋 ---
  await cook('wok');
  let info = await plates();
  const pl0 = info.plates[0], pl1 = info.plates[1];
  for (const [dx, dy, label] of [[0, 48, 'ghost-align +48'], [0, 56, 'ghost-align +56'], [36, 50, 'off-center +36x +50y'], [-28, 44, 'off-center -28x +44y'], [0, 8, 'on plate'], [50, 62, 'wide +50x +62y']]) {
    const t = await hit('wok', pl0.x + dx, pl0.y + dy);
    if (!t || t.kind !== 'plate') fail('dropTarget wok ' + label, JSON.stringify(t) + ' plate=' + JSON.stringify(pl0) + ' L=' + JSON.stringify(info.L));
  }
  pass('dropTarget wok ghost-offset hits plate');

  // --- 2) 第一盤有菜時，對準第一盤應改落到空的第二盤 ---
  await p.evaluate(() => {
    const s = NMPlay.scene(), p0 = s.plates[0];
    s.putOnPlate(p0, { key: 'veg_garlic', ing: 'veg', q: '完美', tosses: 3, img: 'veg_ok' });
  });
  {
    const t = await hit('wok', pl0.x, pl0.y + 50);
    if (!t || t.kind !== 'plate' || t.i !== 1) fail('prefer empty plate', JSON.stringify(t));
    pass('occupied plate falls through to empty neighbor');
  }

  // --- 3) 真的滑鼠拖：炒鍋／炸鍋／蒸籠／燉鍋，手指在盤子下方 ---
  for (const st of ['wok', 'fryer', 'steamer', 'stew']) {
    await cook(st);
    info = await plates();
    const target = info.plates.find((q) => !q.dish) || info.plates[0];
    const src = await p.evaluate((st) => {
      const s = NMPlay.scene();
      if (st === 'wok') { const w = s.woks[0]; return { x: w.zone.x, y: w.zone.y }; }
      if (st === 'fryer') { const fr = s.fryers[0]; return { x: fr.basket.x, y: fr.basket.y }; }
      const u = s.pots[st][0]; return { x: u.zone.x, y: u.zone.y };
    }, st);
    await drag(src, { x: target.x, y: target.y + 50 });
    const after = await p.evaluate((st) => {
      const s = NMPlay.scene();
      const unitFood = st === 'wok' ? !!(s.woks[0] && s.woks[0].food)
        : st === 'fryer' ? !!(s.fryers[0] && s.fryers[0].food)
        : !!(s.pots[st][0] && s.pots[st][0].food);
      const dish = s.plates.find((q) => q.dish);
      return { plated: dish ? dish.dish.key : null, unitFood, say: s.lastSay || '', drag: !!s.drag };
    }, st);
    if (!after.plated || after.unitFood || after.drag) fail('real drag ' + st, JSON.stringify(after));
    pass('real drag ' + st + ' ghost-align plates', after.plated);
  }

  // --- 4) 過熟仍可裝盤（功夫菜常見） ---
  await cook('wok');
  await p.evaluate(() => { const w = NMPlay.scene().woks[0]; w.food.p = w.food.pEnd + 0.2; });
  {
    const ok = await p.evaluate(() => {
      const s = NMPlay.scene();
      return s.plateFood(s.woks[0], s.plates.find((q) => !q.dish));
    });
    const after = await plates();
    if (!ok || !after.plates.some((q) => q.dish) || after.say.includes('還沒熟')) fail('overcooked plates', JSON.stringify({ ok, after }));
    pass('overcooked dish still plates');
  }

  // --- 5) 燒焦不可裝盤，有提示，菜還在鍋裡 ---
  await cook('wok');
  await p.evaluate(() => { const s = NMPlay.scene(), w = s.woks[0]; w.burnt = true; s.lastSay = ''; });
  {
    const ok = await p.evaluate(() => {
      const s = NMPlay.scene();
      return s.plateFood(s.woks[0], s.plates.find((q) => !q.dish) || s.plates[0]);
    });
    const after = await p.evaluate(() => { const s = NMPlay.scene(); return { food: !!s.woks[0].food, say: s.lastSay, plated: s.plates.some((q) => q.dish) }; });
    if (ok || !after.food || after.plated || !/燒焦|倒/.test(after.say)) fail('burnt reject', JSON.stringify(after));
    pass('burnt dish rejected with feedback');
  }

  // --- 6) 還沒熟：提示＋彈回（API） ---
  await cook('wok');
  await p.evaluate(() => { const s = NMPlay.scene(); s.woks[0].food.p = 0.4; s.lastSay = ''; s.plates.forEach((q) => q.dish && s.clearPlate(q)); });
  {
    const ok = await p.evaluate(() => NMPlay.scene().plateFood(NMPlay.scene().woks[0], NMPlay.scene().plates[0]));
    const after = await p.evaluate(() => { const s = NMPlay.scene(); return { food: !!s.woks[0].food, say: s.lastSay, plated: s.plates.some((q) => q.dish) }; });
    if (ok || !after.food || after.plated || !/還沒熟/.test(after.say)) fail('undercooked reject', JSON.stringify(after));
    pass('undercooked dish rejected with feedback');
  }

  // --- 7) 沒有乾淨盤子：提示、菜彈回鍋裡 ---
  await cook('wok');
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    s.dishes.clean = 0; s.refreshSink(); s.lastSay = '';
  });
  {
    const src = await p.evaluate(() => { const w = NMPlay.scene().woks[0]; return { x: w.zone.x, y: w.zone.y }; });
    const target = (await plates()).plates[0];
    await drag(src, { x: target.x, y: target.y + 50 });
    const after = await p.evaluate(() => {
      const s = NMPlay.scene();
      return { food: !!s.woks[0].food, plated: s.plates.some((q) => q.dish), say: s.lastSay, clean: s.dishes.clean, drag: !!s.drag };
    });
    if (!after.food || after.plated || after.drag || !/乾淨的餐具/.test(after.say)) fail('no clean dishware', JSON.stringify(after));
    pass('no clean dishware: message + snap back');
  }

  // --- 8) 出菜盤都滿了：提示、菜還在鍋裡 ---
  await cook('wok');
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.dishes.clean = 8; s.refreshSink();
    s.plates.forEach((q) => { if (!q.dish) s.putOnPlate(q, { key: 'veg_garlic', ing: 'veg', q: '完美', tosses: 3, img: 'veg_ok' }); });
    s.lastSay = '';
  });
  {
    const src = await p.evaluate(() => { const w = NMPlay.scene().woks[0]; return { x: w.zone.x, y: w.zone.y }; });
    const target = (await plates()).plates[0];
    await drag(src, { x: target.x, y: target.y + 50 });
    const after = await p.evaluate(() => {
      const s = NMPlay.scene();
      return { food: !!s.woks[0].food, say: s.lastSay, drag: !!s.drag };
    });
    if (!after.food || after.drag || !/出菜盤滿了|有菜了/.test(after.say)) fail('pass full', JSON.stringify(after));
    pass('all pass plates full: message + snap back');
  }

  // --- 9) 炸鍋 dropTarget 在盤子下方不可被炸鍋熱區吃掉 ---
  await cook('fryer');
  info = await plates();
  {
    const t = await hit('fryer', info.plates[0].x, info.plates[0].y + 52);
    if (!t || t.kind !== 'plate') fail('fryer dropTarget vs plate', JSON.stringify({ t, plate: info.plates[0], L: info.L }));
    pass('fryer ghost-align hits plate not fryer');
  }

  // --- 10) 第二指誤觸不可取消正在進行的裝盤拖曳 ---
  await cook('wok');
  info = await plates();
  {
    const src = await p.evaluate(() => { const w = NMPlay.scene().woks[0]; return { x: w.zone.x, y: w.zone.y }; });
    const dest = { x: info.plates.find((q) => !q.dish).x, y: info.plates.find((q) => !q.dish).y + 50 };
    const [x0, y0] = await toPage(src.x, src.y), [x1, y1] = await toPage(dest.x, dest.y);
    await p.mouse.move(x0, y0); await p.mouse.down(); await sleep(40);
    await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 5 });
    await p.evaluate(() => {
      const c = NMPlay.game.canvas, r = c.getBoundingClientRect();
      c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', clientX: r.left + 20, clientY: r.top + 20, buttons: 1 }));
    });
    await p.mouse.move(x1, y1, { steps: 5 }); await sleep(40); await p.mouse.up(); await sleep(280);
    const after = await p.evaluate(() => {
      const s = NMPlay.scene();
      return { plated: s.plates.some((q) => q.dish), food: !!s.woks[0].food, drag: !!s.drag };
    });
    if (!after.plated || after.food || after.drag) fail('extra finger mid-drag', JSON.stringify(after));
    pass('extra pointerdown mid-drag does not cancel plating');
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} plate-drop checks. pageErrors=${errs.length}`);
  if (errs.length) console.log(errs.slice(0, 5).join('\n'));
  await b.close();
  process.exit(failed.length || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
