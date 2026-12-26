const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
  await p.goto('http://127.0.0.1:8714/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const r = await p.evaluate(async () => {
    const s = NMPlay.scene();
    const ALL = Object.keys(NM.CHAR_FIG);
    if (NMPlay.ensure) await NMPlay.ensure(ALL.flatMap((c) => ['sit','eat'].map((q) => 'c_' + c + '_' + q)));
    const out = [];
    for (const c of ALL) for (const pose of ['sit','eat']) {
      const m = s.mkPerson(c, 180); s.setPose(m, pose);
      out.push({ c, pose, originX: +m.originX.toFixed(4), fig: NM.figOriginX(c, pose), scale: +m.scaleX.toFixed(3) });
      m.destroy();
    }
    return out;
  });
  for (const o of r) console.log(o.c, o.pose, 'origin', o.originX, 'fig', o.fig, 'scale', o.scale);
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
