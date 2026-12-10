// 台式熱炒王 v2 自動測試：用真實的滑鼠拖曳 + CDP 觸控事件玩完整一天
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v2/';
const DAYS = +(process.env.DAYS || 1);
const VIDEO = process.env.VIDEO === '1';
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctxOpt = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
  const ctx = await b.newContext(ctxOpt);
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  if (VIDEO) {
    fs.mkdirSync(OUT + 'frames', { recursive: true });
    cdp.on('Page.screencastFrame', async (f) => { const n = frames.length; fs.writeFileSync(`${OUT}frames/f${String(n).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')); frames.push(f.metadata.timestamp); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 75, maxWidth: 390 * 2, maxHeight: 844 * 2, everyNthFrame: 1 });
  }
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  const t0 = Date.now();
  await p.goto(URL);
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 20000 });
  const tReady = Date.now() - t0;
  await p.evaluate(() => { window.__NM_AUTOAPPROVE = true; });
  await p.waitForTimeout(400);
  if (!fs.existsSync(OUT + '01_title.png')) await p.screenshot({ path: OUT + '01_title.png' });

  let useTouch = false, nTouch = 0, nMouse = 0;
  const sleep = (ms) => p.waitForTimeout(ms);
  async function touch(type, pts) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) }); }
  async function drag(a, c, steps = 7) {
    useTouch = !useTouch;
    if (useTouch) {
      nTouch++;
      await touch('touchStart', [a]);
      for (let i = 1; i <= steps; i++) { await touch('touchMove', [[a[0] + ((c[0] - a[0]) * i) / steps, a[1] + ((c[1] - a[1]) * i) / steps]]); await sleep(14); }
      await touch('touchEnd', []);
    } else {
      nMouse++;
      await p.mouse.move(a[0], a[1]); await p.mouse.down();
      for (let i = 1; i <= steps; i++) { await p.mouse.move(a[0] + ((c[0] - a[0]) * i) / steps, a[1] + ((c[1] - a[1]) * i) / steps); await sleep(14); }
      await p.mouse.up();
    }
    await sleep(40);
  }
  async function tap(a) {
    useTouch = !useTouch;
    if (useTouch) { nTouch++; await touch('touchStart', [a]); await sleep(30); await touch('touchEnd', []); }
    else { nMouse++; await p.mouse.click(a[0], a[1]); }
    await sleep(30);
  }
  const state = () => p.evaluate(() => {
    const s = NMPlay.scene(); if (!s || !s.st) return null;
    const r = NMPlay.game.canvas.getBoundingClientRect();
    return {
      r: { l: r.left, t: r.top, k: r.width / 720 }, over: s.st.over, closed: s.st.closed, time: s.st.time, len: s.st.len, earned: s.st.earned, L: s.L,
      cust: s.customers.filter((c) => c.state === 'wait').map((c) => ({ t: c.t, order: c.order, got: c.got, ratio: c.pat / c.patMax })),
      woks: s.woks.map((w) => ({ x: w.x, y: w.y, burnt: w.burnt, f: w.food && { ing: w.food.ing, season: w.food.season, p: w.food.p, pOver: w.food.pOver, stick: w.food.stick, tosses: w.food.tosses } })),
      plates: s.plates.map((q) => ({ x: q.x, y: q.y, dish: q.dish && q.dish.key })),
      beer: s.beerSlots.map((q) => ({ x: q.x, y: q.y, st: q.state })),
      boxes: s.boxes.map((q) => ({ k: q.k, x: q.x, y: q.y })),
      tools: Object.fromEntries(Object.entries(s.tools).map(([k, v]) => [k, { x: v.x, y: v.y }])),
      opener: { x: s.opener.x, y: s.opener.y },
      tables: s.tables.map((t) => t.x),
      roach: s.children.list.filter((o) => o.role && o.role.type === 'roach' && !o.dead && o.x > 30 && o.x < 690).map((o) => ({ x: o.x, y: o.y })),
    };
  });
  const DISH = await p.evaluate(() => NM.DISH);

  async function playDay(dayIdx) {
    await p.evaluate(() => document.getElementById('btn-start') && 0);
    const tStart = Date.now();
    await p.locator('[data-act="play"]:visible').first().tap({ force: true });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.customers && s.customers.length > 0; }, null, { timeout: 8000 });
    const tFirstCust = Date.now() - tStart;
    const plan = {}; // wok index -> dish key
    let shots = 0, lastShot = 0, fpsSamples = [];
    while (true) {
      const S = await state();
      if (!S) break;
      if (S.over) break;
      const P = (x, y) => [S.r.l + x * S.r.k, S.r.t + y * S.r.k];
      if (S.time - lastShot > 9 && shots < 6 && dayIdx === 0) { lastShot = S.time; shots++; await p.screenshot({ path: `${OUT}0${2 + shots}_play_${Math.round(S.time)}s.png` }); }
      if (Math.random() < 0.08) fpsSamples.push(await p.evaluate(() => NMPlay.game.loop.actualFps));
      // 需求表
      const need = []; // {key, t}
      S.cust.forEach((c) => c.order.forEach((o, k) => { if (!c.got[k]) need.push({ key: o, t: c.t, ratio: c.ratio }); }));
      need.sort((a, b) => a.ratio - b.ratio);
      const covered = {};
      S.plates.forEach((q) => { if (q.dish) covered[q.dish] = (covered[q.dish] || 0) + 1; });
      S.beer.forEach((q) => { if (q.st) covered.beer = (covered.beer || 0) + 1; });
      S.woks.forEach((w, i) => { if (w.f && !w.burnt && plan[i]) covered[plan[i]] = (covered[plan[i]] || 0) + 1; });
      const tableFor = (key) => { const n = need.find((x) => x.key === key); return n ? n.t : -1; };
      const TY = S.L.tableY - 40;
      let acted = false;
      // 0. 小強
      if (S.roach.length) { const r = S.roach[0]; await tap(P(r.x, r.y)); acted = true; }
      // 1. 燒焦 → 垃圾桶
      for (let i = 0; i < S.woks.length && !acted; i++) { const w = S.woks[i]; if (w.burnt) { await drag(P(w.x, w.y - 10), P(S.tools.bin.x, S.tools.bin.y)); delete plan[i]; acted = true; } }
      // 2. 盤子上菜
      for (const q of S.plates) { if (acted || !q.dish) continue; const t = tableFor(q.dish); if (t >= 0) { await drag(P(q.x, q.y - 10), P(S.tables[t], TY)); acted = true; } else if (!need.some((n) => n.key === q.dish) && Math.random() < 0.02) { await drag(P(q.x, q.y - 10), P(S.tools.bin.x, S.tools.bin.y)); acted = true; } }
      // 3. 啤酒
      for (const q of S.beer) {
        if (acted || !q.st) continue;
        if (q.st === 'closed') { await drag(P(S.opener.x, S.opener.y), P(q.x, q.y - 20)); acted = true; }
        else { const t = tableFor('beer'); if (t >= 0) { await drag(P(q.x, q.y - 10), P(S.tables[t], TY)); acted = true; } }
      }
      // 4. 熟了 → 裝盤
      for (let i = 0; i < S.woks.length && !acted; i++) {
        const w = S.woks[i]; if (!w.f || w.burnt) continue;
        const free = S.plates.find((q) => !q.dish);
        const want = DISH[plan[i]] && DISH[plan[i]].season;
        if (want && !w.f.season && w.f.p > 0.2) { const tl = S.tools[want]; if (tl) { await drag(P(tl.x, tl.y), P(w.x, w.y)); acted = true; continue; } }
        if (w.f.p >= 1.03 && free) { await drag(P(w.x, w.y - 10), P(free.x, free.y - 10)); delete plan[i]; acted = true; }
      }
      // 5. 翻鍋
      for (let i = 0; i < S.woks.length && !acted; i++) { const w = S.woks[i]; if (w.f && !w.burnt && (w.f.stick > 0.45 || w.f.tosses < 3)) { await tap(P(w.x, w.y - 10)); acted = true; } }
      // 6. 下鍋 / 拿啤酒
      if (!acted) {
        for (const n of need) {
          if ((covered[n.key] || 0) > 0) { covered[n.key]--; continue; }
          if (n.key === 'beer') { const slot = S.beer.find((q) => !q.st); if (slot) { await drag(P(S.tools.beer.x, S.tools.beer.y), P(slot.x, slot.y - 10)); acted = true; break; } continue; }
          const wi = S.woks.findIndex((w) => !w.f && !w.burnt); if (wi < 0) continue;
          const d = DISH[n.key], bx = S.boxes.find((q) => q.k === d.ing); if (!bx) continue;
          await drag(P(bx.x, bx.y), P(S.woks[wi].x, S.woks[wi].y)); plan[wi] = n.key; acted = true; break;
        }
      }
      if (!acted) await sleep(60);
    }
    await p.waitForSelector('#scr-result.active', { timeout: 10000 });
    await sleep(900);
    const res = await p.evaluate(() => ({ text: document.querySelector('#scr-result').innerText.replace(/\s+/g, ' '), S: { coins: NMGame.S.coins, xp: NMGame.S.xp, day: NMGame.S.day, stars: NMGame.S.stars } }));
    await p.screenshot({ path: `${OUT}${dayIdx === 0 ? '09_result.png' : `10_result_day${dayIdx + 1}.png`}` });
    const fps = fpsSamples.length ? (fpsSamples.reduce((a, c) => a + c, 0) / fpsSamples.length).toFixed(1) : 'n/a';
    return { tFirstCust, fps, res };
  }
  const days = [];
  for (let d = 0; d < DAYS; d++) days.push(await playDay(d));
  // 其他頁面截圖
  await p.locator('[data-act="shop"]:visible').first().tap({ force: true }); await sleep(300); await p.screenshot({ path: OUT + '11_shop.png' });
  await p.locator('[data-tab="iap"]').tap(); await sleep(200); await p.screenshot({ path: OUT + '12_shop_iap.png' });
  await p.locator('[data-act="home"]:visible').first().tap({ force: true }); await sleep(300);
  await p.locator('[data-act="missions"]:visible').first().tap({ force: true }); await sleep(300); await p.screenshot({ path: OUT + '13_missions.png' });
  await p.locator('[data-act="home"]:visible').first().tap({ force: true }); await sleep(300);
  await p.locator('[data-act="loc"]:visible').first().tap({ force: true }); await sleep(300); await p.screenshot({ path: OUT + '14_locations.png' });
  await p.locator('[data-act="home"]:visible').first().tap({ force: true }); await sleep(300);
  await p.locator('[data-act="recipes"]:visible').first().tap({ force: true }); await sleep(300); await p.screenshot({ path: OUT + '15_recipes.png' });
  if (VIDEO) { await cdp.send('Page.stopScreencast'); fs.writeFileSync(OUT + 'frames/times.json', JSON.stringify(frames)); }
  await ctx.close(); await b.close();
  console.log(JSON.stringify({ tReady, days, nTouch, nMouse, errors: errs }, null, 1));
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
