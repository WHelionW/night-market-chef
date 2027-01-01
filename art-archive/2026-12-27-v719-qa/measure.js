
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  const out = [];
  for (const lv of [0,1,2,3]) {
    await p.evaluate((lv) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); }, lv);
    await p.waitForFunction((lv) => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day' && (s.cfg.tableLv || 0) === lv; }, lv, { timeout: 30000 });
    const r = await p.evaluate(async () => {
      const s = NMPlay.scene(); s.paused = true;
      if (NMPlay.ensure) await NMPlay.ensure(['rguard','coach','kid','uncle','granny','office'].flatMap(c => ['walk','sit','eat'].map(q => 'c_' + c + '_' + q)));
      const cap = s.tableCap();
      const res = [];
      const pool = ['rguard','coach','kid','uncle','granny','office'];
      for (let n = 1; n <= cap; n++) {
        (s.parties || []).forEach(pt => { (pt.members||[]).forEach(m => m.destroy()); if (pt.menuIcon) pt.menuIcon.destroy(); });
        s.parties = [];
        s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
        s.tables.forEach((t, ti) => {
          const G = Array.from({ length: n }, (_, i) => pool[i % pool.length]);
          const seats = s.seatLayout(n, t.x);
          const members = G.map((c, i) => { const m = s.mkPerson(c, seats[i].x); s.setPose(m, 'sit'); m.y = seats[i].y; m.setDepth(s.seatDepth(m, { members: G.map(c => ({ charId: c })) })); return m; });
          const party = Object.assign(s.makeParty(), { members, chars: G, size: n, t: ti, state: 'browse' });
          s.partySeated(party);
          party.browseT = 999;
        });
        s.parties.forEach(pt => pt.members.forEach(m => {
          if (m.charId === 'rguard' || m.charId === 'kid') res.push({ n, t: pt.t, c: m.charId, h: +(m.displayHeight).toFixed(2), sy: +m.scaleY.toFixed(4), y: +m.y.toFixed(1), depth: m.depth });
        }));
      }
      return { cap, res };
    });
    out.push({ lv, ...r });
  }
  console.log(JSON.stringify(out));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
