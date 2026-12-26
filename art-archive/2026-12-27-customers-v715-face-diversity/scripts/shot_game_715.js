
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const fs = require('fs');
const URL = 'http://127.0.0.1:8714/index.html';
const ALL = 'auntie,coach,engineer,exch,grandpa,granny,jptour,kid,lady,lizhang,newres,office,rama,rcritic,rfisher,rguard,rnurse,rrider,rschoolgirl,rstudent,rtaxi,student,taike,tourist,uncle,worker'.split(',');
const OUT = '/workspace/qa-ui/v715/deliverables/game';
fs.mkdirSync(OUT + '/left', { recursive: true });
fs.mkdirSync(OUT + '/groups', { recursive: true });

(async () => {
  const b = await chromium.launch({ executablePath: require('/workspace/nmc-ui/tests/chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e.message)));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.evaluate(() => { NMPlay.scene().paused = true; });
  await p.waitForTimeout(3600);

  const groups = [];
  for (let i = 0; i < ALL.length; i += 6) groups.push(ALL.slice(i, i + 6));
  for (let gi = 0; gi < groups.length; gi++) {
    const G = groups[gi];
    await p.evaluate(async (G) => {
      const s = NMPlay.scene();
      s.queue.forEach((q) => q.members.forEach((m) => m.destroy())); s.queue = [];
      s.children.list.filter((o) => o.qaTag || (o.texture && /^c_/.test(o.texture.key))).forEach((o) => o.destroy());
      s.children.list.filter(o => o.name === 'nmBanner').forEach(o => o.setVisible(false));
      if (NMPlay.ensure) await NMPlay.ensure(G.flatMap((c) => ['walk','sit','eat'].map((q) => 'c_' + c + '_' + q)));
      s.paused = true;
      G.forEach((c, i) => {
        const t = s.tables[Math.floor(i / 2)];
        const xs = s.seatPositions(2, t.x);
        const m = s.mkPerson(c, xs[i % 2]);
        s.setPose(m, i % 4 === 3 ? 'eat' : 'sit'); m.y = s.L.floorY; m.setDepth(20); m.qaTag = 1;
        const lab = s.add.text(m.x, s.L.hud + 4, c, { fontSize: '11px', color: '#fff', backgroundColor: '#000' }).setOrigin(0.5, 0).setDepth(60); lab.qaTag = 1;
      });
      s.children.list.filter(o => o.name === 'nmBanner').forEach(o => o.setVisible(false));
    }, G);
    await p.evaluate(() => {
      const s = NMPlay.scene();
      const walk = (o) => { if (o.name === 'nmBanner' || (o.type === 'Text' && /颱風天|客人 -|每桌多點/.test(o.text || ''))) { let t=o; while (t.parentContainer) t=t.parentContainer; t.setVisible(false); } if (o.list) o.list.forEach(walk); };
      s.children.list.forEach(walk);
    });
    await p.waitForTimeout(200);
    const dbg = await p.evaluate(() => {
      const s = NMPlay.scene();
      const hits=[];
      const walk=(o,path)=>{ const txt=o.text!=null?String(o.text):''; if (txt || o.name) hits.push([path,o.type,o.name,txt.slice(0,30),o.visible,o.depth]); if(o.list) o.list.forEach((c,i)=>walk(c,path+'/'+i)); };
      s.children.list.forEach((o,i)=>walk(o,String(i)));
      return {paused:s.paused, banner: !!s._banner, hits: hits.filter(h => /颱風|客人|nmBanner|開店/.test(h[2]+h[3]))};
    });
    console.log('dbg', JSON.stringify(dbg));
    await p.screenshot({ path: OUT + '/groups/seated_' + gi + '.png' });
  }

  for (const c of ALL) {
    for (const pose of ['sit', 'eat']) {
      await p.evaluate(async ([c, pose]) => {
        const s = NMPlay.scene();
        s.queue.forEach((q) => q.members.forEach((m) => m.destroy())); s.queue = [];
        s.children.list.filter((o) => o.qaTag || (o.texture && /^c_/.test(o.texture.key))).forEach((o) => o.destroy());
        if (NMPlay.ensure) await NMPlay.ensure(['walk','sit','eat'].map((q) => 'c_' + c + '_' + q));
        s.paused = true;
        const t = s.tables[0]; const xs = s.seatPositions(2, t.x);
        const m = s.mkPerson(c, xs[0]); s.setPose(m, pose); m.y = s.L.floorY; m.setDepth(20); m.qaTag = 1;
        const walk = (o) => { if (o.type === 'Text' && /颱風|多點|發薪|廟會|看菜單/.test(o.text || '')) { let t = o; while (t.parentContainer) t = t.parentContainer; t.setVisible(false); } if (o.list) o.list.forEach(walk); };
        s.children.list.forEach(walk);
        s.children.list.filter(o => o.name === 'nmBanner').forEach(o => o.setVisible(false));
      }, [c, pose]);
      await p.waitForTimeout(80);
      await p.screenshot({ path: OUT + '/left/' + c + '_' + pose + '.png', clip: { x: 0, y: 110, width: 130, height: 150 } });
    }
  }
  console.log('errs', JSON.stringify(errs));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
