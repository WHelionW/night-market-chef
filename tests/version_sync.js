// 版本同步＋發版檢查（純 Node，不需瀏覽器）：
//  1. www/ 與 docs/ 完全一致（docs/beta 除外）
//  2. 所有版本字串一致：index.html 的 ?v=、css 字型網址、sw.js 的 AV／VER、NM.ASSET_V、測試裡寫死的版本
//  3. sw.js 預先快取清單（SHELL＋BOOT）每個檔案都真的存在於 www/，且 index.html 開機要載入的檔案都在 SHELL 內
// 用法：node tests/version_sync.js        （失敗時結束碼 1）
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), WWW = path.join(ROOT, 'www'), DOCS = path.join(ROOT, 'docs');
const errs = [];
const fail = (m) => errs.push(m);
const read = (p) => fs.readFileSync(p, 'utf8');

// 1) www ↔ docs
function walk(dir, base = dir, out = []) {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n), rel = path.relative(base, p);
    if (base === DOCS && rel.split(path.sep)[0] === 'beta') continue;
    if (fs.statSync(p).isDirectory()) walk(p, base, out); else out.push(rel);
  }
  return out;
}
const wf = walk(WWW), df = walk(DOCS);
const ds = new Set(df), ws = new Set(wf);
wf.filter((f) => !ds.has(f)).forEach((f) => fail('docs/ 缺少 ' + f));
df.filter((f) => !ws.has(f)).forEach((f) => fail('docs/ 多出 ' + f + '（www/ 沒有）'));
wf.filter((f) => ds.has(f) && !fs.readFileSync(path.join(WWW, f)).equals(fs.readFileSync(path.join(DOCS, f)))).forEach((f) => fail('www/ 與 docs/ 內容不同：' + f));

// 2) 版本字串
const html = read(path.join(WWW, 'index.html')), sw = read(path.join(WWW, 'sw.js')), css = read(path.join(WWW, 'css/style.css')), data = read(path.join(WWW, 'js/data.js'));
const vers = {};
const add = (src, v) => { (vers[v] = vers[v] || []).push(src); };
(html.match(/\?v=([0-9A-Za-z]+)/g) || []).forEach((m) => add('index.html', m.slice(3)));
(css.match(/\?v=([0-9A-Za-z]+)/g) || []).forEach((m) => add('style.css', m.slice(3)));
const av = (data.match(/NM\.ASSET_V\s*=\s*'([^']+)'/) || [])[1]; if (!av) fail('data.js 找不到 NM.ASSET_V'); else add('data.js ASSET_V', av);
const swAv = (sw.match(/const AV\s*=\s*'([^']+)'/) || [])[1]; if (!swAv) fail('sw.js 找不到 AV'); else add('sw.js AV', swAv);
if (/\?v=\d+/.test(sw.replace(/\/\*[\s\S]*?\*\//, ''))) fail('sw.js 內有寫死的 ?v=數字，請改用 AV');
for (const t of ['tests/v6cold_labels.js', 'tests/vessel_e2e.js']) {
  const m = read(path.join(ROOT, t)).match(/asset !== '([0-9A-Za-z]+)'/); if (!m) fail(t + ' 找不到寫死的 ASSET_V'); else add(t, m[1]);
}
const keys = Object.keys(vers);
if (keys.length !== 1) fail('版本字串不一致：' + keys.map((k) => k + ' ← ' + Array.from(new Set(vers[k])).join(', ')).join(' ｜ '));
const ver = (sw.match(/const VER\s*=\s*'([^']+)'/) || [])[1];
if (!/^nmchef-v\d+(-\d+)+$/.test(ver || '')) fail('sw.js VER 格式不對：' + ver);
else { const parts = ver.replace('nmchef-v', '').split('-'); if (parts.every((x) => x.length === 1) && parts.join('') !== swAv) fail(`sw.js VER ${ver} 與 AV ${swAv} 對不上`); }

const appVersion = require('../package.json').version;
// v7.0.10：版號第三段可以是兩位數（7.0.10）。素材版本 ?v= 仍是三段數字直接相接、去掉多餘的 0：7.0.10 → 710（#35 的 7.0.9 → 709 之後的下一個）。
const avOf = (v) => { const [a, b, c] = v.split('.'); return c.length > 1 && b === '0' ? a + c : a + b + c; };
if (avOf(appVersion) !== av) fail('package.json 版號與素材不一致');
if (!read(path.join(ROOT,'android/app/build.gradle')).includes('versionName "'+appVersion+'"')) fail('Android 版號不同');
const ios = read(path.join(ROOT,'ios/App/App.xcodeproj/project.pbxproj')).match(/MARKETING_VERSION = [\d.]+;/g);
if (!ios || ios.some(s=>s!=='MARKETING_VERSION = '+appVersion+';')) fail('iOS 版號不同');

// 3) 預先快取清單
let cfg = null;
try {
  const ctx = { self: { addEventListener() {} }, caches: {}, fetch() {}, URL };
  cfg = vm.runInNewContext(sw + '\n;({ VER, AV, SHELL, BOOT, BOOT_URLS })', ctx);
} catch (e) { fail('sw.js 無法載入：' + e.message); }
if (cfg) {
  const exists = (u) => fs.existsSync(path.join(WWW, u.replace(/^\.\//, '').split('?')[0] || 'index.html')) || u === './';
  [...cfg.SHELL, ...cfg.BOOT_URLS].forEach((u) => { if (!exists(u)) fail('sw.js 預先快取的檔案不存在：' + u); });
  if (new Set(cfg.SHELL).size !== cfg.SHELL.length) fail('SHELL 有重複項目');
  // index.html 開機會載入的本機檔案，必須逐字出現在 SHELL（含 ?v=）
  const need = new Set();
  (html.match(/(?:src|href)="([^"#]+)"/g) || []).map((m) => m.replace(/^(?:src|href)="|"$/g, '')).filter((u) => !/^(https?:|data:|blob:)/.test(u)).forEach((u) => need.add('./' + u));
  (html.match(/loadScript\('([^']+)'\)/g) || []).forEach((m) => need.add('./' + m.slice(12, -2)));
  need.forEach((u) => { if (!cfg.SHELL.includes(u)) fail('index.html 需要但 sw.js SHELL 沒有：' + u); });
  ['./', './index.html'].forEach((u) => { if (!cfg.SHELL.includes(u)) fail('SHELL 缺 ' + u); });
}
// 4) docs/beta 不可被動到由人工把關（這裡只確認它存在）
if (!fs.existsSync(path.join(DOCS, 'beta'))) fail('docs/beta 不見了');

if (errs.length) { console.log('FAIL version_sync\n - ' + errs.join('\n - ')); process.exit(1); }
console.log(`PASS version_sync：版本 ${keys[0]}、VER ${ver}、www/docs ${wf.length} 檔一致、預先快取 SHELL ${cfg.SHELL.length} ＋ BOOT ${cfg.BOOT_URLS.length} 檔皆存在`);
