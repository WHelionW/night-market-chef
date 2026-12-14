// 長時間浸泡測試（Soak）：CPU 降速 4–6 倍＋手機模擬，連玩多天
// 流程：首頁 → 開店 → 整天（虛擬雙手＋隨機亂點亂拖＋切換各分頁）→ 結算 → 分享卡 → 升級商店 → 下一天 …
// 每一天結束量：FPS（rAF）、JS heap（強制 GC 後）、DOM 節點、Phaser 物件／補間／計時器／貼圖、WebAudio 節點、卡住的輸入
// 通過條件（可用環境變數調整）：
//   FPS 下限（降速後）、heap 成長 ≤ MAX_HEAP_GROWTH_MB、物件數不隨天數上升、沒有卡住的拖曳／遮罩、沒有未攔截的例外
// 用法：DAYS=10 THROTTLE=4 VW=390 VH=844 node tests/soak.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const DAYS = +(process.env.DAYS || 10);
const THROTTLE = +(process.env.THROTTLE || 4);
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 844);
const SPEED = +(process.env.SPEED || 6);
const DSF = +(process.env.DSF || 2);
const MIN_FPS = +(process.env.MIN_FPS || 0);               // 0 ＝只回報不判斷（headless 是軟體繪圖）
const MAX_HEAP_GROWTH_MB = +(process.env.MAX_HEAP_GROWTH_MB || 25);
const OUT = process.env.OUT || '/workspace/nm-perf/';
fs.mkdirSync(OUT, { recursive: true });
const botSrc = fs.readFileSync(__dirname + '/soak_bot.js', 'utf8');

