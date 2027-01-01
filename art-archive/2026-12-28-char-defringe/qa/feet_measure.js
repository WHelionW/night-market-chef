const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const all = [];
  for (const NT of [3,4,5]) for (const lv of [0,1,2,3]) {
    await p.goto('http://127.0.0.1:8765/index.html');
    await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
    await p.evaluate(({ lv, NT }) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; S.up.tableN = NT - 3; S.loc = NT === 5 ? 2 : 0; NMGame.save(); NMGame.startDay(true); }, { lv, NT });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
    const chars = await p.evaluate(() => Object.keys(NM.CHAR_FIG));
    for (const c of chars) for (const pose of ['sit','eat']) {
      const r = await p.evaluate(async ({ c, pose }) => {
        const s = NMPlay.scene(); s.paused = true;
        await NMPlay.ensure(['sit','eat'].map(q => 'c_' + c + '_' + q));
        (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); if (pt.head) pt.head.destroy(); if (pt.ticket) pt.ticket.destroy(); });
        s.parties = []; (s.queue || []).forEach(q => (q.members||[]).forEach(m => m.destroy())); s.queue = [];
        s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
        s.children.list.filter(o => o.texture && /^c_/.test(o.texture.key)).forEach(o => o.destroy());
        const t = s.tables[0];
        const m = s.mkPerson(c, t.x); s.setPose(m, pose); m.x = t.x; m.seatRank = 0; s.alignSeatFeet(m);
        const src = m.texture.getSourceImage();
        const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
        const d = g.getImageData(0, 0, cv.width, cv.height).data; let bot = -1;
        for (let y = cv.height - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 40) { bot = y; break; }
        const soles = m.y - (cv.height - 1 - bot) * m.scaleY;
        return { c, pose, tex: m.texture.key, soles: +soles.toFixed(2), ledgeTop: s.L.stallBot - s.L.counterH, scale: +m.scaleY.toFixed(4) };
      }, { c, pose });
      r.NT = NT; r.lv = lv; all.push(r);
    }
  }
  console.log(JSON.stringify(all));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
