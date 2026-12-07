// 涼拌分頁：新流理台（PR #4）在垃圾桶旁；量測紅標與水槽重疊。
const { chromium } = require('playwright-core');
const OUT = process.env.OUT || '/opt/cursor/artifacts';
const fs = require('fs');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => {
    const S = NMGame.S, D = NM;
    D.DISHES.filter((d) => d.station === 'cold' || d.station === 'wok').forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    S.up.cold = 1; S.up.dishwasher = 1; S.xp = 200; S.day = 8; S.menuAll = true; S.hints = {};
    NMGame.save(); NMGame.startDay(true);
  });
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    return s && s.coldBoard && s.sink && s.sink.img && s.st && s.st.time > 0.3;
  }, null, { timeout: 30000 });
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.switchView('cold', true);
    if (s.dishes) { s.dishes.dirty = 3; s.dishes.clean = Math.max(1, s.dishes.clean - 3); s.refreshSink(); }
  });
  await p.waitForTimeout(200);
  const m = await p.evaluate(() => {
    const s = NMPlay.scene();
    const c = document.querySelector('#stage canvas').getBoundingClientRect();
    const k = c.width / 720;
    const toCss = (x, y) => ({ x: +(c.left + x * k).toFixed(1), y: +(c.top + y * k).toFixed(1) });
    const sink = s.sink, lay = sink.lay, bin = s.tools.bin;
    const img = sink.img;
    const artW = lay.artW, artH = lay.artH;
    const artLeft = sink.x - artW / 2;
    const artRight = sink.x + artW / 2;
    const artTop = sink.y + lay.artY - artH / 2;
    const artBot = sink.y + lay.artY + artH / 2;
    const badge = sink.dirtyBadge;
    const bw = badge.width, bh = badge.height;
    // origin (1, 0) at (sink.x + badge.x, sink.y + badge.y)
    const bRight = sink.x + badge.x, bTop = sink.y + badge.y;
    const bLeft = bRight - bw, bBot = bTop + bh;
    const overlapX = Math.max(0, Math.min(artRight, bRight) - Math.max(artLeft, bLeft));
    const overlapY = Math.max(0, Math.min(artBot, bBot) - Math.max(artTop, bTop));
    const overlap = overlapX * overlapY;
    const badgeArea = bw * bh;
    return {
      text: badge.text, visible: badge.visible,
      game: {
        sink: { x: +sink.x.toFixed(1), y: +sink.y.toFixed(1), artW: +artW.toFixed(1), artH: +artH.toFixed(1), artLeft: +artLeft.toFixed(1), artRight: +artRight.toFixed(1), artTop: +artTop.toFixed(1), artBot: +artBot.toFixed(1) },
        trash: { x: +bin.x.toFixed(1), y: +bin.y.toFixed(1) },
        badge: { x: +badge.x.toFixed(1), y: +badge.y.toFixed(1), w: +bw.toFixed(1), h: +bh.toFixed(1), left: +bLeft.toFixed(1), right: +bRight.toFixed(1), top: +bTop.toFixed(1), bot: +bBot.toFixed(1) },
        overlapPx: +overlap.toFixed(1), overlapFrac: +(overlap / Math.max(1, badgeArea)).toFixed(3),
        gapSinkTrash: +(bin.x - artRight).toFixed(1),
      },
      css: { sink: toCss(sink.x, sink.y), badge: toCss((bLeft + bRight) / 2, (bTop + bBot) / 2), trash: toCss(bin.x, bin.y), k: +k.toFixed(4) },
      passH: s.L.passH, workTop: s.L.workTop, platesOn: s.cfg.platesOn, dirty: s.dishes && s.dishes.dirty,
    };
  });
  const path = `${OUT}/cold_tab_sink_390x664.png`;
  await p.screenshot({ path });
  const clip = `${OUT}/cold_tab_sink_closeup_390x664.png`;
  await p.screenshot({
    path: clip,
    clip: { x: 210, y: 240, width: 180, height: 150 },
  });
  console.log(JSON.stringify({ path, clip, errs, ...m }, null, 2));
  if (m.game.overlapFrac > 0.15) process.exitCode = 1;
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
