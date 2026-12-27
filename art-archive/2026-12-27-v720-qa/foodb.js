
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const lv = Number(process.argv[2]||3), n = Number(process.argv[3]||6);
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate((lv) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); }, lv);
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const r = await p.evaluate(async ({n}) => {
    const s = NMPlay.scene();
    s.parties = [];
    s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
    const G = ['rguard','coach','kid','uncle','granny','office'].slice(0,n);
    const t = s.tables[1];
    const seats = s.seatLayout(G.length, t.x);
    const members = G.map((c) => s.mkPerson(c, t.x));
    const order = G.map((c, i) => i).sort((a, b) => NM.charHt(G[a]) - NM.charHt(G[b]) || a - b);
    members.forEach((m, i) => { const rank = order.indexOf(i); const seat = seats[rank]; m.x = seat.x; s.setPose(m, 'sit'); m.y = seat.y; m.seatBack = !!seat.back; m.seatRank = rank; m.setDepth(s.seatDepth(m, { members })); s.ensureLegClone(m); });
    const party = Object.assign(s.makeParty(), { members, chars: G, size: G.length, t: 1, state: 'browse' });
    s.partySeated(party); s.parties.push(party);
    s.placeOrder(party);
    (party.order || []).slice().forEach(key => { try { s.serve(t, { key }, () => {}, { x: t.x, y: s.L.tableY + 180 }); } catch (e) {} });
    await new Promise(r => setTimeout(r, 600));
    return { order: party.order, tableW: s.L.tableW, top: s.L.tableTopY, lip: s.L.tableLipY, tx: t.x,
      foods: (t.food||[]).map(f => [f.texture && f.texture.key, +(f.x-t.x).toFixed(1), +f.y.toFixed(1), +f.displayWidth.toFixed(1), +f.displayHeight.toFixed(1), !!f.beer, f.depth]),
      mem: members.map(m => [m.charId, +m.x.toFixed(1), +m.y.toFixed(1), +m.displayWidth.toFixed(1), +m.displayHeight.toFixed(1), m.seatBack, m.depth]) };
  }, {n});
  console.log(JSON.stringify(r, null, 0));
  await b.close();
})();
