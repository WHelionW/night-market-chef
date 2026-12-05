// v5.3：食材欄左右滑動換頁，不影響把食材拖到鍋子
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => { const S = NMGame.S; S.day = 32; S.xp = 20000; S.up.woks = 1; NM.DISHES.slice(0, 30).forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); S.hints = { drag: 1, oil: 1, toss: 1, plate: 1, tab: 1, season: 1 }; NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.woks && s.woks.length && s.st.time > 0.3; }, null, { timeout: 30000 });
  const info = () => p.evaluate(() => { const s = NMPlay.scene(); const pg = Object.values(s.pagers).find((g) => g.col && g.x0 < 360 && g.slots[0].view === 'wok'); const vis = pg.slots.filter((q) => !q.zone._pageOff); return { page: pg.page, pages: pg.pages, first: vis[0] && { x: vis[0].x, y: vis[0].y, k: vis[0].k }, wok: { x: s.woks[0].x, y: s.woks[0].y }, food: s.woks.map((w) => w.food && w.food.ing) }; });
  const toPage = (x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(), k = r.width / NMPlay.game.config.width; return [r.left + x * k, r.top + y * k]; }, [x, y]);
  const drag = async (a, z) => { const [x0, y0] = await toPage(a.x, a.y), [x1, y1] = await toPage(z.x, z.y); await p.mouse.move(x0, y0); await p.mouse.down(); await p.waitForTimeout(40); await p.mouse.move(x1, y1, { steps: 8 }); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(250); };
  let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
  let a = await info(); console.log(JSON.stringify(a));
  ok(a.pages > 1, 'left column has pages');
  await drag(a.first, { x: a.first.x - 60, y: a.first.y + 4 });            // outward swipe
  let b2 = await info(); ok(b2.page === (a.page + 1) % a.pages, `outward swipe -> page ${b2.page}`);
  await drag(b2.first, { x: b2.first.x + 40, y: b2.first.y + 2 });         // inward short swipe, released inside column
  let c = await info(); ok(c.page === a.page, `inward swipe in column -> page ${c.page}`);
  await drag(c.first, c.wok);                                               // real drag to wok
  let d = await info(); ok(d.food.includes(c.first.k), `drag ${c.first.k} to wok still works (${d.food})`);
  ok(d.page === c.page, 'drag did not change page');
  ok(!errs.length, 'no page errors ' + errs.join('|'));
  await b.close(); console.log(fail ? 'FAIL' : 'PASS swipe paging'); process.exit(fail ? 1 : 0);
})();
