/* =====================================================================
 * 台式熱炒王 — 變現模組（STUB／佔位）
 * ---------------------------------------------------------------------
 * 重要設計原則：
 *   ★ 本遊戲「不使用」強制廣告（沒有插頁廣告 interstitial、沒有橫幅廣告）。
 *   ★ 廣告只有「玩家自己按下按鈕、自願觀看」的【獎勵廣告 Rewarded Ad】。
 *   ★ 付費（內購 IAP）= 金幣包、食譜包、加購爐灶、渦輪爐火、外觀主題、尊榮版。
 *
 * 目前在瀏覽器 / 測試時使用「模擬」視窗（不會真的播廣告、不會扣款）。
 * 打包成手機 App 後，把下面標示 【接這裡】 的地方換成真正的外掛即可。
 *
 * ---- 獎勵廣告：@capacitor-community/admob ----
 *   1) npm i @capacitor-community/admob@8 && npx cap sync   （外掛大版本要和 @capacitor/core 一致；本專案用 Capacitor 8 → 外掛用 8.x）
 *   2) Android：在 android/app/src/main/AndroidManifest.xml 的 <application> 內加
 *        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID"
 *                   android:value="ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy"/>
 *      iOS：在 ios/App/App/Info.plist 加 GADApplicationIdentifier 與 SKAdNetworkItems。
 *   3) 開發階段務必用【測試廣告 ID】（isTesting:true），不要點自己的真廣告，否則帳號會被停權！
 *   4) 在 showRewarded() 內改成：
 *        const { AdMob } = Capacitor.Plugins;          // 原生 App 內可直接取得
 *        await AdMob.initialize({ initializeForTesting: true });
 *        await AdMob.prepareRewardVideoAd({ adId: REWARDED_AD_UNIT_ID, isTesting: true });
 *        const item = await AdMob.showRewardVideoAd();  // 看完才會回傳 → 才發獎勵
 *        return !!item;
 *      iOS 14.5+ 另需先呼叫 AdMob.requestTrackingAuthorization()（ATT 隱私詢問），歐盟需 UMP 同意表單。
 *
 * ---- 內購 IAP：擇一 ----
 *   (A) RevenueCat：@revenuecat/purchases-capacitor（最省事，跨 iOS/Android，有免費額度）
 *   (B) cordova-plugin-purchase（免費開源，直接串 Apple / Google）
 *   商品 ID 必須與 App Store Connect / Google Play Console 後台建立的完全一致（見 PRODUCT_IDS）。
 *   - 一次性、不可重複購買（食譜包、尊榮版、主題…）= 「非消耗型 Non-consumable」
 *   - 金幣包 = 「消耗型 Consumable」
 *   - 蘋果規定：App 內必須有「恢復購買 Restore Purchases」按鈕（本遊戲在商店頁已提供）。
 * ===================================================================== */
