const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const lv = Number(process.argv[2] || 0), NT = Number(process.env.NT || 3), n = Number(process.argv[3] || 6);
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(({ lv, NT }) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = lv; S.up.tableN = NT - 3; S.loc = NT === 5 ? 2 : 0; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); }, { lv, NT });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  const out = await p.evaluate(async ({ n }) => {
    const s = NMPlay.scene(); s.paused = true;
    const ob = (o) => { let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; const walk=(q)=>{ if(!q.visible) return; if(q.list){q.list.forEach(walk);return;} if(!q.texture) return; const src=q.texture.getSourceImage(); const c=document.createElement('canvas'); c.width=src.width;c.height=src.height; const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(src,0,0); const d=g.getImageData(0,0,c.width,c.height).data; let a0=c.width,b0=c.height,a1=-1,b1=-1; for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++) if(d[(y*c.width+x)*4+3]>40){a0=Math.min(a0,x);a1=Math.max(a1,x);b0=Math.min(b0,y);b1=Math.max(b1,y);} if(a1<0) return; const m=q.getWorldTransformMatrix(); [[a0,b0],[a1+1,b0],[a0,b1+1],[a1+1,b1+1]].forEach(([px,py])=>{ const lx=(px-q.displayOriginX??0); const wx=m.getX(px-q.displayOriginX, py-q.displayOriginY), wy=m.getY(px-q.displayOriginX, py-q.displayOriginY); x0=Math.min(x0,wx);x1=Math.max(x1,wx);y0=Math.min(y0,wy);y1=Math.max(y1,wy);}); }; walk(o); const r1=(v)=>Math.round(v*10)/10; return [r1(x0),r1(x1),r1(y0),r1(y1)]; };
    const pool = ['kid','granny','coach','office','uncle','auntie','lady','rguard'];
    const ids = pool; if (NMPlay.ensure) await NMPlay.ensure(ids.flatMap(c => ['walk','sit','eat'].map(q => 'c_' + c + '_' + q)));
    (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); if (pt.head) pt.head.destroy(); if (pt.ticket) pt.ticket.destroy(); });
    s.parties = []; (s.queue || []).forEach(q => (q.members||[]).forEach(m => m.destroy())); s.queue = [];
    s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
    s.children.list.filter(o => o.texture && /^c_/.test(o.texture.key)).forEach(o => o.destroy());
    s.tables.forEach((t, ti) => {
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
    await new Promise(r => setTimeout(r, 1500));
    const L = s.L;
    const r1 = (v) => Math.round(v * 10) / 10;
    return { faces: s.tables.map(t => (t.party ? t.party.members : []).map(m => { const H=m.height||480, sc=m.scaleY; const fy=(r)=>m.y+(r-H*m.originY)*sc; const fx=(c)=>m.x+(c-m.width*m.originX)*m.scaleX; const cx=m.width*0.5; return [m.charId, Math.round(fx(cx-m.width*0.2)), Math.round(fx(cx+m.width*0.2)), Math.round(fy(H*0.33)), Math.round(fy(H*0.50)), Math.round(m.x), Math.round(m.width), m.originX]; })), tex: s.tables[0].img.texture.key, tableW: L.tableW, tableH: L.tableH, topY: r1(L.tableTopY), lipY: r1(L.tableLipY), floorY: L.floorY, sp: L.tableSp,
      tables: s.tables.map(t => ({ x: t.x, tex: t.img.texture.key, order: t.party && t.party.order, menu: t.party && t.party.menuIcon ? (() => { const b = t.party.menuIcon.getBounds(); return [r1(b.x), r1(b.right), r1(b.y), r1(b.bottom)]; })() : null,
        k: t.foodScale, shown: t.foodShown, food: (t.food || []).map(f => { const bb = f.getBounds(); const op = ob(f); const kids = (f.list || []).map(k => k.texture ? k.texture.key : k.type); return { op, beer: !!f.beer, vis: f.visible, kids, x: r1(bb.x), r: r1(bb.right), y: r1(bb.y), b: r1(bb.bottom), cx: r1(f.x), cy: r1(f.y) }; }) })) };
  }, { n });
  console.log(JSON.stringify(out));
  await b.close();
})();
