/* 台式熱炒王。原生端使用 Capacitor，網頁保留測試對話框。 */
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

  // 原生 Preferences 是額外備援，先從較新的快照救回，依順序寫入，避免舊寫入晚到。
  const plugins = Cap?.Plugins || {};
  let snapshot;
  const prefs = isNative && plugins.Preferences;
  const key = 'nmchef_save_v3';
  const snapshotKeys = [key, key+'_bak',key+'_preimport',key+'_corrupt',key+'_corrupt_bak'];
  const stamp = key+'_rev';
  let pending = Promise.resolve();
  const storage = window.NMStorage = {
    blocked:false,
    async prepare() {
      if (!isNative) return;
      try {
        if (!prefs) throw Error('Preferences unavailable');
        const raw = (await prefs.get({key})).value;
        if (!raw) return;
        const bundle = JSON.parse(raw);
        if (!Number.isSafeInteger(bundle.rev) || !Array.isArray(bundle.data) || bundle.data.length !== snapshotKeys.length ||
            !bundle.data.every(v => v === null || typeof v === 'string')) throw Error('Invalid snapshot');
        snapshot = bundle;
      } catch { storage.blocked = true; }
    },
    restore(valid, fromFuture, stash) {
      if (!snapshot) return;
      const bundle = snapshot;
      snapshot = null;
      try {
        const primary = localStorage.getItem(key);
        const backup = localStorage.getItem(key+'_bak');
        const primaryOK = !!valid(primary);
        // 交由 load() 處理版本保護。舊程式不可用快照覆蓋未來版本。
        if (fromFuture(primary) || (!primaryOK && fromFuture(backup))) return;
        const localOK = primaryOK || !!valid(backup);
        if (localOK && !(bundle.rev > Number(localStorage.getItem(stamp)))) return;
        const [saved, previous] = bundle.data;
        if (fromFuture(saved) || (!valid(saved) && (fromFuture(previous) || !valid(previous)))) {
          throw Error('Invalid native save');
        }
        // 先保留損毀原文。救援失敗時停止寫入，避免覆蓋唯一有效的原生進度。
        if (!primaryOK && !stash(key+'_corrupt',primary)) throw Error('Cannot preserve local save');
        if (!localOK && !stash(key+'_corrupt_bak',backup)) throw Error('Cannot preserve local backup');
        snapshotKeys.forEach((k,i) => {
          if (i >= 2 && localStorage.getItem(k) !== null) return;
          if (bundle.data[i] == null) localStorage.removeItem(k);
          else localStorage.setItem(k,bundle.data[i]);
        });
        localStorage.setItem(stamp, String(bundle.rev));
      } catch { storage.blocked = true; }
    },
    sync() {
      if (!prefs || storage.blocked) return;
      try {
        const rev = Math.max(Date.now(), Number(localStorage.getItem(stamp) || 0) + 1);
        const value = JSON.stringify({rev,data:snapshotKeys.map(k => localStorage.getItem(k))});
        localStorage.setItem(stamp, String(rev));
        pending = pending.then(() => prefs.set({key,value})).catch(() => window.dispatchEvent(new Event('nm-storage-error')));
      } catch { window.dispatchEvent(new Event('nm-storage-error')); }
    },
    flush: () => pending
  };
  // 只可放 RevenueCat 公開 SDK key。正式服務在完成商店、身份與授權設定前保持關閉。
  const platform = isNative ? Cap.getPlatform() : 'web';
  const config = window.NMStoreConfig?.[platform] || {};
  let purchasesReady, adsReady;
  async function purchases() {
    if (!config.publicKey || !plugins.Purchases) throw Error('商店尚未設定');
    purchasesReady ||= plugins.Purchases.configure({
      apiKey:config.publicKey, entitlementVerificationMode:'INFORMATIONAL'
    }).catch(e => { purchasesReady = null; throw e; });
    await purchasesReady;
    return plugins.Purchases;
  }
  function trusted(info) {
    const status = info?.entitlements?.verification;
    return status === 'VERIFIED' || status === 'VERIFIED_ON_DEVICE';
  }
  function verified(info, id) {
    const ent = info?.entitlements;
    return trusted(info) && ent.active?.[id]?.isActive === true &&
      ent.active[id].productIdentifier === PRODUCT_IDS[id];
  }
  async function nativePurchase(id) {
    const sku = PRODUCT_IDS[id], item = NM.PRODUCTS[id];
    if (!sku || !item) return false;
    // 金幣包不能只靠本機紀錄防止跨裝置重領。正式核銷服務未接通時，在扣款前停用。
    if (!item.once && !Monet.canRedeem()) throw Error('金幣包暫未開放');
    const rc = await purchases();
    const {products} = await rc.getProducts({productIdentifiers:[sku], type:'NON_SUBSCRIPTION'});
    const product = products.find(p => p.identifier === sku);
    if (!product) throw Error('商店找不到商品');
    const result = await rc.purchaseStoreProduct({product});
    const tx = result.transaction;
    if (result.productIdentifier !== sku || !tx?.transactionIdentifier || tx.productIdentifier !== sku) throw Error('交易品項不符');
    if (item.once) {
      if (!verified(result.customerInfo,id)) throw Error('權益未驗證');
    } else {
      const {appUserID} = await rc.getAppUserID();
      if ((await config.redeem({appUserID,sku,transaction:tx.transactionIdentifier})) !== true) throw Error('未完成核銷');
    }
    return { transaction:tx.transactionIdentifier };
  }
  async function nativeReward() {
    const ads = plugins.AdMob;
    if (!ads || !config.enableAds) throw Error('廣告未開放');
    let consent = await ads.requestConsentInfo();
    if (consent.status === 'REQUIRED' && consent.isConsentFormAvailable) consent = await ads.showConsentForm();
    if (!consent.canRequestAds) return false;
    const test = !config.rewardedId;
    adsReady ||= ads.initialize({initializeForTesting:test}).catch(e => { adsReady = null; throw e; });
    await adsReady;
    await ads.prepareRewardVideoAd({adId:config.rewardedId || REWARDED_AD_UNIT_ID[platform], isTesting:test, npa:true});
    const reward = await ads.showRewardVideoAd();
    return !!reward?.type && Number.isFinite(reward.amount) && reward.amount > 0;
  }

  // 只在玩家同意後統計本機總量，不產生裝置 ID，不上傳遊戲資料。
  const metricsKey = 'nmchef_metrics_v1';
  const metrics = window.NMMetrics = {
    read() {
      try {
        const m = JSON.parse(localStorage.getItem(metricsKey));
        if (Number.isSafeInteger(m?.start) && m.active && typeof m.active === 'object' && m.counts && typeof m.counts === 'object') return m;
      } catch {}
      return null;
    },
    enable(on) {
      try {
        if (!on) localStorage.removeItem(metricsKey);
        else if (!metrics.read()) localStorage.setItem(metricsKey, JSON.stringify({start:Math.floor(Date.now()/86400000), counts:{}, active:{}}));
      } catch { return false; }
      return true;
    },
    count(name, amount=1) {
      const m = metrics.read();
      if (!m) return;
      const day = Math.floor(Date.now()/86400000) - m.start;
      if ([1,7,30].includes(day)) m.active[day] = true;
      m.counts[name] = (m.counts[name] || 0) + amount;
      try { localStorage.setItem(metricsKey,JSON.stringify(m)); } catch {}
    },
    report() {
      const m = metrics.read();
      if (!m) return '';
      const c=m.counts;
      const rate = (n,d) => d ? Math.round(100*(n || 0)/d)+'%' : '—';
      const retention = [1,7,30].map(d => 'D'+d+' '+(m.active[d] ? '有' : Math.floor(Date.now()/86400000)-m.start > d ? '無' : '待觀察'));
      return ['本機統計', ...retention, '廣告完成率 '+rate(c.adDone,c.adStart), '購買完成率 '+rate(c.purchaseDone,c.purchaseStart),
        '平均營業秒數 '+(c.days ? Math.round(c.seconds/c.days) : '—'), ...Object.entries(c).map(([k,v]) => k+' '+v)].join('\n');
    }
  };
  const Monet = (window.Monet = {
    isNative, PRODUCT_IDS,
    init() {},
    adsEnabled: !isNative || !!(config.enableAds && plugins.AdMob),
    canRedeem: () => typeof config.redeem === 'function',
    enabled: id => !isNative || !!(plugins.Purchases && config.publicKey && (NM.PRODUCTS[id].once || Monet.canRedeem())),
    privacy: () => plugins.AdMob?.showPrivacyOptionsForm(),
    async showRewarded(placement) {
      if (isNative) return nativeReward();
      return mockDialog(
        `<h3>（測試模式）獎勵廣告</h3><p>正式版這裡會播放 15–30 秒影片廣告。</p><p>模擬倒數：<b class="cd">2</b> 秒</p>`,
        2000, '領取獎勵'
      );
    },

    /** 購買商品。成功回傳 true。id 為 NM.PRODUCTS 的 key。 */
    async purchase(id) {
      if (isNative) return nativePurchase(id);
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
        const {customerInfo} = await (await purchases()).restorePurchases();
        if (!trusted(customerInfo)) throw Error('恢復權益未驗證');
        return Object.keys(PRODUCT_IDS).filter(id => NM.PRODUCTS[id]?.once && verified(customerInfo,id));
      }
      return loadReceipts().filter((id) => typeof id === 'string' && NM.PRODUCTS[id] && NM.PRODUCTS[id].once);
    },
  });
})();
