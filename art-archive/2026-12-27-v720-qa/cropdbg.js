const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  const r = await p.evaluate(() => { const s = NMPlay.scene(); const out=[]; s.children.list.filter(o => o.legClone).forEach(o => { const c=o.legClone; out.push({k:c.texture.key, crop: c._crop && {x:c._crop.x,y:c._crop.y,w:c._crop.width,h:c._crop.height}, w:c.width, h:c.height, y:c.y, dh:c.displayHeight, ox:c.originX, frame: c.frame && [c.frame.cutX, c.frame.cutY, c.frame.cutWidth, c.frame.cutHeight]}); }); return {n: out.length, out, lip: s.L.tableLipY, rend: s.game.renderer.type}; });
  console.log(JSON.stringify(r));
  await b.close();
})();
