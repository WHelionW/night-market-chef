// 涼拌／熱炒出菜盤菜名銘牌不得重複且水平置中（≤1px）；流理台「乾淨盤」膠囊置中。390×844。
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => {
    const S = NMGame.S, D = NM;
    D.DISHES.filter((d) => d.station === 'cold' || d.station === 'wok').forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    S.up.cold = 1; S.xp = 200; S.day = 8; S.menuAll = true; S.hints = { drag: 1, oil: 1, toss: 1, plate: 1, tab: 1, season: 1 };
    NMGame.save(); NMGame.startDay(true);
  });
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    return s && s.coldBoard && s.sink && s.st && s.st.time > 0.3;
  }, null, { timeout: 30000 });

  const tidy = () => p.evaluate(() => {
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    s.clearHint && s.clearHint();
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店|完美/.test(String(o.text))) o.destroy(); });
  });

  const measure = await p.evaluate(() => {
    const s = NMPlay.scene();
    s.switchView('cold', true);
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    s.clearHint && s.clearHint();
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店/.test(String(o.text))) o.destroy(); });
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    const countText = (str) => {
      let n = 0;
      const walk = (o) => {
        if (!o) return;
        if (o.text && String(o.text) === str) n++;
        if (o.list) o.list.forEach(walk);
      };
      (s.children.list || []).forEach(walk);
      return n;
    };
    s.coldLoad('cucumber'); s.coldSeason('sesame');
    const p0 = s.plates[0];
    s.plateCold(s.coldBoard, p0);
    const afterFirst = countText('涼拌小黃瓜');
    s.clearPlate(p0);
    s.coldLoad('cucumber'); s.coldSeason('sesame');
    s.plateCold(s.coldBoard, p0);
    const afterReplate = countText('涼拌小黃瓜');
    s.coldLoad('tofu'); s.coldSeason('soy');
    s.plateCold(s.coldBoard, s.plates[1]);
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /完美|開店/.test(String(o.text))) o.destroy(); });
    if (s.dishes) { s.dishes.clean = 10; s.refreshSink(); }

    const worldX = (obj) => {
      let x = obj.x, n = obj.parentContainer;
      while (n) { x += n.x; n = n.parentContainer; }
      return x;
    };
    const boundsCx = (obj) => {
      if (obj && typeof obj.getBounds === 'function') {
        try {
          const b = obj.getBounds();
          if (b && b.width) return b.x + b.width / 2;
        } catch (e) {}
      }
      return worldX(obj);
    };
    const platePills = s.plates.filter((q) => q.dish && q.lbl).map((q) => {
      const cx = boundsCx(q.lbl);
      return {
        key: q.dish.key, name: (q.lbl.txt && q.lbl.txt.text) || '',
        plateX: +q.x.toFixed(2), lblX: +q.lbl.x.toFixed(2),
        boundsCx: +cx.toFixed(2), dxLbl: +Math.abs(q.lbl.x - q.x).toFixed(2),
        dxBounds: +Math.abs(cx - q.x).toFixed(2),
        hasBar: !!q.lbl.bar, isContainer: !!q.lbl.list,
      };
    });

    const sink = s.sink, lay = sink.lay;
    const gap = 6, padX = 12, h = 22;
    const tw = sink.cleanLbl.width + gap + sink.cleanN.width;
    const bw = Math.max(h, tw + padX * 2);
    const pillCx = worldX(sink.c);
    const rowCx = worldX(sink.labelRow) + tw / 2;
    const sinkCx = sink.x;
    return {
      afterFirst, afterReplate,
      cucumberCount: countText('涼拌小黃瓜'),
      tofuCount: countText('皮蛋豆腐'),
      platePills,
      sink: {
        x: +sinkCx.toFixed(2),
        pillCx: +pillCx.toFixed(2),
        rowCx: +rowCx.toFixed(2),
        dx: +Math.abs(pillCx - sinkCx).toFixed(2),
        dxRow: +Math.abs(rowCx - sinkCx).toFixed(2),
        n: sink.cleanN && sink.cleanN.text,
        plateY: lay.plateY,
        barH: h,
        barW: +bw.toFixed(1),
      },
      draft: { fillSec: NM.DRAFT.fillSec, slowMul: NM.DRAFT.slowMul, perfect: NM.DRAFT.perfect.slice() },
      plateMax: NM.PLATE_SLOTS_MAX,
      nPlates: s.plates.length,
      plateRows: s.plateRows,
      pw: s.plates[0] && +s.plates[0].pw.toFixed(1),
      ph: s.plates[0] && +s.plates[0].ph.toFixed(1),
      asset: NM.ASSET_V,
    };
  });
  await tidy();
  const coldShot = `${OUT}/cold_station_plated_390x844.png`;
  await p.screenshot({ path: coldShot });
  const coldClose = `${OUT}/cold_station_plated_closeup_390x844.png`;
  await p.screenshot({ path: coldClose, clip: { x: 0, y: 280, width: 390, height: 220 } });

  const wok = await p.evaluate(() => {
    const s = NMPlay.scene();
    s.switchView('wok', true);
    const empty = s.plates.find((q) => !q.dish);
    if (empty) {
      s.putOnPlate(empty, { key: 'veg_garlic', ing: 'veg', season: 'garlic', q: '完美', tosses: 3, wokhei: false, img: NM.dishImg(NM.DISH.veg_garlic) });
    }
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /完美|開店/.test(String(o.text))) o.destroy(); });
    if (s.dishes) { s.dishes.clean = 10; s.refreshSink(); }
    const worldX = (obj) => {
      let x = obj.x, n = obj.parentContainer;
      while (n) { x += n.x; n = n.parentContainer; }
      return x;
    };
    const boundsCx = (obj) => {
      if (obj && typeof obj.getBounds === 'function') {
        try {
          const b = obj.getBounds();
          if (b && b.width) return b.x + b.width / 2;
        } catch (e) {}
      }
      return worldX(obj);
    };
    const pills = s.plates.filter((q) => q.dish && q.lbl).map((q) => {
      const cx = boundsCx(q.lbl);
      return {
        key: q.dish.key, plateX: +q.x.toFixed(2), lblX: +q.lbl.x.toFixed(2),
        dxLbl: +Math.abs(q.lbl.x - q.x).toFixed(2),
        dxBounds: +Math.abs(cx - q.x).toFixed(2),
      };
    });
    const sink = s.sink;
    const gap = 6, padX = 12, h = 22;
    const tw = sink.cleanLbl.width + gap + sink.cleanN.width;
    const pillCx = worldX(sink.c);
    const rowCx = worldX(sink.labelRow) + tw / 2;
    const names = {};
    const walk = (o) => {
      if (!o) return;
      if (o.text) names[o.text] = (names[o.text] || 0) + 1;
      if (o.list) o.list.forEach(walk);
    };
    (s.children.list || []).forEach(walk);
    const plated = s.plates.filter((q) => q.dish).map((q) => NM.DISH[q.dish.key] && NM.DISH[q.dish.key].name);
    const dups = plated.filter((nm, i) => plated.indexOf(nm) === i).map((nm) => ({ name: nm, texts: names[nm] || 0, plates: plated.filter((x) => x === nm).length }));
    return {
      pills,
      sinkDx: +Math.abs(pillCx - sink.x).toFixed(2),
      sinkRowDx: +Math.abs(rowCx - sink.x).toFixed(2),
      dups,
      nPlates: s.plates.length,
    };
  });
  await tidy();
  const wokShot = `${OUT}/wok_station_sink_390x844.png`;
  await p.screenshot({ path: wokShot });
  const wokClose = `${OUT}/wok_station_sink_closeup_390x844.png`;
  await p.screenshot({ path: wokClose, clip: { x: 0, y: 280, width: 390, height: 220 } });

  const out = { coldShot, coldClose, wokShot, wokClose, errs, measure, wok };
  console.log(JSON.stringify(out, null, 2));
  const fail = (m) => { console.error('FAIL', m); process.exitCode = 1; };
  if (errs.length) fail('pageErrors ' + errs.join(' | '));
  if (measure.afterFirst !== 1 || measure.afterReplate !== 1) fail('replate must keep 1 涼拌小黃瓜 label');
  if (measure.cucumberCount !== 1 || measure.tofuCount !== 1) fail('one label per plated 小菜, got ' + JSON.stringify({ c: measure.cucumberCount, t: measure.tofuCount }));
  (measure.platePills || []).forEach((q) => {
    if (Math.min(q.dxLbl, q.dxBounds) > 1) fail(`name pill not centered on plate ${q.key} dxLbl=${q.dxLbl} dxBounds=${q.dxBounds}`);
    if (!q.hasBar) fail('plate label missing pill bar ' + q.key);
  });
  if (measure.sink.dx > 1 || measure.sink.dxRow > 1) fail('乾淨盤 pill not centered under sink dx=' + measure.sink.dx + ' dxRow=' + measure.sink.dxRow);
  if (wok.sinkDx > 1 || wok.sinkRowDx > 1) fail('wok view 乾淨盤 pill not centered dx=' + wok.sinkDx + ' dxRow=' + wok.sinkRowDx);
  (wok.pills || []).forEach((q) => {
    if (Math.min(q.dxLbl, q.dxBounds) > 1) fail(`wok name pill not centered ${q.key} dxLbl=${q.dxLbl} dxBounds=${q.dxBounds}`);
  });
  (wok.dups || []).forEach((d) => {
    if (d.texts !== d.plates) fail(`duplicate name ${d.name}: ${d.texts} texts for ${d.plates} plates`);
  });
  if (measure.draft.fillSec !== 2.8 || measure.draft.slowMul !== 0.72) fail('DRAFT timing drifted');
  if (measure.plateMax !== 4 || measure.nPlates > 4 || measure.plateRows !== 1) fail('PLATE_SLOTS_MAX/single-row drifted');
  if (measure.asset !== '630') fail('ASSET_V not 630');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
