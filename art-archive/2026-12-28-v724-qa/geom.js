const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  const out = [];
  for (const NT of [3,4,5]) for (const lv of [0,1,2,3]) {
    await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
    await p.evaluate(({ lv, NT }) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; S.up.tableN = NT - 3; S.loc = NT === 5 ? 2 : 0; NMGame.save(); NMGame.startDay(true); }, { lv, NT });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
    const g = await p.evaluate(async () => {
      const s = NMPlay.scene(); const chars = NM.CHARS.slice();
      await NMPlay.ensure(chars.flatMap(c => ['sit','eat'].map(q => 'c_' + c + '_' + q)));
      const rows = [];
      for (const c of chars) for (const pose of ['sit','eat']) {
        const key = 'c_' + c + '_' + pose; if (!s.textures.exists(key)) continue;
        const src = s.textures.get(key).getSourceImage();
        const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
        const gg = cv.getContext('2d', { willReadFrequently: true }); gg.drawImage(src, 0, 0);
        const d = gg.getImageData(0, 0, cv.width, cv.height).data; const W = cv.width, H = cv.height;
        let bot = -1; for (let y = H-1; y >= 0 && bot < 0; y--) for (let x = 0; x < W; x++) if (d[(y*W+x)*4+3] > 40) { bot = y; break; }
        // chin: lowest skin pixel in upper 55% that is skin-colored and lies in the central face column band
        let top = 0; outer: for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y*W+x)*4+3] > 40) { top = y; break outer; }
        const sc = s.charScale(c, pose);
        const pad = H - 1 - bot;
        const yWorld = (r) => s.L.floorY + 8 + pad * sc - (H - r) * sc;
        rows.push({ c, pose, sc, top: Math.round(yWorld(top)*10)/10, H, bot, topRow: top });
      }
      return { NT: s.tables.length, tex: s.tables[0].img.texture.key, topY: s.L.tableTopY, lipY: s.L.tableLipY, tableH: s.L.tableH, tableW: s.L.tableW, floorY: s.L.floorY, rows };
    });
    out.push(g);
  }
  console.log(JSON.stringify(out));
  await b.close();
})();
