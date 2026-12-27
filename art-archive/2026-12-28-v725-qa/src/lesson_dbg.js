
const { launchProfile, gotoReady } = require('/workspace/nmc-ui/tests/lib/pw');
const URL = process.env.URL || 'http://localhost:8080/index.html';
(async () => {
  const { browser, page: p, errs } = await launchProfile({ name: 'counter', engine: 'chromium', vw: 390, vh: 664, hasTouch: false });
  const sleep = (ms) => p.waitForTimeout(ms);
  const toPage = (x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(), k = r.width / NMPlay.game.config.width; return [r.left + x * k, r.top + y * k]; }, [x, y]);
  const drag = async (a, z) => { const [x0, y0] = await toPage(a.x, a.y), [x1, y1] = await toPage(z.x, z.y); await p.mouse.move(x0, y0); await p.mouse.down(); await sleep(60); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 6 }); await p.mouse.move(x1, y1, { steps: 6 }); await sleep(60); await p.mouse.up(); await sleep(220); };
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await gotoReady(p, URL);
  await p.evaluate(() => { window.__lessonDone = 0; NMGame.startLesson('veg', () => { window.__lessonDone++; }); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s?.sys.isActive() && s.parties.some((x) => x.state === 'wait'); }, null, { timeout: 60000 });
  await sleep(500);
  const st = await p.evaluate(() => { const s = NMPlay.scene(); const L = s.L; return { mode: s.mode, tableY: L.tableY, top: L.tableTopY, lip: L.tableLipY, drop: L.tableDrop, bottom: L.tableBottomY, floorY: L.floorY, hud: L.hud, tables: s.tables.map(t => ({ x: t.x, dis: t.disabled, party: t.party && t.party.state })), parties: s.parties.map(x => ({ st: x.state, t: x.t, order: x.order })), plates: s.plates.map(q => ({ x: q.x, y: q.y })) }; });
  console.log(JSON.stringify(st));
  await p.screenshot({ path: '/workspace/qa-ui/v725/lesson_before.png' });
  await browser.close();
})();
