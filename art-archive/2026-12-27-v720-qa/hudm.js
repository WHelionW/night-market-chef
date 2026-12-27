const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; NMGame.save(); NMGame.startDay(true); });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const s = NMPlay.scene(); const out=[]; const walk=(o)=>{ if (o.type==='Text' && o.visible) { const b=o.getBounds(); out.push([o.text, +b.centerY.toFixed(2), +b.y.toFixed(1), +b.bottom.toFixed(1), o.y]); } if (o.list) o.list.forEach(walk); }; s.children.list.forEach(walk); return out; });
  console.log(JSON.stringify(r));
  await p.screenshot({ path: '/workspace/qa-ui/v720/hud_full.png', clip: { x: 0, y: 0, width: 390, height: 60 } });
  await b.close();
})();
