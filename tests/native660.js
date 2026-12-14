// Native bridge contract test in Chromium. No store account, network ads or charges.
const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const assert = require('node:assert/strict');
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await page.addInitScript(() => {
      // 商店替身：擁有的永久商品存在 sessionStorage（重新整理後仍在，等同商店帳號），每次回應都帶最新的權益。
      const SKU = id => 'tw.nightmarket.chef.'+id;
      const owned = () => JSON.parse(sessionStorage.getItem('owned') || '{}');
      const fixture = window.fixture = {verification:'VERIFIED', patch:{}, consent:false, amount:0, prepares:0, sales:0, redeems:[], listeners:0};
      const info = () => ({requestDate:new Date().toISOString(), entitlements:{verification:fixture.verification,
        active:Object.fromEntries(Object.keys(owned()).map(id => [id,{isActive:true, productIdentifier:SKU(id), ...fixture.patch[id]}]))}});
      window.NMStoreConfig = {android:{publicKey:'fixture',enableAds:true}};
      window.Capacitor = {isNativePlatform:()=>true, getPlatform:()=> 'android', Plugins:{
        Preferences:{
          get:async () => ({value:sessionStorage.getItem('prefs')}),
          set:async ({value}) => sessionStorage.setItem('prefs',value)
        },
        Purchases:{
          configure:async options => { fixture.config = options; },
          getProducts:async ({productIdentifiers}) => ({products:productIdentifiers.map(identifier => ({identifier, priceString:'NT$'+(identifier.endsWith('starter') ? 90 : 30), currencyCode:'TWD'}))}),
          getCustomerInfo:async () => ({customerInfo:info()}),
          addCustomerInfoUpdateListener:async cb => { fixture.listeners++; fixture.listener = cb; },
          purchaseStoreProduct:async ({product:{identifier}}) => {
            fixture.sales++;
            const id = identifier.split('.').pop();
            if (!id.startsWith('coins')) sessionStorage.setItem('owned',JSON.stringify({...owned(),[id]:1}));
            return {customerInfo:info(), productIdentifier:identifier, transaction:{productIdentifier:identifier,transactionIdentifier:'tx-'+identifier}};
          },
          restorePurchases:async () => ({customerInfo:info()}),
          getAppUserID:async () => ({appUserID:'fixture'})
        },
        AdMob:{
          requestConsentInfo:async () => ({canRequestAds:fixture.consent}),
          initialize:async () => {},
          prepareRewardVideoAd:async opts => { fixture.prepares++; fixture.opts=opts; },
          showRewardVideoAd:async () => ({type:'reward',amount:fixture.amount})
        }
      }};
    });
    await gotoReady(page,process.env.URL);
    await page.evaluate(async () => {
      const check = (ok,msg) => { if (!ok) throw Error(msg); };
      const refused = promise => promise.then(() => false, () => true);
      check(Monet.isNative && !NMStorage.blocked,'native boot');
      check((await NMGame.storeSync).state === 'verified' && fixture.listeners === 1 && !NMGame.S.iap.starter,'boot sync: verified, nothing owned yet');
      check(fixture.config.apiKey === 'fixture' && Monet.catalogState() === 'ready' && Monet.enabled('starter') && Monet.price('starter').text === 'NT$90','store catalog with localized price');
      check(!Monet.enabled('coins_s') && Monet.price('coins_s') === null,'coin packs closed by default');
      check(!NMMetrics.read(),'opt-in default');
      NMMetrics.enable(true);
      check(!await Monet.showRewarded() && fixture.prepares === 0,'consent');
      fixture.consent = true;
      check(!await Monet.showRewarded(),'no reward after cancellation');
      fixture.amount = 1;
      check(await Monet.showRewarded() && fixture.opts.isTesting,'reward item');
      check(await refused(Monet.purchase('coins_s')) && !fixture.sales,'stop before billing');
      // 直接呼叫商店介面：只檢查回應的驗證，不經過遊戲的發放流程
      for (const status of ['FAILED','NOT_REQUESTED','UNKNOWN',undefined]) {
        fixture.verification=status;
        check(await refused(Monet.purchase('starter')) && await refused(Monet.restore()),'unverified ownership '+status);
        check((await Monet.syncEntitlements()).state === 'unverified','unverified sync reports no entitlement content '+status);
      }
      check(!NMGame.S.iap.starter && !NMGame.S.transactions.length,'unverified responses grant nothing');
      for (const status of ['VERIFIED','VERIFIED_ON_DEVICE']) {
        fixture.verification=status;
        const bought = await Monet.purchase('starter');
        check(bought.transaction && bought.src === 'store' && bought.at > 0,'verified purchase '+status);
        const snap = await Monet.restore();
        check(snap.state === 'verified' && snap.active.join() === 'starter','verified restore '+status);
      }
      fixture.patch.starter={isActive:false};
      check(await refused(Monet.purchase('starter')) && !(await Monet.restore()).active.length,'inactive entitlement');
      fixture.patch.starter={productIdentifier:'wrong'};
      check(await refused(Monet.purchase('starter')) && !(await Monet.restore()).active.length,'wrong SKU');
      fixture.patch={};
      sessionStorage.removeItem('owned');   // 以上只測商店介面，遊戲尚未發放任何東西；清掉替身的擁有紀錄，接著走正式的購買畫面
      // 舊式「回傳 true 的函式」不再能開放金幣包：必須是第 1 版核銷契約，且回覆的品項與交易要和請求一致。
      const sales = fixture.sales;
      NMStoreConfig.android.redeem = async () => true;
      check(!Monet.canRedeem() && await refused(Monet.purchase('coins_s')) && fixture.sales === sales,'bare redeem function must not open coin packs');
      NMStoreConfig.android.coinPacks = true;
      check(!Monet.canRedeem() && await refused(Monet.purchase('coins_s')) && fixture.sales === sales,'coinPacks flag alone must not open coin packs');
      NMStoreConfig.android.redeem = {version:1, redeem:async req => { fixture.redeems.push(req); return {status:'granted', sku:req.sku, transaction:req.transaction}; }};
      check(Monet.canRedeem(),'redeem contract v1');
      await Monet.loadCatalog();
      check(Monet.price('coins_s').text === 'NT$30' && Monet.price('coins_s').currency === 'TWD' && Monet.enabled('coins_s'),'coin pack price after contract is present');
      NMGame.renderShop('iap');
      check(document.querySelector('[data-iap=starter]').textContent.includes('NT$90') && !/模擬/.test(document.querySelector('[data-iap=starter]').textContent),'button shows the store price, not the built-in sample price');
    });
    const buy = async id => {
      const before = await page.evaluate(() => fixture.sales);
      await page.evaluate(id => document.querySelector('[data-iap='+id+']').click(),id);
      await page.waitForFunction(n => fixture.sales === n+1,before);
    };
    await buy('starter');
    await buy('coins_s');
    await buy('coins_s');
    await page.waitForFunction(() => fixture.redeems.length === 2 && !document.querySelector('[data-iap][disabled]'), null, {timeout:10000}).catch(() => {});
    // 兩次購買回報同一筆交易識別碼（重複回呼）：核銷服務被問兩次，金幣只入帳一次。
    assert.deepEqual(await page.evaluate(() => [fixture.redeems.length, new Set(fixture.redeems.map(r => r.transaction)).size, fixture.redeems.every(r => r.appUserID === 'fixture' && /^[0-9a-f-]{36}$/.test(r.installId) && r.sku === 'tw.nightmarket.chef.coins_s'), localStorage.getItem('nmchef_tx_journal')]),[2,1,true,'[]']);
    assert.deepEqual(await page.evaluate(async () => {
      await NMStorage.flush();
      return [NMGame.S.coins, NMGame.S.transactions.length, NMMetrics.read().counts.purchaseDone, NMGame.decodeSave(NMGame.exportSave()).save.transactions.length];
    }),[5500,2,2,0]);
    await page.evaluate(() => { NMMetrics.enable(false); localStorage.clear(); });
    await page.reload();
    await page.waitForFunction(() => !!window.NMGame);
    assert.deepEqual(await page.evaluate(() => [NMGame.S.coins,NMGame.S.iap.starter,NMMetrics.read()]),[5500,true,null]);
    // 寫入同一版號的快照，重開頁面走正式的 prepare → restore → load。
    const restart=async (primary,backup,rev=100) => {
      await page.evaluate(async ({primary,backup,rev})=>{
        await NMStorage.flush();
        const k='nmchef_save_v3';
        const data=JSON.stringify({...NMGame.S,coins:5500});
        sessionStorage.setItem('prefs',JSON.stringify({rev:100,data:[data,null,null,null,null]}));
        localStorage.setItem(k+'_rev',String(rev));
        for (const [suffix,value] of [['',primary],['_bak',backup]]){
          if(value===null) localStorage.removeItem(k+suffix);
          else localStorage.setItem(k+suffix,typeof value==='string'?value:JSON.stringify({...NMGame.S,...value}));
        }
      },{primary,backup,rev});
      await page.reload();
      await page.waitForFunction(()=>!!window.NMGame);
      return page.evaluate(()=>NMGame.S.coins);
    };
    assert.equal(await restart('bad',null),5500,'equal revision, no usable local save');
    assert.equal(await restart('bad','bad backup',101),5500,'only native is usable');
    assert.deepEqual(await page.evaluate(()=>['','_bak'].map(k=>localStorage.getItem('nmchef_save_v3_corrupt'+k))),['bad','bad backup']);
    assert.equal(await restart({coins:6100},null),6100,'equal revision, valid primary wins');
    assert.equal(await restart('bad',{coins:6300},101),6300,'newer backup wins');
    await restart({sv:999,coins:8200},null);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nmchef_save_v3')).sv),999,'preserve future saves');
    assert.equal(await restart({coins:5500},null),5500);
    await page.evaluate(async () => {
      await NMStorage.flush();
      sessionStorage.setItem('prefs',JSON.stringify({rev:Date.now()+50000,data:['bad',null,null,null,null]}));
    });
    await page.reload();
    await page.waitForFunction(() => !!window.NMGame);
    assert.deepEqual(await page.evaluate(() => [NMGame.S.coins,NMStorage.blocked]),[5500,true]);
    assert.deepEqual(errs,[]);
    console.log('native bridge fixtures OK');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
