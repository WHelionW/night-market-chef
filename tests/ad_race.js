// 獎勵廣告的非同步競態（P1-05）。Chromium + AdMob／商店替身：廣告的結束時機由測試控制，用來在「播放中」插入其他事件。
// 不連線、不播放真實廣告；SDK 的實際回呼順序、同意表單與背景中斷仍需實機驗收。
const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const assert = require('node:assert/strict');
let n = 0;
const ok = (cond, msg) => { n++; assert(cond, msg); };
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await page.addInitScript(() => {
      const SKU = id => 'tw.nightmarket.chef.' + id;
      const fixture = window.fixture = { prepares: 0, shows: 0, sales: 0, owned: [], ads: [], buys: [],
        // 結束目前播放中的廣告：reward＝看完、cancel＝中途關閉、empty＝SDK 回報沒有獎勵、fail＝SDK 丟錯
        end(kind) { const ad = fixture.ads.shift(); if (!ad) throw Error('沒有播放中的廣告'); kind === 'fail' ? ad.reject(Error('ad failed')) : ad.resolve(kind === 'reward' ? { type: 'coin', amount: 1 } : kind === 'empty' ? { type: 'coin', amount: 0 } : {}); },
        push: () => fixture.listener(info()) };
      const info = () => ({ requestDate: new Date().toISOString(), entitlements: { verification: 'VERIFIED', active: Object.fromEntries(fixture.owned.map(id => [id, { isActive: true, productIdentifier: SKU(id) }])) } });
      window.NMStoreConfig = { android: { publicKey: 'fixture', enableAds: true } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
        Preferences: { get: async ({ key }) => ({ value: sessionStorage.getItem('P:' + key) }), set: async ({ key, value }) => sessionStorage.setItem('P:' + key, value) },
        Purchases: {
          configure: async () => {},
          getProducts: async ({ productIdentifiers }) => ({ products: productIdentifiers.map(identifier => ({ identifier, priceString: 'NT$90', currencyCode: 'TWD' })) }),
          getCustomerInfo: async () => ({ customerInfo: info() }),
          addCustomerInfoUpdateListener: async cb => { fixture.listener = cb; },
          purchaseStoreProduct: ({ product: { identifier } }) => new Promise(resolve => { fixture.sales++; fixture.buys.push(() => { fixture.owned.push(identifier.split('.').pop()); resolve({ customerInfo: info(), productIdentifier: identifier, transaction: { productIdentifier: identifier, transactionIdentifier: 'tx-' + fixture.sales } }); }); }),
          restorePurchases: async () => ({ customerInfo: info() }),
          getAppUserID: async () => ({ appUserID: 'fixture' })
        },
        AdMob: {
          requestConsentInfo: async () => ({ canRequestAds: true }),
          initialize: async () => {},
          prepareRewardVideoAd: async () => { fixture.prepares++; },
          showRewardVideoAd: () => new Promise((resolve, reject) => { fixture.shows++; fixture.ads.push({ resolve, reject }); })
        }
      } };
    });
    const boot = async () => { await page.waitForFunction(() => !!window.NMGame && !!window.fixture); await page.evaluate(() => NMGame.storeSync); };
    await gotoReady(page, process.env.URL);
    await boot();
    await page.evaluate(() => { NMMetrics.enable(true); const S = NMGame.S; S.coins = 20000; S.regulars = {}; NMGame.save(); });

    const view = () => page.evaluate(() => { const S = NMGame.S, c = (NMMetrics.read() || { counts: {} }).counts; return { coins: S.coins, shards: S.shards || 0, sh: (S.shards || 0) + 10 * S.iap.decor.length /* 集滿 10 片會自動換成一款裝潢 */, mastX2: !!S.mastX2, reward: S.daily.ads.reward || 0, env: S.daily.ads.env || 0, date: S.daily.date, decor: [...S.iap.decor], theme: S.theme, trial: S.themeTrial, shows: fixture.shows, prepares: fixture.prepares, playing: fixture.ads.length, sales: fixture.sales,
      m: { start: c.adStart || 0, done: c.adDone || 0, cancel: c.adCancel || 0, fail: c.adFail || 0 } }; });
    const toast = () => page.evaluate(() => { const t = document.querySelector('#toast'); return t.classList.contains('show') ? t.textContent : ''; });
    const shop = () => page.evaluate(() => NMGame.renderShop('iap'));
    const tap = (sel, times = 1) => page.evaluate(({ sel, times }) => { for (let i = 0; i < times; i++) { const b = document.querySelector(sel); if (!b) throw Error('找不到 ' + sel); b.click(); } }, { sel, times });
    const playing = k => page.waitForFunction(k => fixture.ads.length === k, k);
    const end = async kind => { await page.evaluate(kind => fixture.end(kind), kind); await page.waitForTimeout(80); };
    let a, b;

    // ---- 1. 連點：只播一則、只發一次 ----
    await shop(); a = await view();
    await tap('[data-adr=shards]', 5); await playing(1);
    b = await view();
    ok(b.shows === a.shows + 1 && b.prepares === a.prepares + 1 && b.sh === a.sh && b.reward === a.reward, '連點 5 次只請求一則廣告，播放中不發放 ' + JSON.stringify(b));
    await tap('[data-adr=shards]', 3);
    ok((await view()).shows === b.shows, '播放中再點不會排第二則');
    await end('reward');
    b = await view();
    ok(b.sh === a.sh + 3 && b.reward === a.reward + 1 && b.m.start === a.m.start + 1 && b.m.done === a.m.done + 1, '看完發一次：碎片 +3、次數 +1 ' + JSON.stringify(b));
    ok((await toast()).includes('裝潢碎片'), '顯示實際發放的內容：' + await toast());

    // ---- 2. 中途關閉、SDK 回報沒有獎勵、SDK 失敗：都不發放，且可以立刻再試 ----
    for (const [kind, key, text] of [['cancel', 'cancel', ''], ['empty', 'cancel', ''], ['fail', 'fail', '載入失敗']]) {
      await shop(); a = await view();
      await tap('[data-adr=shards]'); await playing(1); await end(kind);
      b = await view();
      ok(b.sh === a.sh && b.reward === a.reward && b.m.done === a.m.done && b.m[key] === a.m[key] + 1, kind + '：沒有發放 ' + JSON.stringify(b));
      if (text) ok((await toast()).includes(text), kind + ' 提示：' + await toast());
    }
    await shop(); a = await view();
    await tap('[data-adr=shards]'); await playing(1); await end('reward');
    ok((await view()).sh === a.sh + 3, '失敗之後流程沒有卡住，下一則正常發放');

    // ---- 3. 播放中點另一個好禮：不會多播、不會發錯 ----
    await shop(); a = await view();
    await tap('[data-adr=shards]'); await playing(1);
    await tap('[data-adr=mastx2]'); await tap('[data-adr=preview]');
    ok((await view()).shows === a.shows + 1, '同時間只有一則廣告');
    await end('reward');
    b = await view();
    ok(b.sh === a.sh + 3 && b.mastX2 === false && b.reward === a.reward + 1, '只發放玩家當初點的那一項 ' + JSON.stringify(b));

    // ---- 4. 廣告與購買互斥 ----
    await shop(); a = await view();
    await tap('[data-adr=shards]'); await playing(1);
    await tap('[data-iap=starter]'); await page.waitForTimeout(150);
    ok((await view()).sales === a.sales && await page.evaluate(() => NMGame.S.ent.pending === null), '廣告播放中點購買：不進入付款、不留購買意圖');
    await end('reward');
    ok((await view()).sh === a.sh + 3, '廣告獎勵照常發放');
    await shop(); a = await view();
    await tap('[data-iap=starter]'); await page.waitForFunction(s => fixture.sales === s + 1, a.sales);
    await tap('[data-adr=shards]'); await page.waitForTimeout(150);
    ok((await view()).shows === a.shows, '付款處理中點廣告：不播放');
    await page.evaluate(() => fixture.buys.shift()());
    await page.waitForFunction(() => NMGame.S.iap.starter === true);
    b = await view();
    ok(b.coins === a.coins + 3000 && b.sh === a.sh, '購買完成且只發購買內容 ' + JSON.stringify(b));

    // ---- 5. 播放中匯入另一份存檔：獎勵不會加到新存檔 ----
    await shop(); a = await view();
    await tap('[data-adr=shards]'); await playing(1);
    ok(await page.evaluate(() => { const o = JSON.parse(JSON.stringify(NMGame.S)); o.coins = 4321; o.shards = 1; return NMGame.importSave(o); }), '播放中匯入');
    await end('reward');
    b = await view();
    ok(b.coins === 4321 && b.shards === 1 && b.reward === a.reward, '匯入後的存檔沒有被加上獎勵 ' + JSON.stringify(b));
    ok((await toast()).includes('目前無法領取'), '告知無法領取：' + await toast());
    ok(b.m.done === a.m.done + 1, '統計如實記錄已看完');

    // ---- 6. 播放中跨日：每日計數重設後才入帳，不產生 NaN ----
    await shop(); a = await view();
    await tap('[data-adr=shards]'); await playing(1);
    await page.evaluate(() => { NMGame.S.daily.date = '2020-01-01'; NMGame.S.daily.ads = { env: 2, reward: 9 }; });
    await end('reward');
    b = await view();
    ok(b.sh === a.sh + 3 && b.reward === 1 && b.env === 0 && b.date !== '2020-01-01', '跨日後計數從新的一天起算 ' + JSON.stringify(b));
    ok(await page.evaluate(() => JSON.stringify(NMGame.S).indexOf('null') === -1 || Object.values(NMGame.S.daily.ads).every(Number.isFinite)), '每日廣告計數皆為有限數字');

    // ---- 7. 播放中權益變動（商店推送）：原本的好禮不再適用時改送別的，不讓玩家白看 ----
    await page.evaluate(() => { NMGame.S.shards = 0; NMGame.save(); });
    await shop(); a = await view();
    await tap('[data-adr=shards]'); await playing(1);
    await page.evaluate(() => { fixture.owned.push('decor_neon', 'decor_retro'); fixture.push(); });
    ok((await view()).decor.length === 2, '播放中由商店取得全部裝潢');
    await end('reward');
    b = await view();
    ok(b.shards === 0 && b.reward === a.reward + 1, '碎片不再有用：不發碎片，但仍發放一項替代好禮（次數 +1）' + JSON.stringify(b));
    ok((await toast()).includes('改送'), '告知改送內容：' + await toast());
    await page.evaluate(() => { const m = document.querySelector('#modal'); if (m && !m.classList.contains('hidden')) m.querySelector('button:last-child').click(); });

    // ---- 8. 打烊紅包：顯示多少就入帳多少、只入帳一次；存檔失敗時明確告知 ----
    const result = async earned => {
      await page.evaluate(() => { NMGame.S.mastX2 = false; NMGame.S.daily.ads.env = 0; NMGame.save(); NMGame.startDay(true); });
      await page.waitForFunction(() => NMPlay.scene()?.st?.time > .5);
      await page.evaluate(earned => { const s = NMPlay.scene(); s.st.earned = earned; s.st.served = 6; s.st.ordered = 6; s.closeDay('測試'); }, earned);
      await page.waitForSelector('#scr-result.active .bill-details');
      return page.evaluate(() => { const btn = document.querySelector('#scr-result [data-act=double]'); return btn ? { text: btn.textContent, shown: +(btn.querySelector('b').textContent.replace(/[^0-9]/g, '')), amt: NMGame.lastResult().envAmt } : null; });
    };
    let env = await result(4000);
    ok(env && env.shown > 0 && env.shown === env.amt, '結算畫面顯示紅包金額 ' + JSON.stringify(env));
    a = await view();
    await tap('#scr-result [data-act=double]', 4); await playing(1);
    ok((await view()).coins === a.coins, '播放中尚未入帳');
    await end('reward');
    b = await view();
    ok(b.coins === a.coins + env.shown && b.env === a.env + 1, `入帳金額與顯示相同（+${env.shown}），只入帳一次 ` + JSON.stringify({ before: a.coins, after: b.coins }));
    ok(!await page.evaluate(() => !!document.querySelector('#scr-result [data-act=double]')), '領過之後按鈕消失');
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('nmchef_save_v3')).coins === NMGame.S.coins), '入帳後已寫入存檔');
    // 播放中離開結算畫面再回來：仍只入帳一次
    await page.evaluate(() => NMGame.renderHome());
    env = await result(3000);
    a = await view();
    await tap('#scr-result [data-act=double]'); await playing(1);
    await page.evaluate(() => NMGame.renderHome());
    await end('reward');
    b = await view();
    ok(b.coins === a.coins + env.shown && b.env === a.env + 1, '離開畫面期間看完：依當時顯示的金額入帳一次');
    // 存檔失敗
    await page.evaluate(() => NMGame.renderHome());
    env = await result(3000);
    a = await view();
    await tap('#scr-result [data-act=double]'); await playing(1);
    await page.evaluate(() => { const real = Storage.prototype.setItem; window.__restore = () => { Storage.prototype.setItem = real; }; Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === 'nmchef_save_v3') throw new DOMException('quota', 'QuotaExceededError'); return real.call(this, k, v); }; });
    await end('reward');
    b = await view();
    ok(b.coins === a.coins + env.shown && /無法存檔|存檔失敗/.test(await toast()), '入帳但存檔失敗時告知玩家：' + await toast());
    await page.evaluate(() => { window.__restore(); NMGame.save(); NMGame.renderHome(); });

    // ---- 9. 自動裝盤的廣告折扣：播放中條件改變就不成交 ----
    await page.evaluate(() => { const S = NMGame.S; S.xp = 999999; S.up.fryer = 1; S.up.autoPlate = 0; S.coins = 20000; NMGame.save(); NMGame.renderShop('kitchen'); });
    a = await view();
    const [disc, full] = await page.evaluate(() => ['[data-buyad=autoPlate]', '[data-buy=autoPlate]'].map(q => +(document.querySelector(q).textContent.replace(/[^0-9]/g, ''))));
    ok(disc > 0 && disc < full, `顯示折扣後價格 ${disc}（原價 ${full}）`);
    await tap('[data-buyad=autoPlate]', 3); await playing(1);
    await end('reward');
    b = await view();
    ok(b.coins === a.coins - disc && await page.evaluate(() => NMGame.S.up.autoPlate === 1), '看完以顯示的折扣價成交一次');
    await page.evaluate(() => { const S = NMGame.S; S.up.autoPlate = 0; S.coins = 20000; NMGame.save(); NMGame.renderShop('kitchen'); });
    await tap('[data-buyad=autoPlate]'); await playing(1);
    await page.evaluate(() => { NMGame.S.coins = 100; });
    await end('reward');
    ok(await page.evaluate(() => NMGame.S.coins === 100 && NMGame.S.up.autoPlate === 0) && (await toast()).includes('目前無法領取'), '播放中金幣不足：不扣款、不升級');

    // ---- 10. 尊榮版免看廣告：不呼叫廣告 SDK，連點也只發一次 ----
    await page.evaluate(() => { fixture.owned.push('deluxe'); fixture.push(); });
    await page.waitForFunction(() => NMGame.S.iap.deluxe === true);
    await page.evaluate(() => { NMGame.S.mastX2 = false; NMGame.save(); });
    await shop(); a = await view();
    await tap('[data-adr=mastx2]', 4); await page.waitForTimeout(100);
    b = await view();
    ok(b.shows === a.shows && b.mastX2 === true && b.reward === a.reward + 1 && b.m.start === a.m.start, '尊榮版直接領取一次，不計入廣告播放 ' + JSON.stringify(b));

    assert.deepEqual(errs.filter(e => !/quota|QuotaExceeded/i.test(e)), []);
    console.log(`rewarded ad race fixtures OK（${n} 項）`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
