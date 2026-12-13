// 出菜器皿版面：食物置中、不溢出、不雙層器皿、銘牌置中、不超出螢幕、不壓隔壁。
// 每一道菜、每一個會出現菜的畫面。390×844。
// 用法：URL=http://localhost:8765/index.html OUT=/opt/cursor/artifacts node tests/vessel_qa.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });

const VESSEL_TEX = { plate: 'plate', bowl: 'vessel_bowl', steamer: 'vessel_steamer', claypot: 'vessel_claypot' };

(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: process.env.CANVAS ? ['--disable-webgl'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const pageErrors = []; const cons = [];
  p.on('pageerror', (e) => pageErrors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') cons.push(m.text()); });
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(async () => {
    localStorage.clear();
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });

  const fail = (m) => { console.error('FAIL', m); process.exitCode = 1; };
  const shots = {};

  await p.evaluate(() => {
    const S = NMGame.S;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    Object.assign(S.up, { fryer: 1, steamer: 1, stew: 1, cold: 1, plates: 2, porcelain: 0, dishwasher: 1, woks: 2 });
    S.xp = 8000; S.day = 12; S.menuAll = true; S.locs = NM.LOCS.map((_, i) => i); S.iap.pack_harbor = true;
    NMGame.save();
  });

  const boot = async () => {
    await p.evaluate(() => { if (NMPlay.stop) NMPlay.stop(); NMGame.startDay(true); });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.mode === 'day' && s.plates && s.plates.length === 4 && s.st && s.st.time > 0.3; }, null, { timeout: 30000 });
  };
  await boot();

  const dishes = await p.evaluate(() => NM.DISHES.filter((d) => !d.beer && !d.drink).map((d) => ({
    id: d.id, name: d.name, station: d.station || 'wok', vessel: NM.vesselOf(d), img: NM.dishImg(d),
  })));

  const audit = (spec) => p.evaluate((spec) => {
    const s = NMPlay.scene();
    s.switchView(spec.view || 'wok', true);
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    s.clearHint && s.clearHint();
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店|完美/.test(String(o.text))) o.destroy(); });
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    (spec.keys || []).forEach((id, i) => {
      const d = NM.DISH[id]; if (!d || !s.plates[i]) return;
      s.putOnPlate(s.plates[i], { key: id, ing: d.ing, season: d.season, q: spec.q || '完美', tosses: 3, wokhei: false, img: NM.dishImg(d) });
    });
    try { s.tweens.killAll(); } catch (e) {}
    try { if (s.glitter) { s.glitter.stop(); s.glitter.killAll && s.glitter.killAll(); } } catch (e) {}
    try { if (s.goldDust) { s.goldDust.stop(); s.goldDust.killAll && s.goldDust.killAll(); } } catch (e) {}
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店|完美/.test(String(o.text))) o.destroy(); });
    s.plates.forEach((q) => {
      if (!q.food || !q.dish) return;
      const rec = NM.DISH[q.dish.key];
      const kind = q.vesselKind || NM.vesselOf(rec) || 'plate';
      const lay = NM.vesselLayout(q.pw, q.ph, kind);
      q.food.setScale(lay.wellRx
        ? Math.max(lay.foodW / Math.max(1, q.food.width), lay.foodH / Math.max(1, q.food.height)) * (lay.foodFill || 1)
        : Math.min(lay.foodW / Math.max(1, q.food.width), lay.foodH / Math.max(1, q.food.height)));
      q.food.setPosition(q.x + lay.foodDx, q.y + lay.foodDy);
    });
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店|完美/.test(String(o.text))) o.destroy(); });

    const box = (im) => {
      if (!im || !im.active) return null;
      const w = im.displayWidth, h = im.displayHeight;
      return { x: im.x - w / 2, y: im.y - h / 2, r: im.x + w / 2, b: im.y + h / 2, w, h, cx: im.x, cy: im.y };
    };
    const overlap = (a, b) => a && b && a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;
    const W = 720, H = s.game.config.height;
    const VESSEL = { plate: 1, vessel_bowl: 1, vessel_steamer: 1, vessel_claypot: 1 };
    const fails = [];
    const plates = s.plates.map((q, i) => {
      const vb = box(q.img), fb = box(q.food);
      const vKey = (q.vesselKey || (q.img && q.img.texture && q.img.texture.key) || '');
      const fKey = q.food && q.food.texture ? q.food.texture.key : '';
      const items = [['vessel', vb], ['food', fb]].filter((x) => x[1]);
      items.forEach(([kind, b]) => {
        if (kind === 'food' && q.vesselKind && q.vesselKind !== 'plate') return;
        if (b.x < -0.5) fails.push(`${kind}#${i} left ${b.x.toFixed(2)} < 0`);
        if (b.r > W + 0.5) fails.push(`${kind}#${i} right ${b.r.toFixed(2)} > ${W}`);
        if (b.y < -0.5) fails.push(`${kind}#${i} top ${b.y.toFixed(2)} < 0`);
        if (b.b > H + 0.5) fails.push(`${kind}#${i} bot ${b.b.toFixed(2)} > ${H}`);
      });
      s.plates.forEach((n, j) => {
        if (j === i) return;
        const nb = box(n.img);
        if (fb && overlap(fb, nb) && (q.vesselKind || 'plate') === 'plate') fails.push(`food#${i} overlaps vessel#${j}`);
      });
      if (q.dish) {
        if (fb && vb) {
          const rec = NM.DISH[q.dish.key];
          const kind = q.vesselKind || NM.vesselOf(rec) || 'plate';
          const lay = NM.vesselLayout(q.pw, q.ph, kind);
          const dx = Math.abs(fb.cx - (vb.cx + lay.foodDx)), dy = Math.abs(fb.cy - (vb.cy + lay.foodDy));
          if (dx > 1) fails.push(`food#${i} cx off well ${dx.toFixed(2)}px`);
          if (dy > 1) fails.push(`food#${i} cy off well ${dy.toFixed(2)}px`);
          const inset = 4;
          if (kind === 'plate') {
            if (fb.x < vb.x - 0.5 + inset) fails.push(`food#${i} overflows left`);
            if (fb.r > vb.r + 0.5 - inset) fails.push(`food#${i} overflows right`);
            if (fb.y < vb.y - 0.5 + inset) fails.push(`food#${i} overflows top`);
            if (fb.b > vb.b + 0.5 - inset) fails.push(`food#${i} overflows bot`);
          } else if (!q.wellGfx) fails.push(`slot#${i} missing well clip`);
          if (kind !== 'plate' && !q.front) fails.push(`slot#${i} missing front overlay`);
          if (kind === 'plate' && q.front) fails.push(`slot#${i} plate should not have front`);
          const wantBroth = rec && NM.brothTex(rec);
          if (wantBroth && !(q.broth && q.broth.active && q.broth.texture.key === wantBroth)) fails.push(`slot#${i} missing broth`);
          if (!wantBroth && q.broth) fails.push(`slot#${i} unexpected broth`);
        }
        if (VESSEL[fKey]) fails.push(`food#${i} texture is a vessel (${fKey})`);
        if (!VESSEL[vKey]) fails.push(`slot#${i} vessel tex ${vKey}`);
        const want = NM.vesselTex(NM.vesselOf(NM.DISH[q.dish.key]) || 'plate', s.cfg.porcelain);
        if (vKey !== want) fails.push(`slot#${i} vessel ${vKey} != ${want}`);
      }
      const lblDx = q.lbl ? Math.abs(q.lbl.x - q.x) : 0;
      if (q.lbl && lblDx > 1) fails.push(`pill#${i} off-center ${lblDx.toFixed(2)}px`);
      return {
        i, key: q.dish && q.dish.key, vessel: vKey, food: fKey,
        pw: q.pw, ph: q.ph, x: q.x, y: q.y,
        foodDx: fb && vb ? +(fb.cx - vb.cx).toFixed(2) : null,
        foodDy: fb && vb ? +(fb.cy - vb.cy).toFixed(2) : null,
        pillDx: +lblDx.toFixed(2),
        leftMargin: vb ? +vb.x.toFixed(2) : null,
      };
    });
    const nVessel = s.plates.filter((q) => q.dish).reduce((n, q) => n + (q.img && q.img.visible !== false ? 1 : 0), 0);
    const nFood = s.plates.filter((q) => q.food && q.food.active).length;
    if (nFood !== (spec.keys || []).length) fails.push(`food sprites ${nFood} != ${spec.keys.length}`);
    return { fails, plates, nVessel, nFood, pw: plates[0] && plates[0].pw, ph: plates[0] && plates[0].ph, leftMargin: plates[0] && plates[0].leftMargin, asset: NM.ASSET_V };
  }, spec);

  const table = [];
  // 每一道菜單獨裝在第 0 格，量置中／溢出／雙器皿
  for (const d of dishes) {
    const r = await audit({ view: d.station === 'wok' ? 'wok' : d.station, keys: [d.id] });
    (r.fails || []).forEach((m) => fail(`${d.id}: ${m}`));
    table.push({ id: d.id, name: d.name, station: d.station, vessel: d.vessel, foodDx: r.plates[0] && r.plates[0].foodDx, foodDy: r.plates[0] && r.plates[0].foodDy, pillDx: r.plates[0] && r.plates[0].pillDx, fails: (r.fails || []).length });
  }

  // 前緣唇帶：有食物 vs 沒食物，像素必須一樣（食物不能畫在唇上）
  const rimDir = path.join(OUT, 'rim');
  fs.mkdirSync(rimDir, { recursive: true });
  const plateClip = async () => p.evaluate(() => {
    const s = NMPlay.scene();
    const q = s.plates[0];
    const canvas = s.game.canvas;
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width / s.game.config.width;
    const sy = rect.height / s.game.config.height;
    const w = q.pw, h = q.ph;
    return {
      x: Math.max(0, rect.x + (q.x - w / 2) * sx),
      y: Math.max(0, rect.y + (q.y - h / 2) * sy),
      width: w * sx,
      height: h * sy,
      front: q.front && q.front.texture ? q.front.texture.key : null,
      vessel: q.vesselKind,
      well: (NM.VESSEL_WELL[q.vesselKind] || {}),
    };
  });
  const deep = dishes.filter((d) => d.vessel === 'steamer' || d.vessel === 'bowl' || d.vessel === 'claypot');
  for (const d of deep) {
    await audit({ view: d.station === 'wok' ? 'wok' : d.station, keys: [d.id], q: '好' });
    const clip = await plateClip();
    const well = clip.well || {};
    fs.writeFileSync(path.join(rimDir, `${d.id}_meta.json`), JSON.stringify({
      front: clip.front, vessel: clip.vessel, cx: well.cx, cy: well.cy, rx: well.rx, ry: well.ry,
    }));
    await p.screenshot({ path: path.join(rimDir, `${d.id}_with.png`), clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height } });
    await p.evaluate(() => {
      const q = NMPlay.scene().plates[0];
      if (q.food) q.food.setVisible(false);
    });
    await p.screenshot({ path: path.join(rimDir, `${d.id}_without.png`), clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height } });
    await p.evaluate(() => {
      const q = NMPlay.scene().plates[0];
      if (q.food) q.food.setVisible(true);
      if (q.broth) q.broth.setVisible(true);
    });
  }
  {
    const r = spawnSync('python3', [path.join(__dirname, 'rim_pixels.py'), rimDir], { encoding: 'utf8' });
    process.stdout.write(r.stdout || '');
    process.stderr.write(r.stderr || '');
    if (r.status) fail('rim-pixel check failed');
  }

  // 4 格裝滿：每種料理台一組
  const bySt = {};
  dishes.forEach((d) => { (bySt[d.station] = bySt[d.station] || []).push(d.id); });
  const stations = ['wok', 'fryer', 'steamer', 'stew', 'cold'];
  for (const st of stations) {
    const keys = (bySt[st] || []).slice(0, 4);
    if (!keys.length) continue;
    const r = await audit({ view: st, keys });
    (r.fails || []).forEach((m) => fail(`${st}-full: ${m}`));
    if (Math.abs((r.pw || 0) - 112) > 1.5) fail(`${st} pw ${r.pw} != 112`);
    if (Math.abs((r.leftMargin || 0) - 4) > 1) fail(`${st} leftMargin ${r.leftMargin} != 4`);
    await p.screenshot({ path: `${OUT}/vessel_station_${st}_390x844.png` });
    shots[`station_${st}`] = `${OUT}/vessel_station_${st}_390x844.png`;
  }
  await p.screenshot({ path: `${OUT}/vessel_pass_closeup_3x.png`, clip: { x: 0, y: 270, width: 390, height: 180 } });
  shots.closeup = `${OUT}/vessel_pass_closeup_3x.png`;

  const examples = [
    { id: 'veg', name: 'stirfry' },
    { id: 'rice_garlic', name: 'friedrice' },
    { id: 'c_cucumber_sesame', name: 'cold' },
    { id: 's_crab', name: 'steamer' },
    { id: 'st_clam_garlic', name: 'bowl' },
    { id: 'st_lamb', name: 'claypot' },
  ];
  for (const ex of examples) {
    const d = dishes.find((x) => x.id === ex.id);
    if (!d) continue;
    await audit({ view: d.station === 'wok' ? 'wok' : d.station, keys: [ex.id] });
    const fp = `${OUT}/vessel_pass_${ex.name}_390x844.png`;
    await p.screenshot({ path: fp, clip: { x: 0, y: 268, width: 390, height: 200 } });
    shots[ex.name] = fp;
  }

  // 聯絡表：每 4 道一張出菜檯，拼成一張長圖在測試結束後用檔名列表
  const strips = [];
  for (let i = 0; i < dishes.length; i += 4) {
    const keys = dishes.slice(i, i + 4).map((d) => d.id);
    const r = await audit({ view: 'wok', keys });
    (r.fails || []).forEach((m) => fail(`sheet ${keys.join(',')}: ${m}`));
    const fp = `${OUT}/vessel_strip_${i}.png`;
    await p.screenshot({ path: fp, clip: { x: 0, y: 268, width: 390, height: 200 } });
    strips.push(fp);
  }
  shots.strips = strips;

  await p.evaluate(() => { if (NMPlay.stop) NMPlay.stop(); const b = document.querySelector('[data-act="recipes"]'); if (b) b.click(); });
  await p.waitForTimeout(500);
  shots.recipe = `${OUT}/vessel_recipe_book_390x844.png`;
  await p.screenshot({ path: shots.recipe });

  if (pageErrors.length) fail('pageErrors ' + pageErrors.join(' | '));
  if (cons.length) fail('console ' + cons.join(' | '));

  const summary = {
    n: dishes.length,
    byVessel: dishes.reduce((a, d) => { a[d.vessel] = (a[d.vessel] || 0) + 1; return a; }, {}),
    table, shots, pageErrors: pageErrors.length, consoleErrors: cons.length,
    pw: table.length ? undefined : null,
  };
  fs.writeFileSync(path.join(OUT, 'vessel_qa.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ n: dishes.length, byVessel: summary.byVessel, failRows: table.filter((t) => t.fails).length, pageErrors: pageErrors.length, consoleErrors: cons.length, shots }, null, 2));
  await b.close();
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error(e); process.exit(1); });
