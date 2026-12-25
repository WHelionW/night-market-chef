// 統一測試入口：node tests/run_suite.js [quick|ci|full]
//   quick：純 Node、幾秒內跑完（語法／資料／版本同步／www↔docs）          → npm run test:quick
//   ci   ：quick ＋ 確定性的瀏覽器測試（存檔安全、購買發放、SW 離線）      → npm run test:ci（GitHub Actions 用）
//   full ：ci ＋ 既有的畫面／操作測試（vessel、盤子、橫幅、全菜單 e2e…）  → npm test
// 瀏覽器測試會自己開一個本機靜態伺服器服務 www/，並用環境變數 URL 傳給各測試。Chrome 路徑用 CHROME 指定（見 tests/chrome_path.js）。
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const T = __dirname, WWW = path.join(T, '..', 'www');
const mode = process.argv[2] || 'full';
if (!['quick','ci','full'].includes(mode)) throw Error('Unknown suite ' + mode);
const SUITES = [
  ...['operations','entitlements','save_core','redeem_ledger','balance','economy','tray_audit','sw_failure'].map(name => ({name, file: name + '.js', level: 'quick'})),
  { name: 'static_check', file: 'static_check.js', level: 'quick' },
  { name: 'version_sync', file: 'version_sync.js', level: 'quick' },
  ...['expansion','native660','store_sync','storage_rescue','ad_race','ui650','harbor_layout','planner','guards','v534_migrate','premium_iap','v6auntie_wash','asset_retry','hakka_modes','kungfu_window'].map(name => ({name, file: name + '.js', level: 'ci', browser: true})),
  { name: 'save_safety', file: 'save_safety.js', level: 'ci', browser: true },
  { name: 'mock_isolation', file: 'mock_isolation.js', level: 'ci', browser: true },
  { name: 'lazy_load', file: 'lazy_load.js', level: 'ci', browser: true },
  { name: 'sw_offline', file: 'sw_offline.js', level: 'ci', browser: true },
  { name: 'orientation', file: 'orientation.js', level: 'ci', browser: true },
  { name: 'web_reward_copy', file: 'web_reward_copy.js', level: 'ci', browser: true },
  { name: 'v6cold_labels', file: 'v6cold_labels.js', level: 'full', browser: true },
  { name: 'vessel_e2e', file: 'vessel_e2e.js', level: 'full', browser: true },
  { name: 'plate_drop', file: 'plate_drop.js', level: 'full', browser: true },
  { name: 'vessel_qa', file: 'vessel_qa.js', level: 'full', browser: true },
  { name: 'rim_pixels', py: 'rim_pixels.py', level: 'full' },
  { name: 'e2e_dishes', file: 'e2e_dishes.js', level: 'full', browser: true },
  { name: 'interactions', file: 'interactions.js', level: 'full', browser: true },
  { name: 'cook2_layout', file: 'cook2_layout.js', level: 'full', browser: true },
  { name: 'hud_text_size', file: 'hud_text_size.js', level: 'full', browser: true },
  { name: 'counter_edges', file: 'counter_edges.js', level: 'full', browser: true },
  { name: 'banquet_e2e', file: 'banquet_e2e.js', level: 'full', browser: true },
  { name: 'viewports', file: 'viewports.js', level: 'rc', browser: true },
];
const ORDER = { quick: 0, ci: 1, full: 2, rc: 3 }; // rc：發版前另跑（多尺寸＋WebKit，約 10 分鐘）
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
// channel='test'：模擬試玩／測試版建置（store-config.js 的 NM_CHANNEL 改成 'test'，與 tools/build-test-web.sh 相同的改寫）。
// 預設 URL 是正式版設定（不提供模擬購買）；需要模擬購買的舊測試改用 URL_TEST。
function serve(channel = 'production') {
  return new Promise((res) => {
    const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(WWW, u); if (!f.startsWith(WWW + path.sep) || !fs.statSync(f, {throwIfNoEntry:false})?.isFile()) { r.writeHead(404); return r.end('nf'); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
      if (channel === 'test' && u === '/js/store-config.js') { const t = fs.readFileSync(f, 'utf8'), out = t.replace("value: 'production'", "value: 'test'"); if (out === t) throw Error('store-config.js 找不到 NM_CHANNEL'); return r.end(out); }
      fs.createReadStream(f).pipe(r); });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}
const run = (cmd, args, env) => new Promise((res) => { const c = cp.spawn(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } }); c.on('exit', (code) => res(code)); c.on('error', () => res(127)); });
(async () => {
  // ONLY=名稱1,名稱2 只跑指定的測試（除錯用）。指定了不存在的名稱會直接失敗，避免誤以為有跑。
  const only = (process.env.ONLY || '').split(',').filter(Boolean);
  const unknown = only.filter((n) => !SUITES.some((s) => s.name === n));
  if (unknown.length) { console.error('找不到測試：' + unknown.join(', ')); process.exit(2); }
  const list = only.length ? SUITES.filter((s) => only.includes(s.name)) : SUITES.filter((s) => ORDER[s.level] <= ORDER[mode]);
  const srv = list.some((s) => s.browser) ? await serve() : null;
  const srvT = srv ? await serve('test') : null;
  const URL = srv ? `http://127.0.0.1:${srv.address().port}/index.html` : '';
  const URL_TEST = srvT ? `http://127.0.0.1:${srvT.address().port}/index.html` : '';
  const OUT = fs.mkdtempSync(path.join(require('os').tmpdir(), 'nmc-out-'));
  const rows = [];
  for (const s of list) {
    console.log(`\n===== ${s.name} =====`);
    const env = { URL, URL_TEST, OUT, PORT: srv ? String(srv.address().port) : '' };
    const go = () => (s.py ? run('python3', [path.join(T, s.py), path.join(OUT, 'rim')], env) : run(process.execPath, [path.join(T, s.file)], env));
    const code = await go();
    rows.push([s.name, code === 0 ? 'PASS' : 'FAIL exit=' + code]);
  }
  if (srv) srv.close();
  if (srvT) srvT.close();
  console.log('\n===== 結果 =====\n' + rows.map(([n, r]) => `${r.startsWith('PASS') ? '✓' : '✗'} ${n.padEnd(16)} ${r}`).join('\n'));
  process.exit(rows.some(([, r]) => !r.startsWith('PASS')) ? 1 : 0);
})();
