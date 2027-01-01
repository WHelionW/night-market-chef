
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const OUT = '/workspace/qa-ui/v720';
const lv = Number(process.argv[2] || 0);
const tag = process.argv[3] || ('lv' + lv);
const mode = process.argv[4] || 'browse';
const sizes = (process.argv[5] || '').split(',').filter(Boolean).map(Number);
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e.message)));
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate((lv) => {
    const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000;
    S.up = S.up || {}; S.up.tables = lv;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    NMGame.save(); NMGame.startDay(true);
  }, lv);
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const info = await p.evaluate(async ({ mode, sizes, lv }) => {
    const s = NMPlay.scene();
    s.paused = true;
    const pool = ['rguard','coach','kid','uncle','granny','office','auntie','lady'];
    const cap = s.tableCap();
    const want = sizes.length ? sizes : [Math.min(2, cap), Math.min(cap, 4) === 1 ? 1 : Math.min(cap, 4), Math.min(2, cap)];
    if (!sizes.length && cap === 1) { want[0] = 1; want[1] = 1; want[2] = 1; }
    const groups = want.map((n, ti) => Array.from({ length: n }, (_, i) => pool[(ti * 3 + i) % pool.length]));
    const ids = [...new Set(groups.flat())];
    if (NMPlay.ensure) await NMPlay.ensure(ids.flatMap(c => ['walk','sit','eat'].map(q => 'c_' + c + '_' + q)));
    (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); if (pt.head) pt.head.destroy(); if (pt.ticket) pt.ticket.destroy(); if (pt.sizeTag) pt.sizeTag.destroy(); });
    s.parties = [];
    (s.queue || []).forEach(q => (q.members||[]).forEach(m => m.destroy()));
    s.queue = [];
    s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
    s.children.list.filter(o => o.texture && /^c_/.test(o.texture.key)).forEach(o => o.destroy());
    groups.forEach((G, ti) => {
      if (ti >= s.tables.length) return;
      const t = s.tables[ti];
      const seats = s.seatLayout(G.length, t.x);
      const members = G.map((c) => s.mkPerson(c, t.x));
      const ht = (c) => NM.charHt(c);
      const order = G.map((c, i) => i).sort((a, b) => ht(G[a]) - ht(G[b]) || a - b);
      members.forEach((m, i) => {
        const rank = order.indexOf(i);
        const seat = seats[rank];
        m.x = seat.x; s.setPose(m, 'sit'); m.y = seat.y; m.seatBack = !!seat.back; m.seatRank = rank;
        m.setDepth(s.seatDepth(m, { members }));
        s.ensureLegClone(m);
      });
      const made = s.makeParty();
      const party = Object.assign(made, { members, chars: G, size: G.length, t: ti, state: 'browse' });
      s.partySeated(party);
      party.browseT = 999;
    });
    if (mode === 'eat') {
      s.parties.forEach(pt => s.placeOrder(pt));
      s.parties.forEach(pt => {
        const table = s.tables[pt.t];
        (pt.order || []).slice().forEach(key => { try { s.serve(table, { key }, () => {}, { x: table.x, y: s.L.tableY + 180 }); } catch (e) {} });
      });
    }
    const hide = (o) => { if (o.name === 'nmBanner') o.setVisible(false); if (o.list) o.list.forEach(hide); };
    s.children.list.forEach(hide);
    return {
      cap, fig: NM.FIG_BASE, tableW: s.L.tableW, floorY: s.L.floorY, hud: s.L.hud,
      parties: s.parties.map(pt => ({ size: pt.size, drawn: pt.members.length, tag: !!pt.sizeTag, chars: pt.members.map(m => m.charId), state: pt.state })),
    };
  }, { mode, sizes, lv });
  await p.waitForTimeout(mode === 'eat' ? 1400 : 400);
  await p.evaluate(() => { const s = NMPlay.scene(); const hide = (o) => { if (o.name === 'nmBanner') o.setVisible(false); if (o.list) o.list.forEach(hide); }; s.children.list.forEach(hide); });
  console.log(JSON.stringify(info));
  const bd = await p.evaluate(() => { const s = NMPlay.scene(); const bb=o=>{const b=o.getBounds(); return [Math.round(b.x),Math.round(b.y),Math.round(b.right),Math.round(b.bottom)];}; return {L:{top:s.L.tableTopY, lip:s.L.tableLipY, floor:s.L.floorY}, m: s.parties.flatMap(pt=>pt.members.map(m=>[m.charId, m.seatBack, m.depth, ...bb(m)])), f: s.tables.flatMap(t=>(t.food||[]).filter(f=>f.active).map(f=>[f.beer?'drink':'plate', f.depth, ...bb(f)])), menu: s.parties.filter(pt=>pt.menuIcon).map(pt=>bb(pt.menuIcon))}; });
  console.log(JSON.stringify(bd));
  await p.screenshot({ path: OUT + '/' + tag + '.png' });
  console.log('errs', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
