// 載入效能量測（2026-12-17，擁有者指令第 7 點）。不是回歸測試，只印數字。
// 用法：node tools/perf_load.js [www 目錄] [次數]   → 印 JSON（中位數）
// 本機伺服器模擬 GitHub Pages：Cache-Control max-age=600（再次啟動走 HTTP 快取）。Service worker 關閉（另外量）。
// 情境：桌機無節流；一般手機（CPU÷2、4G 20Mbps／40ms）；低階手機（CPU÷4、2MB/s／150ms，＝ QA-REPORT 13.6 秒的同一組設定）。
// 定義：
//   tti      ＝首頁「開店！」可以按（#btn-start 不是 disabled）
//   ready    ＝NMPlay.ready && NMPlay.bgLoaded（啟動素材＋背景預載全部完成；之前版本＝全部 548 個素材）
//   warmTti／warmReady＝同一個瀏覽器分頁重新整理（HTTP 快取有效）
//   lateTti／lateReady＝後期存檔重新整理（HTTP 快取有效）
//   b_*＝冷啟動拆解（毫秒，從導航開始）：DOM 完成、meta.js／phaser.min.js／play.js 下載完、「開店！」前下載的圖片數與最後一張完成時間、字型
//   sceneDay1／sceneLate＝按開店到營業畫面開始跑（新手第 1 天；後期存檔：飯店、全部料理與設備）
//   textures／texMB＝已解碼進 Phaser 的貼圖數與估計解碼後記憶體（寬×高×4）
const http = require('http'), fs = require('fs'), path = require('path');
const { launchProfile } = require('../tests/lib/pw');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'www'));
const N = +(process.argv[3] || 3);
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff': 'font/woff', '.json': 'application/json' };
const PROFILES = [
  ['desktop', 1, null],
  ['phone', 2, { latency: 40, downloadThroughput: 20e6 / 8, uploadThroughput: 5e6 / 8 }],
  ['lowend', 4, { latency: 150, downloadThroughput: 1.6e6 / 8 * 10, uploadThroughput: 750e3 / 8 }],
];
const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
function serve() {
  return new Promise((res) => {
    const s = http.createServer((q, r) => {
      let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
      const f = path.join(ROOT, u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
      fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}
const texStats = () => { const t = NMPlay.game.textures, keys = t.getTextureKeys(); let px = 0; keys.forEach((k) => { const s = t.get(k).getSourceImage(); if (s && s.width) px += s.width * s.height; }); return { textures: keys.length, texMB: +(px * 4 / 1048576).toFixed(1) }; };
async function once(url, prof) {
  const [name, cpu, net] = prof;
  const { browser, page, ctx } = await launchProfile({ name: 'perf', engine: 'chromium', vw: 390, vh: 664, hasTouch: true });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Performance.enable');
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  if (net) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...net });
  let bytes = 0, reqs = 0; cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; reqs++; });
  const r = {};
  const load = async (pre) => {
    const t0 = Date.now();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 240000 });
    await page.waitForFunction(() => window.NMGame && document.querySelector('#btn-start') && !document.querySelector('#btn-start').disabled, null, { timeout: 240000, polling: 50 });
    r[pre + 'Tti'] = Date.now() - t0;
    if (pre === 'cold') Object.assign(r, await page.evaluate(() => {
      const R = performance.getEntriesByType('resource'), end = (re) => Math.round(Math.max(0, ...R.filter((e) => re.test(e.name)).map((e) => e.responseEnd)));
      const nav = performance.getEntriesByType('navigation')[0];
      return { b_domContentLoaded: Math.round(nav.domContentLoadedEventEnd), b_metaJs: end(/meta\.js/), b_phaserJs: end(/phaser\.min\.js/), b_playJs: end(/play\.js/),
        b_imgsBeforeTti: R.filter((e) => /\.webp/.test(e.name)).length, b_lastImgEnd: end(/\.webp/), b_fontEnd: end(/\.woff/), b_tti: Math.round(performance.now()) };
    }));
    await page.waitForFunction(() => window.NMPlay && NMPlay.ready && NMPlay.bgLoaded, null, { timeout: 240000, polling: 50 });
    r[pre + 'Ready'] = Date.now() - t0;
  };
  await load('cold');
  r.requests = reqs; r.MB = +(bytes / 1048576).toFixed(2);
  Object.assign(r, await page.evaluate(texStats));
  const m = await cdp.send('Performance.getMetrics'); r.heapMB = +((m.metrics.find((x) => x.name === 'JSHeapUsedSize') || {}).value / 1048576).toFixed(1);
  // 新手第 1 天開店
  let t0 = Date.now();
  await page.evaluate(() => NMGame.startDay(true));
  await page.waitForFunction(() => NMPlay.scene() && NMPlay.scene().mode === 'day' && NMPlay.scene().st && NMPlay.scene().st.time > 0, null, { timeout: 120000, polling: 50 });
  r.sceneDay1 = Date.now() - t0;
  // 重新整理（HTTP 快取）
  bytes = 0; reqs = 0;
  await load('warm');
  r.warmRequests = reqs; r.warmMB = +(bytes / 1048576).toFixed(2);
  // 後期存檔（飯店、全部料理與設備）：先存檔，再重新整理（HTTP 快取），量預載完成與開店
  await page.evaluate(() => { const S = NMGame.S; NM.DISHES.forEach((d) => { S.owned[d.id] = S.learned[d.id] = 1; }); Object.assign(S.up, { woks: 3, fryer: 2, steamer: 2, stew: 2, cold: 1, helper: 1, cook2: 1, automachine: 1 }); S.locs = [0, 1, 2, 3, 4, 5].filter((i) => NM.LOCS[i]); S.loc = S.locs[S.locs.length - 1]; S.day = 120; S.xp = 1e7; NMGame.save(); });
  await load('late');
  Object.assign(r, Object.fromEntries(Object.entries(await page.evaluate(texStats)).map(([k, v]) => ['lateReady_' + k, v])));
  t0 = Date.now();
  await page.evaluate(() => NMGame.startDay(true));
  await page.waitForFunction(() => NMPlay.scene() && NMPlay.scene().mode === 'day' && NMPlay.scene().st && NMPlay.scene().st.time > 0, null, { timeout: 120000, polling: 50 });
  r.sceneLate = Date.now() - t0;
  Object.assign(r, Object.fromEntries(Object.entries(await page.evaluate(texStats)).map(([k, v]) => ['late_' + k, v])));
  await browser.close();
  return r;
}
(async () => {
  const srv = await serve(), url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const out = { root: ROOT, runs: N };
  for (const p of PROFILES) {
    if (process.env.ONLYP && !process.env.ONLYP.split(',').includes(p[0])) continue;
    const rs = []; for (let i = 0; i < N; i++) rs.push(await once(url, p));
    out[p[0]] = Object.fromEntries(Object.keys(rs[0]).map((k) => [k, med(rs.map((x) => x[k]))]));
    console.error(p[0], JSON.stringify(out[p[0]]));
  }
  srv.close();
  console.log(JSON.stringify(out, null, 1));
})();
