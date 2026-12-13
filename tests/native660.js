// Native bridge contract test in Chromium. No store account, network ads or charges.
const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const assert = require('node:assert/strict');
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await page.addInitScript(() => {
      const sku = 'tw.nightmarket.chef.starter';
      const customerInfo = {entitlements:{verification:'VERIFIED', active:{starter:{isActive:true,productIdentifier:sku}}}};
      const fixture = window.fixture = {customerInfo, consent:false, amount:0, prepares:0, sales:0, redeemed:false};
      window.NMStoreConfig = {android:{publicKey:'fixture',enableAds:true}};
      window.Capacitor = {isNativePlatform:()=>true, getPlatform:()=> 'android', Plugins:{
        Preferences:{
          get:async () => ({value:sessionStorage.getItem('prefs')}),
          set:async ({value}) => sessionStorage.setItem('prefs',value)
        },
        Purchases:{
          configure:async options => { fixture.config = options; },
          getProducts:async ({productIdentifiers:[identifier]}) => ({products:[{identifier}]}),
          purchaseStoreProduct:async ({product:{identifier}}) => {
            fixture.sales++;
            return {customerInfo, productIdentifier:identifier, transaction:{productIdentifier:identifier,transactionIdentifier:'tx-'+identifier}};
          },
          restorePurchases:async () => ({customerInfo}),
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
      check(!NMMetrics.read(),'opt-in default');
      NMMetrics.enable(true);
      check(!await Monet.showRewarded() && fixture.prepares === 0,'consent');
      fixture.consent = true;
      check(!await Monet.showRewarded(),'no reward after cancellation');
      fixture.amount = 1;
      check(await Monet.showRewarded() && fixture.opts.isTesting,'reward item');
      check(await refused(Monet.purchase('coins_s')) && !fixture.sales,'stop before billing');
      const ent=fixture.customerInfo.entitlements;
      for (const status of ['FAILED','NOT_REQUESTED','UNKNOWN',undefined]) {
        ent.verification=status;
        check(await refused(Monet.purchase('starter')) && await refused(Monet.restore()),'unverified ownership '+status);
      }
      for (const status of ['VERIFIED','VERIFIED_ON_DEVICE']) {
        ent.verification=status;
        check((await Monet.purchase('starter')).transaction,'verified purchase '+status);
        check((await Monet.restore()).join() === 'starter','verified restore '+status);
      }
      const item=ent.active.starter, sku=item.productIdentifier;
      item.isActive=false;
      check(await refused(Monet.purchase('starter')) && !(await Monet.restore()).length,'inactive entitlement');
      item.isActive=true;
      item.productIdentifier='wrong';
      check(await refused(Monet.purchase('starter')) && !(await Monet.restore()).length,'wrong SKU');
      item.productIdentifier=sku;
      NMStoreConfig.android.redeem = async () => true;
      NMGame.renderShop('iap');
    });
    const buy = async id => {
      const before = await page.evaluate(() => fixture.sales);
      await page.evaluate(id => document.querySelector('[data-iap='+id+']').click(),id);
      await page.waitForFunction(n => fixture.sales === n+1,before);
    };
    await buy('starter');
    await buy('coins_s');
    await buy('coins_s');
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
