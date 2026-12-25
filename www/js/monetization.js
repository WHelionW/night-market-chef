/* 台式熱炒王。原生端使用 Capacitor，網頁保留測試對話框。 */
(function () {
  const Cap = window.Capacitor;
  const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  // 只有「網頁＋測試環境」能用模擬購買。正式網頁版與所有原生 App 一律不走模擬交易。
  const channel = window.NM_CHANNEL === 'test' ? 'test' : 'production';
  const mockOK = !isNative && channel === 'test';
  const TEST_LABEL = '測試用途，非正式交易';
  // 原生 App 不承認來源為 mock 的權益紀錄（紀錄保留不刪，只是不生效）。須在讀檔前設定。
  if (isNative && window.NM && NM.ent) NM.ent.policy.mock = false;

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
  // 測試環境用自己的鍵，不讀也不寫舊版／正式版的 'nmchef_iap_receipts'（同網域的 /beta/ 曾寫入該鍵，保留不刪）。
  const RECEIPT_KEY = 'nmchef_iap_receipts_test';
  function loadReceipts() {
    if (!mockOK) return [];
    try { const ids = JSON.parse(localStorage.getItem(RECEIPT_KEY)); return Array.isArray(ids) ? ids : []; } catch (e) { return []; }
  }
  function addReceipt(id) {
    const p = NM.PRODUCTS && NM.PRODUCTS[id];
    if (!mockOK || !p || !p.once) return;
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
  let snapshot, rawSnapshot = null;
  const prefs = isNative && plugins.Preferences;
  const key = 'nmchef_save_v3';
  const snapshotKeys = [key, key+'_bak',key+'_preimport',key+'_corrupt',key+'_corrupt_bak'];
  const stamp = key+'_rev';
  // 寫入狀態：want＝最新待寫的快照，savedRev＝已確認寫入的版次。失敗後保留 want，依退避時間重試。
  let queue = Promise.resolve(), want = null, savedRev = 0, fails = 0, lastError = '', retryTimer = 0, why = '';
  const notify = () => window.dispatchEvent(new Event('nm-storage-error'));
  function pump() {
    queue = queue.then(async () => {
      const job = want;
      if (!job || job.rev <= savedRev || storage.blocked) return;
      try {
        await prefs.set({key, value:job.value});
        savedRev = job.rev; fails = 0; lastError = '';
      } catch (e) {
        fails++; lastError = String(e?.message || e || 'write failed');
        if (fails === 1) notify();
        clearTimeout(retryTimer);
        retryTimer = setTimeout(pump, Math.min(60000, 2000 * 2 ** Math.min(fails - 1, 5)));
      }
    });
    return queue;
  }
  const storage = window.NMStorage = {
    blocked:false,
    async prepare() {
      if (!isNative) return;
      try {
        if (!prefs) { why = 'unavailable'; throw Error('Preferences unavailable'); }
        why = 'unreadable';
        const raw = (await prefs.get({key})).value;
        if (!raw) { why = ''; return; }
        rawSnapshot = raw; why = 'invalid';
        const bundle = JSON.parse(raw);
        if (!Number.isSafeInteger(bundle.rev) || !Array.isArray(bundle.data) || bundle.data.length !== snapshotKeys.length ||
            !bundle.data.every(v => v === null || typeof v === 'string')) throw Error('Invalid snapshot');
        snapshot = bundle; savedRev = bundle.rev; why = '';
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
          why = fromFuture(saved) || fromFuture(previous) ? 'future' : 'invalid';
          throw Error('Invalid native save');
        }
        // 先保留損毀原文。救援失敗時停止寫入，避免覆蓋唯一有效的原生進度。
        why = 'preserve';
        if (!primaryOK && !stash(key+'_corrupt',primary)) throw Error('Cannot preserve local save');
        if (!localOK && !stash(key+'_corrupt_bak',backup)) throw Error('Cannot preserve local backup');
        snapshotKeys.forEach((k,i) => {
          if (i >= 2 && localStorage.getItem(k) !== null) return;
          if (bundle.data[i] == null) localStorage.removeItem(k);
          else localStorage.setItem(k,bundle.data[i]);
        });
        localStorage.setItem(stamp, String(bundle.rev));
        why = '';
      } catch { storage.blocked = true; }
    },
    sync() {
      if (!prefs || storage.blocked) return;
      try {
        const rev = Math.max(Date.now(), Number(localStorage.getItem(stamp) || 0) + 1, savedRev + 1);
        const value = JSON.stringify({rev,data:snapshotKeys.map(k => localStorage.getItem(k))});
        localStorage.setItem(stamp, String(rev));
        want = {rev,value};
        pump();
      } catch (e) { fails++; lastError = String(e?.message || e); notify(); }
    },
    // 目前狀態。native：n/a（網頁）、ok、pending（排隊或重試中）、failed（最近一次寫入失敗）、blocked（暫停寫入）
    state() {
      const native = !isNative ? 'n/a' : storage.blocked ? 'blocked' : !want || want.rev <= savedRev ? 'ok' : fails ? 'failed' : 'pending';
      return {native, fails, error:lastError, reason:storage.blocked ? why || 'invalid' : ''};
    },
    // 等目前排隊的寫入結束並回報結果。verify 會讀回原生快照比對版次，用於付款後確認。
    async flush(verify) {
      if (isNative && prefs && !storage.blocked && want && want.rev > savedRev) { clearTimeout(retryTimer); await pump(); }
      else await queue;
      const st = storage.state();
      if (verify && st.native === 'ok' && want) {
        try {
          if (JSON.parse((await prefs.get({key})).value).rev !== savedRev) throw Error('stale');
        } catch {
          savedRev = 0; fails++; lastError = 'verify failed';
          clearTimeout(retryTimer); retryTimer = setTimeout(pump, 2000);
          return {...storage.state(), ok:false};
        }
      }
      return {...st, ok:st.native === 'ok' || st.native === 'n/a'};
    },
    // 寫入被暫停時讀出原生快照原文，供玩家匯出或交給客服。
    rescueText: () => rawSnapshot,
    // 玩家確認後解除暫停：先把原生快照原文另存到救援鍵並讀回確認，成功才允許之後覆寫。
    async release() {
      if (!storage.blocked) return true;
      if (why === 'future') return false;
      // 網頁版或沒有原生備援可用時，只剩本機儲存，沒有原文需要保留
      if (!isNative || !prefs) { storage.blocked = false; why = ''; return true; }
      try {
        if (rawSnapshot != null) {
          const k = key+'_rescue';
          const old = (await prefs.get({key:k})).value;
          if (old && old !== rawSnapshot) await prefs.set({key:k+'_prev', value:old});
          await prefs.set({key:k, value:rawSnapshot});
          if ((await prefs.get({key:k})).value !== rawSnapshot) throw Error('rescue copy mismatch');
        }
        storage.blocked = false; why = ''; fails = 0;
        return true;
      } catch { return false; }
    }
  };
  // 只可放 RevenueCat 公開 SDK key。正式服務在完成商店、身份與授權設定前保持關閉。
  const platform = isNative ? Cap.getPlatform() : 'web';
  const config = window.NMStoreConfig?.[platform] || {};
  let purchasesReady, adsReady, listening = false;
  const onceIds = () => Object.keys(PRODUCT_IDS).filter(id => NM.PRODUCTS[id]?.once);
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
  const when = info => { const t = Date.parse(info?.requestDate); return Number.isSafeInteger(t) && t > 0 ? t : 0; };
  // 商店回應 → 權益快照。未通過驗證的回應不帶任何權益內容，呼叫端只能沿用本機紀錄。
  const snapshotOf = info => (trusted(info) ? {state:'verified', at:when(info), active:onceIds().filter(id => verified(info,id))} : {state:'unverified'});
  // 商店商品資料（本地化價格、幣別）。只在原生端取得，失敗時該商品不可購買。
  const catalog = {};
  let catalogState = isNative ? 'idle' : 'web', catalogBusy = null;
  function loadCatalog() {
    if (!isNative) return Promise.resolve(catalogState);
    catalogBusy ||= (async () => {
      catalogState = 'loading';
      try {
        const ids = Object.keys(PRODUCT_IDS).filter(id => NM.PRODUCTS[id] && (NM.PRODUCTS[id].once || Monet.canRedeem()));
        const {products} = await (await purchases()).getProducts({productIdentifiers:ids.map(id => PRODUCT_IDS[id]), type:'NON_SUBSCRIPTION'});
        for (const id of ids) {
          const p = (products || []).find(x => x.identifier === PRODUCT_IDS[id]);
          if (p && typeof p.priceString === 'string' && p.priceString) catalog[id] = p; else delete catalog[id];
        }
        catalogState = 'ready';
      } catch { for (const id of Object.keys(catalog)) delete catalog[id]; catalogState = 'error'; }   // 取不到商品資料：不沿用舊價格，全部停用
      catalogBusy = null;
      return catalogState;
    })();
    return catalogBusy;
  }
  const paidError = msg => Object.assign(Error(msg), {paid:true});
  // 消耗品核銷契約第 1 版，見 NATIVE.md 與 tools/redeem/README.md。伺服器必須回傳相同的 sku 與交易識別碼。
  const redeemer = () => (config.coinPacks === true && config.redeem?.version === 1 && typeof config.redeem.redeem === 'function' ? config.redeem : null);
  const journalKey = 'nmchef_tx_journal', installKey = 'nmchef_install_id';
  const journal = {
    read() { try { const j = JSON.parse(localStorage.getItem(journalKey)); return Array.isArray(j) ? j.filter(x => x && typeof x.tx === 'string' && typeof x.id === 'string') : []; } catch { return []; } },
    write(list) { localStorage.setItem(journalKey, JSON.stringify(list.slice(-50))); },
    add(entry) { const list = journal.read().filter(x => x.tx !== entry.tx); list.push(entry); journal.write(list); },
    drop(tx) { try { journal.write(journal.read().filter(x => x.tx !== tx)); } catch {} }
  };
  function installId() {
    let id = localStorage.getItem(installKey);
    if (!/^[0-9a-f-]{36}$/.test(id || '')) { id = crypto.randomUUID(); localStorage.setItem(installKey, id); }
    return id;
  }
  async function redeemOnce(entry) {
    const api = redeemer();
    if (!api) throw paidError('金幣包暫未開放');
    const res = await api.redeem({appUserID:entry.user, installId:installId(), sku:entry.sku, transaction:entry.tx});
    if (res?.status !== 'granted' || res.sku !== entry.sku || res.transaction !== entry.tx) throw paidError('未完成核銷');
    return {transaction:entry.tx, consumable:true, ack:() => journal.drop(entry.tx)};
  }
  async function nativePurchase(id) {
    const sku = PRODUCT_IDS[id], item = NM.PRODUCTS[id];
    if (!sku || !item) return false;
    // 金幣包不能只靠本機紀錄防止跨裝置重領。正式核銷服務未接通時，在扣款前停用。
    if (!item.once && !Monet.canRedeem()) throw Error('金幣包暫未開放');
    const rc = await purchases();
    if (!catalog[id]) await loadCatalog();
    const product = catalog[id];
    if (!product || product.identifier !== sku) throw Error('商店找不到商品');
    let user = '';
    if (!item.once) {
      user = (await rc.getAppUserID()).appUserID;
      if (typeof user !== 'string' || !user) throw Error('無法確認玩家身分');
      installId();
    }
    const result = await rc.purchaseStoreProduct({product});
    const tx = result?.transaction;
    if (result?.productIdentifier !== sku || !tx?.transactionIdentifier || tx.productIdentifier !== sku) throw paidError('交易品項不符');
    if (item.once) {
      if (!verified(result.customerInfo,id)) throw paidError('權益未驗證');
      return {transaction:tx.transactionIdentifier, at:when(result.customerInfo), src:'store'};
    }
    // 先把已付款的交易寫進本機日誌再核銷。之後任何一步中斷，下次啟動都會用同一筆交易重試。
    const entry = {id, sku, tx:tx.transactionIdentifier, user};
    try { journal.add(entry); } catch { throw paidError('無法記錄交易'); }
    return redeemOnce(entry);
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
  let entHandler = null, lastSync = 0, syncBusy = null;
  const emit = snap => { try { entHandler && entHandler(snap); } catch (e) { console.error(e); } return snap; };
  const storeReady = () => isNative && !!(plugins.Purchases && config.publicKey);
  const Monet = (window.Monet = {
    isNative, PRODUCT_IDS, channel, mockPurchases: mockOK, TEST_LABEL,
    /** 啟動：掛上權益監聽、讀商品價格、同步一次權益、補完上次中斷的金幣包核銷。onEntitlements(快照)、onConsumable({id, transaction, ack})。 */
    init(handlers = {}) {
      entHandler = handlers.onEntitlements || null;
      if (!storeReady()) return Promise.resolve(emit({state:isNative ? 'unconfigured' : mockOK ? 'web' : 'webprod'}));
      const resume = () => { if (!document.hidden && Date.now() - lastSync > 60000) Monet.syncEntitlements(); };
      document.addEventListener('visibilitychange', resume);
      document.addEventListener('resume', resume);
      window.addEventListener('online', resume);
      loadCatalog().then(() => window.dispatchEvent(new Event('nm-store-catalog')));
      const done = Monet.syncEntitlements();
      done.then(async () => {
        for (const entry of redeemer() ? journal.read() : []) {
          try { const r = await redeemOnce(entry); handlers.onConsumable && handlers.onConsumable({id:entry.id, ...r}); } catch {}
        }
      });
      return done;
    },
    /** 向商店取得最新權益並通知遊戲。離線或商店錯誤回報 offline，不變更任何權益。 */
    syncEntitlements() {
      if (!storeReady()) return Promise.resolve({state:isNative ? 'unconfigured' : mockOK ? 'web' : 'webprod'});
      syncBusy ||= (async () => {
        lastSync = Date.now();
        try {
          const rc = await purchases();
          if (!listening && rc.addCustomerInfoUpdateListener) {
            listening = true;
            Promise.resolve(rc.addCustomerInfoUpdateListener(info => emit(snapshotOf(info)))).catch(() => { listening = false; });
          }
          return emit(snapshotOf((await rc.getCustomerInfo()).customerInfo));
        } catch { return emit({state:'offline'}); }
        finally { syncBusy = null; }
      })();
      return syncBusy;
    },
    adsEnabled: !isNative || !!(config.enableAds && plugins.AdMob),
    canRedeem: () => !!redeemer(),
    /** 能否購買：網頁為測試模擬；原生端需商店已設定、且已取得該商品的商店價格。 */
    enabled: id => (!isNative ? mockOK : !!(storeReady() && (NM.PRODUCTS[id].once || Monet.canRedeem()) && catalog[id])),
    /** 商店回傳的本地化價格與幣別；尚未取得回傳 null。網頁測試版沒有真實價格。 */
    price: id => (catalog[id] ? {text:catalog[id].priceString, currency:catalog[id].currencyCode || ''} : null),
    catalogState: () => (storeReady() || !isNative ? catalogState : 'unconfigured'),
    loadCatalog,
    privacy: () => plugins.AdMob?.showPrivacyOptionsForm(),
    async showRewarded(placement) {
      if (isNative) return nativeReward();
      // 網頁版沒有接影片廣告。測試版標示「（測試模式）」；正式版網頁不該出現測試字樣，直接說明並倒數後領取（獎勵內容不變）。
      return mockDialog(
        mockOK ? `<h3>（測試模式）獎勵廣告</h3><p>正式版這裡會播放 15–30 秒影片廣告。</p><p>模擬倒數：<b class="cd">2</b> 秒</p>`
          : `<h3>領取獎勵</h3><p>網頁版不播放影片廣告，倒數結束就能領取。</p><p>倒數：<b class="cd">2</b> 秒</p>`,
        2000, '領取獎勵'
      );
    },

    /** 購買商品。取消回傳 false；成功回傳 true（網頁模擬）或 {transaction, …}（原生）。付款後才失敗的錯誤帶 paid:true。 */
    async purchase(id) {
      if (isNative) return nativePurchase(id);
      // 正式網頁版：交易入口本身關閉（不只是隱藏按鈕）。直接呼叫也在付款前拒絕，不寫收據、不發放。
      if (!mockOK) throw Object.assign(Error('網頁正式版不提供購買'), {paid:false});
      const p = NM.PRODUCTS[id];
      const ok = await mockDialog(
        `<p class="req"><b>${TEST_LABEL}</b></p><h3>（測試模式）購買</h3><p><b>${p.name}</b></p><p>模擬價格 ${p.price}</p><p class="dim">這是模擬畫面，不會真的扣款。</p>`,
        0, '確認購買'
      );
      if (ok) addReceipt(id);
      return ok;
    },

    /** 恢復購買（蘋果規定必備）。回傳權益快照；網頁模擬回傳 {state:'web', active:[已有收據的商品]}。 */
    async restore() {
      if (isNative) {
        const {customerInfo} = await (await purchases()).restorePurchases();
        if (!trusted(customerInfo)) throw Error('恢復權益未驗證');
        lastSync = Date.now();
        return snapshotOf(customerInfo);
      }
      if (!mockOK) return {state:'webprod', active:[]};
      return {state:'web', active:loadReceipts().filter((id) => typeof id === 'string' && NM.PRODUCTS[id] && NM.PRODUCTS[id].once)};
    },
  });
})();
