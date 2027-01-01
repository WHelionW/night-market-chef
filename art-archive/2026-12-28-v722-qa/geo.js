const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  for (const nt of [3,4,5]) for (const lv of [0,1,2,3]) {
    await p.evaluate(({ nt, lv }) => {
      const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.loc = nt === 5 ? 2 : 0;
      S.up = S.up || {}; S.up.tables = lv; S.up.tableN = nt - 3;
      NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
      NMGame.save(); NMGame.startDay(true);
    }, { nt, lv });
    await p.waitForTimeout(800);
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
    const r = await p.evaluate(async () => {
      const s = NMPlay.scene(); s.paused = true;
      const chars = ['coach','rguard','office','uncle','granny','kid'];
      if (NMPlay.ensure) await NMPlay.ensure(chars.flatMap(c => ['sit','eat'].map(q => 'c_' + c + '_' + q)));
      const t = s.tables[0];
      const out = {};
      for (const c of chars) { const m = s.mkPerson(c, t.x); s.setPose(m, 'sit'); const bb = m.getBounds(); out[c] = [Math.round(bb.width), Math.round(m.displayWidth)]; m.destroy(); }
      return { n: s.tables.length, xs: s.tables.map(t => Math.round(t.x)), sp: Math.round(s.L.tableSp), tableW: s.L.tableW, out };
    });
    console.log(nt, lv, JSON.stringify(r));
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
