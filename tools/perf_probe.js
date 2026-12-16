// 效能量測（v7.0 RC，2026-12-16）。不是回歸測試，只印數字。
// 用法：URL=http://127.0.0.1:8090/index.html CANVAS=1 node tools/perf_probe.js
// 量：冷啟動載入時間（無節流／CPU 4 倍慢＋模擬 4G）、下載量、營業中 FPS（20 秒，機器人出菜）、長時間 heap、DOM 節點、計時器。
const { launchProfile, gotoReady } = require('../tests/lib/pw');
const fs = require('fs'); const path = require('path');
const URL = process.env.URL || 'http://localhost:8080/index.html';
(async () => {
  const out = {};
  for (const [label, cpu, net] of [['桌機無節流', 1, null], ['手機模擬（CPU÷4、4G）', 4, { latency: 150, downloadThroughput: 1.6e6 / 8 * 10, uploadThroughput: 750e3 / 8 }]]) {
    const { browser, page, ctx } = await launchProfile({ name: 'perf', engine: 'chromium', vw: 390, vh: 664, hasTouch: true });
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable'); await cdp.send('Performance.enable');
    if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    if (net) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...net });
    let bytes = 0, reqs = 0; cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; reqs++; });
    const t0 = Date.now();
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 180000 });
    const tDom = Date.now() - t0;
    await page.waitForFunction(() => window.NMGame && document.querySelector('#btn-start') && !document.querySelector('#btn-start').disabled, null, { timeout: 180000 });
    const tStart = Date.now() - t0;
    await page.waitForFunction(() => window.NMPlay && NMPlay.ready && NMPlay.bgLoaded, null, { timeout: 180000 });
    const tReady = Date.now() - t0;
    const r = { domMs: tDom, startButtonMs: tStart, readyMs: tReady, requests: reqs, MB: +(bytes / 1048576).toFixed(2) };
    if (cpu === 1) {
      // FPS：開店，機器人出菜，量 20 秒
      await page.evaluate(fs.readFileSync(path.join(__dirname, '../tests/soak_bot.js'), 'utf8'));
      await page.evaluate(() => { const S = NMGame.S; NM.DISHES.forEach((d) => { if (!d.premium) S.owned[d.id] = S.learned[d.id] = 1; }); Object.assign(S.up, { woks: 2, fryer: 1, steamer: 1, stew: 1 }); S.day = 20; __bot.start(); NMGame.startDay(true); });
      await page.waitForFunction(() => NMPlay.scene()?.mode === 'day' && NMPlay.scene().st.time > 2, null, { timeout: 60000 });
      for (const [k, rate] of [['fps', 1], ['fpsCpu4', 4]]) {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate });
        r[k] = await page.evaluate(() => new Promise((res) => { const ts = []; let last = performance.now(); const f = (t) => { ts.push(t - last); last = t; if (ts.length < 2000 && t - ts0 < 20000) requestAnimationFrame(f); else { const d = ts.slice(5).sort((a, b) => a - b); res({ avg: +(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(1), p95FrameMs: +d[Math.floor(d.length * .95)].toFixed(1), worstMs: +d[d.length - 1].toFixed(1), n: d.length }); } }; const ts0 = performance.now(); requestAnimationFrame(f); }));
      }
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      const m = await cdp.send('Performance.getMetrics'); const g = (n) => (m.metrics.find((x) => x.name === n) || {}).value;
      r.inService = { heapMB: +(g('JSHeapUsedSize') / 1048576).toFixed(1), nodes: g('Nodes'), listeners: g('JSEventListeners'), objects: await page.evaluate(() => NMPlay.scene().children.list.length) };
      // 長時間：同一分頁連開 15 天（8 倍速），每天記 heap
      const heaps = [];
      for (let d = 0; d < 15; d++) {
        await page.evaluate(() => { const s = NMPlay.scene(); if (s.mode === 'day') s.closeDay('perf'); });
        await page.waitForSelector('#scr-result.active', { timeout: 30000 });
        await page.evaluate(() => { __bot.resetDay && __bot.resetDay(); __bot.start(); NMGame.startDay(true); });
        await page.waitForFunction(() => NMPlay.scene()?.mode === 'day' && NMPlay.scene().st.time > 1, null, { timeout: 60000 });
        await page.evaluate(() => NMPlay.setSpeed(8)); await page.waitForTimeout(3000);
        await cdp.send('HeapProfiler.collectGarbage');
        const mm = await cdp.send('Performance.getMetrics'); const gg = (n) => (mm.metrics.find((x) => x.name === n) || {}).value;
        heaps.push([+(gg('JSHeapUsedSize') / 1048576).toFixed(1), gg('Nodes'), gg('JSEventListeners')]);
      }
      r.days15 = { heapMB: heaps.map((h) => h[0]), nodesFirstLast: [heaps[0][1], heaps[14][1]], listenersFirstLast: [heaps[0][2], heaps[14][2]] };
    }
    out[label] = r; await browser.close();
  }
  console.log(JSON.stringify(out, null, 1));
})();
