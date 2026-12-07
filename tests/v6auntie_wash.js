// 清潔阿姨洗碗：沒有洗碗機時會洗；有洗碗機時更快；練習／第 1 天盤子系統關閉時不洗也不會炸
const { chromium } = require('playwright-core');
const OUT = process.env.OUT || '/tmp/';
const URL = process.env.URL || 'http://localhost:8765/index.html';

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });

  const r = await p.evaluate(() => {
    const P = NM.PLATES, U = NM.UPGRADES;
    return {
      ladySec: P.ladySec, autoSec: P.autoSec,
      helperDesc: [0, 1, 2].map((lv) => U.helper.desc(lv)),
      dwDesc: [0, 1, 2].map((lv) => U.dishwasher.desc(lv)),
    };
  });

  const startDay = async (up) => {
    await p.evaluate((up) => {
      const S = NMGame.S;
      S.day = 8; S.xp = 8000; S.coins = 50000;
      Object.assign(S.up, { helper: 0, dishwasher: 0, woks: 1 }, up);
      NMGame.save();
      NMGame.startDay(true);
    }, up);
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.st.time > 0.5 && s.mode === 'day'; }, null, { timeout: 30000 });
  };
  const stop = () => p.evaluate(() => { if (window.NMPlay && NMPlay.stop) NMPlay.stop(); });
  const washRun = (sec) => p.evaluate((sec) => {
    const s = NMPlay.scene();
    const dirty0 = 10, clean0 = 4;
    s.dishes.dirty = dirty0; s.dishes.clean = clean0; s.dishes.washT = 0; s.dishes.ladyWashT = 0; s.st.washed = 0;
    for (let t = 0; t < sec; t += 0.1) s.stepV6(0.1);
    const hint = s.children.list.some((o) => o.text === '阿姨洗碗');
    return {
      dirty: s.dishes.dirty, clean: s.dishes.clean, washed: s.st.washed || 0,
      helper: s.cfg.helper, dishwasher: s.cfg.dishwasher, platesOn: !!s.cfg.platesOn, hint,
      dirtyDelta: dirty0 - s.dishes.dirty, cleanDelta: s.dishes.clean - clean0,
    };
  }, sec);

  await startDay({ helper: 1, dishwasher: 0 });
  const auntie = await washRun(10);
  await p.screenshot({ path: OUT + 'auntie_wash.png' });

  await p.evaluate(() => { NMPlay.scene().cfg.dishwasher = 1; });
  const both = await washRun(10);

  await p.evaluate(() => { const s = NMPlay.scene(); s.cfg.helper = 0; s.cfg.dishwasher = 1; });
  const dwOnly = await washRun(10);

  await p.evaluate(() => { const s = NMPlay.scene(); s.cfg.helper = 0; s.cfg.dishwasher = 0; });
  const none = await washRun(10);

  await stop();
  await p.evaluate(() => { NMGame.S.day = 1; NMGame.S.up.helper = 1; NMGame.save(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.st.time > 0.5 && s.mode === 'day'; }, null, { timeout: 30000 });
  const day1 = await p.evaluate(() => {
    const s = NMPlay.scene();
    let threw = false;
    try { s.stepV6(5); } catch (e) { threw = String(e); }
    return { dishes: s.dishes, platesOn: !!s.cfg.platesOn, helper: s.cfg.helper, threw };
  });

  await stop();
  await p.evaluate(() => { NMGame.S.up.helper = 1; NMGame.startPractice('veg'); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'practice'; }, null, { timeout: 30000 });
  const practice = await p.evaluate(() => {
    const s = NMPlay.scene();
    let threw = false;
    try { s.stepV6(5); } catch (e) { threw = String(e); }
    return { dishes: s.dishes, mode: s.mode, helper: s.cfg.helper, threw };
  });

  const fail = [];
  if (!(r.ladySec[1] > r.autoSec[1] && r.ladySec[2] > r.autoSec[2] && r.ladySec[3] > r.autoSec[3])) fail.push('ladySec not slower');
  if (!r.helperDesc.every((d) => d.includes('洗碗'))) fail.push('helper desc missing 洗碗');
  if (!r.dwDesc.every((d) => d.includes('清潔阿姨一起洗'))) fail.push('dishwasher desc missing stack note');
  if (auntie.washed < 2 || auntie.dirtyDelta < 2) fail.push('auntie did not wash: ' + JSON.stringify(auntie));
  if (!auntie.hint) fail.push('missing 阿姨洗碗 hint');
  if (!(both.washed > auntie.washed && both.washed > dwOnly.washed)) fail.push('both not faster: ' + JSON.stringify({ auntie, both, dwOnly }));
  if (dwOnly.washed < 3) fail.push('dishwasher alone too slow: ' + JSON.stringify(dwOnly));
  if (none.washed !== 0) fail.push('washed without upgrades: ' + JSON.stringify(none));
  if (day1.dishes != null || day1.platesOn || day1.threw) fail.push('day1 plates: ' + JSON.stringify(day1));
  if (practice.dishes != null || practice.threw) fail.push('practice plates: ' + JSON.stringify(practice));

  console.log(JSON.stringify({ r, auntie, both, dwOnly, none, day1, practice, fail, pageErrors: errs.length, errs: errs.slice(0, 3) }));
  await b.close();
  if (fail.length || errs.length) process.exit(1);
})();
