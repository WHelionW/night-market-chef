const { chromium } = require('playwright-core');
const OUT = '/workspace/night-market-chef-shots/v4/';
const URL = process.env.URL || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW||375), height: +(process.env.VH||560) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 30000 });
  // 讓 4 種水族箱海鮮同時上菜單：蛤蜊、蝦、海瓜子、螃蟹（龍蝦另一場）
  const run = async (dishes, tag) => {
    await p.evaluate((ds) => { const S = NMGame.S; ds.forEach((d) => { S.owned[d] = 1; S.learned[d] = 1; }); S.day = 30; S.xp = 7000; NMGame.save(); NMGame.startDay(true); }, dishes);
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${OUT}v4_tanks_live_${tag}.png` });
    return p.evaluate(() => { const s = NMPlay.scene(); const r = NMPlay.game.canvas.getBoundingClientRect(), k = r.width / 720; return { k, l: r.left, t: r.top, tanks: s.bins.filter((q) => q.tank).map((q) => ({ k: q.k, x: q.x, y: q.y, w: q.w * k, h: q.h * k, tex: q.img.texture.key })), wok: { x: s.woks[0].x, y: s.woks[0].y } }; });
  };
  const a = await run(await p.evaluate(() => NM.DISHES.map((d) => d.id)), process.env.TAG || 'full');
  console.log(JSON.stringify(a));
  // 拖到一半截圖：看到料理用的蝦身
  const sh = a.tanks.find((q) => q.k === 'shrimp');
  const P = (x, y) => [a.l + x * a.k, a.t + y * a.k];
  const s0 = P(sh.x, sh.y), s1 = P(a.wok.x, a.wok.y);
  await p.evaluate(() => NMPlay.scene().showBin('shrimp')); await p.waitForTimeout(200); await p.mouse.move(...s0); await p.mouse.down();
  for (let i = 1; i <= 5; i++) { await p.mouse.move(s0[0] + ((s1[0] - s0[0]) * i) / 10, s0[1] + ((s1[1] - s0[1]) * i) / 10); await p.waitForTimeout(16); }
  await p.waitForTimeout(90);
  await p.screenshot({ path: `${OUT}v4_drag_prepared_shrimp.png` });
  const ghost = await p.evaluate(() => { const s = NMPlay.scene(); const g = s.drag && s.drag.ghost; return g ? g.list.map((o) => o.texture && o.texture.key) : null; });
  for (let i = 6; i <= 10; i++) { await p.mouse.move(s0[0] + ((s1[0] - s0[0]) * i) / 10, s0[1] + ((s1[1] - s0[1]) * i) / 10); await p.waitForTimeout(16); }
  await p.mouse.up(); await p.waitForTimeout(400);
  const inWok = await p.evaluate(() => { const w = NMPlay.scene().woks[0]; return w.food && w.imgs && w.imgs.raw.texture.key; });
  await p.screenshot({ path: `${OUT}v4_shrimp_in_wok.png` });
  const bL = a;
  console.log(JSON.stringify({ ghost, inWok, b: bL.tanks.map((q) => q.k + ':' + q.tex), errs }));
  await b.close();
})();
