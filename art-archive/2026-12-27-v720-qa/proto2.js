const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const variant = process.argv[2] || 'a';
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = 3; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.evaluate(async (variant) => {
    const s = NMPlay.scene();
    const groups = variant === 'h4' ? [['kid','granny','coach','office'], ['kid','rguard','granny','uncle'], ['student','granny','office','worker']] : [['rguard','kid','granny','coach','office','student'], ['kid','rguard','granny','uncle','auntie','lady'], ['coach','kid','granny','rschoolgirl','office','worker']];
    const pool = groups.flat();
    if (NMPlay.ensure) await NMPlay.ensure([...new Set(pool)].flatMap(c => ['sit','eat'].map(q => 'c_' + c + '_' + q)));
    (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); });
    s.parties = [];
    (s.queue || []).forEach(q => (q.members||[]).forEach(m => m.destroy())); s.queue = [];
    s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
    s.children.list.filter(o => o.texture && /^c_/.test(o.texture.key)).forEach(o => o.destroy());
    const ht = c => NM.charHt(c);
    groups.forEach((G, ti) => {
      const t = s.tables[ti];
      const order = G.map((c, i) => i).sort((a, b) => ht(G[a]) - ht(G[b]));
      const n = G.length;
      const nf = variant === 'k6' ? 4 : variant === 'h4' ? 2 : 3;
      const members = G.map(c => s.mkPerson(c, t.x));
      const frontIdx = order.slice(0, nf), backIdx = order.slice(nf);
      const drop = 30;
      // front: 3 across
      const fx = variant === 'k6' ? [-78, -26, 26, 78] : variant === 'j6' ? [-46, 22, 86] : variant === 'h4' ? [-40, 40] : variant === 'e' ? [-52, 0, 52] : [-84, 0, 84];
      frontIdx.forEach((mi, k) => { const m = members[mi]; s.setPose(m, 'eat'); m.x = t.x + (fx[k] ?? 0); m.y = s.L.floorY + drop; m.setDepth(26 + k * 0.01); });
      // back: in gaps and ends
      const bx = variant === 'h4' ? [-100, 100] : variant === 'k6' ? [-112, 112] : variant === 'j6' ? [-112, 112, 8] : variant === 'i6' ? [-108, 108, 0] : variant === 'g' ? [-44, 44, 100] : variant === 'f' ? [-42, 42, 104] : variant === 'e' ? [-100, 0, 100] : variant === 'b' ? [-104, -42, 42] : variant === 'c' ? [-42, 42, 104] : [-50, 50, 96];
      const orderB = variant === 'b' ? [0, 1, 2] : [0, 1, 2];
      backIdx.forEach((mi, k) => {
        const m = members[mi]; s.setPose(m, 'eat'); m.x = t.x + (bx[k] ?? 0); m.y = s.L.floorY - (variant === 'g' ? 44 : 0); m.setDepth(22.5 + k * 0.01);
        const c = s.add.image(m.x, m.y, m.texture.key).setOrigin(m.originX, 1).setScale(m.scaleX, m.scaleY).setDepth((variant === 'd' ? 25 : 27.5) + k * 0.01);
        const cut = (s.L.tableLipY - (m.y - m.displayHeight)) / m.scaleY; // texture px from top to lip
        c.setCrop(0, cut, m.width, m.height - cut); if (variant === 'e') c.setVisible(false); if (variant === 'f') c.setDepth(27.5); if (variant === 'g' || variant === 'h4') c.setVisible(false); if (variant === 'i6' || variant === 'j6') c.setDepth(25.2);
        m.legClone = c;
      });
      const party = Object.assign(s.makeParty(), { members, chars: G, size: n, t: ti, state: 'browse' });
      s.partySeated(party); party.browseT = 999;
    });
    s.parties.forEach(pt => s.placeOrder(pt));
    s.parties.forEach(pt => { const table = s.tables[pt.t]; (pt.order || []).slice().forEach(key => { try { s.serve(table, { key }, () => {}, { x: table.x, y: s.L.tableY + 180 }); } catch (e) {} }); });
  }, variant);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = NMPlay.scene(); s.paused = true; const hide = (o) => { if (o.name === 'nmBanner') o.setVisible(false); if (o.list) o.list.forEach(hide); }; s.children.list.forEach(hide); });
  await p.screenshot({ path: `/workspace/qa-ui/v720/p2_${variant}.png` });
  console.log(JSON.stringify(await p.evaluate(() => { const s=NMPlay.scene(); const out=[]; s.children.list.filter(o => o.legClone).forEach(o => { const c=o.legClone; out.push({k:c.texture.key, crop: c._crop && {x:c._crop.x,y:c._crop.y,w:c._crop.width,h:c._crop.height}, w:c.width, h:c.height, y:c.y, dh:c.displayHeight, vis:c.visible}); }); return {pos: s.parties.map(pt => pt.members.map(m => [m.charId, Math.round(m.x), Math.round(m.y), +m.depth.toFixed(2)])), lip: s.L.tableLipY}; })));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
