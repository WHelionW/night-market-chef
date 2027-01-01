const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const NT = Number(process.env.NT || 3), lv = Number(process.argv[2] || 0);
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(({ lv, NT }) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; S.up.tableN = NT - 3; S.loc = NT === 5 ? 2 : 0; NMGame.save(); NMGame.startDay(true); }, { lv, NT });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const out = await p.evaluate(async () => {
    const s = NMPlay.scene();
    const chars = NM.CHARS.slice();
    await NMPlay.ensure(chars.flatMap(c => ['sit','eat'].map(q => 'c_' + c + '_' + q)));
    const res = [];
    for (const c of chars) for (const pose of ['sit','eat']) {
      const key = 'c_' + c + '_' + pose;
      if (!s.textures.exists(key)) { res.push({ c, pose, missing: true }); continue; }
      const src = s.textures.get(key).getSourceImage();
      const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height).data;
      const W = cv.width, Hh = cv.height;
      let top = -1, bot = -1;
      for (let y = 0; y < Hh && top < 0; y++) for (let x = 0; x < W; x++) if (d[(y*W+x)*4+3] > 40) { top = y; break; }
      for (let y = Hh-1; y >= 0 && bot < 0; y--) for (let x = 0; x < W; x++) if (d[(y*W+x)*4+3] > 40) { bot = y; break; }
      // face: skin pixels in upper 45% ; eyes: dark pixels inside skin band
      const lim = top + (bot - top) * 0.45;
      let skinTop = -1, skinBot = -1, n = 0;
      for (let y = top; y < lim; y++) for (let x = 0; x < W; x++) {
        const i = (y*W+x)*4; if (d[i+3] < 40) continue;
        const r = d[i], gg = d[i+1], bb = d[i+2];
        if (r > 190 && gg > 130 && gg < 215 && bb > 90 && bb < 185 && r > gg + 15 && gg > bb) { if (skinTop < 0) skinTop = y; skinBot = y; n++; }
      }
      const img = s.textures.get(key).getSourceImage();
      const probe = s.add.image(0, 0, key);
      const sc = s.charScale(c, pose);
      probe.destroy();
      res.push({ c, pose, h: Hh, top, bot, skinTop, skinBot, n, sc: Math.round(sc*1000)/1000 });
    }
    return { chars, floorY: s.L.floorY, tableTopY: s.L.tableTopY, lipY: s.L.tableLipY, tableH: s.L.tableH, res };
  });
  console.log(JSON.stringify(out));
  await b.close();
})();
