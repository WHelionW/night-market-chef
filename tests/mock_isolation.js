// P0：正式版／測試版的模擬購買隔離（擁有者 2026-12-17 指令第 2 點）。
// URL＝正式版設定（store-config.js 的 NM_CHANNEL='production'）；URL_TEST＝測試版建置（'test'）。
// 驗證：正式網頁版交易入口關閉（不只按鈕）、模擬收據不被讀取、匯入文字帶不進付費權益、本機既有權益不被刪、
//       原生 App 不承認 mock 紀錄、測試版保留模擬購買並標示「測試用途，非正式交易」。
const assert = require('assert');
const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const URL_TEST = process.env.URL_TEST || '';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } };
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    console.log('▶ 正式版設定');
    await gotoReady(page, URL);
    const env = await page.evaluate(() => { const before = window.NM_CHANNEL; try { window.NM_CHANNEL = 'test'; } catch (e) {} let redefine = 'blocked'; try { Object.defineProperty(window, 'NM_CHANNEL', { value: 'test' }); redefine = 'changed'; } catch (e) {} return { before, after: window.NM_CHANNEL, redefine, ch: Monet.channel, mock: Monet.mockPurchases, en: Object.keys(NM.PRODUCTS).filter(id => Monet.enabled(id)) }; });
    ok(env.before === 'production' && env.ch === 'production' && !env.mock, '預設為正式版、模擬購買關閉');
    ok(env.after === 'production' && env.redefine === 'blocked', '執行中無法把環境改成 test');
    ok(env.en.length === 0, '所有商品（含金幣包）在正式網頁版都不可交易');
    const shop = await page.evaluate(() => { NMGame.renderShop('iap'); return { status: document.querySelector('#ent-status').textContent, btns: [...document.querySelectorAll('[data-iap]')].map(b => [b.disabled, b.textContent]) }; });
    ok(/網頁版暫不開放購買/.test(shop.status), '商店狀態文字：' + shop.status);
    ok(shop.btns.length > 0 && shop.btns.every(([d, t]) => d && t === '未開放'), '購買鈕全部停用並顯示「未開放」');
    // 強制點擊（拿掉 disabled）與直接呼叫交易入口
    const forced = await page.evaluate(async () => {
      const S = NMGame.S, c0 = S.coins;
      for (const b of document.querySelectorAll('[data-iap]')) { b.disabled = false; b.click(); }
      await new Promise(r => setTimeout(r, 400));
      const dialog = !!document.querySelector('#mock .mock-box') && document.getElementById('mock').style.display !== 'none';
      let direct = 'resolved'; try { await Monet.purchase('deluxe'); } catch (e) { direct = e && e.paid === false ? 'rejected-before-pay' : 'rejected'; }
      const g1 = NMGame.grant('deluxe'), g2 = NMGame.grant('coins_l'), g3 = NMGame.grant('starter', true, true);
      return { coins: S.coins - c0, paid: NM.ent.PAID.filter(id => S.iap[id]), decor: S.iap.decor.slice(), dialog, direct, g: [g1, g2, g3],
        receipts: [localStorage.getItem('nmchef_iap_receipts'), localStorage.getItem('nmchef_iap_receipts_test')] };
    });
    ok(forced.coins === 0 && forced.paid.length === 0 && forced.decor.length === 0, '強制點擊所有購買鈕：金幣與權益都沒變');
    ok(!forced.dialog, '沒有出現模擬付款對話框');
    ok(forced.direct === 'rejected-before-pay', '直接呼叫 Monet.purchase 在付款前就被拒絕');
    ok(forced.g.every(x => x === false), '直接呼叫發放（模擬來源）一律不發，含金幣包與恢復');
    ok(forced.receipts.every(x => x === null), '沒有寫入任何模擬收據');
    // 同網域舊版 /beta/ 或測試版留下的模擬收據 → 恢復購買
    const rest = await page.evaluate(async () => {
      localStorage.setItem('nmchef_iap_receipts', JSON.stringify(['deluxe', 'starter', 'decor_neon']));
      localStorage.setItem('nmchef_iap_receipts_test', JSON.stringify(['deluxe', 'pack_fry']));
      const c0 = NMGame.S.coins, snap = await Monet.restore();
      NMGame.renderShop('iap'); document.querySelector('[data-act=restore]').click();
      await new Promise(r => setTimeout(r, 500));
      return { snap, coins: NMGame.S.coins - c0, paid: NM.ent.PAID.filter(id => NMGame.S.iap[id]), decor: NMGame.S.iap.decor.slice(), kept: localStorage.getItem('nmchef_iap_receipts') };
    });
    ok(rest.snap.state === 'webprod' && rest.snap.active.length === 0, '恢復購買不讀模擬收據');
    ok(rest.coins === 0 && rest.paid.length === 0 && rest.decor.length === 0, '按「恢復購買」後沒有任何權益或金幣');
    ok(rest.kept !== null, '舊收據保留在瀏覽器（不刪除，只是不採用）');
    // 匯入：測試版存檔（帶模擬權益、模擬外觀、碎片外觀）
    const imp = await page.evaluate(() => {
      const paidThemes = NM.THEMES.filter(t => !t.free).map(t => t.id);
      const o = JSON.parse(JSON.stringify(NMGame.S));
      o.coins = 12345; o.iap = { starter: true, deluxe: true, pack_fry: true, pack_harbor: true, decor: paidThemes.slice() };
      o.ent = { v: 1, paid: { deluxe: { src: 'mock', state: 'active', at: 1 }, starter: { src: 'store', state: 'active', at: 1 } }, bonus: { deluxe: 1 }, earned: { [paidThemes[1]]: 'shards', [paidThemes[0]]: 'legacy' }, pending: null, checked: 0 };
      const d = NMGame.decodeSave(JSON.stringify(o));
      if (!d.ok) return { err: d.err };
      const r = NMGame.importSave(d.save), S = NMGame.S;
      return { r, coins: S.coins, paid: NM.ent.PAID.filter(id => S.iap[id]), decor: S.iap.decor.slice(), want: paidThemes[1], ledger: Object.keys(S.ent.paid) };
    });
    ok(imp.r === true && imp.coins === 12345, '匯入成功、進度（金幣）有帶入' + (imp.err ? '：' + imp.err : ''));
    ok(imp.paid && imp.paid.length === 0 && imp.ledger.length === 0, '匯入文字中的付費權益與帳本（mock／store）都不採用');
    ok(imp.decor && imp.decor.length === 1 && imp.decor[0] === imp.want, '外觀只帶入碎片兌換的那一個：' + JSON.stringify(imp.decor));
    // 既有玩家：正式網頁版先前（v6 模擬購買）取得的權益，不刪除、照常使用
    const legacy = await page.evaluate(() => {
      const S = NMGame.S;
      S.ent.paid.deluxe = { src: 'mock', state: 'active', at: 1 }; S.ent.paid.pack_fry = { src: 'legacy', state: 'active', at: 1 };
      NM.ent.settle(S, Date.now()); NMGame.save();
      NMGame.load();
      const T = NMGame.S;
      return { deluxe: T.iap.deluxe, fry: T.iap.pack_fry, src: T.ent.paid.deluxe && T.ent.paid.deluxe.src };
    });
    ok(legacy.deluxe === true && legacy.fry === true && legacy.src === 'mock', '既有 mock／legacy 權益重新讀檔後保留（不撤銷、不刪除）');
    // 原生 App 的帳本政策：mock 紀錄不生效但保留
    const nat = await page.evaluate(() => {
      const s = JSON.parse(JSON.stringify(NMGame.S));
      NM.ent.policy.mock = false;
      try {
        NM.ent.settle(s, 5);
        const g = NM.ent.grant(s, 'pack_harbor', 'mock', false, 6);
        return { deluxe: s.iap.deluxe, kept: s.ent.paid.deluxe && s.ent.paid.deluxe.src, fry: s.iap.pack_fry, g, harbor: s.iap.pack_harbor };
      } finally { NM.ent.policy.mock = true; }
    });
    ok(nat.deluxe === false && nat.kept === 'mock', '原生政策：mock 紀錄不生效，但仍留在帳本');
    ok(nat.fry === true, '原生政策：legacy 紀錄照常生效（B2 保留）');
    ok(nat.g.fresh === false && nat.harbor === false, '原生政策：mock 來源無法新增權益');
    ok(errs.length === 0, '沒有頁面錯誤' + (errs.length ? '：' + errs.slice(0, 3).join(' | ') : ''));

    if (URL_TEST) {
      console.log('▶ 測試版設定（URL_TEST）');
      errs.length = 0;
      await page.evaluate(() => localStorage.clear());
      await gotoReady(page, URL_TEST);
      const t = await page.evaluate(async () => {
        NMGame.renderShop('iap');
        const status = document.querySelector('#ent-status').textContent, label = document.querySelector('[data-iap=deluxe]').textContent;
        window.__NM_AUTOAPPROVE = false;
        const p = Monet.purchase('deluxe');
        await new Promise(r => setTimeout(r, 200));
        const dlg = document.getElementById('mock').textContent;
        document.getElementById('mk-no').click();
        const res = await p; window.__NM_AUTOAPPROVE = true;
        return { ch: Monet.channel, mock: Monet.mockPurchases, status, label, dlg, res };
      });
      ok(t.ch === 'test' && t.mock, '測試版：模擬購買開啟');
      ok(/測試用途，非正式交易/.test(t.status), '測試版商店標示：' + t.status);
      ok(/^模擬 /.test(t.label), '測試版價格標示「模擬」：' + t.label);
      ok(/測試用途，非正式交易/.test(t.dlg), '測試版付款對話框標示「測試用途，非正式交易」');
      const buy = await page.evaluate(async () => { NMGame.renderShop('iap'); document.querySelector('[data-iap=deluxe]').click(); await new Promise(r => setTimeout(r, 500)); return { deluxe: NMGame.S.iap.deluxe, src: NMGame.S.ent.paid.deluxe && NMGame.S.ent.paid.deluxe.src, rk: localStorage.getItem('nmchef_iap_receipts_test'), old: localStorage.getItem('nmchef_iap_receipts') }; });
      ok(buy.deluxe === true && buy.src === 'mock', '測試版模擬購買可完成，來源記為 mock');
      ok(/deluxe/.test(buy.rk || '') && buy.old === null, '測試版收據寫在獨立的鍵，不碰正式版的鍵');
      ok(errs.length === 0, '測試版沒有頁面錯誤' + (errs.length ? '：' + errs.slice(0, 3).join(' | ') : ''));
    } else console.log('  （未提供 URL_TEST，略過測試版檢查）');
  } catch (e) { fail++; console.error(e); }
  finally { await browser.close(); }
  console.log('\nmock_isolation：' + pass + ' 通過、' + fail + ' 失敗');
  process.exit(fail ? 1 : 0);
})();
