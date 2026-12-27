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
    const groups = [['rguard','kid','granny','coach','office','student'], ['kid','rguard','granny','uncle','auntie','lady'], ['police'].slice(0,0).concat(['coach','kid','granny','rschoolgirl','office','worker'])];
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
      const nf = (variant === 'j' || variant === 'h' || variant === 'i') ? 3 : (variant === 'f' || variant === 'g') ? 2 : Math.ceil(n / 2);
      const members = G.map(c => s.mkPerson(c, t.x));
      const frontIdx = order.slice(0, nf), backIdx = order.slice(nf);
      const spanF = (variant === 'j' || variant === 'h' || variant === 'i') ? 86 : variant === 'h' ? 90 : variant === 'g' ? 92 : variant === 'f' ? 86 : variant === 'e' ? 84 : 78, spanB = (variant === 'j' || variant === 'h' || variant === 'i') ? 74 : variant === 'h' ? 78 : variant === 'g' ? 94 : variant === 'f' ? 62 : variant === 'e' ? 50 : 70;
      const lift = variant === 'b' ? 0 : 34;
      if (variant === 'k') {
        const nf2 = frontIdx.length, nb2 = backIdx.length;
        frontIdx.forEach((mi, k) => { const m = members[mi]; s.setPose(m, 'eat'); m.x = t.x + (nf2===1?0:(k-(nf2-1)/2)*62); m.y = s.L.floorY + 28; m.setDepth(26 + k*0.01); });
        const slots = [];
        for (let k = 0; k < nb2; k++) slots.push(k);
        backIdx.forEach((mi, k) => { const m = members[mi]; s.setPose(m, 'eat'); const side = k % 2 === 0 ? -1 : 1; const tier = Math.floor(k/2); m.x = t.x + side * (92 - tier*46); m.y = s.L.floorY; m.setDepth(19 + k*0.01); });
      } else frontIdx.forEach((mi, k) => {
        const m = members[mi]; s.setPose(m, 'eat');
        m.x = t.x + (frontIdx.length === 1 ? 0 : -spanF + 2 * spanF * k / (frontIdx.length - 1));
        m.y = s.L.floorY + (variant === 'i' ? 0 : variant === 'j' ? 16 : variant === 'd' ? 46 : (variant === 'h' || variant === 'e' || variant === 'f' || variant === 'g') ? 30 : 0); m.setDepth((variant === 'i') ? 20.5 + k * 0.01 : 26 + k * 0.01);
      });
      backIdx.forEach((mi, k) => {
        const m = members[mi]; s.setPose(m, 'eat');
        const nb = backIdx.length;
        m.x = t.x + (nb === 1 ? 0 : -spanB + 2 * spanB * k / (nb - 1)) + ((variant === 'g' || variant === 'h') ? 0 : (frontIdx.length > 1 ? spanF / (frontIdx.length - 1) : 0) * 0.9);
        m.y = s.L.floorY - (variant === 'c' ? 36 : (variant === 'j' || variant === 'i' || variant === 'h' || variant === 'f' || variant === 'g') ? 0 : lift); m.setDepth(19 + k * 0.01);
      });
      const party = Object.assign(s.makeParty(), { members, chars: G, size: n, t: ti, state: 'browse' });
      s.partySeated(party); party.browseT = 999;
    });
    s.parties.forEach(pt => s.placeOrder(pt));
    s.parties.forEach(pt => { const table = s.tables[pt.t]; (pt.order || []).slice().forEach(key => { try { s.serve(table, { key }, () => {}, { x: table.x, y: s.L.tableY + 180 }); } catch (e) {} }); });
  }, variant);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = NMPlay.scene(); s.paused = true; const hide = (o) => { if (o.name === 'nmBanner') o.setVisible(false); if (o.list) o.list.forEach(hide); }; s.children.list.forEach(hide); s.children.list.filter(o => o.depth > 200 && o.type==='Text').forEach(()=>{}); });
  await p.screenshot({ path: `/workspace/qa-ui/v720/proto_${variant}.png` });
  console.log(JSON.stringify(await p.evaluate(() => NMPlay.scene().parties.map(pt => pt.members.map(m => [m.charId, Math.round(m.x), Math.round(m.y), m.depth])))));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
