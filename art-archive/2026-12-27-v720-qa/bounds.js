
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = 3; NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const r = await p.evaluate(() => {
    const s = NMPlay.scene();
    const out = { tables: s.tables.map(t => t.x), L: { tableW: s.L.tableW, floorY: s.L.floorY, tableTopY: s.L.tableTopY, tableLipY: s.L.tableLipY } };
    const m = s.mkPerson('coach', 300); s.setPose(m, 'sit');
    out.coach = { w: m.displayWidth, h: m.displayHeight, fw: m.width };
    const k = s.mkPerson('kid', 300); s.setPose(k, 'sit');
    out.kid = { w: k.displayWidth, h: k.displayHeight };
    out.layouts = {};
    for (const n of [4,5,6]) out.layouts[n] = s.seatLayout(n, s.tables[1].x);
    return out;
  });
  console.log(JSON.stringify(r));
  await b.close();
})();
