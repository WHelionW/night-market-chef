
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
  await p.waitForTimeout(5000);
  const info = await p.evaluate(() => {
    const s = NMPlay.scene();
    const out = [];
    s.children.list.forEach((o, i) => {
      const txt = o.text ? String(o.text).slice(0, 30) : '';
      if (o.visible && (o.depth >= 50 || txt)) out.push({ i, type: o.type, name: o.name, txt, depth: o.depth, alpha: o.alpha });
    });
    return out;
  });
  console.log(JSON.stringify(info));
  const dom = await p.evaluate(() => Array.from(document.querySelectorAll('body *')).filter(e => /颱風/.test(e.textContent || '') && e.children.length < 3).map(e => e.tagName + '.' + e.className + ':' + e.textContent.slice(0, 30)));
  console.log('dom', JSON.stringify(dom));
  await p.screenshot({ path: '/workspace/qa-ui/v715/checks/probe.png' });
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
