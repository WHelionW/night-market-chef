const { chromium } = require('playwright-core'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 375, height: 560 } })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.waitForFunction(() => window.NMShare);
  for (const [g, loc] of [['S', 3], ['B', 1]]) {
    const data = await p.evaluate(async ([g, loc]) => {
      const grade = NM.RATING.grades.find((x) => x.g === g) || NM.RATING.grades[0];
      const x = { cfg: { day: 23, loc: NM.LOCS[loc] }, earned: 12840, rt: { grade }, r: { wokhei: 9, perfect: 14, dishStats: { hardclam_basil: { n: 7, perfect: 5 }, shrimp: { n: 3, perfect: 1 } }, regVisits: [{ id: 'chen' }, { id: 'meiyu' }] } };
      const { url } = await NMShare.makeShareCard(x); return url;
    }, [g, loc]);
    fs.writeFileSync(`/workspace/night-market-chef-shots/v4/v4_sharecard_${g}.png`, Buffer.from(data.split(',')[1], 'base64'));
  }
  console.log(errs); await b.close();
})();
