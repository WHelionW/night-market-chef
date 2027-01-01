const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  const r = await p.evaluate(() => {
    const s = NMPlay.scene();
    const out = [];
    s.children.list.forEach(o => { if (o.texture && /^c_/.test(o.texture.key)) out.push({k:o.texture.key, x:Math.round(o.x), y:Math.round(o.y), d:o.depth, vis:o.visible, crop:o._crop? [o._crop.x,o._crop.y,o._crop.width,o._crop.height]:null, h:o.height}); });
    return {lip:s.L.tableLipY, out};
  });
  console.log(JSON.stringify(r));
  await b.close();
})();
