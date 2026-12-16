// Service Worker 離線測試：裝好 SW → 斷線 → 重新整理 → 要能開到首頁、Phaser 場景開機完成、沒有缺檔
// 用法：PORT=8765 node tests/sw_offline.js   （PORT＝已經在服務 www/ 的本機 http 埠；沒給就自己開一個）
// 因為 index.html 在 localhost 不註冊 SW，這裡用 Chrome 的 host-resolver 把 game.localhost 指到本機，並把它當安全來源。
const { chromium } = require('playwright-core');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const WWW = path.join(__dirname, '..', 'www');
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
function serve() {
  return new Promise((res) => { const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(WWW, u); if (!f.startsWith(WWW) || !fs.existsSync(f)) { r.writeHead(404); return r.end('nf'); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }); s.listen(0, '127.0.0.1', () => res(s)); });
}
(async () => {
  let srv = null, port = +process.env.PORT;
  if (!port) { srv = await serve(); port = srv.address().port; }
  const base = `http://game.localhost:${port}`;
  const cfg = vm.runInNewContext(fs.readFileSync(path.join(WWW, 'sw.js'), 'utf8') + '\n;({ VER, SHELL, BOOT_URLS })', { self: { addEventListener() {} }, URL });
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--no-proxy-server', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', `--host-resolver-rules=MAP game.localhost 127.0.0.1`, `--unsafely-treat-insecure-origin-as-secure=${base}`] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, serviceWorkers: 'allow' });
  const p = await ctx.newPage();
  const pageErrs = [], reqs = [];
  p.on('pageerror', (e) => pageErrs.push(e.message));
  p.on('request', (r) => { if (r.url().startsWith(base) && !r.serviceWorker()) reqs.push(r.url()); });

  console.log('▶ 第一次上線開啟：安裝 SW、預先快取');
  await p.goto(base + '/index.html');
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
  const need = cfg.SHELL.length + cfg.BOOT_URLS.length;
  await p.waitForFunction(async ([ver, n]) => { const c = await caches.open(ver); return (await c.keys()).length >= n; }, [cfg.VER, need], { timeout: 90000 }).catch(() => {});
  const cached = await p.evaluate(async (ver) => (await (await caches.open(ver)).keys()).map((r) => r.url), cfg.VER);
  const have = new Set(cached);
  const abs = (u) => new URL(u, base + '/').href;
  const miss = cfg.SHELL.concat(cfg.BOOT_URLS).filter((u) => !have.has(abs(u)));
  ok(miss.length === 0, `SHELL＋BOOT 全部進了快取（${need} 個），缺：${miss.slice(0, 8).join(', ')}`);
  const regs = await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).active && (await navigator.serviceWorker.getRegistration()).active.scriptURL);
  ok(/sw\.js$/.test(regs || ''), 'SW 已啟用');
  // 首次上線載入過的同源請求（排除 sw.js 本身、blob）都應該在預先快取內：代表離線第一次開店不缺檔
  const loaded = Array.from(new Set(reqs.filter((u) => !/\/sw\.js$/.test(u)))).filter((u) => !have.has(u));
  ok(loaded.length === 0, '開機請求的檔案都在預先快取內，缺：' + loaded.slice(0, 8).join(', '));
  console.log(`  預先快取 ${cached.length} 個；開機請求 ${new Set(reqs).size} 個`);

  console.log('▶ 斷線 → 重新整理');
  await ctx.setOffline(true);
  const failed = [];
  p.on('requestfailed', (r) => failed.push(r.url()));
  p.setDefaultTimeout(20000);
  for (const u of ['/index.html', '/']) {
    try { await p.goto(base + u); await p.waitForFunction(() => window.NMGame && document.querySelector('#scr-title.active'), null, { timeout: 15000 }); } catch (e) { ok(false, `離線 ${u}：首頁沒有開起來（${String(e.message).split('\n')[0]}）`); continue; }
    // 首頁啟用後才插入部分圖片。等候載入或失敗，再檢查實際尺寸，避免把解碼中的圖片當成缺檔。
    await p.waitForFunction(() => Array.from(document.images).every(i => i.complete), null, { timeout: 10000 })
      .catch(() => ok(false, `離線 ${u}：首頁圖片載入逾時`));
    const st = await p.evaluate(() => ({ imgs: Array.from(document.images).filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src), title: !!document.querySelector('#scr-title.active'), start: !!document.getElementById('btn-start') }));
    ok(st.title && st.start, `離線 ${u}：首頁顯示`);
    ok(st.imgs.length === 0, `離線 ${u}：首頁圖片都載入，缺：${st.imgs.join(', ')}`);
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 20000 }).then(() => ok(true), () => ok(false, `離線 ${u}：Phaser 場景開機未完成`));
    ok(await p.evaluate(() => !document.getElementById('btn-start').disabled), `離線 ${u}：「開店！」可按`);
  }
  ok(failed.length === 0, '離線時沒有失敗的請求：' + failed.slice(0, 5).join(', '));
  ok(pageErrs.length === 0, '沒有 JS 錯誤：' + pageErrs.join(' | '));
  // 離線也能開一天
  await p.evaluate(() => NMGame.startDay()).catch(() => {});
  await p.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 15000 }).then(() => ok(true), () => ok(false, '離線無法開始營業'));
  await p.waitForFunction(() => {
    const s = window.NMPlay?.scene();
    return s?.sys.isActive() && s.mode === 'day' && s.st?.time > 0;
  }, null, { timeout: 20000 }).then(() => ok(true), () => ok(false, '離線營業場景沒有啟動'));
  ok(failed.length === 0, '離線開店沒有失敗的請求：' + failed.slice(0, 5).join(', '));
  ok(pageErrs.length === 0, '離線營業沒有 JS 錯誤：' + pageErrs.join(' | '));
  await b.close(); if (srv) srv.close();
  console.log(`\nsw_offline：${pass} 通過、${failN} 失敗`);
  process.exit(failN ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
