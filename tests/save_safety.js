// v6.4 存檔安全＋購買發放＋匯出匯入 測試（瀏覽器）
// 用法：URL=http://localhost:8765/index.html [SHOT=/path/to/dir] node tests/save_safety.js
const { chromium } = require('playwright-core');
const fs = require('fs');
// 這個測試會做模擬購買：使用測試版建置（URL_TEST）。單獨執行時沿用 URL。
const URL = process.env.URL_TEST || process.env.URL || 'http://localhost:8765/index.html';
const SHOT = process.env.SHOT || '';
const KEY = 'nmchef_save_v3', BAK = KEY + '_bak';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) pass++; else { failN++; console.log('  FAIL:', m); } };
const section = (s) => console.log('▶ ' + s);

(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: [process.env.CANVAS ? '--disable-webgl' : '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const boot = async () => { await p.goto(URL); await p.waitForFunction(() => window.NMGame && NMGame.S && document.querySelector('#scr-title.active')); };
  const reloadWith = async (store) => {   // store: { key: value|null }
    await boot(); await p.evaluate((st) => { localStorage.clear(); for (const k in st) if (st[k] !== null) localStorage.setItem(k, st[k]); }, store);
    await p.reload(); await p.waitForFunction(() => window.NMGame && NMGame.S && document.querySelector('#scr-title.active'));
  };
  const toastText = () => p.evaluate(() => { const t = document.getElementById('toast'); return { show: t.classList.contains('show'), text: t.textContent }; });
  const shot = async (name, sel) => { if (!SHOT) return; fs.mkdirSync(SHOT, { recursive: true }); await p.waitForTimeout(450); await (sel ? p.locator(sel) : p).screenshot({ path: SHOT + '/' + name + '.png' }); };

  // ---------- 1. 舊格式存檔原樣載入 ----------
  section('舊存檔（沒有 sv、沒有備份）原樣載入');
  const old = { v: 3, coins: 12345, xp: 5000, day: 9, stars: { clam: 2 }, up: { fryer: 1, woks: 1, cashier: 1 }, owned: { veg: 1, clam: 1, beer: 1, squid_basil: 1 }, learned: { veg: 1, clam: 1, beer: 1 }, iap: { starter: true, deluxe: false, pack_fry: false, pack_harbor: false, decor: ['neon'] }, loc: 1, locs: [0, 1], theme: 'neon', sound: false, hints: { a: 1 }, login: { last: '2026-12-01', streak: 3, lastAmt: 140 }, stats: { served: 77, perfect: 20, earned: 9999 }, mystery: { keep: 'me' } };
  await reloadWith({ [KEY]: JSON.stringify(old) });
  let r = await p.evaluate(() => JSON.parse(JSON.stringify(NMGame.S)));
  const subset = (a, bb, path = '') => { const bad = []; for (const k in a) { if (a[k] && typeof a[k] === 'object') { if (!bb || typeof bb[k] !== 'object') bad.push(path + k); else bad.push(...subset(a[k], bb[k], path + k + '.')); } else if (JSON.stringify(a[k]) !== JSON.stringify(bb && bb[k])) bad.push(path + k); } return bad; };
  const bad = subset(old, { ...r, up: { ...r.up, cashier: 1 } });   // cashier 會依 v5 舊遷移保留
  ok(bad.length === 0, '舊存檔欄位被改動：' + bad.join(','));
  ok(r.coins === 12345 && r.day === 9 && r.theme === 'neon' && r.mystery.keep === 'me', '舊存檔金幣／天數／主題／未知欄位');
  ok(r.sv === 2, '載入後升到目前格式 sv=2，實際 ' + r.sv);
  // v7 權益帳本：舊存檔的付費旗標與裝潢來源不明，一律記為 legacy（不會被商店同步撤銷），遊戲讀到的 S.iap 不變
  ok(r.ent && r.ent.paid.starter && r.ent.paid.starter.src === 'legacy' && r.ent.paid.starter.state === 'active' && r.ent.bonus.starter === 1, '舊存檔的開店禮包記為 legacy 權益：' + JSON.stringify(r.ent && r.ent.paid));
  ok(r.ent.earned.neon === 'legacy' && r.iap.starter === true && r.iap.decor.join() === 'neon' && !r.iap.deluxe, '舊存檔的裝潢與權益旗標原樣保留');
  ok(!(await toastText()).show, '舊存檔不應出現提示');
  ok(r.stats.iapSpent === 0 && Array.isArray(r.iap.decor), '缺少的欄位用預設補齊');

  // ---------- 2. 儲存時輪替備份 ----------
  section('儲存會把上一份有效存檔輪替成備份');
  await reloadWith({});
  await p.evaluate(() => { NMGame.S.coins = 100; NMGame.save(); NMGame.S.coins = 200; NMGame.save(); NMGame.S.coins = 300; NMGame.save(); });
  let ls = await p.evaluate(([k, bk]) => ({ p: JSON.parse(localStorage.getItem(k)), b: JSON.parse(localStorage.getItem(bk)) }), [KEY, BAK]);
  ok(ls.p.coins === 300 && ls.b.coins === 200, `主存檔 300／備份 200，實際 ${ls.p.coins}／${ls.b && ls.b.coins}`);
  // 無效的主存檔不會被轉成備份
  await p.evaluate(([k]) => { localStorage.setItem(k, '{"coins":-5}'); NMGame.S.coins = 400; NMGame.save(); }, [KEY]);
  ls = await p.evaluate(([k, bk]) => ({ p: JSON.parse(localStorage.getItem(k)), b: JSON.parse(localStorage.getItem(bk)) }), [KEY, BAK]);
  ok(ls.p.coins === 400 && ls.b.coins === 200, '無效存檔不會覆蓋有效備份：備份應仍是 200，實際 ' + ls.b.coins);

  // ---------- 3. 主存檔損毀 → 還原備份 ----------
  section('主存檔損毀 → 還原備份並提示');
  const good = JSON.stringify({ ...old, coins: 777 });
  for (const [label, bad] of [['JSON 被截斷', '{"v":3,"coins":55'], ['金幣為負數', '{"v":3,"coins":-5,"day":2}'], ['金幣不是數字', '{"v":3,"coins":"abc"}'], ['不是物件', '[1,2,3]'], ['欄位型別錯', '{"v":3,"coins":10,"up":5}']]) {
    await reloadWith({ [KEY]: bad, [BAK]: good });
    const c = await p.evaluate(() => NMGame.S.coins), t = await toastText();
    ok(c === 777, `${label}：應還原備份（777），實際 ${c}`);
    ok(t.show && /備份/.test(t.text), `${label}：應顯示還原提示，實際 ${JSON.stringify(t)}`);
    const pk = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).coins, KEY);
    ok(pk === 777, `${label}：主存檔應被修復`);
    if (label === 'JSON 被截斷') {
      const keepBad = await p.evaluate((k) => localStorage.getItem(k + '_corrupt'), KEY);
      ok(keepBad === bad, '損毀的原文應另存一份（_corrupt）供救援');
      await shot('toast_restore', null);
    }
  }
  section('主存檔與備份都壞 → 全新存檔並提示');
  await reloadWith({ [KEY]: '{oops', [BAK]: 'also bad' });
  let t = await toastText();
  ok(await p.evaluate(() => NMGame.S.coins === 0 && NMGame.S.day === 1), '應回到全新存檔');
  ok(t.show && /重新開始/.test(t.text), '應提示重新開始：' + JSON.stringify(t));
  section('讀檔失敗退回全新存檔後，首頁的自動 save() 不會蓋掉損毀的原檔與備份');
  const badPrimary = '{"v":3,"coins":9999,"day":30,"up":{"fryer":2';   // 被截斷但內容不少
  const badBak = '{"v":3,"coins":8888,"day":29,';
  await reloadWith({ [KEY]: badPrimary, [BAK]: badBak });
  await p.waitForTimeout(300);
  let raw = await p.evaluate(([k, bk]) => ({ p: localStorage.getItem(k), b: localStorage.getItem(bk), c: localStorage.getItem(k + '_corrupt'), cb: localStorage.getItem(k + '_corrupt_bak') }), [KEY, BAK]);
  ok(raw.p === badPrimary, '全新存檔開始後，主存檔原文仍保留（沒被空白存檔覆蓋）：' + (raw.p || '').slice(0, 40));
  ok(raw.b === badBak, '備份原文仍保留');
  ok(raw.c === badPrimary && raw.cb === badBak, '另存的救援副本存在');
  for (let i = 0; i < 3; i++) await p.evaluate(() => { NMGame.save(); });   // 再呼叫幾次 save()（模擬首頁其他自動存檔）
  raw = await p.evaluate((k) => localStorage.getItem(k), KEY);
  ok(raw === badPrimary, '玩家還沒玩出新進度前，重複 save() 也不寫入');
  ok((await toastText()).show && /重新開始/.test((await toastText()).text), '有提示玩家已重新開始');
  await p.evaluate(() => { NMGame.S.coins = 50; NMGame.save(); });   // 玩家真的有了新進度 → 開始正常寫入
  raw = await p.evaluate(([k]) => ({ p: JSON.parse(localStorage.getItem(k)), c: localStorage.getItem(k + '_corrupt') }), [KEY]);
  ok(raw.p.coins === 50 && raw.c === badPrimary, '有新進度後才寫入，救援副本仍在');
  await p.evaluate(() => { NMGame.S.coins = 60; NMGame.save(); });
  ok(await p.evaluate(([k, b]) => localStorage.getItem(k + '_corrupt_bak') === b, [KEY, badBak]), '之後的自動備份不會洗掉損毀備份的救援副本');
  // 第二次損毀：舊的救援副本移到 _prev，不被洗掉
  await reloadWith({ [KEY]: badPrimary, [BAK]: badBak });
  await p.evaluate(([k, bad]) => { localStorage.setItem(k, bad); }, [KEY, '{"second":']);
  await p.reload(); await p.waitForFunction(() => window.NMGame && NMGame.S);
  ok(await p.evaluate(([k, bad]) => localStorage.getItem(k + '_corrupt') === '{"second":' && localStorage.getItem(k + '_corrupt_prev') === bad, [KEY, badPrimary]), '第二次損毀：舊的救援副本移到 _prev');
  ok(errs.length === 0, '無 JS 錯誤：' + errs.join(' | '));
  section('清除存檔會一併清掉備份與救援副本');
  await p.click('[data-act="settings"]'); await p.click('text=清除存檔'); await p.click('#modal button:text-is("清除")'); await p.waitForTimeout(300);
  const left = await p.evaluate(([k]) => Object.keys(localStorage).filter((x) => x.startsWith(k) && x !== k), [KEY]);
  ok(left.length === 0, '清除存檔後備份／救援副本都被清掉（主存檔會被重新寫入），剩下：' + left.join(','));
  section('主檔遺失時可還原備份，沒有兩份存檔才是新玩家');
  await reloadWith({ [BAK]: good });
  ok(await p.evaluate(() => NMGame.S.coins === 777), '遺失主存檔時應從備份恢復');
  ok((await toastText()).show, '恢復備份時應提示');
  await reloadWith({});
  ok(await p.evaluate(() => NMGame.S.coins === 0), '新玩家沒有進度');
  ok(!(await toastText()).show, '新玩家不應有提示');

  // ---------- 4. 寫入失敗 → 提示、不當機 ----------
  section('localStorage.setItem 丟例外 → 顯示提示、遊戲不當機');
  await reloadWith({});
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => {
    window.__toasts = []; new MutationObserver(() => { const t = document.getElementById('toast'); if (t.classList.contains('show')) window.__toasts.push(t.textContent); }).observe(document.getElementById('toast'), { childList: true, characterData: true, subtree: true });
    Storage.prototype.setItem = function () { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; };
    NMGame.S.coins = 5; NMGame.save();
  });
  await p.waitForTimeout(400);
  t = await toastText();
  ok(t.show && /存檔失敗/.test(t.text), '應顯示存檔失敗提示：' + JSON.stringify(t));
  await shot('toast_save_fail', null);
  await p.evaluate(() => { for (let i = 0; i < 20; i++) NMGame.save(); });
  const n1 = await p.evaluate(() => window.__toasts.filter((x) => /存檔失敗/.test(x)).length);
  ok(n1 === 1, '連續失敗 20 次提示只應出現 1 次（節流），實際 ' + n1);
  ok((await p.evaluate(() => window.__nmSaveFail)) >= 21, '失敗次數有記錄');
  await p.evaluate(() => NMGame.startDay());
  await p.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 15000 });
  await p.waitForTimeout(1500);
  ok(errs.length === 0, '不應有 JS 錯誤：' + errs.join(' | '));
  ok(await p.evaluate(() => document.body.classList.contains('playing')), '寫入失敗時遊戲仍可進行');
  // 容量滿時不應動到既有備份
  await p.evaluate(() => { delete Storage.prototype.setItem; });

  // ---------- 5. 匯出／匯入 ----------
  section('匯出 → 匯入 來回（透過設定畫面）');
  await reloadWith({ [KEY]: JSON.stringify({ ...old, coins: 4321 }) });
  const before = await p.evaluate(() => JSON.parse(JSON.stringify(NMGame.S)));
  await p.click('[data-act="settings"]');
  await p.click('text=存檔備份（匯出／匯入）');
  await shot('backup_menu', '#modal .modal-box');
  await p.click('text=匯出存檔');
  const text = await p.inputValue('#save-text');
  ok(/^NMSAVE1\.[A-Za-z0-9+/=]+\.[0-9a-z]+$/.test(text), '匯出格式：' + text.slice(0, 30));
  await shot('export_dialog', '#modal .modal-box');
  await p.click('#btn-copy-save'); await p.waitForTimeout(300);
  const clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  ok(clip === text, '複製按鈕應把文字放進剪貼簿');
  const dlP = p.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await p.click('#btn-dl-save');
  const dl = await dlP; ok(dl && /^nmchef-save-\d{8}\.txt$/.test(dl.suggestedFilename()), '下載檔名：' + (dl && dl.suggestedFilename()));
  if (dl) { const fp = await dl.path(); ok(fs.readFileSync(fp, 'utf8') === text, '下載內容＝匯出文字'); }
  await p.click('#modal >> text=返回'); await p.click('#modal >> text=返回');   // 回設定
  await p.click('text=關閉');
  await p.evaluate(() => { NMGame.S.coins = 1; NMGame.S.day = 1; NMGame.S.iap.decor = []; NMGame.save(); });
  await p.click('[data-act="settings"]'); await p.click('text=存檔備份（匯出／匯入）'); await p.click('text=匯入存檔');
  await shot('import_dialog', '#modal .modal-box');
  // 壞的輸入
  for (const [label, txt, re] of [['空白', '', /請先貼上/], ['亂打的字', 'hello world', /不是台式熱炒王的存檔/], ['被改動（檢查碼錯）', text.replace(/\.[0-9a-z]+$/, '.zzzz'), /檢查碼/], ['被截斷', text.slice(0, text.length - 40), /檢查碼|不完整/], ['JSON 缺資料', '{"v":3,"coins":5}', /內容不正確/], ['負數金幣', '{"coins":-1,"day":1,"up":{}}', /內容不正確/], ['來自較新版本', JSON.stringify({ coins: 1, day: 1, up: {}, sv: 99 }), /較新/]]) {
    await p.fill('#save-text', txt); await p.click('#btn-do-import');
    const e = await p.textContent('#save-err');
    ok(re.test(e), `${label}：應顯示錯誤（${re}），實際「${e}」`);
    ok(await p.evaluate(() => NMGame.S.coins === 1), `${label}：不應改動目前進度`);
    if (label === '被改動（檢查碼錯）') await shot('import_error', '#modal .modal-box');
  }
  await p.fill('#save-text', '  \n' + text.replace(/(.{40})/g, '$1\n') + ' ');   // 允許貼上時換行／空白
  await p.click('#btn-do-import');
  await shot('import_confirm', '#modal .modal-box');
  ok(/第 9 天/.test(await p.textContent('#modal')), '確認畫面應顯示天數');
  ok(await p.evaluate(() => NMGame.S.coins === 1), '確認前不應改動進度');
  await p.click('#btn-confirm-import'); await p.waitForTimeout(300);
  const after = await p.evaluate(() => JSON.parse(JSON.stringify(NMGame.S)));
  const canon = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((x) => [x, v[x]])) : v));
  const diffK = Object.keys(before).concat(Object.keys(after)).filter((k, i, a) => a.indexOf(k) === i && canon(before[k]) !== canon(after[k]));
  ok(diffK.length === 0, '匯入後存檔應與匯出前完全相同，差異欄位：' + diffK.map((k) => k + ' ' + JSON.stringify(before[k]) + ' vs ' + JSON.stringify(after[k])).join(' ; '));
  const bk = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).coins, KEY + '_preimport');
  ok(bk === 1, '匯入前的進度應另存（_preimport，coins=1），實際 ' + bk);
  const pk = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).coins, KEY);
  ok(pk === 4321, '匯入後主存檔已寫入');
  // 也接受直接貼 JSON
  await p.evaluate(() => NMGame.S.coins = 2);
  const dec = await p.evaluate((j) => NMGame.decodeSave(j), JSON.stringify({ ...old, coins: 99 }));
  ok(dec.ok && dec.save.coins === 99, '接受純 JSON 存檔');
  ok(errs.length === 0, '匯出匯入期間無 JS 錯誤：' + errs.join(' | '));

  // ---------- 6. 購買發放 ----------
  section('購買：一次性商品不重複發放、金幣包每次都發、重複回呼擋掉');
  await reloadWith({});
  await p.evaluate(() => { NMGame.S.coins = 0; });
  let res = await p.evaluate(() => { const o = []; o.push(NMGame.grant('starter', true)); o.push(NMGame.S.coins); o.push(NMGame.grant('starter', true)); o.push(NMGame.S.coins); return o; });
  ok(res[0] === true && res[1] === 3000 && res[2] === false && res[3] === 3000, '新手禮包發 3000 一次：' + JSON.stringify(res));
  ok(await p.evaluate(() => NMGame.S.iap.starter === true), 'starter 旗標');
  // 恢復購買
  await p.evaluate(() => { window.Monet.restore = async () => ['starter', 'deluxe', 'pack_fry', 'pack_harbor', 'decor_neon']; NMGame.S.theme = 'lantern'; });
  await p.click('[data-act="shop"]');
  await p.click('[data-tab="iap"]');
  await p.click('[data-act="restore"]'); await p.waitForTimeout(300);
  let s = await p.evaluate(() => ({ c: NMGame.S.coins, iap: NMGame.S.iap, theme: NMGame.S.theme, fryer: NMGame.S.up.fryer }));
  ok(s.c === 3000, '恢復購買不應再發金幣：' + s.c);
  ok(s.iap.starter && s.iap.deluxe && s.iap.pack_fry && s.iap.pack_harbor && s.iap.decor.includes('neon'), '恢復購買應補回擁有權');
  ok(s.theme === 'lantern', '恢復購買不應切換外觀');
  ok(s.fryer >= 1, 'pack_fry 的炸鍋在恢復時補回');
  await p.click('[data-act="restore"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => NMGame.S.coins === 3000 && NMGame.S.iap.decor.length === 1), '連按兩次恢復購買仍是 3000、decor 不重複');
  // 全新存檔上先恢復、再「購買」同一商品
  await reloadWith({});
  const r2 = await p.evaluate(async () => { window.Monet.restore = async () => ['starter']; NMGame.S.coins = 0; const o = {}; await (async () => { const ids = await Monet.restore(); ids.forEach((id) => NMGame.grant(id, true, true)); })(); o.afterRestore = NMGame.S.coins; o.again = NMGame.grant('starter', true); o.coins = NMGame.S.coins; return o; });
  ok(r2.afterRestore === 0 && r2.again === false && r2.coins === 0, '恢復後再購買同一禮包不會多領：' + JSON.stringify(r2));
  // 裝潢：購買第一次切換主題；第二次不動
  await reloadWith({});
  const r3 = await p.evaluate(() => { const o = []; o.push(NMGame.grant('decor_retro', true)); o.push(NMGame.S.theme); NMGame.S.theme = 'lantern'; o.push(NMGame.grant('decor_retro', true)); o.push(NMGame.S.theme, NMGame.S.iap.decor.length); return o; });
  ok(JSON.stringify(r3) === JSON.stringify([true, 'retro', false, 'lantern', 1]), '裝潢：' + JSON.stringify(r3));
  // 金幣包：實際走商店按鈕，兩次都發
  await reloadWith({});
  await p.evaluate(() => { NMGame.S.coins = 0; window.__NM_AUTOAPPROVE = true; });
  await p.click('[data-act="shop"]'); await p.click('[data-tab="iap"]');
  await p.click('[data-iap="coins_s"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => NMGame.S.coins) === 2500, '金幣包第一次 +2500');
  await p.click('[data-iap="coins_s"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => NMGame.S.coins) === 5000, '金幣包第二次 +2500（共 5000）：' + await p.evaluate(() => NMGame.S.coins));
  await p.click('[data-iap="coins_m"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => NMGame.S.coins) === 13500, '中包 +8500');
  // 新手禮包經由按鈕購買一次；按鈕消失（已擁有）
  await p.evaluate(() => { NMGame.S.coins = 0; }); await p.click('[data-tab="iap"]');
  await p.click('[data-iap="starter"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => NMGame.S.coins) === 3000, '經由按鈕購買新手禮包 +3000');
  ok((await p.$('[data-iap="starter"]')) === null, '已擁有後不再顯示購買鈕');
  // 重複回呼：購買處理中連點兩次
  await p.evaluate(() => { NMGame.S.coins = 0; window.__calls = 0; window.Monet.purchase = () => { window.__calls++; return new Promise((res) => setTimeout(() => res(true), 400)); }; });
  await p.click('[data-tab="iap"]');
  await p.evaluate(() => { const bt = document.querySelector('[data-iap="coins_l"]'); bt.click(); bt.click(); bt.click(); });
  await p.waitForTimeout(900);
  const dbl = await p.evaluate(() => ({ calls: window.__calls, c: NMGame.S.coins }));
  ok(dbl.calls === 1 && dbl.c === 32000, '處理中連點三次只算一次：' + JSON.stringify(dbl));
  await p.evaluate(() => { const bt = document.querySelector('[data-iap="coins_l"]'); bt.click(); });
  await p.waitForTimeout(700);
  ok(await p.evaluate(() => NMGame.S.coins) === 64000, '前一筆完成後可以再買（64000）');
  // 購買被取消 → 不發放、之後還能買
  await p.evaluate(() => { NMGame.S.coins = 0; window.Monet.purchase = async () => false; });
  await p.click('[data-iap="coins_s"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => NMGame.S.coins) === 0, '取消購買不發放');
  await p.evaluate(() => { window.Monet.purchase = async () => { throw new Error('network'); }; });
  await p.click('[data-iap="coins_s"]').catch(() => {}); await p.waitForTimeout(200);
  await p.evaluate(() => { window.Monet.purchase = async () => true; });
  await p.click('[data-iap="coins_s"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => NMGame.S.coins) === 2500, '購買拋例外後處理中旗標會被放掉，之後能正常購買');

  await b.close();
  console.log(`\nsave_safety：${pass} 通過、${failN} 失敗`);
  process.exit(failN ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
