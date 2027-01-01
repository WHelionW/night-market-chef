const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.tables = 3; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  console.log(await p.evaluate(async () => { const s = NMPlay.scene(); const t=s.tables[0]; const G=['kid','granny','office','coach','uncle','rguard']; if (NMPlay.ensure) await NMPlay.ensure(G.flatMap(c=>['sit','eat'].map(q=>'c_'+c+'_'+q))); const members=G.map(c=>s.mkPerson(c,t.x)); const seats=s.seatLayout(6,t.x); const order=G.map((c,i)=>i).sort((a,b)=>NM.charHt(G[a])-NM.charHt(G[b])); members.forEach((m,i)=>{const rank=order.indexOf(i); const seat=seats[rank]; m.x=seat.x; s.setPose(m,'sit'); m.y=seat.y; m.seatBack=!!seat.back; m.seatRank=rank; m.setDepth(s.seatDepth(m,{members})); s.ensureLegClone(m);}); const party=Object.assign(s.makeParty(),{members,chars:G,size:6,t:0,state:'browse'}); s.partySeated(party); const clones = s.children.list.filter(o => o.depth > 25 && o.depth < 25.5); return JSON.stringify({ clones: clones.map(c => [c.texture.key, c.visible, c.depth, Math.round(c.x), Math.round(c.y), c._crop && Math.round(c._crop.y)]), parties: s.parties.map(pt => pt.members.map(m => [m.charId, Math.round(m.x), Math.round(m.y), +m.depth.toFixed(2), !!m.seatBack, !!m.legClone])) }); }));
  await b.close();
})();
