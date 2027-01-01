
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
  await p.goto('http://127.0.0.1:8714/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.evaluate(() => { NMPlay.scene().paused = true; });
  await p.waitForTimeout(3600);
  const info = await p.evaluate(() => {
    const s = NMPlay.scene();
    const out = [];
    const walk = (o, path) => {
      const txt = o.text || '';
      if (o.name === 'nmBanner' || /颱風/.test(txt) || (o.type === 'Text' && txt.length > 4 && o.depth > 100)) {
        out.push({ path, type: o.type, name: o.name, text: String(txt).slice(0, 40), vis: o.visible, depth: o.depth, alpha: o.alpha });
      }
      if (o.list) o.list.forEach((c, i) => walk(c, path + '/' + i));
    };
    s.children.list.forEach((o, i) => walk(o, String(i)));
    return { paused: s.paused, n: s.children.list.length, out, banner: !!s._banner };
  });
  console.log(JSON.stringify(info, null, 2));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
