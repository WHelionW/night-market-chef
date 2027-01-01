
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
  await p.goto('http://127.0.0.1:8714/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.waitForTimeout(2500);
  const info = await p.evaluate(() => {
    const g = NMPlay.scene().sys.game;
    const scenes = g.scene.scenes.map(sc => ({ key: sc.sys.settings.key, active: sc.sys.isActive(), n: sc.children ? sc.children.list.length : -1 }));
    const hits = [];
    for (const sc of g.scene.scenes) {
      if (!sc.children) continue;
      const walk = (o, path) => {
        const txt = o.text != null ? String(o.text) : '';
        if (/颱風|nmBanner/.test(txt + ' ' + (o.name||'')) || o.name === 'nmBanner') hits.push({ scene: sc.sys.settings.key, path, type: o.type, name: o.name, txt: txt.slice(0,40), vis: o.visible, depth: o.depth });
        if (o.list) o.list.forEach((c,i)=>walk(c, path+'/'+i));
      };
      sc.children.list.forEach((o,i)=>walk(o, String(i)));
    }
    return { scenes, hits, banner: !!NMPlay.scene()._banner, paused: NMPlay.scene().paused };
  });
  console.log(JSON.stringify(info, null, 2));
  await p.screenshot({ path: '/workspace/qa-ui/v715/checks/probe3.png' });
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
