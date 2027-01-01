const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const mode = process.argv[2] || 'face';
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
    const chars = await p.evaluate(() => NM.CHARS.slice());
    const groups = mode === 'face' ? chars.map(c => [c]) : [null];
    for (const grp of groups) {
      const r = await p.evaluate(async ({ grp, mode }) => {
        const s = NMPlay.scene(); s.paused = true;
        const pool = grp ? grp : ['kid','granny','coach','office','uncle','auntie','lady','rguard'];
        const ids = grp ? grp : pool;
        await NMPlay.ensure(ids.flatMap(c => ['walk','sit','eat'].map(q => 'c_' + c + '_' + q)));
        (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); if (pt.head) pt.head.destroy(); if (pt.ticket) pt.ticket.destroy(); });
        s.parties = []; (s.queue || []).forEach(q => (q.members||[]).forEach(m => m.destroy())); s.queue = [];
        s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
        s.children.list.filter(o => o.texture && /^c_/.test(o.texture.key)).forEach(o => o.destroy());
        const cap = s.tableCap();
        s.tables.forEach((t, ti) => {
          const n = grp ? 1 : Math.max(1, cap);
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
        if (mode !== 'faceSit') {
          s.parties.forEach(pt => s.placeOrder(pt));
          s.parties.forEach(pt => { const table = s.tables[pt.t]; (pt.order || []).slice().forEach(key => { try { s.serve(table, { key }, () => {}, { x: table.x, y: s.L.tableY + 180 }); } catch (e) {} }); });
        }
        await new Promise(r => setTimeout(r, 900));
        s.tables.forEach(t => t.party && t.party.members.forEach(m => { s.tweens.killTweensOf(m); s.alignSeatFeet(m); }));
        s.tables.forEach(t => { (t.food || []).forEach(f => s.tweens.killTweensOf(f)); if (t.food && t.food.length) s.layoutTableFood(t, null); });
        await new Promise(r => setTimeout(r, 100));
        const L = s.L, r1 = v => Math.round(v * 10) / 10;
        // opaque bounds of a container/image
        const ob = (o) => { let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; const walk=(q)=>{ if(!q.visible) return; if(q.list){q.list.forEach(walk);return;} if(!q.texture) return; const src=q.texture.getSourceImage(); const c=document.createElement('canvas'); c.width=src.width;c.height=src.height; const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(src,0,0); const d=g.getImageData(0,0,c.width,c.height).data; let a0=c.width,b0=c.height,a1=-1,b1=-1; for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++) if(d[(y*c.width+x)*4+3]>40){a0=Math.min(a0,x);a1=Math.max(a1,x);b0=Math.min(b0,y);b1=Math.max(b1,y);} if(a1<0) return; const m=q.getWorldTransformMatrix(); [[a0,b0],[a1+1,b0],[a0,b1+1],[a1+1,b1+1]].forEach(([px,py])=>{ const wx=m.getX(px-q.displayOriginX, py-q.displayOriginY), wy=m.getY(px-q.displayOriginX, py-q.displayOriginY); x0=Math.min(x0,wx);x1=Math.max(x1,wx);y0=Math.min(y0,wy);y1=Math.max(y1,wy);}); }; walk(o); return [r1(x0),r1(x1),r1(y0),r1(y1)]; };
        const soleY = (m) => { const src = m.texture.getSourceImage(); return r1(m.y - (src.height - 1 - (src.height - 1 - s.footPad(m.texture.key)) - 0) * 0 + 0); };
        const out = { NT: s.tables.length, lv: null, tex: s.tables[0].img.texture.key, topY: r1(L.tableTopY), lipY: r1(L.tableLipY), tableW: L.tableW, tableH: L.tableH, floorY: L.floorY, tables: [] };
        s.tables.forEach((t, ti) => {
          const timg = t.img; const src = timg.texture.getSourceImage();
          const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
          const d = g.getImageData(0, 0, cv.width, cv.height).data; let bot = -1;
          for (let y = cv.height - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 40) { bot = y; break; }
          const tableBottom = r1(timg.y - timg.displayHeight * (1 - (bot + 1) / cv.height));
          const members = (t.party ? t.party.members : []).map(m => {
            const src = m.texture.getSourceImage(); const H = src.height, Wd = src.width;
            const pad = s.footPad(m.texture.key);
            const soles = r1(m.y - pad * m.scaleY);
            const fb = s.faceBoxRows(m.charId);
            const fy = (rr) => m.y + (rr - H * m.originY) * m.scaleY;
            const fx = (c) => m.x + (c - Wd * m.originX) * m.scaleX;
            return { c: m.charId, pose: m.texture.key.split('_').pop(), soles, tableBottom, face: [r1(fx(fb[0])), r1(fx(fb[1])), r1(fy(fb[2])), r1(fy(fb[3]))] };
          });
          const food = (t.food || []).filter(f => f.active).map(f => ({ beer: !!f.beer, vis: f.visible, k: r1(f.scaleX / (f.baseSX || 1)), op: f.visible ? ob(f) : null }));
          out.tables.push({ x: t.x, members, food, order: t.party && t.party.order, scale: t.foodScale });
        });
        return out;
      }, { grp, mode });
      r.lv = lv; all.push(r);
    }
  }
  console.log(JSON.stringify(all));
  await b.close();
})();
