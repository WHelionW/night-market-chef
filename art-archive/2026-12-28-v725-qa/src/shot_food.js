
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const OUT = '/workspace/qa-ui/v725';
const lv = Number(process.argv[2] || 0);
const tag = process.argv[3] || ('lv' + lv);
const mode = process.argv[4] || 'browse';
const NT = Number(process.env.NT || 3);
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
  await p.evaluate(({ lv, NT }) => {
    const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000;
    S.up = S.up || {}; S.up.tables = lv; S.up.tableN = NT - 3; S.loc = NT === 5 ? 2 : 0;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    NMGame.save(); NMGame.startDay(true);
  }, { lv, NT });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const info = await p.evaluate(async ({ mode, sizes, lv }) => {
    const s = NMPlay.scene();
    s.paused = true;
    const pool = ['kid','granny','coach','office','uncle','auntie','lady','rguard'];
    const cap = s.tableCap();
    const want = sizes.length ? sizes : [Math.min(2, cap), Math.min(cap, 4) === 1 ? 1 : Math.min(cap, 4), Math.min(2, cap)];
    while (want.length < s.tables.length) want.push(want[want.length % Math.max(1, sizes.length)] || 1);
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
      const shown = s.shownChars({ chars: G, size: G.length });
      const seats = s.seatLayout(shown.length, t.x);
      const members = shown.map((c) => s.mkPerson(c, t.x));
      const ht = (c) => NM.charHt(c);
      const order = shown.map((c, i) => i).sort((a, b) => ht(shown[a]) - ht(shown[b]) || a - b);
      members.forEach((m, i) => {
        const rank = order.indexOf(i);
        const seat = seats[rank];
        m.x = seat.x; s.setPose(m, 'sit'); m.y = seat.y; m.seatBack = !!seat.back; m.seatRank = rank; s.alignSeatFeet(m);
        m.setDepth(s.seatDepth(m, { members }));
        s.ensureLegClone(m);
      });
      const made = s.makeParty();
      const party = Object.assign(made, { members, chars: G, size: G.length, t: ti, state: 'browse' });
      s.partySeated(party);
      party.browseT = 999;
    });
    if (mode === 'eat' || mode === 'order') {
      s.parties.forEach(pt => s.placeOrder(pt));
      if (mode === 'eat') s.parties.forEach(pt => {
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
  await p.waitForTimeout(mode === 'eat' ? 1400 : 500);
  await p.evaluate(() => { const s = NMPlay.scene(); const hide = (o) => { if (o.name === 'nmBanner') o.setVisible(false); if (o.list) o.list.forEach(hide); }; s.children.list.forEach(hide); });
  console.log(JSON.stringify(info));
  const FD = await p.evaluate(() => NMPlay.scene().tables.map(t => (t.food||[]).map(f => { const b=f.getBounds(); return [f.beer?"d":"p", f.visible?1:0, Math.round(b.x), Math.round(b.right), Math.round(b.y), Math.round(b.bottom), f.depth]; }))); console.log("FOOD", JSON.stringify(FD));
  await p.screenshot({ path: OUT + '/' + tag + '.png' });
  if (process.env.GEO) { const g = await p.evaluate(() => { const s = NMPlay.scene(); return s.tables.map(t => ({ tx: Math.round(t.x), figs: (t.party ? t.party.members : []).map(m => { const b = m.getBounds(); return [m.charId, Math.round(b.x), Math.round(b.right)]; }), food: (t.food || []).filter(f => f.active).map(f => { const b = f.getBounds(); return [Math.round(b.x), Math.round(b.right)]; }) })); }); console.log('GEO', JSON.stringify({ sp: Math.round(0) })); console.log('GEO2', JSON.stringify(g)); }
  if (process.env.FEET) { await p.evaluate(() => { const s = NMPlay.scene(); s.tables.forEach(t => t.party && t.party.members.forEach(m => { s.tweens.killTweensOf(m); s.alignSeatFeet(m); })); }); const ft = await p.evaluate(async () => {
    const s = NMPlay.scene();
    const load = (k) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = 'assets/' + k + '.webp'; });
    const cache = {};
    const opaqueBottom = async (key) => { if (cache[key]) return cache[key]; const im = await load(key); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let bot = -1; for (let y = c.height - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { bot = y; break; } return (cache[key] = { bot: bot + 1, h: c.height }); };
    const timg = s.children.list.find(o => o.texture && /^tbl/.test(o.texture.key));
    const tb = await opaqueBottom(timg.texture.key);
    const tableBottom = timg.y - timg.displayHeight * (1 - tb.bot / tb.h);
    const rows = [];
    for (const t of s.tables) { const pt = t.party; if (!pt) continue; for (const m of pt.members) { const ob = await opaqueBottom(m.texture.key); const soles = m.y - m.displayHeight * (1 - ob.bot / ob.h); rows.push({ t: t.i, c: m.charId, pose: m.texture.key.split('_').pop(), soles: +soles.toFixed(1), tableBottom: +tableBottom.toFixed(1), diff: +(soles - tableBottom).toFixed(1) }); } }
    return { tex: timg.texture.key, nT: s.tables.length, rows };
  }); console.log('FEET', JSON.stringify(ft)); }
  console.log('errs', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
