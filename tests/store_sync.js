// 付費權益同步與撤銷（P0-01）、商店在地價格（P1-02）。Chromium + 商店替身，沒有連線、沒有扣款，不能代替商店沙盒與實機驗收。
// 替身的擁有紀錄與時鐘偏移放在 sessionStorage，重新整理頁面等同「關掉 App 再開」，商店帳號狀態仍在。
const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const assert = require('node:assert/strict');
let n = 0;
const ok = (cond, msg) => { n++; assert(cond, msg); };
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await page.addInitScript(() => {
      const SKU = id => 'tw.nightmarket.chef.' + id;
      const get = (k, d) => JSON.parse(sessionStorage.getItem(k) || d), set = (k, v) => sessionStorage.setItem(k, JSON.stringify(v));
      const fixture = window.fixture = { verification: 'VERIFIED', offline: false, noPrice: [], hang: false, cancel: false, sales: 0, infoCalls: 0, listeners: 0,
        own: id => set('owned', { ...get('owned', '{}'), [id]: 1 }),
        refund: id => { const o = get('owned', '{}'); delete o[id]; set('owned', o); },
        skew: ms => set('skew', ms),
        push: () => fixture.listener(info()) };
      const info = () => ({ requestDate: new Date(Date.now() + get('skew', '0')).toISOString(), entitlements: { verification: fixture.verification,
        active: Object.fromEntries(Object.keys(get('owned', '{}')).map(id => [id, { isActive: true, productIdentifier: SKU(id) }])) } });
      window.NMStoreConfig = { android: { publicKey: 'fixture', enableAds: true } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
        Preferences: { get: async () => ({ value: sessionStorage.getItem('prefs') }), set: async ({ value }) => sessionStorage.setItem('prefs', value) },
        Purchases: {
          configure: async () => {},
          getProducts: async ({ productIdentifiers }) => { if (fixture.offline) throw Error('offline'); return { products: productIdentifiers.map(identifier => ({ identifier, ...(fixture.noPrice.includes(identifier.split('.').pop()) ? {} : { priceString: '¥' + identifier.length * 10, currencyCode: 'JPY' }) })) }; },
          getCustomerInfo: async () => { fixture.infoCalls++; if (fixture.offline) throw Error('offline'); return { customerInfo: info() }; },
          addCustomerInfoUpdateListener: async cb => { fixture.listeners++; fixture.listener = cb; },
          purchaseStoreProduct: async ({ product: { identifier } }) => {
            if (fixture.cancel) throw Object.assign(Error('cancelled'), { userCancelled: true });
            fixture.sales++;
            fixture.own(identifier.split('.').pop());   // 商店端已收款
            if (fixture.hang) await new Promise(() => {});   // 付款完成但回應沒有回到遊戲（App 被關掉）
            return { customerInfo: info(), productIdentifier: identifier, transaction: { productIdentifier: identifier, transactionIdentifier: 'tx-' + identifier + '-' + fixture.sales } };
          },
          restorePurchases: async () => { if (fixture.offline) throw Error('offline'); return { customerInfo: info() }; },
          getAppUserID: async () => ({ appUserID: 'fixture' })
        },
        AdMob: { requestConsentInfo: async () => ({ canRequestAds: false }), initialize: async () => {} }
      } };
    });
    const boot = async () => { await page.waitForFunction(() => !!window.NMGame && !!window.fixture); await page.evaluate(() => NMGame.storeSync); };
    const reload = async () => { await page.evaluate(() => NMStorage.flush()); await page.reload(); await boot(); };
    const state = () => page.evaluate(() => { const S = NMGame.S; return { coins: S.coins, iap: { ...S.iap, decor: [...S.iap.decor] }, paid: JSON.parse(JSON.stringify(S.ent.paid)), bonus: { ...S.ent.bonus }, pending: S.ent.pending, owned: Object.keys(S.owned).sort(), fryer: S.up.fryer, woks: S.up.woks, theme: S.theme, day: S.day, xp: S.xp, tx: [...S.transactions] }; });
    const shop = async () => { await page.evaluate(() => NMGame.renderShop('iap')); return page.evaluate(() => ({ status: document.querySelector('#ent-status').textContent, buttons: Object.fromEntries([...document.querySelectorAll('[data-iap]')].map(b => [b.dataset.iap, { text: b.textContent, disabled: b.disabled }])), owned: [...document.querySelectorAll('#scr-shop .done')].length })); };
    const toast = () => page.evaluate(() => { const t = document.querySelector('#toast'); return t && t.classList.contains('show') ? t.textContent : ''; });
    const buy = async id => { const before = await page.evaluate(() => fixture.sales); await page.evaluate(id => document.querySelector('[data-iap=' + id + ']').click(), id); await page.waitForFunction(b => fixture.sales === b + 1, before); await page.waitForFunction(id => !document.querySelector('[data-iap=' + id + ']'), id); };
    const sync = () => page.evaluate(async () => (await Monet.syncEntitlements()).state);

    await gotoReady(page, process.env.URL);
    await boot();

    // ---- 1. 啟動同步、商店價格 ----
    let s = await state(), v = await shop();
    ok(await page.evaluate(() => fixture.listeners === 1 && fixture.infoCalls === 1), '啟動時同步一次並掛上權益監聽');
    ok(!s.iap.starter && !s.iap.deluxe && Object.keys(s.paid).length === 0, '全新玩家沒有任何權益');
    ok(v.status.includes('已向商店確認'), '商店分頁顯示同步狀態：' + v.status);
    ok(v.buttons.starter.text === '¥270' && !v.buttons.starter.disabled, '按鈕顯示商店回傳的當地價格（不是內建的 NT$ 範例價）：' + v.buttons.starter.text);
    ok(Object.values(v.buttons).every(b => !/NT\$|模擬/.test(b.text)), '原生版不顯示內建範例價格');
    ok(['coins_s', 'coins_m', 'coins_l'].every(id => v.buttons[id].disabled && v.buttons[id].text === '未開放'), '金幣包未接核銷服務前保持關閉');

    // ---- 2. 商品資料缺價格 → 該商品不可購買，付款前就停止 ----
    await page.evaluate(async () => { fixture.noPrice = ['deluxe']; await Monet.loadCatalog(); });
    v = await shop();
    ok(v.buttons.deluxe.disabled && v.buttons.deluxe.text === '未開放' && !v.buttons.starter.disabled, '沒有價格的商品停用，其他商品不受影響');
    ok(await page.evaluate(async () => { const b = fixture.sales; document.querySelector('[data-iap=deluxe]').disabled = false; document.querySelector('[data-iap=deluxe]').click(); await new Promise(r => setTimeout(r, 300)); return fixture.sales === b && !NMGame.S.ent.pending; }), '即使強行點擊，沒有價格也不會進入付款');
    ok(await page.evaluate(() => Monet.purchase('deluxe').then(() => false, e => !e.paid)), '直接呼叫購買同樣在付款前拒絕');
    await page.evaluate(async () => { fixture.offline = true; await Monet.loadCatalog(); fixture.offline = false; });
    v = await shop();
    ok(Object.values(v.buttons).every(b => b.disabled) && v.status.includes('商店價格載入失敗'), '商品資料載入失敗：全部停用並提示');
    await page.evaluate(async () => { fixture.noPrice = []; await Monet.loadCatalog(); });

    // ---- 3. 正常購買：發放一次性贈品、記錄來源 ----
    const base = (await state()).coins;
    await shop(); await buy('starter');
    s = await state();
    ok(s.iap.starter === true && s.coins === base + 3000 && s.paid.starter.src === 'store' && s.paid.starter.state === 'active' && s.bonus.starter === 1 && s.pending === null, '新手禮包：權益、贈品、來源皆入帳 ' + JSON.stringify(s.paid));
    ok(s.tx.length === 1 && s.tx[0].startsWith('tx-tw.nightmarket.chef.starter'), '交易識別碼留存供對帳');
    ok((await toast()).includes('購買成功'), '購買成功提示');

    // ---- 4. 離線、未驗證：不改動任何權益 ----
    await page.evaluate(() => { fixture.offline = true; fixture.refund('starter'); fixture.skew(3600000); });
    ok(await sync() === 'offline' && (await state()).iap.starter === true, '離線：沿用本機紀錄，不撤銷');
    ok((await shop()).status.includes('離線'), '離線狀態文字');
    await page.evaluate(() => { fixture.offline = false; fixture.verification = 'FAILED'; });
    ok(await sync() === 'unverified' && (await state()).iap.starter === true, '未通過驗證的回應：不撤銷');
    ok((await shop()).status.includes('無法驗證'), '未驗證狀態文字');
    await page.evaluate(() => { fixture.verification = 'VERIFIED'; fixture.own('starter'); fixture.skew(0); });

    // ---- 5. 退款撤銷：寬限期內不動，之後才停用；不收回已發贈品與一般進度 ----
    await page.evaluate(() => fixture.refund('starter'));
    ok(await sync() === 'verified' && (await state()).iap.starter === true, '剛付款 2 分鐘內的「未擁有」回應不撤銷（商店資料延遲）');
    const before = await state();
    await page.evaluate(() => fixture.skew(10 * 60000));
    ok(await sync() === 'verified', '寬限期後同步');
    s = await state();
    ok(s.iap.starter === false && s.paid.starter.state === 'revoked', '退款後權益停用 ' + JSON.stringify(s.paid.starter));
    ok(s.coins === before.coins && s.day === before.day && s.xp === before.xp && s.owned.join() === before.owned.join(), '已發金幣與一般進度不受影響');
    ok((await toast()).includes('已退款或撤銷'), '撤銷時告知玩家：' + await toast());
    v = await shop();
    ok(v.buttons.starter && !v.buttons.starter.disabled && await page.evaluate(() => document.querySelector('#scr-shop').textContent.includes('商店回報已退款或撤銷')), '商店頁標示已撤銷，可重新購買');
    await reload();
    ok((await state()).iap.starter === false && (await state()).paid.starter.state === 'revoked', '重新開啟後仍為撤銷狀態');

    // ---- 6. 撤銷後重新購買：權益恢復，一次性贈品不重發 ----
    await shop(); await buy('starter');
    s = await state();
    ok(s.iap.starter === true && s.paid.starter.state === 'active' && s.coins === before.coins, '重新購買恢復權益，$3,000 不重複發放（實際 ' + s.coins + '，應為 ' + before.coins + '）');

    // ---- 7. 付款後 App 被關掉：下次啟動向商店確認並補發一次 ----
    const c7 = s.coins;
    const sales7 = await page.evaluate(() => fixture.sales);
    await page.evaluate(() => { fixture.hang = true; NMGame.renderShop('iap'); document.querySelector('[data-iap=pack_fry]').click(); });
    await page.waitForFunction(b => fixture.sales === b + 1, sales7);
    ok(await page.evaluate(() => NMGame.S.ent.pending && NMGame.S.ent.pending.id === 'pack_fry' && !NMGame.S.iap.pack_fry), '付款前已把購買意圖寫入存檔');
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('nmchef_save_v3')).ent.pending.id === 'pack_fry'), '購買意圖已落地到存檔');
    await page.reload(); await boot();   // 沒有 flush：模擬程式被直接終止
    s = await state();
    ok(s.iap.pack_fry === true && s.paid.pack_fry.src === 'store' && s.fryer >= 1 && s.pending === null, '重開後補發酥炸達人包 ' + JSON.stringify(s.paid.pack_fry));
    ok(['f_shrimp_pepsalt'].every(k => s.owned.includes(k)) && s.paid.pack_fry.gave.length > 0, '補發內容包含炸物食譜：' + s.paid.pack_fry.gave);
    ok(s.coins === c7, '酥炸達人包沒有金幣贈品，金幣不變');
    const afterFix = JSON.stringify(await state());
    await reload();
    ok(JSON.stringify(await state()) === afterFix, '再次重開不會重複補發');

    // ---- 8. 取消購買：撤回意圖，不留待辦 ----
    await page.evaluate(() => { fixture.cancel = true; NMGame.renderShop('iap'); document.querySelector('[data-iap=deluxe]').click(); });
    await page.waitForFunction(() => { const t = document.querySelector('#toast'); return t && t.classList.contains('show') && t.textContent.includes('購買未完成'); });
    ok(await page.evaluate(() => NMGame.S.ent.pending === null && !NMGame.S.iap.deluxe && JSON.parse(localStorage.getItem('nmchef_save_v3')).ent.pending === null), '取消後沒有殘留購買意圖');
    await page.evaluate(() => { fixture.cancel = false; });

    // ---- 9. 商店主動推送（CustomerInfo listener）：在另一台裝置購買的裝潢 ----
    await page.evaluate(() => { fixture.own('decor_neon'); fixture.push(); });
    s = await state();
    ok(s.iap.decor.includes('neon') && s.paid.decor_neon.src === 'store', '監聽到新權益即時生效 ' + JSON.stringify(s.iap.decor));

    // ---- 10. 碎片換來的裝潢、舊存檔的權益：商店說沒有也不撤銷 ----
    await page.evaluate(() => { const S = NMGame.S; NM.ent.earn(S, 'retro', 'shards', Date.now()); S.theme = 'retro'; fixture.refund('decor_neon'); fixture.skew(30 * 60000); });
    ok(await sync() === 'verified', '同步');
    s = await state();
    ok(!s.iap.decor.includes('neon') && s.iap.decor.includes('retro') && s.theme === 'retro', '付費裝潢撤銷，碎片換來的裝潢保留且不被換掉 ' + JSON.stringify(s.iap.decor));
    await page.evaluate(() => { const S = NMGame.S; S.theme = 'lantern'; });

    // ---- 11. 食譜包撤銷：只收回這個包給的、玩家尚未自行解鎖的食譜 ----
    await page.evaluate(() => fixture.skew(0));
    await shop(); await buy('pack_harbor');
    s = await state();
    const gave = s.paid.pack_harbor.gave || [];
    ok(gave.length > 0 && gave.every(k => s.owned.includes(k)), '海港名菜包給了食譜：' + gave);
    const ownedBefore = s.owned.filter(k => !gave.includes(k));
    await page.evaluate(() => { fixture.refund('pack_harbor'); fixture.skew(60 * 60000); });
    ok(await sync() === 'verified', '同步');
    s = await state();
    ok(s.iap.pack_harbor === false && gave.every(k => !s.owned.includes(k)), '撤銷後收回該包的食譜');
    ok(ownedBefore.every(k => s.owned.includes(k)) && s.iap.pack_fry === true && s.fryer >= 1, '其他食譜、其他商品與炸鍋不受影響');
    ok(s.day === before.day && s.xp === before.xp, '一般進度不受影響');

    // ---- 12. 恢復購買按鈕 ----
    await page.evaluate(() => { fixture.own('deluxe'); fixture.skew(0); });
    await shop();
    await page.evaluate(() => document.querySelector('[data-act=restore]').click());
    await page.waitForFunction(() => NMGame.S.iap.deluxe === true);
    s = await state();
    ok(s.paid.deluxe.src === 'store' && s.iap.deluxe === true, '恢復購買取得尊榮版');
    await page.waitForFunction(() => document.querySelector('#scr-shop [data-adr]')?.textContent === '領取');
    ok(true, '尊榮版生效：好禮按鈕改為免看廣告的「領取」');
    await page.evaluate(() => { fixture.offline = true; NMGame.renderShop('iap'); document.querySelector('[data-act=restore]').click(); });
    await page.waitForFunction(() => { const t = document.querySelector('#toast'); return t && t.classList.contains('show') && t.textContent.includes('未能驗證'); });
    ok((await state()).iap.deluxe === true, '離線時恢復購買失敗只提示，不改動權益');
    await page.evaluate(() => { fixture.offline = false; });

    // ---- 13. 回到前景、恢復連線會再同步；60 秒內不重複打商店 ----
    const calls = await page.evaluate(() => fixture.infoCalls);
    await page.evaluate(() => { Monet.syncEntitlements(); });
    await page.waitForFunction(c => fixture.infoCalls === c + 1, calls);
    await page.evaluate(() => { window.dispatchEvent(new Event('online')); document.dispatchEvent(new Event('resume')); });
    await page.waitForTimeout(300);
    ok(await page.evaluate(c => fixture.infoCalls === c + 1, calls), '60 秒內的前景／連線事件不重複同步');
    await page.evaluate(() => { const real = Date.now; Date.now = () => real() + 61000; window.dispatchEvent(new Event('online')); Date.now = real; });
    await page.waitForFunction(c => fixture.infoCalls === c + 2, calls);
    ok(true, '超過 60 秒後恢復連線會再同步');

    // ---- 14. 舊版存檔（沒有帳本）的權益視為 legacy：商店說沒有也不撤銷 ----
    await page.evaluate(async () => {
      await NMStorage.flush();   // 先讓排隊中的原生備援寫完，才不會在清除後又寫回較新的快照
      const old = { v: 3, coins: 777, day: 12, xp: 900, up: { woks: 1 }, owned: { veg: 1, clam: 1 }, learned: { veg: 1, clam: 1 }, iap: { starter: true, deluxe: true, pack_fry: false, pack_harbor: false, decor: ['neon'] }, theme: 'neon' };
      sessionStorage.clear(); localStorage.clear(); localStorage.setItem('nmchef_save_v3', JSON.stringify(old)); fixture.skew(24 * 3600000);
    });
    await page.reload(); await boot();
    s = await state();
    ok(s.iap.starter === true && s.iap.deluxe === true && s.iap.decor.join() === 'neon' && s.theme === 'neon' && s.coins === 777, '舊存檔權益在商店回報「未擁有」後仍保留 ' + JSON.stringify(s.iap));
    ok(s.paid.starter.src === 'legacy' && s.paid.deluxe.src === 'legacy' && s.bonus.starter === 1, '來源記為 legacy，且贈品視為已發過');
    await page.evaluate(() => { fixture.own('starter'); });
    ok(await sync() === 'verified' && (await state()).coins === 777, '商店日後確認擁有時不再重發贈品');

    assert.deepEqual(errs, []);
    console.log(`store sync / entitlement fixtures OK（${n} 項）`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
