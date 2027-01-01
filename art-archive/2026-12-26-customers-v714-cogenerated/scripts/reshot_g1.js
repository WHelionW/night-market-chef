
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const URL = 'http://127.0.0.1:8714/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.evaluate(() => { NMPlay.scene().paused = true; });
  await p.waitForTimeout(4500);
  const G = ['jptour','kid','lady','lizhang','newres','office'];
  await p.evaluate(async (G) => {
    const s = NMPlay.scene();
    s.queue.forEach((q) => q.members.forEach((m) => m.destroy())); s.queue = [];
    s.children.list.filter((o) => o.qaTag || (o.texture && /^c_/.test(o.texture.key))).forEach((o) => o.destroy());
    const hide = (o) => {
      if (o.name === 'nmBanner') o.setVisible(false);
      if (o.type === 'Text' && /颱風|客人|每桌/.test(o.text || '')) {
        let t = o; while (t.parentContainer) t = t.parentContainer; t.setVisible(false);
      }
      if (o.list) o.list.forEach(hide);
    };
    s.children.list.forEach(hide);
    if (NMPlay.ensure) await NMPlay.ensure(G.flatMap((c) => ['walk','sit','eat'].map((q) => 'c_' + c + '_' + q)));
    s.paused = true;
    G.forEach((c, i) => {
      const t = s.tables[Math.floor(i / 2)];
      const xs = s.seatPositions(2, t.x);
      const m = s.mkPerson(c, xs[i % 2]);
      s.setPose(m, i % 4 === 3 ? 'eat' : 'sit'); m.y = s.L.floorY; m.setDepth(20); m.qaTag = 1;
      const lab = s.add.text(m.x, s.L.hud + 4, c, { fontSize: '11px', color: '#fff', backgroundColor: '#000' }).setOrigin(0.5, 0).setDepth(60); lab.qaTag = 1;
    });
    s.children.list.forEach(hide);
  }, G);
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const s = NMPlay.scene();
    const hide = (o) => {
      if (o.name === 'nmBanner') o.setVisible(false);
      if (o.type === 'Text' && /颱風|每桌多點/.test(o.text || '')) { let t = o; while (t.parentContainer) t = t.parentContainer; t.setVisible(false); }
      if (o.list) o.list.forEach(hide);
    };
    s.children.list.forEach(hide);
  });
  await p.screenshot({ path: '/workspace/qa-ui/v714/deliverables/game/groups/seated_1.png' });
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
