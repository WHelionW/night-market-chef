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
      fixture.customerInfo.entitlements.verification = 'FAILED';
      check(await refused(Monet.purchase('starter')) && await refused(Monet.restore()),'unverified ownership');
      fixture.customerInfo.entitlements.verification = 'VERIFIED';
      check((await Monet.restore()).join() === 'starter','restore verified only');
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
