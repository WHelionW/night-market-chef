
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  const info = await p.evaluate(() => {
    const s = NMPlay.scene(); s.paused = true;
    const g = (o) => { if (!o) return null; const b = o.getBounds(); return { text: o.text, x: b.x, y: b.y, w: b.width, h: b.height, cy: b.centerY, originY: o.originY }; };
    const coin = s.children.list.find(o => o.texture && o.texture.key === 'coin' && o.depth === 201);
    const sub = s.children.list.filter(o => o.type === 'Text' && o.depth === 201).map(o => ({ t: o.text, y: o.y, cy: o.getBounds().centerY }));
    const cv = s.game.canvas.getBoundingClientRect();
    return { day: g(s.hudDay), money: g(s.hudMoney), time: g(s.hudTime), coin: coin ? { y: coin.getBounds().y, cy: coin.getBounds().centerY, h: coin.displayHeight } : null, texts: sub, canvas: { x: cv.x, y: cv.y, w: cv.width, h: cv.height }, gw: s.scale.width, gh: s.scale.height };
  });
  console.log(JSON.stringify(info));
  await p.screenshot({ path: '/workspace/qa-ui/v719/hud_after_full.png' });
  await b.close();
})();
