// 涼拌提示氣泡：對齊裝盤台中心。390×664 與 360×640 各開一局（H 依視窗比計算）。
const { chromium } = require('playwright-core');
const OUT = process.env.OUT || '/opt/cursor/artifacts';
const fs = require('fs');
fs.mkdirSync(OUT, { recursive: true });

async function runAt(browser, vw, vh) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => {
    const S = NMGame.S, D = NM;
    D.DISHES.filter((d) => d.station === 'cold' || d.station === 'wok').forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    S.up.cold = 1; S.xp = 200; S.day = 8; S.menuAll = true; S.hints = {};
    NMGame.save(); NMGame.startDay(true);
  });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.coldBoard && s.st && s.st.time > 0.3; }, null, { timeout: 30000 });
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.switchView('cold', true);
    s.coldLoad('cucumber'); s.coldSeason('sesame');
    s.plateCold(s.coldBoard, s.plates.find((q) => !q.dish));
    s.schedule = []; s.queue.splice(0);
    s.parties.forEach((x) => { if (x.ticket && x.ticket.destroy) x.ticket.destroy(); x.state = 'gone'; });
    s.parties.splice(0);
    s.tables.forEach((t) => { t.party = null; t.reserved = false; t.dirty = 0; });
    s.spawnParty({ size: 1, chars: ['office'], order: ['c_cucumber_sesame'], got: [false], pat: 1e9, patMax: 1e9, qPat: 1e9, state: 'queue', members: [], t: -1, face: 'w', bill: 0 });
  });
  await p.evaluate(() => NMPlay.setSpeed(8));
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    s.parties.forEach((x) => { if (x.state === 'browse') x.browseT = 0; });
    return s.parties.some((x) => x.state === 'wait' && x.order.includes('c_cucumber_sesame'));
  }, null, { timeout: 25000 });
  await p.evaluate(() => { NMPlay.setSpeed(1); const s = NMPlay.scene(); s.switchView('cold', true); s.updateHints(); });
  await p.waitForTimeout(280);
  const m = await p.evaluate(() => {
    const s = NMPlay.scene();
    s.updateHints();
    const c = document.querySelector('#stage canvas').getBoundingClientRect();
    const k = c.width / 720;
    const plate = s.coldBoard, box = s.hintBox;
    const toCss = (x, y) => ({ x: +(c.left + x * k).toFixed(1), y: +(c.top + y * k).toFixed(1) });
    return {
      game: { plate: { x: +plate.x.toFixed(1), y: +plate.y.toFixed(1) }, bubble: { x: +box.x.toFixed(1), y: +box.y.toFixed(1) }, dx: +(box.x - plate.x).toFixed(2), W: 720, H: NMPlay.H },
      css: { plate: toCss(plate.x, plate.y), bubble: toCss(box.x, box.y), k: +k.toFixed(4), canvas: { w: +c.width.toFixed(1), h: +c.height.toFixed(1), left: +c.left.toFixed(1), top: +c.top.toFixed(1) } },
      hint: s.hint && s.hint.cur, text: s.hintTxt && s.hintTxt.text, visible: box.visible,
    };
  });
  const tag = `${vw}x${vh}`;
  const path = `${OUT}/cold_hint_${tag}.png`;
  await p.screenshot({ path });
  await ctx.close();
  return { vw, vh, path, errs, ...m };
}

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const a = await runAt(b, 390, 664);
  const b2 = await runAt(b, 360, 640);
  console.log(JSON.stringify({ a, b: b2 }, null, 2));
  const bad = [a, b2].some((q) => Math.abs(q.game.dx) > 1 || q.hint !== 'serve' || !q.visible || (q.errs && q.errs.length));
  if (bad) process.exitCode = 1;
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
