// 涼拌／熱炒出菜盤：單一銘牌、置中 ≤1px；盤子／菜／醬瓶不得出螢幕、不得壓隔壁盤。
// 1～4 盤涼拌、熱炒+涼拌混裝。流理台「乾淨餐具」膠囊置中。390×844。
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });

const COLD = [
  { key: 'c_cucumber_sesame', ing: 'cucumber', season: 'sesame' },
  { key: 'c_tofu_soy', ing: 'tofu', season: 'soy' },
  { key: 'c_kelp_chili', ing: 'kelp', season: 'chili' },
  { key: 'c_bamboo_garlic', ing: 'bamboo', season: 'garlic' },
];

(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: process.env.CANVAS ? ['--disable-webgl'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });

  const fail = (m) => { console.error('FAIL', m); process.exitCode = 1; };
  const shots = {};

  const boot = async (nPlates) => {
    await p.evaluate((n) => {
      const S = NMGame.S, D = NM;
      D.DISHES.filter((d) => d.station === 'cold' || d.station === 'wok').forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
      S.up = S.up || {};
      S.up.cold = 1; S.up.plates = Math.max(0, n - 2); S.up.porcelain = 0; S.up.dishwasher = 1;
      S.xp = 800; S.day = 8; S.menuAll = true; S.hints = { drag: 1, oil: 1, toss: 1, plate: 1, tab: 1, season: 1 };
      NMGame.save();
      if (NMPlay.stop) NMPlay.stop();
      NMGame.startDay(true);
    }, nPlates);
    await p.waitForFunction(() => {
      const s = NMPlay.scene();
      return s && s.mode === 'day' && s.plates && s.plates.length && s.coldBoard && s.sink && s.st && s.st.time > 0.3;
    }, null, { timeout: 30000 });
  };

  const tidy = async () => p.evaluate(() => {
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    s.clearHint && s.clearHint();
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店|完美/.test(String(o.text))) o.destroy(); });
  });

  const audit = (spec) => p.evaluate((spec) => {
    const s = NMPlay.scene();
    s.switchView(spec.view || 'cold', true);
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    s.clearHint && s.clearHint();
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店|完美/.test(String(o.text))) o.destroy(); });
    s.plates.forEach((q) => q.dish && s.clearPlate(q));

    const putCold = (slot, rec) => {
      const d = NM.DISH[rec.key];
      s.putOnPlate(slot, {
        key: rec.key, ing: rec.ing, season: rec.season, q: '完美', tosses: 3, wokhei: false,
        img: NM.dishImg(d), station: 'cold',
      });
    };
    const putWok = (slot, key) => {
      const d = NM.DISH[key];
      s.putOnPlate(slot, {
        key, ing: d.ing, season: d.season, q: '完美', tosses: 3, wokhei: false,
        img: NM.dishImg(d),
      });
    };

    (spec.cold || []).forEach((rec, i) => putCold(s.plates[i], rec));
    (spec.wok || []).forEach((key, j) => {
      const i = (spec.cold || []).length + j;
      putWok(s.plates[i], key);
    });
    try { s.tweens.killAll(); } catch (e) {}
    s.plates.forEach((q) => { if (q.food) q.food.setScale(Math.min((q.pw * (NM.FOOD_INSET || 0.7)) / q.food.width, (q.ph * (NM.FOOD_INSET || 0.7)) / q.food.height)); });
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店|完美/.test(String(o.text))) o.destroy(); });
    if (s.dishes) { s.dishes.clean = Math.max(s.dishes.clean, 10); s.refreshSink(); }

    const box = (im) => {
      if (!im || !im.active) return null;
      const w = im.displayWidth, h = im.displayHeight;
      return { x: im.x - w / 2, y: im.y - h / 2, r: im.x + w / 2, b: im.y + h / 2, w, h, cx: im.x };
    };
    const overlap = (a, b) => a && b && a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;
    const W = 720;
    const fails = [];
    const plates = s.plates.map((q, i) => {
      const pb = box(q.img);
      const fb = box(q.food);
      const sb = box(q.sIcon);
      const items = [['plate', pb], ['dish', fb], ['bottle', sb]].filter((x) => x[1]);
      items.forEach(([kind, b]) => {
        if (b.x < -0.5) fails.push(`${kind}#${i} left ${b.x.toFixed(2)} < 0`);
        if (b.r > W + 0.5) fails.push(`${kind}#${i} right ${b.r.toFixed(2)} > ${W}`);
      });
      s.plates.forEach((n, j) => {
        if (j === i) return;
        const nb = box(n.img);
        items.forEach(([kind, b]) => {
          if (kind === 'plate') return;
          if (overlap(b, nb)) fails.push(`${kind}#${i} overlaps plate#${j}`);
        });
      });
      const lblDx = q.lbl ? Math.abs(q.lbl.x - q.x) : 0;
      if (q.lbl && lblDx > 1) fails.push(`pill#${i} off-center ${lblDx.toFixed(2)}px`);
      const name = q.dish && NM.DISH[q.dish.key] ? NM.DISH[q.dish.key].name : null;
      return {
        i, key: q.dish && q.dish.key, name,
        plateX: +q.x.toFixed(2), pw: +q.pw.toFixed(2), ph: +q.ph.toFixed(2), sp: +q.sp.toFixed(2),
        plateLeft: +pb.x.toFixed(2), plateRight: +pb.r.toFixed(2),
        foodLeft: fb ? +fb.x.toFixed(2) : null, foodRight: fb ? +fb.r.toFixed(2) : null,
        bottle: !!q.sIcon, bottleLeft: sb ? +sb.x.toFixed(2) : null, bottleRight: sb ? +sb.r.toFixed(2) : null,
        lblX: q.lbl ? +q.lbl.x.toFixed(2) : null, pillDx: +lblDx.toFixed(2),
        hasBar: !!(q.lbl && q.lbl.bar),
      };
    });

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
    plates.filter((q) => q.name).forEach((q) => {
      const n = countText(q.name);
      if (n !== 1) fails.push(`name "${q.name}" count ${n} (want 1)`);
    });

    const lefts = plates.map((q) => q.plateLeft);
    const gaps = [];
    for (let i = 1; i < plates.length; i++) gaps.push(+(plates[i].plateLeft - plates[i - 1].plateRight).toFixed(2));
    const sink = s.sink;
    const worldX = (obj) => { let x = obj.x, n = obj.parentContainer; while (n) { x += n.x; n = n.parentContainer; } return x; };
    const tw = sink.cleanLbl.width + 6 + sink.cleanN.width;
    const rowCx = worldX(sink.labelRow) + tw / 2;
    return {
      n: plates.length, plateRows: s.plateRows, pw: plates[0] && plates[0].pw, ph: plates[0] && plates[0].ph,
      leftMargin: +Math.min(...lefts).toFixed(2),
      gaps,
      plates,
      sinkDx: +Math.abs(worldX(sink.c) - sink.x).toFixed(2),
      sinkRowDx: +Math.abs(rowCx - sink.x).toFixed(2),
      draft: { fillSec: NM.DRAFT.fillSec, slowMul: NM.DRAFT.slowMul, perfect: NM.DRAFT.perfect.slice() },
      plateMax: NM.PLATE_SLOTS_MAX, asset: NM.ASSET_V,
      fails,
    };
  }, spec);

  const table = [];
  const runCase = async (name, nPlates, spec, shotName) => {
    await boot(nPlates);
    const info = await audit(spec);
    await tidy();
    if (shotName) {
      const path = `${OUT}/${shotName}.png`;
      await p.screenshot({ path });
      shots[shotName] = path;
    }
    info.fails.forEach(fail);
    if (info.n !== nPlates) fail(`${name}: expected ${nPlates} slots got ${info.n}`);
    if (info.leftMargin < 3.5) fail(`${name}: left margin ${info.leftMargin} (want ~4 like main 4-plate row)`);
    info.gaps.forEach((g) => { if (Math.abs(g - 2) > 0.6) fail(`${name}: plate gap ${g} (want 2)`); });
    if (info.plates.some((q) => q.bottle)) fail(`${name}: sauce bottle still on plated pass`);
    if (info.sinkDx > 1 || info.sinkRowDx > 1) fail(`${name}: 乾淨餐具 not centered`);
    table.push({ case: name, n: info.n, leftMargin: info.leftMargin, gaps: info.gaps, pw: info.pw, ph: info.ph, plates: info.plates.map((q) => ({ key: q.key, plateX: q.plateX, plateLeft: q.plateLeft, foodLeft: q.foodLeft, foodRight: q.foodRight, pillDx: q.pillDx, bottle: q.bottle })), fails: info.fails, asset: info.asset, draft: info.draft, plateMax: info.plateMax });
    return info;
  };

  // 同一盤再裝一次不得疊第二塊銘牌
  await boot(2);
  const replate = await p.evaluate(() => {
    const s = NMPlay.scene();
    s.switchView('cold', true);
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    const count = () => {
      let n = 0;
      const walk = (o) => { if (!o) return; if (o.text === '涼拌小黃瓜') n++; if (o.list) o.list.forEach(walk); };
      (s.children.list || []).forEach(walk);
      return n;
    };
    const rec = { key: 'c_cucumber_sesame', ing: 'cucumber', season: 'sesame' };
    const d = NM.DISH[rec.key];
    const put = () => s.putOnPlate(s.plates[0], { key: rec.key, ing: rec.ing, season: rec.season, q: '完美', tosses: 3, img: NM.dishImg(d), station: 'cold' });
    put();
    const afterFirst = count();
    s.clearPlate(s.plates[0]); put();
    return { afterFirst, afterReplate: count() };
  });
  if (replate.afterFirst !== 1 || replate.afterReplate !== 1) fail('replate must keep 1 涼拌小黃瓜, ' + JSON.stringify(replate));

  await runCase('1-cold-on-2slots', 2, { view: 'cold', cold: COLD.slice(0, 1) }, 'cold_station_1plated_390x844');
  const two = await runCase('2-cold-on-2slots', 2, { view: 'cold', cold: COLD.slice(0, 2) }, 'cold_station_plated_390x844');
  await p.screenshot({ path: `${OUT}/cold_station_plated_closeup_390x844.png`, clip: { x: 0, y: 280, width: 390, height: 220 } });
  shots.closeup = `${OUT}/cold_station_plated_closeup_390x844.png`;

  await runCase('3-cold-on-3slots', 3, { view: 'cold', cold: COLD.slice(0, 3) }, 'cold_station_3plated_390x844');
  await runCase('4-cold-on-4slots', 4, { view: 'cold', cold: COLD.slice(0, 4) }, 'cold_station_4plated_390x844');
  await p.screenshot({ path: `${OUT}/cold_station_4plated_closeup_390x844.png`, clip: { x: 0, y: 280, width: 390, height: 220 } });

  await runCase('mixed-wok-cold-4slots', 4, {
    view: 'wok',
    cold: COLD.slice(0, 2),
    wok: ['veg_garlic', 'clam_basil'],
  }, 'wok_station_sink_390x844');
  await p.screenshot({ path: `${OUT}/wok_station_sink_closeup_390x844.png`, clip: { x: 0, y: 280, width: 390, height: 220 } });

  const ref4 = table.find((t) => t.case === '4-cold-on-4slots');
  table.forEach((t) => {
    if (ref4 && Math.abs(t.leftMargin - ref4.leftMargin) > 0.6) fail(`${t.case} leftMargin ${t.leftMargin} != 4-plate ${ref4.leftMargin}`);
    if (ref4 && Math.abs(t.pw - ref4.pw) > 0.6) fail(`${t.case} pw ${t.pw} != 4-plate ${ref4.pw}`);
  });
  if (two && two.asset !== '700') fail('ASSET_V not 700');
  if (two && two.draft && (two.draft.fillSec !== 2.8 || two.draft.slowMul !== 0.72)) fail('DRAFT timing drifted');
  if (errs.length) fail('pageErrors ' + errs.join(' | '));

  const out = { shots, replate, table, errs, pageErrors: errs.length };
  console.log(JSON.stringify(out, null, 2));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
