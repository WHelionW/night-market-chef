// 首頁「下一間店」進度卡：390×664 在畫面內、底部按鈕不切掉；可從卡片搬店並拿到搬家禮
const { chromium } = require('playwright-core');
const fs = require('fs');
const OUT = process.env.OUT || '/tmp/nxloc_390x664.png';
(async () => {
  const VW = +(process.env.VW || 390), VH = +(process.env.VH || 664);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => {
    const S = NMGame.S;
    S.day = 8; S.xp = 200; S.coins = 3200; S.loc = 0; S.locs = [0];
    S.login.last = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
    NMGame.save(); NMGame.renderHome();
  });
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const g = (s) => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return { t: Math.round(q.top), b: Math.round(q.bottom), l: Math.round(q.left), r: Math.round(q.right), txt: (e.innerText || '').replace(/\n/g, '|') }; };
    const nx = g('.nxloc'), row = g('.menu-row'), open = g('#btn-start');
    const info = NMGame.nextLocInfo();
    return { nx, row, open, vh: innerHeight, vw: innerWidth, info, costs: NM.LOCS.map((l) => l.cost), gift: NM.MOVE_GIFT, clip: nx && (nx.b > innerHeight || nx.l < 0 || nx.r > innerWidth) };
  });
  fs.mkdirSync(require('path').dirname(OUT), { recursive: true });
  await p.screenshot({ path: OUT });
  const fail = [];
  if (!r.nx) fail.push('no .nxloc card');
  if (r.nx && !/下一間店/.test(r.nx.txt)) fail.push('card missing 下一間店: ' + r.nx.txt);
  if (r.nx && !/夜市攤位/.test(r.nx.txt)) fail.push('card missing 夜市攤位');
  if (r.row && r.row.b > r.vh) fail.push(`menu-row clipped ${r.row.b}/${r.vh}`);
  if (r.nx && r.nx.b > r.vh) fail.push(`nxloc clipped ${r.nx.b}/${r.vh}`);
  if (JSON.stringify(r.costs) !== JSON.stringify([0, 6000, 22000, 60000, 160000, 360000])) fail.push('store costs ' + r.costs);
  if (!r.info || r.info.l.cost !== 6000) fail.push('nextLocInfo cost');
  if (r.clip) fail.push('nxloc overflow');
  // 錢夠 → 卡片顯示攞位、點下去拿搬家禮
  await p.evaluate(() => { NMGame.S.coins = 6000; NMGame.save(); NMGame.renderHome(); });
  await p.waitForTimeout(200);
  const ready = await p.evaluate(() => {
    const b = document.querySelector('.nxloc [data-locbuy]');
    return { has: !!b, txt: b ? b.innerText.replace(/\s+/g, ' ') : '', can: NMGame.nextLocInfo().can };
  });
  if (!ready.has || !ready.can) fail.push('ready buy button missing ' + JSON.stringify(ready));
  await p.click('.nxloc [data-locbuy]');
  await p.waitForTimeout(300);
  const after = await p.evaluate(() => {
    const S = NMGame.S, modal = document.querySelector('#modal:not(.hidden) h3');
    return { loc: S.loc, coins: S.coins, gift: S.moveIn && NM.MOVE_GIFT[S.loc], moveIn: S.moveIn, title: modal ? modal.textContent : null };
  });
  if (after.loc !== 1) fail.push('buyLoc did not move to market: ' + JSON.stringify(after));
  // 搬家禮 $700；成就「搬進夜市」另 +$1,000
  if (after.coins < 700) fail.push('搬家禮 not applied, coins=' + after.coins);
  if (after.gift !== 700) fail.push('MOVE_GIFT[1] ' + after.gift);
  if (!after.title || !/搬家/.test(after.title)) fail.push('no 搬家 modal: ' + after.title);
  console.log(JSON.stringify({ r: { nx: r.nx, row: r.row, vh: r.vh, costs: r.costs }, ready, after, pageErrors: errs, fail }));
  await b.close();
  process.exit(fail.length || errs.length ? 1 : 0);
})();
