// 版本升降實測：同一個瀏覽器儲存空間，依序換上「舊版 → v7.0 → 舊版（回滾）→ v7.0（再升級）」的網頁檔，確認進度與權益不遺失、不崩潰。
// 用法：CHROME=/opt/pw-browsers/chromium node tools/rollback_check.js [舊版 git ref，預設 origin/main]
// 舊版檔案用 git archive 從指定 ref 取出，所以需要本機有該 ref（淺層 clone 請先 git fetch origin main）。
// 這不是 CI 測試：需要 git 歷史，結果記錄在 ROLLBACK-v7.0.md。Service Worker 在測試中停用，快取替換另見 tests/sw_offline.js。
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { launchProfile, profileFromEnv } = require('../tests/lib/pw');
const saves = require('../tests/lib/v534_saves');
const ROOT = path.join(__dirname, '..'), ref = process.argv[2] || 'origin/main', KEY = 'nmchef_save_v3';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const rows = [];
const check = (step, cond, msg) => { rows.push([cond ? 'PASS' : 'FAIL', step, msg]); console.log(`${cond ? '✓' : '✗'} [${step}] ${msg}`); };
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nmc-old-'));
  cp.execSync(`git archive ${ref} www | tar -x -C ${tmp}`, { cwd: ROOT });
  const dirs = { old: path.join(tmp, 'www'), new: path.join(ROOT, 'www') };
  const sha = cp.execSync(`git rev-parse --short ${ref}`, { cwd: ROOT }).toString().trim();
  const verOf = dir => (fs.readFileSync(path.join(dir, 'sw.js'), 'utf8').match(/VER = '([^']+)'/) || [])[1];
  console.log(`舊版 ${ref}（${sha}，${verOf(dirs.old)}） ⇄ 目前工作樹（${verOf(dirs.new)}）`);
  let cur = 'old';
  const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = path.join(dirs[cur], u); if (!f.startsWith(dirs[cur] + path.sep) || !fs.statSync(f, { throwIfNoEntry: false })?.isFile()) { r.writeHead(404); return r.end('nf'); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); });
  await new Promise(res => srv.listen(0, '127.0.0.1', res));
  const URL = `http://127.0.0.1:${srv.address().port}/index.html`;
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    const open = async which => { cur = which; await page.goto(URL, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.NMGame && NMGame.S, null, { timeout: 90000 }); await page.waitForTimeout(400); };
    const snap = () => page.evaluate(() => { const S = NMGame.S, t = document.getElementById('toast'); return { coins: S.coins, day: S.day, xp: S.xp, sv: S.sv, iap: JSON.parse(JSON.stringify(S.iap)), ent: S.ent ? JSON.parse(JSON.stringify(S.ent)) : null, up: { ...S.up }, owned: Object.keys(S.owned || {}).length, locs: [...(S.locs || [])], theme: S.theme, toast: t && t.classList.contains('show') ? t.textContent : '', blocked: !!(window.NMStorage && NMStorage.blocked), asset: window.NM && NM.ASSET_V, keys: Object.keys(localStorage).sort() }; });
    const same = (a, b, f) => f.every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
    for (const [name, blob] of [['v5.3.4 中期存檔', saves.midgame], ['v5.3.4 老玩家存檔', saves.veteranCashier]]) {
      // 0. 舊版讀入 v5.3.4 存檔
      cur = 'old'; await page.goto(URL, { waitUntil: 'domcontentloaded' });
      await page.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, s); }, [KEY, JSON.stringify(typeof blob === 'function' ? blob() : blob)]);
      await open('old');
      const o1 = await snap();
      check('舊版', o1.coins > 0 && o1.day >= 1 && !o1.toast.includes('毀損'), `${name} 在舊版載入：金幣 ${o1.coins}、第 ${o1.day} 天、快取版 ${o1.asset}`);
      // 舊版沒有對外的發放函式：走商店畫面的模擬購買
      if (!o1.iap.starter) {
        await page.evaluate(() => { window.__NM_AUTOAPPROVE = true; NMGame.renderShop('iap'); document.querySelector('[data-iap=starter]').click(); });
        await page.waitForFunction(() => NMGame.S.iap.starter === true);
      }
      await page.evaluate(() => { NMGame.S.coins += 111; NMGame.save(); });
      const o2 = await snap();
      check('舊版', o2.iap.starter === true, (o1.iap.starter ? '舊存檔已有新手禮包' : '舊版購買新手禮包（模擬）') + '並存檔：金幣 ' + o2.coins);
      // 1. 升級到 v7.0
      await open('new');
      const n1 = await snap();
      check('升級', same(o2, n1, ['coins', 'day', 'xp', 'locs', 'theme']) && n1.owned >= o2.owned, `升級後進度不變：金幣 ${n1.coins}、第 ${n1.day} 天、sv ${n1.sv}`);
      check('升級', n1.iap.starter === true && n1.ent && n1.ent.paid.starter && n1.ent.paid.starter.src === 'legacy' && n1.ent.bonus.starter === 1, '舊權益保留並記為 legacy，贈品不重發：' + JSON.stringify(n1.ent && n1.ent.paid));
      check('升級', !n1.blocked && !/毀損|失敗|暫停/.test(n1.toast), '沒有存檔警告 ' + n1.toast);
      await page.evaluate(() => { const S = NMGame.S; S.coins += 2222; S.day += 1; NMGame.grant('decor_retro', true); NMGame.save(); });
      const n2 = await snap();
      check('升級', n2.iap.decor.includes('retro') && JSON.parse(await page.evaluate(k => localStorage.getItem(k), KEY)).sv === n2.sv, `v7.0 繼續遊玩並存檔（sv ${n2.sv}）：金幣 ${n2.coins}、第 ${n2.day} 天`);
      // 2. 回滾到舊版
      await open('old');
      const o3 = await snap();
      check('回滾', same(n2, o3, ['coins', 'day', 'xp', 'locs']), `回滾後進度仍在：金幣 ${o3.coins}（v7.0 為 ${n2.coins}）、第 ${o3.day} 天`);
      check('回滾', o3.iap.starter === true && o3.iap.decor.includes('retro'), '回滾後權益仍在：' + JSON.stringify(o3.iap));
      check('回滾', !/毀損|失敗|較新/.test(o3.toast), '舊版沒有把 v7.0 存檔當成毀損或拒絕：' + (o3.toast || '（無提示）'));
      await page.evaluate(() => { NMGame.S.coins += 333; NMGame.S.day += 1; NMGame.save(); });
      const o4 = await snap();
      const disk = JSON.parse(await page.evaluate(k => localStorage.getItem(k), KEY));
      check('回滾', disk.coins === o4.coins && disk.day === o4.day, `舊版可繼續遊玩並存檔：金幣 ${o4.coins}、第 ${o4.day} 天`);
      check('回滾', !!disk.ent && !!disk.ent.paid.starter, '舊版存檔時保留 v7.0 的權益帳本欄位（未知欄位不被丟棄）');
      // 3. 再升級到 v7.0
      await open('new');
      const n3 = await snap();
      check('再升級', same(o4, n3, ['coins', 'day', 'xp', 'locs']), `再升級後進度銜接：金幣 ${n3.coins}、第 ${n3.day} 天`);
      check('再升級', n3.iap.starter === true && n3.iap.decor.includes('retro') && n3.ent.bonus.starter === 1, '權益與已發贈品紀錄一致：' + JSON.stringify(n3.iap));
      check('再升級', !n3.blocked && !/毀損|失敗|暫停/.test(n3.toast), '沒有存檔警告 ' + n3.toast);
    }
    check('全程', errs.length === 0, '沒有頁面錯誤 ' + errs.slice(0, 3).join(' | '));
  } finally { await browser.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  const bad = rows.filter(r => r[0] === 'FAIL').length;
  console.log(`\nrollback check：${rows.length - bad} 通過、${bad} 失敗（舊版 ${ref} ${sha}）`);
  process.exitCode = bad ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
