// 二廚／自動料理機實機遊戲量測（2026-12-17，擁有者指令第 5 點）。不是回歸測試，只印數字。
// 類型：「場景方法直接呼叫」——在真的遊戲裡開店，用 tests/soak_bot.js 直接呼叫場景動作（不是真人、不是拖放）。
// 機器人每 150 毫秒（真實時間）動作一次；遊戲加速 SPEEDS 倍時，等於每 0.15×倍數 秒（遊戲時間）才能動一次手，用來模擬「手速有限」。
// 用法：node tools/helpers_probe.js [天數=3]
const http = require('http'), fs = require('fs'), path = require('path');
const { launchProfile } = require('../tests/lib/pw');
const ROOT = path.join(__dirname, '..', 'www');
const DAYS = +(process.argv[2] || 3);
const SPEEDS = (process.env.SPEEDS || '8,4').split(',').map(Number);
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff': 'font/woff', '.json': 'application/json' };
const CFGS = [['兩項都不買', 0, 0], ['只買二廚（3 級）', 3, 0], ['只買料理機（2 級）', 0, 2], ['兩項都買', 3, 2]];
(async () => {
  const srv = await new Promise((res) => { const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => res(s)); });
  const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const { browser, page, errs } = await launchProfile({ name: 'probe', engine: 'chromium', vw: 390, vh: 664, hasTouch: true });
  await page.goto(url); await page.waitForFunction(() => window.NMPlay && NMPlay.ready && NMPlay.bgLoaded && window.NMGame, null, { timeout: 120000 });
  await page.evaluate(fs.readFileSync(path.join(__dirname, '../tests/soak_bot.js'), 'utf8'));
  const results = [];
  for (const speed of SPEEDS) for (const [name, cook2, mach] of CFGS) {
    const days = [];
    for (let i = 0; i < DAYS + 1; i++) {
      const banquet = i === DAYS ? 'yearend' : undefined;
      await page.evaluate(({ cook2, mach }) => {
        const S = NMGame.S;
        NM.DISHES.forEach((d) => { S.owned[d.id] = S.learned[d.id] = 1; });
        Object.assign(S.up, { woks: 3, fryer: 2, steamer: 2, stew: 2, cold: 1, fridge: 2, plates: 2, tables: 3, tableN: 2, helper: 2, waiter: 0, dishwasher: 2, stove: 2, cook2, automachine: mach });
        S.locs = [0, 1, 2, 3, 4, 5]; S.loc = 5; S.day = Math.max(S.day, 60); S.xp = 1e7; S.boost = null; S.inProgress = 0;
        NMGame.save();
      }, { cook2, mach });
      await page.evaluate(({ banquet }) => {
        window.__ops = 0; window.__by = { cook: 0, mach: 0, hand: 0 }; window.__res = null;
        const R = NMGame.startDay(true, banquet); window.__st = R;
      }, { banquet });
      await page.waitForFunction(() => NMPlay.scene() && NMPlay.scene().mode === 'day' && NMPlay.scene().st && NMPlay.scene().st.time > 0, null, { timeout: 60000 });
      const info = await page.evaluate((speed) => {
        const s = NMPlay.scene();
        ['addIng', 'toss', 'addSeason', 'plateFood', 'serve', 'fryLoad', 'fryTap', 'frySeason', 'plateFry', 'potLoad', 'potSeason', 'platePot', 'cleanTable', 'washPlate', 'dumpWok', 'dumpFry', 'dumpPot', 'trashPlate', 'coldLoad', 'coldSeason', 'plateCold', 'placeBeer', 'openBeer', 'pourStart', 'pourEnd'].forEach((m) => { if (typeof s[m] === 'function' && !s[m].__w) { const f = s[m]; s[m] = function () { window.__ops++; return f.apply(this, arguments); }; s[m].__w = 1; } });
        const put = s.putOnPlate; s.putOnPlate = function (p, dish) { window.__by[dish && dish.by === 'cook' ? 'cook' : dish && dish.by === 'mach' ? 'mach' : 'hand']++; return put.apply(this, arguments); };
        __bot.resetDay(); __bot.start(); NMPlay.setSpeed(speed);
        const cookAllow = s.U && s.U.cook ? s.U.cook.allow : null, machAllow = s.U && s.U.mach ? s.U.mach.allow : null;
        return { menu: s.cfg.menu.length, woks: s.woks.length, handWoks: s.woks.filter((w) => !w.npc).length, cookAllow, machAllow, banquet: s.cfg.banquet && s.cfg.banquet.id };
      }, speed);
      const medals0 = await page.evaluate(() => (NMGame.S.ops.medals.yearend || 0));
      await page.waitForFunction(() => { const s = NMPlay.scene(); return !s || !s.st || s.st.over || document.querySelector('#scr-result.active'); }, null, { timeout: 240000, polling: 250 });
      await page.waitForSelector('#scr-result.active', { timeout: 60000 }).catch(() => {});
      const r = await page.evaluate((m0) => { __bot.stop(); const L = NMGame.lastResult() || {}; const s = NMPlay.scene(); const st = (s && s.st) || {}; return { ops: window.__ops, by: window.__by, served: st.served, ordered: st.ordered, lost: st.lost ?? st.left ?? null, burnt: st.burnt, waste: st.wasteN, wrong: st.wrongN, earned: L.earned ?? L.coins ?? L.total ?? null, keys: Object.keys(L).slice(0, 40), medal: (NMGame.S.ops.medals.yearend || 0) > m0 }; }, medals0);
      days.push({ ...info, ...r });
      await page.evaluate(() => { NMGame.renderHome(); });
    }
    results.push({ speed, name, days });
    const nd = days.filter((d) => !d.banquet), bq = days.find((d) => d.banquet);
    const avg = (f) => nd.reduce((a, d) => a + (f(d) || 0), 0) / nd.length;
    console.error(JSON.stringify({ speed, name, earned: Math.round(avg((d) => d.earned)), served: avg((d) => d.served).toFixed(1), ordered: avg((d) => d.ordered).toFixed(1), lost: avg((d) => d.lost), burnt: avg((d) => d.burnt), ops: Math.round(avg((d) => d.ops)), by: nd.map((d) => d.by), handWoks: nd[0].handWoks, cookAllow: nd[0].cookAllow, machAllow: nd[0].machAllow, banquet: bq && { medal: bq.medal, served: bq.served, ops: bq.ops, by: bq.by } }));
  }
  console.log(JSON.stringify({ keys: results[0].days[0].keys, results, errs: errs.slice(0, 5) }, null, 1));
  await browser.close(); srv.close();
})();
