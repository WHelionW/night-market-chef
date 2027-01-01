const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  const r = await p.evaluate(() => {
    const s = NMPlay.scene();
    return (s.tables||[]).map(t => ({x:Math.round(t.x), foods:(t.food||[]).filter(f=>f.active).map(f=>[f.texture.key, Math.round(f.x-t.x), Math.round(f.y), Math.round(f.displayWidth), Math.round(f.displayHeight), f.beer, f.depth])}));
  });
  console.log(JSON.stringify(r,null,0));
  await b.close();
})();
