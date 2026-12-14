// 台式熱炒王 v3 自動測試：真實滑鼠 + CDP 觸控，玩數天、教學、練習、升級、桌椅、檢查點菜單不重疊
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v4/bot/';
const DAYS = +(process.env.DAYS || 3);
const SPEED = +(process.env.SPEED || 2);
const VIDEO = process.env.VIDEO === '1';
const RICH = process.env.RICH === '1'; // 中途灌金幣測試高階升級（桌椅/炸鍋/多鍋）
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 430), height: +(process.env.VH || 740) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  let recording = false;
  async function startRec() {
    if (!VIDEO || recording) return; recording = true;
    fs.mkdirSync(OUT + 'frames', { recursive: true });
    cdp.on('Page.screencastFrame', async (f) => { if (!recording) return; const n = frames.length; fs.writeFileSync(`${OUT}frames/f${String(n).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')); frames.push(f.metadata.timestamp); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: 430, maxHeight: 740, everyNthFrame: 1 });
  }
  async function stopRec() { if (!recording) return; recording = false; await cdp.send('Page.stopScreencast').catch(() => {}); fs.writeFileSync(OUT + 'frames/times.json', JSON.stringify(frames)); }
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  const t0 = Date.now();
  await p.goto(URL);
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 25000 });
  const tReady = Date.now() - t0;
  await p.evaluate(() => { window.__NM_AUTOAPPROVE = true; localStorage.removeItem('nmchef_save_v3'); });
  await p.reload(); await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 25000 });
  await p.evaluate(() => { window.__NM_AUTOAPPROVE = true; });
  await p.waitForTimeout(600);
  await p.screenshot({ path: OUT + '01_title.png' });

  let useTouch = false, nTouch = 0, nMouse = 0;
  const sleep = (ms) => p.waitForTimeout(ms);
  async function touch(type, pts) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) }); }
  async function drag(a, c, steps = 6) {
    if (global.__flip) { const k = global.__flip; global.__flip = null; await p.evaluate((k) => NMPlay.scene().showBin(k), k); await sleep(60); }
    useTouch = !useTouch;
    if (useTouch) {
      nTouch++; await touch('touchStart', [a]);
      for (let i = 1; i <= steps; i++) { await touch('touchMove', [[a[0] + ((c[0] - a[0]) * i) / steps, a[1] + ((c[1] - a[1]) * i) / steps]]); await sleep(12); }
      await touch('touchEnd', []);
    } else {
      nMouse++; await p.mouse.move(a[0], a[1]); await p.mouse.down();
      for (let i = 1; i <= steps; i++) { await p.mouse.move(a[0] + ((c[0] - a[0]) * i) / steps, a[1] + ((c[1] - a[1]) * i) / steps); await sleep(12); }
      await p.mouse.up();
    }
    await sleep(30);
  }
  async function tap(a) {
    useTouch = !useTouch;
    if (useTouch) { nTouch++; await touch('touchStart', [a]); await sleep(25); await touch('touchEnd', []); }
    else { nMouse++; await p.mouse.click(a[0], a[1]); }
    await sleep(25);
  }
  const state = () => p.evaluate(() => {
    const s = NMPlay.scene(); if (!s || !s.st || !s.sys.isActive()) return null;
    const r = NMPlay.game.canvas.getBoundingClientRect();
    const tb = (pt) => { if (!pt.ticket || !pt.ticket.active) return null; const g = pt.ticket.getBounds(); return [g.x, g.y, g.width, g.height]; };
    const fr = s.fryer;
    return {
      mode: s.mode, r: { l: r.left, t: r.top, k: r.width / 720 }, over: s.st.over, time: s.st.time, earned: s.st.earned, L: s.L, wokhei: s.st.wokhei, lessonDone: !!s.lessonDone,
      parties: s.parties.filter((x) => x.state === 'wait').map((x) => ({ t: x.t, order: x.order, got: x.got, ratio: x.pat / x.patMax, size: x.size })),
      tickets: s.parties.map(tb).filter(Boolean), queue: s.queue.length,
      woks: s.woks.map((w) => ({ x: w.x, y: w.y, kx: w.knob.x, ky: w.knob.y, fire: w.fire, burnt: w.burnt, f: w.food && { ing: w.food.ing, season: w.food.season, p: w.food.p, pEnd: w.food.pEnd, stick: w.food.stick, big: w.food.bigTosses, wokhei: w.food.wokhei } })),
      fryer: fr && { x: fr.zone.x, y: fr.zone.y, state: fr.state, burnt: fr.burnt, f: fr.food && { ing: fr.food.ing, season: fr.food.season, p: fr.food.p, pEnd: fr.food.pEnd, shakes: fr.food.shakes } },
      view: s.view, tabs: s.tabList.filter((t) => t.open).map((t) => ({ id: t.id, x: t.x, y: t.y })),
      tkPos: s.parties.filter((x) => x.state === 'wait' && x.ticket && x.ticket.active).map((x) => ({ t: x.t, x: x.ticket.x, y: x.ticket.y })),
      people: [...s.parties, ...s.queue].flatMap((x) => x.members.filter((m) => m.active && m.visible && m.x > -20 && m.x < 740).map((m) => { const g = m.getBounds(); return [g.x + g.width * 0.18, g.y + g.height * 0.1, g.width * 0.64, g.height * 0.8, x.state]; })),
      minorBad: [...s.parties, ...s.queue].filter((x) => { const ad = x.chars.filter((c) => !NM.isMinor(c)).length; return x.order.filter((o) => o === 'beer' || o === 'd_draft' || (NM.DISH[o] && NM.DISH[o].alcohol)).length > ad; }).length,
      rcText: s.rc ? s.rc.list.filter((o) => o.text).map((o) => o.text).join(' ') : '',
      plates: s.plates.map((q) => ({ x: q.x, y: q.y, dish: q.dish && q.dish.key })),
      beer: s.beerSlots.map((q) => ({ x: q.x, y: q.y, st: q.state })),
      boxes: s.bins.map((q) => ({ k: q.k, x: q.x, y: q.y, v: q.view, off: !!q.c._pageOff })),
      tools: Object.fromEntries(Object.entries(s.tools).filter(([, v]) => v && v.x !== undefined).map(([k, v]) => [k, { x: v.x, y: v.y, k: v.k }])),
      opener: s.openerHome ? { x: s.openerHome.x, y: s.openerHome.y } : null,
      tables: s.tables.map((t) => ({ x: t.x, dirty: t.dirty, cash: t.cash, disabled: !!t.disabled })),
      spills: (s.spills || []).filter((o) => o.active && !o.dead).map((o) => ({ x: o.x, y: o.y })),
      cat: s.cat && s.cat.active && !s.cat.petted && !s.cat.leaving && s.cat.x < 680 ? { x: s.cat.x, y: s.cat.y } : null,
      roach: s.children.list.filter((o) => o.role && o.role.type === 'roach' && !o.dead && o.x > 40 && o.x < 680).map((o) => ({ x: o.x, y: o.y })),
    };
  });
  const DISH = await p.evaluate(() => JSON.parse(JSON.stringify(NM.DISH)));
  const inter = (a, c) => a[0] < c[0] + c[2] && c[0] < a[0] + a[2] && a[1] < c[1] + c[3] && c[1] < a[1] + a[3];

  // 一場（營業 / 教學 / 練習）的機器人主迴圈
  async function playScene(opt = {}) {
    const plan = {}; let fryPlan = null;
    const st = { overlap: 0, maxTickets: 0, maxItems: 0, shots: 0, wokheiShot: false, fryShot: false, multiShot: false, fps: [], cleanTaps: 0, served: 0 };
    let lastShot = -99, lastW = 0;
    const tEnd = Date.now() + (opt.maxMs || 400000);
    while (Date.now() < tEnd) {
      const S = await state();
      if (!S || S.over) break;
      if (opt.until && opt.until(S)) break;
      const P = (x, y) => [S.r.l + x * S.r.k, S.r.t + y * S.r.k];
      const TY = S.L.tableY - 60;
      // 檢查點菜單重疊
      st.maxTickets = Math.max(st.maxTickets, S.tickets.length);
      for (let i = 0; i < S.tickets.length; i++) for (let j = i + 1; j < S.tickets.length; j++) if (inter(S.tickets[i], S.tickets[j])) st.overlap++;
      S.parties.forEach((x) => (st.maxItems = Math.max(st.maxItems, x.order.length)));
      for (let i = 0; i < S.people.length; i++) for (let j = i + 1; j < S.people.length; j++) if (S.people[i][4] !== 'walking' && S.people[j][4] !== 'walking' && S.people[i][4] !== 'leaving' && S.people[j][4] !== 'leaving' && S.people[i][4] !== 'angry' && S.people[j][4] !== 'angry' && inter(S.people[i], S.people[j])) { st.pplOverlap = (st.pplOverlap || 0) + 1; if (!st.pplShot) { st.pplShot = 1; await p.screenshot({ path: `${OUT}${opt.prefix || 'x'}_overlap.png` }); } }
      st.minorBad = Math.max(st.minorBad || 0, S.minorBad);
      if (S.rcText.includes('亂炒')) st.rcBad = (st.rcBad || 0) + 1;
      const tabAt = (id) => S.tabs.find((t) => t.id === id);
      const go = async (id) => { const tb = tabAt(id); if (tb && S.view !== id) { await tap(P(tb.x, tb.y)); st.tabTaps = (st.tabTaps || 0) + 1; return true; } return false; };
      const binOf = (k, v) => { const q = S.boxes.find((q) => q.k === k && q.v === v); if (q && q.off) { global.__flip = k; st.flips = (st.flips || 0) + 1; } return q; };
      if (opt.shots && S.time - lastShot > (opt.shotEvery || 25) && st.shots < opt.shots) { lastShot = S.time; st.shots++; await p.screenshot({ path: `${OUT}${opt.prefix}_${String(Math.round(S.time)).padStart(3, '0')}s.png` }); }
      if (opt.prefix && !st.multiShot && S.parties.some((x) => x.order.length >= 3)) { st.multiShot = true; await p.screenshot({ path: `${OUT}${opt.prefix}_multi_ticket.png` }); }
      if (S.wokhei > lastW) { lastW = S.wokhei; if (!st.wokheiShot && opt.prefix) { st.wokheiShot = true; await sleep(120); await p.screenshot({ path: `${OUT}${opt.prefix}_wokhei.png` }); } }
      if (Math.random() < 0.05) st.fps.push(await p.evaluate(() => NMPlay.game.loop.actualFps));
      const need = [];
      S.parties.forEach((x) => x.order.forEach((o, k) => { if (!x.got[k]) need.push({ key: o, t: x.t, ratio: x.ratio }); }));
      need.sort((a, c) => a.ratio - c.ratio);
      const covered = {};
      S.plates.forEach((q) => { if (q.dish) covered[q.dish] = (covered[q.dish] || 0) + 1; });
      S.beer.forEach((q) => { if (q.st) covered.beer = (covered.beer || 0) + 1; });
      S.woks.forEach((w, i) => { if (w.f && !w.burnt && plan[i]) covered[plan[i]] = (covered[plan[i]] || 0) + 1; });
      if (S.fryer && S.fryer.f && !S.fryer.burnt && fryPlan) covered[fryPlan] = (covered[fryPlan] || 0) + 1;
      const tableFor = (key) => { const n = need.find((x) => x.key === key); return n ? n.t : -1; };
      const bin = S.tools.bin;
      let acted = false;
      const A = async (fn) => { await fn(); acted = true; };
      if (S.roach.length) await A(() => tap(P(S.roach[0].x, S.roach[0].y)));
      for (let i = 0; i < S.woks.length && !acted; i++) { const w = S.woks[i]; if (w.burnt) { if (await go('wok')) { acted = true; break; } await A(() => drag(P(w.x, w.y - 10), P(bin.x, bin.y))); delete plan[i]; } }
      if (!acted && S.fryer && S.fryer.burnt) { if (await go('fryer')) acted = true; else { await A(() => drag(P(S.fryer.x, S.fryer.y), P(bin.x, bin.y))); fryPlan = null; } }
      for (const q of S.plates) { if (acted || !q.dish) continue; const t = tableFor(q.dish); if (t >= 0) { const tk = S.tkPos.find((z) => z.t === t); const dst = tk && st.served % 2 ? P(tk.x, tk.y) : P(S.tables[t].x, TY); await A(() => drag(P(q.x, q.y), dst)); st.served++; } else if (!need.some((n) => n.key === q.dish) && Math.random() < 0.03) await A(() => drag(P(q.x, q.y - 10), P(bin.x, bin.y))); }
      for (const q of S.beer) {
        if (acted || !q.st) continue;
        if (S.view !== 'drinks') { if (await go('drinks')) { acted = true; break; } continue; }
        if (q.st === 'closed') await A(() => drag(P(S.opener.x, S.opener.y), P(q.x, q.y - 30)));
        else { const t = tableFor('beer'); if (t >= 0) await A(() => drag(P(q.x, q.y - 10), P(S.tables[t].x, TY))); }
      }
      // 炸鍋流程
      const F = S.fryer;
      if (!acted && F && F.f && !F.burnt && S.view !== 'fryer' && (F.state === 'loaded' || (F.state === 'frying' && F.f.p >= 1.0) || F.state === 'up')) { if (await go('fryer')) acted = true; }
      if (!acted && F && F.f && !F.burnt && S.view === 'fryer') {
        const f = F.f, want = DISH[fryPlan] && DISH[fryPlan].season;
        if (F.state === 'loaded') await A(() => tap(P(F.x, F.y)));
        else if (F.state === 'frying' && f.p >= 1.08) await A(() => tap(P(F.x, F.y)));
        else if (F.state === 'up' && f.p < 0.8) await A(() => tap(P(F.x, F.y)));
        else if (F.state === 'up' && f.shakes < 3) await A(() => tap(P(F.x, F.y)));
        else if (F.state === 'up' && want && !f.season && binOf(want, 'fryer')) { const sb = binOf(want, 'fryer'); await A(() => drag(P(sb.x, sb.y), P(F.x, F.y))); }
        else if (F.state === 'up') { const free = S.plates.find((q) => !q.dish); if (free) { await A(() => drag(P(F.x, F.y), P(free.x, free.y - 10))); fryPlan = null; if (!st.fryShot && opt.prefix) { st.fryShot = true; } } }
        if (F.state === 'frying' && opt.prefix && !st.fryShot2 && f.p > 0.5) { st.fryShot2 = true; await p.screenshot({ path: `${OUT}${opt.prefix}_fryer.png` }); }
      }
      // 炒鍋：開大火、調味、起鍋
      const wokBusy = S.woks.some((w) => w.f && !w.burnt);
      if (!acted && wokBusy && S.view !== 'wok' && S.woks.some((w) => w.f && (w.f.p > 0.85 || w.f.stick > 0.6))) { if (await go('wok')) acted = true; }
      for (let i = 0; i < S.woks.length && !acted && S.view === 'wok'; i++) {
        const w = S.woks[i]; if (!w.f || w.burnt) continue;
        if (!w.f.oiled && w.f.p < 0.3 && !st['oil' + i + '_' + Math.round(S.time / 20)] && Math.random() < 0.5) { st['oil' + i + '_' + Math.round(S.time / 20)] = 1; const ob = binOf('oil', 'wok'); if (ob) { await A(() => drag(P(ob.x, ob.y), P(w.x, w.y))); st.oils = (st.oils || 0) + 1; if (!st.oilShot && opt.prefix) { st.oilShot = 1; await sleep(250); await p.screenshot({ path: `${OUT}${opt.prefix}_oil_flame.png` }); } break; } }
        if (w.fire !== 2 && w.f.p < 0.9) { await A(() => tap(P(w.kx, w.ky))); break; }
        const want = DISH[plan[i]] && DISH[plan[i]].season;
        if (want && !w.f.season && w.f.p > 0.15) { const tl = binOf(want, 'wok'); if (tl) { await A(() => drag(P(tl.x, tl.y), P(w.x, w.y))); break; } }
        const free = S.plates.find((q) => !q.dish);
        if (w.f.p >= 1.05 && (w.f.wokhei || w.f.p > w.f.pEnd * 0.7 || w.f.p > 1.6) && free) { await A(() => drag(P(w.x, w.y - 10), P(free.x, free.y - 10))); delete plan[i]; }
      }
      for (let i = 0; i < S.woks.length && !acted && S.view === 'wok'; i++) { const w = S.woks[i]; if (w.f && !w.burnt && (w.f.stick > 0.4 || (w.f.big < 3 && w.f.p >= 0.2 && w.fire === 2))) await A(() => tap(P(w.x, w.y - 10))); }
      // 收桌、湯汁
      if (!acted) { const t = S.tables.find((x) => x.dirty > 0); if (t) { await A(() => tap(P(t.x, S.L.tableY - 20))); st.cleanTaps++; if (t.cash) st.cash = (st.cash || 0) + 1; if (t.cash && !st.cashShot && opt.prefix) { st.cashShot = 1; } } }
      if (!acted && S.spills.length) await A(() => tap(P(S.spills[0].x, S.spills[0].y)));
      if (!acted && S.cat) { await A(() => tap(P(S.cat.x, S.cat.y))); if (!global.__catShot) { global.__catShot = 1; await sleep(400); await p.screenshot({ path: `${OUT}cat_pet.png` }); } }
      // 下鍋 / 拿啤酒
      if (!acted) {
        for (const n of need) {
          if ((covered[n.key] || 0) > 0) { covered[n.key]--; continue; }
          if (n.key === 'beer') { const slot = S.beer.find((q) => !q.st); if (slot) { if (await go('drinks')) { acted = true; break; } await A(() => drag(P(S.tools.beer.x, S.tools.beer.y), P(slot.x, slot.y - 10))); break; } continue; }
          const d = DISH[n.key], sv = d.station === 'fryer' ? 'fryer' : 'wok', bx = binOf(d.ing, sv); if (!bx) { st.missingBin = (st.missingBin || []).concat(n.key); continue; }
          if (d.station === 'fryer') { if (S.fryer && !S.fryer.f) { if (await go('fryer')) { acted = true; break; } await A(() => drag(P(bx.x, bx.y), P(S.fryer.x, S.fryer.y))); fryPlan = n.key; break; } continue; }
          const wi = S.woks.findIndex((w) => !w.f && !w.burnt); if (wi < 0) continue;
          if (await go('wok')) { acted = true; break; }
          await A(() => drag(P(bx.x, bx.y), P(S.woks[wi].x, S.woks[wi].y))); plan[wi] = n.key; break;
        }
      }
      if (!acted) await sleep(50);
    }
    st.fps = st.fps.length ? +(st.fps.reduce((a, c) => a + c, 0) / st.fps.length).toFixed(1) : null;
    return st;
  }
  const save = () => p.evaluate(() => JSON.parse(JSON.stringify(NMGame.S)));
  const vis = async (sel) => (await p.locator(sel).count()) && (await p.locator(sel).first().isVisible());
  const click = async (sel) => { await p.locator(sel).first().tap({ force: true }); await sleep(250); };

  // 開店（自動處理新菜教學彈窗）
  let lessonN = 0;
  async function openShop(dayIdx, report) {
    await click('[data-act="play"]:visible, [data-act="next"]:visible');
    for (let kk = 0; kk < 10; kk++) {
      await sleep(400);
      if (await vis('#btn-lesson')) {
        const name = await p.locator('#modal b').first().innerText();
        const k = ++lessonN;
        await p.screenshot({ path: `${OUT}lesson_${k}_prompt.png` });
        await click('#btn-lesson');
        await p.waitForFunction(() => NMPlay.scene() && NMPlay.scene().mode === 'lesson' && NMPlay.scene().st, null, { timeout: 8000 });
        await sleep(1200); await p.screenshot({ path: `${OUT}lesson_${k}_start.png` });
        const ls = await playScene({ until: (S) => S.lessonDone, maxMs: 90000 });
        await sleep(600); await p.screenshot({ path: `${OUT}lesson_${k}_done.png` });
        await p.waitForSelector('#modal .btn.gold', { timeout: 6000 });
        report.lessons.push({ dish: name, served: ls.served, errors: errs.length });
        await click('#modal .btn.gold');
        continue;
      }
      if (await p.evaluate(() => NMPlay.scene() && NMPlay.scene().sys.isActive() && NMPlay.scene().mode === 'day')) break;
    }
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 8000 });
    await p.evaluate((x) => NMPlay.setSpeed(x), dayIdx === 0 && VIDEO ? 1 : SPEED);
    await p.evaluate(() => { const s = NMPlay.scene(); window.__plog = []; const o = s.plateFood.bind(s); s.plateFood = (w, pl) => { const f = w.food; const rec = f && [f.ing, +f.p.toFixed(2), +f.pEnd.toFixed(2), f.wokhei]; const r = o(w, pl); window.__plog.push([rec, r, pl.dish && pl.dish.q]); return r; }; });
  }
  // 結算後的花錢策略
  async function spend(report) {
    const prio = ['rag', 'stability', 'woks', 'tables', 'fan', 'plates', 'cabbage', 'stove', 'fridge', 'shrimp', 'fryer', 'veg_garlic', 'sign'];
    await click('[data-act="shop"]:visible');
    for (const id of prio) {
      for (const tab of ['kitchen', 'dining', 'drinks', 'helper', 'recipes']) {
        await click(`[data-tab="${tab}"]`);
        const sel = `[data-buy="${id}"]:not([disabled]), [data-recipe="${id}"]:not([disabled])`;
        if (await p.locator(sel).count()) {
          const before = (await save()).coins;
          await click(sel); await sleep(200);
          if (await vis('#modal')) { await p.screenshot({ path: `${OUT}buy_${id}_modal.png` }); const later = p.locator('#modal .btn.ghost'); if (await later.count()) await later.first().tap({ force: true }); await sleep(200); }
          report.bought.push({ id, cost: before - (await save()).coins });
          break;
        }
      }
    }
    await click('[data-act="home"]:visible');
  }

  if (process.env.PRESET) { await p.evaluate((js) => { const pr = JSON.parse(js), S = NMGame.S; Object.assign(S.up, pr.up || {}); (pr.dishes || []).forEach((d) => { S.owned[d] = 1; S.learned[d] = 1; }); if (pr.day) S.day = pr.day; if (pr.xp) S.xp = pr.xp; if (pr.coins) S.coins = pr.coins; NMGame.save(); NMGame.renderHome(); }, process.env.PRESET); }
  const report = { tReady, days: [], lessons: [], bought: [], practice: null };
  for (let d = 0; d < DAYS; d++) {
    if (VIDEO && d === 0) await startRec();
    const tStart = Date.now();
    await openShop(d, report);
    const s = await playScene({ prefix: `day${d + 1}`, shots: d === 0 ? 5 : 2, shotEvery: d === 0 ? 30 : 70 });
    if (VIDEO && d === 0) await stopRec();
    await p.waitForSelector('#scr-result.active', { timeout: 15000 });
    await sleep(900);
    await p.screenshot({ path: `${OUT}day${d + 1}_result.png` });
    const res = await p.evaluate(() => document.querySelector('#scr-result').innerText.replace(/\s+/g, ' '));
    const sv = await save();
    const plog = await p.evaluate(() => window.__plog);
    report.days.push({ ppl: s.pplOverlap || 0, minorBad: s.minorBad, rcBad: s.rcBad || 0, oils: s.oils || 0, cash: s.cash || 0, tabTaps: s.tabTaps || 0, missingBin: s.missingBin && [...new Set(s.missingBin)], served: s.served, plog: plog.length, day: d + 1, realSec: Math.round((Date.now() - tStart) / 1000), overlap: s.overlap, maxTickets: s.maxTickets, maxItems: s.maxItems, fps: s.fps, coins: sv.coins, xp: sv.xp, res: res.slice(0, 260) });
    if (RICH && d === DAYS - 2) { await p.evaluate(() => { NMGame.S.coins += 60000; NMGame.S.xp = Math.max(NMGame.S.xp, 700); NMGame.save(); }); }
    await click('[data-act="home"]:visible');
    await spend(report);
  }
  // 練習廚房
  await click('[data-act="practice"]:visible'); await sleep(300); await p.screenshot({ path: OUT + 'practice_menu.png' });
  await click('#modal [data-practice]');
  await p.waitForFunction(() => NMPlay.scene() && NMPlay.scene().mode === 'practice' && NMPlay.scene().st, null, { timeout: 8000 });
  await sleep(800);
  const ps = await playScene({ until: (S) => S.time > 40, maxMs: 60000 });
  await p.screenshot({ path: OUT + 'practice_play.png' });
  report.practice = { served: ps.served };
  await p.evaluate(() => NMPlay.scene().cb.onExit());
  await sleep(500);
  // 其他頁面
  await click('[data-act="shop"]:visible'); await p.screenshot({ path: OUT + 'shop_kitchen.png' });
  for (const t of ['dining', 'drinks', 'decor', 'helper', 'market', 'recipes', 'regulars', 'iap']) { await click(`[data-tab="${t}"]`); await p.screenshot({ path: `${OUT}shop_${t}.png` }); }
  await click('[data-act="home"]:visible'); await click('[data-act="missions"]:visible'); await p.screenshot({ path: OUT + 'missions.png' });
  await click('[data-act="home"]:visible'); await click('[data-act="loc"]:visible'); await p.screenshot({ path: OUT + 'locations.png' });
  await click('[data-act="home"]:visible'); await sleep(300); await p.screenshot({ path: OUT + 'home_end.png' });
  report.final = await save();
  await ctx.close(); await b.close();
  console.log(JSON.stringify({ ...report, nTouch, nMouse, errors: errs }, null, 1));
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
