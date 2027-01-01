const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  for (const NT of [3,4,5]) for (const lv of [0,1,2,3]) {
    await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
    await p.evaluate(({ lv, NT }) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; S.up.tableN = NT - 3; S.loc = NT === 5 ? 2 : 0; NMGame.save(); NMGame.startDay(true); }, { lv, NT });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
    const r = await p.evaluate(() => { const s = NMPlay.scene(), L = s.L; const t = s.tables[0]; return { tex: t.img.texture.key, floorY: L.floorY, stallBot: L.stallBot, counterH: L.counterH, tableH: L.tableH, tableW: L.tableW, tableY: +L.tableY.toFixed(1), top: +L.tableTopY.toFixed(1), lip: +L.tableLipY.toFixed(1), imgY: t.img.y, imgH: t.img.displayHeight, H: s.scale.height }; });
    console.log(NT, lv, JSON.stringify(r));
  }
  await b.close();
})();
