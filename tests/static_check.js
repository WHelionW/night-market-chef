// 靜態檢查（純 Node，不需瀏覽器，很快）：
//  1. www/js/*.js（含組好的 play.js）與 sw.js 語法正確
//  2. www/js/play.js 就是 tools/build-play.sh 用 p1–p9 組出來的結果（沒人手改 play.js）
//  3. data.js 資料完整性：每道菜／容器／湯底／分頁圖示／店面背景／商品的素材檔都存在，ID 不重複
// 用法：node tests/static_check.js        （失敗時結束碼 1）
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), WWW = path.join(ROOT, 'www');
const errs = [];
const fail = (m) => errs.push(m);
let checks = 0;

// 1) 語法
const jsFiles = [...fs.readdirSync(path.join(WWW, 'js')).filter((f) => f.endsWith('.js')).map((f) => path.join(WWW, 'js', f)), path.join(WWW, 'sw.js')];   // p1–p9 是片段，不能單獨檢查；組出來的 play.js 會檢查
for (const f of jsFiles) { checks++;
    const r = cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' }); if (r.status !== 0) fail('語法錯誤 ' + path.relative(ROOT, f) + '：' + (r.stderr || '').split('\n').slice(0, 3).join(' ')); }

// 2) play.js ＝ p1–p9 組出來的
{
  checks++;
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'nmc-'));
  const play = path.join(WWW, 'js/play.js'), orig = fs.readFileSync(play);
  try {
    const output = path.join(tmp, 'play.js');
    const r = cp.spawnSync('sh', [path.join(ROOT, 'tools/build-play.sh'), output], { encoding: 'utf8' });

    if (r.status !== 0) fail('build-play.sh 失敗：' + r.stderr);
    else if (!fs.readFileSync(output).equals(orig)) fail('www/js/play.js 與 tools/play-src 組出來的不同（有人直接改了 play.js？請改 p1–p9 再 build-play.sh）');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// 3) 資料完整性
{
  const win = {}; const ctx = vm.createContext({ window: win, console, Math, Object, Array, JSON, Set, Map, Number, String, Date });
  try { vm.runInContext(fs.readFileSync(path.join(WWW, 'js/data.js'), 'utf8'), ctx); } catch (e) { fail('data.js 執行失敗：' + e.message); }
  const NM = win.NM;
  if (NM) {
    const has = (n) => fs.existsSync(path.join(WWW, 'assets', n + '.webp'));
    const need = (n, who) => { checks++; if (n && !has(n)) fail(`缺素材 assets/${n}.webp（${who}）`); };
    const ids = new Set();
    for (const d of NM.DISHES) {
      if (ids.has(d.id)) fail('菜 ID 重複：' + d.id); ids.add(d.id);
      if (d.tap) { need(NM.dishImg(d), '菜 ' + d.id); continue; }
      need(NM.dishImg(d), '菜 ' + d.id);
      const v = NM.vesselOf(d);
      if (v) { need(NM.vesselTex(v, 0), `菜 ${d.id} 容器`); need(NM.vesselFront(v), `菜 ${d.id} 容器前緣`); }
      need(NM.brothTex(d), `菜 ${d.id} 湯底`);
    }
    for (const t of NM.TABS) need(t.icon, '分頁 ' + t.id);
    for (const l of NM.LOCS) need(l.bg, '店面 ' + l.name);
    for (const [k, row] of Object.entries(NM.VESSEL_SKIN || {})) row.forEach((n) => need(n, '容器皮膚 ' + k));
    checks++; if (!/^\d+$/.test(String(NM.ASSET_V))) fail('ASSET_V 格式不對：' + NM.ASSET_V);
    for (const [id, p] of Object.entries(NM.PRODUCTS)) {
      checks++;
      if (!p.name || !p.price) fail('商品缺名稱／價格：' + id);
      if (!p.once && !p.coins) fail('商品既不是一次性也不是金幣包：' + id);
      if (p.once && p.coins) fail('一次性商品不應有 coins（會重複發放風險）：' + id);
    }
    for (const [k, u] of Object.entries(NM.UPGRADES)) { checks++; if (typeof u.cost !== 'function' || !(u.cost(0) >= 0)) fail('升級價格函式有問題：' + k); }
    checks++; if (!Array.isArray(NM.LOGIN_REWARDS) || NM.LOGIN_REWARDS.length !== 7) fail('簽到獎勵必須 7 格');
    checks++; if (NM.LOCS.some((l, i) => i && l.cost <= NM.LOCS[i - 1].cost)) fail('店面價格應遞增');
  }
}

// 4) 圖片檔不是空的
for (const f of fs.readdirSync(path.join(WWW, 'assets'))) { if (/\.(webp|png)$/.test(f) && fs.statSync(path.join(WWW, 'assets', f)).size < 200) { checks++; fail('素材檔太小（壞檔？）：' + f); } }

if (errs.length) { console.log('FAIL static_check\n - ' + errs.join('\n - ')); process.exit(1); }
console.log(`PASS static_check：${checks} 項檢查（語法 ${jsFiles.length} 檔、play.js 與 p1–p9 一致、資料／素材完整）`);
