// v5 截圖工具：指定存檔升級＋畫面大小，開一天，逐一切分頁截圖
// 用法：VW=390 VH=664 UP='{"woks":1,"steamer":4}' VIEWS=wok,steamer TAG=x node tests/v5shots.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 664);
const UP = JSON.parse(process.env.UP || '{}');
const VIEWS = (process.env.VIEWS || 'wok').split(',');
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v5/';
const TAG = process.env.TAG || 'shot';
const BOT = process.env.BOT === '1', WAIT = +(process.env.WAIT || 2500);
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  await p.goto(URL);
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  if (BOT) await p.evaluate(fs.readFileSync(__dirname + '/soak_bot.js', 'utf8'));
  await p.evaluate((UP) => {
    const S = NMGame.S;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    Object.assign(S.up, UP);
    S.xp = 20000; S.coins = 500000; S.day = 12; S.loc = +(UP._loc || 0); NMGame.save();
  }, UP);
  await p.evaluate((bot) => { if (bot) __bot.start(); NMGame.startDay(true); }, BOT);
  await p.waitForTimeout(WAIT);
  const info = [];
  for (const v of VIEWS) {
    await p.evaluate((v) => { const s = NMPlay.scene(); s.views[v] && s.switchView(v, true); }, v);
    await p.waitForTimeout(+(process.env.VWAIT || 900));
    const f = `${OUT}${TAG}_${v}_${VW}x${VH}.png`;
    await p.screenshot({ path: f });
    info.push(await p.evaluate((v) => {
      const s = NMPlay.scene(), L = s.L;
      const bins = s.bins.filter((q) => q.view === v), shown = bins.filter((q) => q.c.visible);
      const pg = Object.values(s.pagers || {}).filter((g) => g.id.startsWith(v + '_')).map((g) => `${g.id}:${g.pages}p/${g.per}`);
      const st = s.woks.length && v === 'wok' ? { wokSz: +s.woks[0].sz.toFixed(2) } : v === 'fryer' ? { frySz: +s.fryers[0].sz.toFixed(2), n: s.fryers.length } : s.pots[v] ? { potSz: +(s.pots[v][0] || {}).sz?.toFixed(2), n: s.pots[v].length } : {};
      const li = (s.layoutInfo || {})[v] || {};
      return { v, li, H: L.workBot + L.tabH, workTop: L.workTop, workH: L.workBot - L.workTop, bins: bins.length, shown: shown.length, binH: shown[0] && Math.round(shown[0].h || 0), pagers: pg, ...st };
    }, v));
    console.log(f);
  }
  console.log(JSON.stringify(info));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 8)));
  await b.close();
})();