(function () {
  const Cap = window.Capacitor;
  const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());

  // 【接這裡】正式上架前換成你自己的 AdMob 廣告單元 ID（下面是 Google 官方公開的測試 ID）
  const REWARDED_AD_UNIT_ID = {
    android: 'ca-app-pub-3940256099942544/5224354917',
    ios: 'ca-app-pub-3940256099942544/1712485313',
  };

  // 與商店後台一致的商品 ID（建議 App 的 appId 當前綴）
  const PRODUCT_IDS = {
    starter: 'tw.nightmarket.chef.starter',         // 非消耗型（限購一次）
    deluxe: 'tw.nightmarket.chef.deluxe',           // 非消耗型
    pack_fry: 'tw.nightmarket.chef.pack_fry',       // 非消耗型
    pack_harbor: 'tw.nightmarket.chef.pack_harbor', // 非消耗型
    coins_s: 'tw.nightmarket.chef.coins_s',         // 消耗型
    coins_m: 'tw.nightmarket.chef.coins_m',         // 消耗型
    coins_l: 'tw.nightmarket.chef.coins_l',         // 消耗型
    decor_neon: 'tw.nightmarket.chef.decor_neon',   // 非消耗型
    decor_retro: 'tw.nightmarket.chef.decor_retro', // 非消耗型
  };

  const mock = () => document.getElementById('mock');
  // 模擬 IAP 收據：跟遊戲存檔分開，清檔後仍可「恢復購買」（原生接上商店後會改讀雲端）
  const RECEIPT_KEY = 'nmchef_iap_receipts';
  function loadReceipts() {
    try { const ids = JSON.parse(localStorage.getItem(RECEIPT_KEY)); return Array.isArray(ids) ? ids : []; } catch (e) { return []; }
  }
  function addReceipt(id) {
    const p = NM.PRODUCTS && NM.PRODUCTS[id];
    if (!p || !p.once) return;
    const r = loadReceipts();
    if (!r.includes(id)) { r.push(id); try { localStorage.setItem(RECEIPT_KEY, JSON.stringify(r)); } catch (e) {} }
  }
  function mockDialog(html, ms, okText) {
    return new Promise((resolve) => {
      if (window.__NM_AUTOAPPROVE) return resolve(true);
      const el = mock();
      el.classList.remove('hidden');
      el.innerHTML = `<div class="mock-box"><div class="mclip"><div class="mbody">${html}</div></div>
        <div class="mock-btns"><button class="btn ghost" id="mk-no">取消</button><button class="btn" id="mk-ok" ${ms ? 'disabled' : ''}>${okText}</button></div></div>`;
      const ok = el.querySelector('#mk-ok');
      const close = (v) => { el.classList.add('hidden'); el.innerHTML = ''; resolve(v); };
      el.querySelector('#mk-no').onclick = () => close(false);
      ok.onclick = () => close(true);
      if (ms) {
        let left = Math.ceil(ms / 1000);
        const lab = el.querySelector('.cd');
        const iv = setInterval(() => {
          left--; if (lab) lab.textContent = left;
          if (left <= 0) { clearInterval(iv); ok.disabled = false; }
        }, 1000);
      }
    });
  }

  const Monet = (window.Monet = {
    isNative,
    PRODUCT_IDS,

    /** 啟動時呼叫一次。 */
    async init() {
      if (isNative) {
        // 【接這裡】AdMob 初始化 / IAP 初始化（RevenueCat: Purchases.configure({apiKey}) ）
        // const { AdMob } = Cap.Plugins; await AdMob.initialize({ initializeForTesting: true });
      }
    },

    /**
     * 獎勵廣告（玩家自願觀看）。看完回傳 true → 才發獎勵；中途關閉回傳 false。
     * placement：'double_earnings'（雙倍收入）| 'patience_refill'（耐心回滿）| 'bonus_coins'（免費金幣）| 'upgrade_discount'（升級 75 折）
     */
    async showRewarded(placement) {
      if (isNative) {
        // 【接這裡】把下面改成真的 AdMob（見檔頭說明）
        // const { AdMob } = Cap.Plugins;
        // await AdMob.prepareRewardVideoAd({ adId: REWARDED_AD_UNIT_ID[Cap.getPlatform()], isTesting: true });
        // return !!(await AdMob.showRewardVideoAd());
        console.warn('[Monet] 原生環境尚未接上 AdMob，暫以模擬方式發獎勵：', REWARDED_AD_UNIT_ID);
      }
      return mockDialog(
        `<h3>（測試模式）獎勵廣告</h3><p>正式版這裡會播放 15–30 秒影片廣告。</p><p>模擬倒數：<b class="cd">2</b> 秒</p>`,
        2000, '領取獎勵'
      );
    },

    /** 購買商品。成功回傳 true。id 為 NM.PRODUCTS 的 key。 */
    async purchase(id) {
      if (isNative) {
        // 【接這裡】RevenueCat 範例：
        //   const offerings = await Purchases.getOfferings();
        //   const pkg = offerings.current.availablePackages.find(p => p.product.identifier === PRODUCT_IDS[id]);
        //   const r = await Purchases.purchasePackage({ aPackage: pkg });
        //   return !!r.customerInfo.entitlements.active[id] || NM.PRODUCTS[id].consumable;
        console.warn('[Monet] 原生環境尚未接上 IAP，暫以模擬方式處理：', PRODUCT_IDS[id]);
      }
      const p = NM.PRODUCTS[id];
      const ok = await mockDialog(
        `<h3>（測試模式）購買</h3><p><b>${p.name}</b></p><p>${p.price}</p><p class="dim">這是模擬畫面，不會真的扣款。</p>`,
        0, '確認購買'
      );
      if (ok) addReceipt(id);
      return ok;
    },

    /** 恢復購買（蘋果規定必備）。回傳已擁有的「非消耗型」商品 key 陣列。 */
    async restore() {
      if (isNative) {
        // 【接這裡】RevenueCat：const { customerInfo } = await Purchases.restorePurchases(); → 對照 entitlement 回傳 key
        console.warn('[Monet] 原生環境尚未接上 IAP restore，暫以本機模擬收據還原');
      }
      return loadReceipts().filter((id) => typeof id === 'string' && NM.PRODUCTS[id] && NM.PRODUCTS[id].once);
    },
  });
})();
