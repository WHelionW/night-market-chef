
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  const all = [];
  for (const NT of [3, 4, 5]) for (const lv of [0, 1, 2, 3]) {
    await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
    await p.evaluate(({ lv, NT }) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; S.up.tableN = NT - 3; S.loc = NT === 5 ? 2 : 0; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); }, { lv, NT });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
    const r = await p.evaluate(async () => {
      const s = NMPlay.scene(); s.paused = true;
      const pool = ['kid','granny','coach','office','uncle','auntie','lady','rguard'];
      await NMPlay.ensure(pool.flatMap(c => ['walk','sit','eat'].map(q => 'c_' + c + '_' + q)));
      (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); if (pt.head) pt.head.destroy(); if (pt.ticket) pt.ticket.destroy(); });
      s.parties = []; (s.queue || []).forEach(q => (q.members||[]).forEach(m => m.destroy())); s.queue = [];
      s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
      s.children.list.filter(o => o.texture && /^c_/.test(o.texture.key)).forEach(o => o.destroy());
      const cap = s.tableCap();
      s.tables.forEach((t, ti) => {
        const n = Math.max(1, cap);
        const G = Array.from({ length: n }, (_, i) => pool[(ti * 3 + i) % pool.length]);
        const shown = s.shownChars({ chars: G, size: G.length });
        const seats = s.seatLayout(shown.length, t.x);
        const members = shown.map((c) => s.mkPerson(c, t.x));
        const ht = (c) => NM.charHt(c);
        const order = shown.map((c, i) => i).sort((a, b) => ht(shown[a]) - ht(shown[b]) || a - b);
        members.forEach((m, i) => { const rank = order.indexOf(i); const seat = seats[rank]; m.x = seat.x; s.setPose(m, 'sit'); m.y = seat.y; m.seatBack = !!seat.back; m.seatRank = rank; s.alignSeatFeet(m); m.setDepth(s.seatDepth(m, { members })); });
        const party = Object.assign(s.makeParty(), { members, chars: G, size: G.length, t: ti, state: 'browse' });
        s.partySeated(party); party.browseT = 999;
      });
      s.parties.forEach(pt => s.placeOrder(pt));
      s.parties.forEach(pt => { const table = s.tables[pt.t]; (pt.order || []).slice().forEach(key => { try { s.serve(table, { key }, () => {}, { x: table.x, y: s.L.tableY + 180 }); } catch (e) {} }); });
      await new Promise(r => setTimeout(r, 900));
      s.tables.forEach(t => { (t.food || []).forEach(f => s.tweens.killTweensOf(f)); if (t.food && t.food.length) s.layoutTableFood(t, null); });
      await new Promise(r => setTimeout(r, 100));
      const L = s.L, r1 = v => Math.round(v * 10) / 10;
      const topY = L.tableTopY, lipY = L.tableLipY, surf = Math.max(8, lipY - topY), tw = L.tableW;
      const tex = s.tables[0].img.texture.key;
      const backHalf = ({ tbl1: 0.36, tbl2: 0.35, tbl3: 0.355, tbl4: 0.35 })[tex] || 0.35;
      const halfAt = (y) => { const t = Math.max(0, Math.min(1, (y - topY) / surf)); return Math.min(tw * (backHalf + (0.49 - backHalf) * t) - 2, tw / 2 - 1); };
      const frontBase = lipY - 1, backBase = Math.min(frontBase - 6, topY + Math.max(4, surf * 0.3));
      const out = { NT: s.tables.length, topY: r1(topY), lipY: r1(lipY), frontW: r1(2 * halfAt(frontBase)), backW: r1(2 * halfAt(backBase)), tables: [] };
      s.tables.forEach((t, ti) => {
        const foods = (t.food || []).filter(f => f.active);
        const items = foods.map(f => { const bb = f.getBounds(); return { beer: !!f.beer, vis: f.visible, w: r1(bb.width), x0: r1(bb.x), x1: r1(bb.right), base: f.foodBase != null ? r1(f.foodBase) : null, bottom: r1(bb.bottom) }; });
        const mem=(t.party?t.party.members:[]).map(m=>{const src=m.texture.getSourceImage();const H=src.height,Wd=src.width;const fb=s.faceBoxRows(m.charId);const fy=(rr)=>m.y+(rr-H*m.originY)*m.scaleY;const fx=(c)=>m.x+(c-Wd*m.originX)*m.scaleX;return {c:m.charId,soles:r1(m.y-s.footPad(m.texture.key)*m.scaleY),face:[r1(fx(fb[0])),r1(fx(fb[1])),r1(fy(fb[2])),r1(fy(fb[3]))]};});
        const ops=foods.map(f=>{ if(!f.visible) return null; const b=f.getBounds(); return [r1(b.x),r1(b.right),r1(b.y),r1(b.bottom)]; });
        items.forEach((o,i)=>o.op=ops[i]);
        out.tables.push({ x: t.x, items, mem });
      });
      return out;
    });
    r.lv = lv; all.push(r);
  }
  console.log(JSON.stringify(all));
  await b.close();
})();
