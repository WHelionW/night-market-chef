// 涼拌出菜盤菜名銘牌不得重複；流理台「乾淨盤」用全圓角膠囊。390×844。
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

  const info = await p.evaluate(() => {
    const s = NMPlay.scene();
    s.switchView('cold', true);
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    s.clearHint && s.clearHint();
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店/.test(String(o.text))) o.destroy(); });
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    const countNames = () => {
      let n = 0;
      const walk = (o) => {
        if (!o) return;
        if (o.text && String(o.text) === '涼拌小黃瓜') n++;
        if (o.list) o.list.forEach(walk);
      };
      (s.children.list || []).forEach(walk);
      return n;
    };
    s.coldLoad('cucumber'); s.coldSeason('sesame');
    const pl = s.plates.find((q) => !q.dish);
    s.plateCold(s.coldBoard, pl);
    const afterFirst = countNames();
    // 同一盤再裝一次：必須銷毀舊銘牌，不能疊第二塊
    s.clearPlate(pl);
    s.coldLoad('cucumber'); s.coldSeason('sesame');
    s.plateCold(s.coldBoard, pl);
    const afterReplate = countNames();
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /完美|開店/.test(String(o.text))) o.destroy(); });
    if (s.dishes) { s.dishes.clean = Math.max(s.dishes.clean, 10); s.refreshSink(); }
    const plate = s.plates.find((q) => q.dish);
    const lbl = plate && plate.lbl;
    const lay = s.sink && s.sink.lay;
    const h = 22;
    return {
      afterFirst, afterReplate,
      plateHasBar: !!(lbl && lbl.bar),
      plateLblIsContainer: !!(lbl && lbl.list),
      dish: plate && plate.dish && plate.dish.key,
      sink: s.sink && {
        plateY: lay.plateY,
        clean: s.dishes && s.dishes.clean,
        n: s.sink.cleanN && s.sink.cleanN.text,
        pillH: h,
      },
    };
  });

  const shot = `${OUT}/cold_station_plated_390x844.png`;
  await p.screenshot({ path: shot });
  const closeup = `${OUT}/cold_station_plated_closeup_390x844.png`;
  await p.screenshot({ path: closeup, clip: { x: 0, y: 300, width: 390, height: 280 } });

  console.log(JSON.stringify({ shot, closeup, errs, info }, null, 2));
  if (errs.length) process.exitCode = 1;
  if (info.afterFirst !== 1 || info.afterReplate !== 1) {
    console.error('expected exactly 1 涼拌小黃瓜 label per plate', info);
    process.exitCode = 1;
  }
  if (!info.plateHasBar) { console.error('plate label is not a nameBar pill'); process.exitCode = 1; }
  if (info.dish !== 'c_cucumber_sesame') { console.error('wrong dish', info.dish); process.exitCode = 1; }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