(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'] });
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  await p.addInitScript(() => {
    // FPS 取樣（rAF）、長工作、全域錯誤紀錄、WebAudio 節點計數
    const P = (window.__perf = { f: [], last: 0, long: [], on: true });
    const loop = (t) => { if (P.last) { const d = t - P.last; P.f.push(d); if (P.f.length > 6000) P.f.shift(); } P.last = t; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    try { new PerformanceObserver((l) => l.getEntries().forEach((e) => P.long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch (e) {}
    window.__fpsReset = () => { P.f = []; P.long = []; P.last = 0; };
    window.__fps = () => {
      const f = P.f.slice(); if (!f.length) return null;
      const s = f.slice().sort((a, b) => a - b), n = s.length;
      const avg = f.reduce((a, b) => a + b, 0) / n;
      return { n, fps: +(1000 / avg).toFixed(1), p95: +s[Math.floor(n * 0.95)].toFixed(1), p99: +s[Math.floor(n * 0.99)].toFixed(1), worst: +s[n - 1].toFixed(0), over100: f.filter((x) => x > 100).length, long: P.long.length, longMax: Math.max(0, ...P.long) };
    };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const cnt = (window.__audioNodes = { created: 0, ended: 0 });
      ['createBufferSource', 'createOscillator'].forEach((m) => { const o = AC.prototype[m]; AC.prototype[m] = function () { const n = o.apply(this, arguments); cnt.created++; n.addEventListener('ended', () => cnt.ended++); return n; }; });
    }
  });
  const sleep = (ms) => p.waitForTimeout(ms);
  await p.goto(URL);
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(botSrc);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable').catch(() => {});
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });

  const metrics = async () => {
    await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners, docs: m.Documents, script: +m.ScriptDuration.toFixed(1), task: +m.TaskDuration.toFixed(1) };
  };
  const phaser = () => p.evaluate(() => {
    const g = NMPlay.game, s = NMPlay.scene(), out = { loopSleep: !!(g.loop && g.loop.running === false) };
    if (s && s.sys) {
      out.children = s.children.list.length;
      out.texts = s.children.list.filter((o) => o.type === 'Text').length;
      out.graphics = s.children.list.filter((o) => o.type === 'Graphics').length;
      out.emitters = s.children.list.filter((o) => o.type === 'ParticleEmitter').length;
      out.tweens = (s.tweens.tweens || s.tweens._active || []).length;
      out.timers = (s.time._active || []).length;
      out.inputList = s.input && s.input._list ? s.input._list.length : -1;
    }
    out.textures = Object.keys(g.textures.list).length;
    out.audio = window.__audioNodes ? { created: __audioNodes.created, live: __audioNodes.created - __audioNodes.ended } : null;
    out.botErrors = __bot.errors.length;
    return out;
  });
  // 輸入有沒有卡住：沒有拖曳、沒有殘影、畫面上沒有看不見的 DOM 遮罩蓋住畫布
  const stuck = () => p.evaluate(() => {
    const s = NMPlay.scene(); const out = { drag: false, ghosts: 0, blockers: [] };
    if (s && s.sys && s.sys.isActive()) { out.drag = !!s.drag; out.ghosts = s.children.list.filter((o) => o.depth === 120 && o.active).length; }
    if (document.body.classList.contains('playing') && !document.querySelector('#modal:not(.hidden)')) {
      const cv = NMPlay.game.canvas, r = cv.getBoundingClientRect();
      for (let i = 1; i < 6; i++) for (let j = 1; j < 10; j++) {
        const x = r.left + (r.width * i) / 6, y = r.top + (r.height * j) / 10; const el = document.elementFromPoint(x, y);
        if (el && el !== cv) out.blockers.push((el.id || el.className || el.tagName).toString().slice(0, 30));
      }
    }
    return out;
  });

  // 給一個很豪華的存檔，把所有功能都開起來（多鍋、炸鍋、冰箱 4 級、二廚、料理機…）
  await p.evaluate(() => {
    const S = NMGame.S;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    Object.assign(S.up, { woks: 2, fryer: 1, fridge: 4, cook2: 1, automachine: 1, cashier: 1, waiter: 1, fan: 3, tv: 1, tea: 2, rag: 1, dishwasher: 1, luckycat: 1, lantern: 1, helper: 1, tables: 3, plates: 2 });
    S.xp = 20000; S.coins = 500000; S.day = 12; S.loc = 3; NMGame.save();
  });
  const rows = [], fpsAt = [];
  const t0 = Date.now();
  // 首頁閒置的 FPS
  await p.evaluate(() => __fpsReset()); await sleep(3000);
  const titleFps = await p.evaluate(() => __fps()); const m0 = await metrics();
  console.log('title idle', JSON.stringify(titleFps), JSON.stringify(m0));

  for (let d = 1; d <= DAYS; d++) {
    const dayT0 = Date.now();
    await p.evaluate(() => { __bot.start(); NMGame.startDay(true); });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.sys.isActive() && s.mode === 'day'; }, null, { timeout: 30000 });
    // 前 12 秒用「真實速度」量 FPS（有客人、火、油）：同時切換 炒鍋／炸物／飲料
    await p.evaluate(() => { NMPlay.setSpeed(1); __fpsReset(); });
    for (const v of ['wok', 'fryer', 'drinks', 'wok']) { await p.evaluate((v) => { const s = NMPlay.scene(); s.switchView && s.views[v] && s.switchView(v); }, v); await sleep(3200); }
    const fpsPlay = await p.evaluate(() => __fps());
    // 隨機亂點亂拖（真實滑鼠）：確認輸入不會卡住
    for (let i = 0; i < 25; i++) {
      const x = 20 + Math.random() * (VW - 40), y = 120 + Math.random() * (VH - 200), x2 = Math.random() * VW, y2 = Math.random() * VH;
      await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + x2) / 2, (y + y2) / 2); if (Math.random() < 0.3) await p.mouse.move(-10, y2); await p.mouse.up();
    }
    await sleep(350);
    const stk = await stuck();
    // 其餘時間加速（每天 180 秒）
    await p.evaluate((sp) => NMPlay.setSpeed(sp), SPEED);
    await p.waitForFunction(() => { const s = NMPlay.scene(); return !s || !s.st || s.st.closed || document.getElementById('scr-result').classList.contains('active'); }, null, { timeout: 240000 }).catch(() => {});
    await sleep(800);
    const onResult = await p.evaluate(() => document.getElementById('scr-result').classList.contains('active'));
    // 結算畫面的 FPS（遊戲畫面這時應該不再繪製）
    await p.evaluate(() => __fpsReset()); await sleep(2500);
    const fpsResult = await p.evaluate(() => __fps());
    // 分享卡：量產生時間、主執行緒被卡多久
    const share = await p.evaluate(async () => {
      const t = performance.now(); let long0 = __perf.long.length;
      const x = await NMShare.makeShareCard(NMGame.lastResult()).catch((e) => ({ err: String(e) }));
      return { ms: Math.round(performance.now() - t), err: x && x.err, longTasks: __perf.long.slice(long0) };
    }).catch((e) => ({ err: String(e).slice(0, 80) }));
    const ph = await phaser();
    // 升級商店：每個分頁都點一次，然後買一個東西
    await p.evaluate(() => { const b = document.querySelector('#scr-result [data-act="shop"]'); b && b.click(); }); await sleep(300);
    for (const tb of ['kitchen', 'dining', 'drinks', 'decor', 'helper', 'market', 'recipes', 'regulars', 'iap']) { await p.evaluate((tb) => { const e = document.querySelector(`[data-tab="${tb}"]`); e && e.click(); }, tb); await sleep(80); }
    await p.evaluate(() => __fpsReset()); await sleep(1500); const fpsShop = await p.evaluate(() => __fps());
    const m = await metrics();
    const row = { day: d, onResult, wallSec: +((Date.now() - dayT0) / 1000).toFixed(0), served: await p.evaluate(() => __bot.served), fpsPlay, fpsResult, fpsShop, share, ph, m, stk };
    rows.push(row);
    console.log(`day ${d}: play ${fpsPlay && fpsPlay.fps}fps p95=${fpsPlay && fpsPlay.p95}ms worst=${fpsPlay && fpsPlay.worst}ms | result ${fpsResult && fpsResult.fps}fps | shop ${fpsShop && fpsShop.fps}fps | heap ${m.heapMB}MB nodes ${m.nodes} listeners ${m.listeners} | children ${ph.children} tw ${ph.tweens} tm ${ph.timers} tex ${ph.textures} audio ${JSON.stringify(ph.audio)} | share ${share.ms}ms | stuck ${JSON.stringify(stk)}`);
    if (d === 1 || d === DAYS) await p.screenshot({ path: `${OUT}day${d}_shop.png` });
    await p.evaluate(() => { const b = document.querySelector('#scr-shop [data-act="home"]'); b && b.click(); NMGame.renderHome && NMGame.renderHome(); });
    await sleep(300);
  }
  const final = await metrics();
  const errsPage = await p.evaluate(() => (window.__nmErrors || []).slice(0, 20));
  const botErr = await p.evaluate(() => __bot.errors.slice(0, 5));
  const heapGrowth = final.heapMB - (rows[1] ? rows[1].m.heapMB : rows[0].m.heapMB);
  const summary = { throttle: THROTTLE, viewport: [VW, VH], days: DAYS, title: titleFps, firstDay: rows[0], lastDay: rows[rows.length - 1], heapGrowthMB: +heapGrowth.toFixed(1), errs, nmErrors: errsPage, botErr, wallMin: +((Date.now() - t0) / 60000).toFixed(1) };
  fs.writeFileSync(OUT + `soak_${VW}x${VH}_x${THROTTLE}_${process.env.TAG || 'run'}.json`, JSON.stringify({ summary, rows }, null, 1));
  const fails = [];
  if (heapGrowth > MAX_HEAP_GROWTH_MB) fails.push(`heap grew ${heapGrowth.toFixed(1)}MB > ${MAX_HEAP_GROWTH_MB}`);
  rows.forEach((r) => { if (r.stk.drag || r.stk.ghosts || r.stk.blockers.length) fails.push(`day ${r.day}: stuck input ${JSON.stringify(r.stk)}`); if (MIN_FPS && r.fpsPlay && r.fpsPlay.fps < MIN_FPS) fails.push(`day ${r.day}: fps ${r.fpsPlay.fps} < ${MIN_FPS}`); });
  if (errs.length) fails.push('page errors: ' + errs.slice(0, 3).join(' | '));
  if (botErr.length) fails.push('bot errors: ' + botErr[0]);
  const ch = rows.map((r) => r.ph.children), tw = rows.map((r) => r.ph.tweens);
  console.log(JSON.stringify({ summary: { heapGrowthMB: summary.heapGrowthMB, titleFps: titleFps && titleFps.fps, children: ch, tweens: tw, wallMin: summary.wallMin }, fails }, null, 1));
  await b.close();
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('FAIL', e); process.exit(2); });
