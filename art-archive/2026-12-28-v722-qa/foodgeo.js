const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const NT = Number(process.env.NT || 3);
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(({ NT }) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.loc = NT === 5 ? 2 : 0; S.up = S.up || {}; S.up.tables = 3; S.up.tableN = NT - 3; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); }, { NT });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.waitForTimeout(500);
  const r = await p.evaluate(async () => {
    const s = NMPlay.scene(); s.paused = true;
    const out = [];
    s.tables.forEach((t) => {
      const row = { tx: Math.round(t.x), figs: [], food: [] };
      const pt = t.party;
      if (pt) (pt.members || []).forEach((m) => { const bb = m.getBounds(); row.figs.push([m.charId, Math.round(bb.x), Math.round(bb.x + bb.width)]); });
      (t.food || []).forEach((f) => { const bb = f.getBounds(); row.food.push([f.texture && f.texture.key, Math.round(bb.x), Math.round(bb.x + bb.width), Math.round(bb.displayWidth || bb.width)]); });
      out.push(row);
    });
    return { xs: s.tables.map(t => Math.round(t.x)), sp: Math.round(s.L.tableSp), tableW: s.L.tableW, out };
  });
  console.log(NT, JSON.stringify(r));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
