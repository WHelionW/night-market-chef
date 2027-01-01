const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const NT = Number(process.env.NT||4), lv=Number(process.argv[2]||0);
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(({ lv, NT }) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; S.up.tableN = NT - 3; S.loc = NT === 5 ? 2 : 0; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); }, { lv, NT });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const r = await p.evaluate(async () => {
    const s = NMPlay.scene(); s.paused = true;
    const pool = ['kid','granny','coach','office','uncle','auntie','lady','rguard'];
    const cap = s.tableCap();
    const want = [Math.min(2, cap), Math.min(cap, 4) === 1 ? 1 : Math.min(cap, 4), Math.min(2, cap)];
    while (want.length < s.tables.length) want.push(want[want.length % 1] || 1);
    if (cap === 1) { want[0] = 1; want[1] = 1; want[2] = 1; }
    const groups = want.map((n, ti) => Array.from({ length: n }, (_, i) => pool[(ti * 3 + i) % pool.length]));
    const ids = [...new Set(groups.flat())];
    await NMPlay.ensure(ids.flatMap(c => ['walk','sit','eat'].map(q => 'c_' + c + '_' + q)));
    (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); if (pt.head) pt.head.destroy(); if (pt.ticket) pt.ticket.destroy(); });
    s.parties = []; (s.queue || []).forEach(q => (q.members||[]).forEach(m => m.destroy())); s.queue = [];
    s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
    s.children.list.filter(o => o.texture && /^c_/.test(o.texture.key)).forEach(o => o.destroy());
    groups.forEach((G, ti) => {
      const t = s.tables[ti];
      const shown = s.shownChars({ chars: G, size: G.length });
      const seats = s.seatLayout(shown.length, t.x);
      const members = shown.map((c) => s.mkPerson(c, t.x));
      const ht = (c) => NM.charHt(c);
      const order = shown.map((c, i) => i).sort((a, b) => ht(shown[a]) - ht(shown[b]) || a - b);
      members.forEach((m, i) => { const rank = order.indexOf(i); const seat = seats[rank]; m.x = seat.x; s.setPose(m, 'sit'); m.y = seat.y; m.seatBack = !!seat.back; m.seatRank = rank; s.alignSeatFeet(m); m.setDepth(s.seatDepth(m, { members })); s.ensureLegClone(m); });
      const party = Object.assign(s.makeParty(), { members, chars: G, size: G.length, t: ti, state: 'browse' });
      s.partySeated(party); party.browseT = 999;
    });
    s.parties.forEach(pt => s.placeOrder(pt));
    s.parties.forEach(pt => { const table = s.tables[pt.t]; (pt.order || []).slice().forEach(key => { try { s.serve(table, { key }, () => {}, { x: table.x, y: s.L.tableY + 180 }); } catch (e) {} }); });
    await new Promise(r => setTimeout(r, 1400));
    const cam = s.cameras.main;
    return { cam: { sx: cam.scrollX, sy: cam.scrollY, zoom: cam.zoom, x: cam.x, y: cam.y, w: cam.width, h: cam.height }, gw: s.scale.width, gh: s.scale.height,
      tables: s.tables.map(t => ({ x: t.x, food: (t.food||[]).map(f => { const bb=f.getBounds(); return { beer: !!f.beer, vis: f.visible, alpha: f.alpha, depth: f.depth, x: Math.round(f.x), y: Math.round(f.y), b: [bb.x, bb.right, bb.y, bb.bottom].map(v=>Math.round(v)), key: f.texture && f.texture.key, type: f.type, list: f.list ? f.list.map(q=>({k:q.texture&&q.texture.key, vis:q.visible, a:q.alpha})) : null }; }) })) };
  });
  console.log(JSON.stringify(r, null, 1));
  await p.screenshot({ path: 'probe_t'+NT+'_lv'+lv+'.png' });
  await b.close();
})();
