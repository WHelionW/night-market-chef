// 客家大鍋炒教學：每一步提示對得上看得見的目標；做法列有蒜頭／辣椒；下鍋後鍋裡看得到兩樣調味。
// 出菜盤：升級加總 6 仍只顯示 4 個、單排。
// 用法：URL=http://localhost:8765/index.html node tests/kf_hakka_hint.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 844);
fs.mkdirSync(OUT, { recursive: true });

const assert = (c, m) => { if (!c) { console.error('FAIL', m); throw new Error(m); } };

(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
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
    S.learned.kf_hakka = 0;
    S.xp = 8000; S.day = 20; S.menuAll = true;
    NMGame.save();
  });

  await p.evaluate(() => NMGame.startLesson('kf_hakka'));
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    return s && s.mode === 'lesson' && s.woks && s.woks[0] && s.parties && s.parties.some((x) => x.state === 'wait');
  }, null, { timeout: 30000 });
  await p.waitForTimeout(300);

  const inspect = () => p.evaluate(() => {
    const s = NMPlay.scene();
    s.updateHints(); s.drawRecipe();
    const chips = [];
    (s.rc && s.rc.list || []).forEach((o) => { if (o.text) chips.push(o.text); });
    const bins = s.bins.filter((q) => q.view === 'wok').map((q) => ({
      k: q.k, x: q.x, y: q.y,
      vis: !!(q.c && q.c.visible), zoneOn: !!(q.zone && q.zone.input && q.zone.input.enabled),
    }));
    const wok = s.woks[0];
    const f = wok.food;
    const sIcons = (wok.sIcons || []).map((im) => ({ tex: im.texture && im.texture.key, vis: im.visible, x: im.x, y: im.y, a: im.alpha }));
    const hand = s.hand;
    return {
      hint: s.hint && s.hint.cur,
      lesson: s.lessonTxt && s.lessonTxt.text,
      chips,
      bins,
      food: f ? { ing: f.ing, adds: f.adds || [], season: f.season, season2: f.season2 } : null,
      sIcons,
      hand: hand ? { vis: hand.visible, x: +hand.x.toFixed(1), y: +hand.y.toFixed(1) } : null,
      plates: s.plates.map((q) => ({ i: q.i, x: +q.x.toFixed(1), y: +q.y.toFixed(1) })),
    };
  });

  const shot = async (name) => {
    const path = `${OUT}/${name}.png`;
    await p.screenshot({ path });
    return path;
  };

  const shots = [];
  let m = await inspect();
  assert(m.chips.some((t) => t.includes('蒜頭')), 'recipe shows 蒜頭: ' + m.chips.join('|'));
  assert(m.chips.some((t) => t.includes('辣椒')), 'recipe shows 辣椒: ' + m.chips.join('|'));
  assert(m.bins.some((q) => q.k === 'garlic' && q.vis), 'garlic bin visible');
  assert(m.bins.some((q) => q.k === 'chili' && q.vis), 'chili bin visible');
  assert(m.hint && m.hint.startsWith('drag'), 'first hint is drag, got ' + m.hint);
  shots.push(await shot('hakka_step_drag'));

  const follow = async (fn) => { await p.evaluate(fn); await p.waitForTimeout(180); return inspect(); };

  m = await follow(() => {
    const s = NMPlay.scene();
    s.addIng(s.woks[0], 'hakka');
  });
  assert(m.hint && m.hint.startsWith('kf_add:'), 'after hakka, add hint, got ' + m.hint);
  shots.push(await shot('hakka_step_add1'));

  const add1 = m.hint.split(':')[1];
  m = await follow(() => {
    const s = NMPlay.scene();
    const id = (s.hint.cur || '').split(':')[1];
    s.addIng(s.woks[0], id);
  });
  assert(m.hint && m.hint.startsWith('kf_add:'), 'second add still unique id, got ' + m.hint);
  assert(m.hint.split(':')[1] !== add1, 'second add is a different ingredient: ' + m.hint);
  shots.push(await shot('hakka_step_add2'));

  m = await follow(() => {
    const s = NMPlay.scene();
    const id = (s.hint.cur || '').split(':')[1];
    s.addIng(s.woks[0], id);
  });
  assert(m.hint === 'season:garlic' || m.hint === 'season:chili', 'after adds, season hint, got ' + m.hint);
  shots.push(await shot('hakka_step_season1'));

  const firstS = m.hint.split(':')[1];
  m = await follow(() => {
    const s = NMPlay.scene();
    const id = (s.hint.cur || '').split(':')[1];
    s.addSeason(s.woks[0], id);
  });
  assert(m.hint && m.hint.startsWith('season:'), 'second season hint, got ' + m.hint);
  assert(m.hint.split(':')[1] !== firstS, 'second season is the other one: ' + m.hint + ' after ' + firstS);
  shots.push(await shot('hakka_step_season2'));

  m = await follow(() => {
    const s = NMPlay.scene();
    const id = (s.hint.cur || '').split(':')[1];
    s.addSeason(s.woks[0], id);
  });
  assert(m.food && m.food.season && m.food.season2, 'both seasons on food ' + JSON.stringify(m.food));
  const tex = m.sIcons.map((x) => x.tex).sort().join(',');
  assert(tex.includes('garlic') && tex.includes('chili'), 'wok sIcons garlic+chili: ' + tex);
  assert(m.sIcons.every((x) => x.vis && x.a > 0), 'season icons visible in wok');
  shots.push(await shot('hakka_wok_garlic_chili'));

  // --- plates: upgrades would be 6, display 4 in one row ---
  await p.evaluate(() => { NMPlay.stop(); });
  await p.evaluate(() => {
    const S = NMGame.S;
    Object.assign(S.up, { plates: 2, porcelain: 2, dishwasher: 1, fryer: 1, steamer: 1, stew: 1, cold: 1 });
    S.day = 12; S.learned.kf_hakka = 1;
    NMGame.save();
    NMGame.startDay(true);
  });
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    return s && s.mode === 'day' && s.plates && s.plates.length && s.st && s.st.time > 0.3;
  }, null, { timeout: 30000 });
  await p.waitForTimeout(250);

  const pl = await p.evaluate(() => {
    const s = NMPlay.scene();
    const ys = [...new Set(s.plates.map((q) => +q.y.toFixed(1)))];
    const xs = s.plates.map((q) => +q.x.toFixed(1)).sort((a, b) => a - b);
    s.plates.forEach((q) => s.putOnPlate(q, { key: 'veg', ing: 'veg', q: '完美', tosses: 3, img: 'veg_ok' }));
    const q0 = s.plates[0];
    const lbls = s.plates.map((q) => q.lbl ? {
      x: +q.lbl.x.toFixed(1), y: +q.lbl.y.toFixed(1),
      w: +q.lbl.width.toFixed(1), h: +q.lbl.height.toFixed(1), t: q.lbl.text,
    } : null);
    return {
      n: s.plates.length, ys, xs, rows: s.plateRows, cols: s.plateCols,
      cfg: s.cfg.plates, max: NM.PLATE_SLOTS_MAX,
      pw: +q0.pw.toFixed(1), ph: +q0.ph.toFixed(1), sp: +q0.sp.toFixed(1),
      foodScale: q0.food ? +q0.food.scaleX.toFixed(3) : 0,
      foodW: q0.food ? +(q0.food.displayWidth).toFixed(1) : 0,
      lbls,
      pass: { top: s.L.passTop, h: s.L.passH, work: s.L.workTop, rcBot: s.L.rcTop + s.L.rcH },
    };
  });
  assert(pl.max === 4, 'PLATE_SLOTS_MAX 4');
  assert(pl.cfg === 4, 'cfg.plates capped at 4, got ' + pl.cfg);
  assert(pl.n === 4, '4 plate slots, got ' + pl.n);
  assert(pl.rows === 1, 'single row, rows=' + pl.rows);
  assert(pl.ys.length === 1, 'all plates same y, ys=' + pl.ys.join(','));
  assert(pl.cols === 4, '4 columns');
  // 盤子仍是 112×80.6；食物改成 FOOD_INSET 疊在器皿裡，不再撐滿整盤
  assert(pl.pw >= 110, 'plates wider than old 106.5, pw=' + pl.pw);
  assert(pl.ph >= 76, 'plates taller than old 66, ph=' + pl.ph);
  const inset = 0.70;
  assert(pl.foodW >= 60 && pl.foodW <= pl.pw * inset + 2, 'food inset in vessel, foodW=' + pl.foodW + ' pw=' + pl.pw);
  await p.waitForTimeout(1600);
  shots.push(await shot('plates_4_larger_wok'));

  for (const view of ['fryer', 'steamer', 'stew', 'cold']) {
    await p.evaluate((v) => { const s = NMPlay.scene(); s.switchView(v, true); }, view);
    await p.waitForTimeout(120);
    const n = await p.evaluate(() => {
      const s = NMPlay.scene();
      const q = s.plates[0];
      return { n: s.plates.length, rows: s.plateRows, ys: [...new Set(s.plates.map((q) => +q.y.toFixed(1)))], pw: q.pw, ph: q.ph };
    });
    assert(n.n === 4 && n.rows === 1 && n.ys.length === 1, view + ' still 4 plates one row ' + JSON.stringify(n));
    assert(n.pw >= 110 && n.ph >= 76, view + ' plate size ' + JSON.stringify(n));
    shots.push(await shot('plates_4_larger_' + view));
  }
  await p.evaluate(() => { const s = NMPlay.scene(); s.switchView('wok', true); });

  const overlap = await p.evaluate(() => {
    const s = NMPlay.scene();
    const sinkLeft = s.sink && s.sink.lay ? (s.sink.x - s.sink.lay.artW / 2) : 720;
    const right = Math.max(...s.plates.map((q) => q.x + (q.pw || 100) / 2));
    const plateTop = Math.min(...s.plates.map((q) => q.y - q.ph / 2));
    const lbls = s.plates.map((q) => q.lbl).filter(Boolean);
    const labelHits = [];
    for (let i = 0; i < lbls.length; i++) {
      const a = lbls[i], top = a.y - a.height / 2, bot = a.y + a.height / 2;
      const q = s.plates[i];
      if (top < s.L.passTop - 1) labelHits.push('label above pass ' + a.text);
      if (bot > q.y - q.ph / 2 + 6) labelHits.push('label overlaps plate ' + a.text);
      if (i) {
        const b = lbls[i - 1];
        if (b.x + b.width / 2 > a.x - a.width / 2 - 1) labelHits.push('labels overlap ' + b.text + '/' + a.text);
      }
    }
    return {
      right, sinkLeft, gap: sinkLeft - right, workTop: s.L.workTop,
      passBot: s.L.passTop + s.L.passH, plateTop, passTop: s.L.passTop, labelHits,
    };
  });
  assert(overlap.gap > 2, 'plates do not overlap sink, gap=' + overlap.gap);
  assert(overlap.passBot <= overlap.workTop + 1, 'pass stays above worktop');
  assert(overlap.plateTop > overlap.passTop + 16, 'plates sit below label band');
  assert(!overlap.labelHits.length, 'label overlap ' + overlap.labelHits.join('; '));

  console.log(JSON.stringify({
    shots, food: m.food, sIcons: tex, plates: pl, overlap, pageErrors: errs,
  }, null, 2));
  assert(!errs.length, 'pageErrors ' + errs.join('; '));
  console.log(`PASS kf_hakka hints + 4-plate row. shots=${shots.length}`);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
