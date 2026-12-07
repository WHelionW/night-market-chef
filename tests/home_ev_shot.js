// 首頁（特殊日橫幅）截圖＋檢查底部按鈕在畫面內
const { chromium } = require('playwright-core');
(async () => {
  const VW = +(process.env.VW || 390), VH = +(process.env.VH || 664);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript((d) => { window.__EVDAY = d; }, process.env.EVDAY || '10'); await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate((edge) => { const S = NMGame.S; S.day = +(window.__EVDAY || 10); if (edge) { S.day = 134; S.xp = edge === '2' ? NM.RANKS[NM.RANKS.length - 1].xp - 123456 : 9e7; S.coins = 1234567; S.locs = NM.LOCS.map((_, i) => i); S.loc = NM.LOCS.findIndex((l) => l.id === 'hotel'); } NMGame.save(); }, process.env.EDGE || ''); await p.reload(); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const g = (s) => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.top), Math.round(q.bottom)]; }; return { ev: g('.evchip'), nx: g('.nxloc'), menu: g('.today-menu'), logo: g('.logo-img'), chef: g('.chef'), open: g('#btn-start'), row: g('.menu-row'), vh: innerHeight, clip: [...document.querySelectorAll('#home-info *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').map((e) => e.className || e.tagName), panel: (() => { const pr = document.querySelector('.rank.hm').getBoundingClientRect(); return [...document.querySelectorAll('.rank.hm > *')].map((e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.right)]; }).concat([[Math.round(pr.left), Math.round(pr.right)]]); })(), txt: document.querySelector('.rank.hm').innerText.replace(/\n/g, '|') }; });
  await p.screenshot({ path: process.env.OUT || '/tmp/home_ev.png' });
  const fail = [];
  if (r.row && r.row[1] > r.vh) fail.push(`menu-row clipped ${r.row[1]}/${r.vh}`);
  if (r.nx && r.nx[1] > r.vh) fail.push(`nxloc clipped ${r.nx[1]}/${r.vh}`);
  if (r.open && r.open[1] > r.vh) fail.push(`open btn clipped ${r.open[1]}/${r.vh}`);
  console.log(JSON.stringify(r), 'pageErrors', errs.length, fail.length ? fail : 'ok');
  await b.close();
  process.exit(fail.length || errs.length ? 1 : 0);
})();
