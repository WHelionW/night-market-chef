const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  p.on('console', m => { if (m.type()==='error') console.log('CON', m.text()); });
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = 3; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const r = await p.evaluate(async () => {
    const s = NMPlay.scene();
    const t = s.tables[0];
    const G = ['kid','granny','office','coach','uncle','rguard'];
    if (NMPlay.ensure) await NMPlay.ensure(G.flatMap(c => ['sit','eat'].map(q => 'c_' + c + '_' + q)));
    const members = G.map(c => s.mkPerson(c, t.x));
    const party = Object.assign(s.makeParty(), { members, chars: G, size: 6, t: 0, state: 'browse' });
    s.partySeated(party);
    s.placeOrder(party);
    const log = [];
    (party.order || []).slice().forEach(key => { try { const ok = s.serve(t, { key }, () => {}, { x: t.x, y: s.L.tableY + 180 }); log.push([key, ok]); } catch (e) { log.push([key, String(e.stack||e)]); } });
    return { order: party.order, got: party.got, log, food: (t.food||[]).map(f => [f.beer, Math.round(f.x), Math.round(f.y), f.depth, f.visible]), state: party.state };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
