// v6.1 廣告上限＋湊店／加油金：沒有插頁；每日 5 支、好禮 2 次；下一間店快存到可看廣告湊一筆
const { chromium } = require('playwright-core');
(async () => {
  const URL = process.env.URL || 'http://localhost:8765/index.html';
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => { window.Monet.showRewarded = () => Promise.resolve(true); });
  const fail = [];
  const A = await p.evaluate(() => ({
    daily: NM.ADS.dailyCap, shop: NM.ADS.shopCap, money: NM.ADS.envelope.moneyViews,
    min: NM.ADS.envelope.min, max: NM.ADS.envelope.max, rec: NM.ADS.recover, gap: NM.ADS.gap,
    interstitial: typeof NM.ADS.interstitial,
  }));
  if (A.daily !== 5 || A.shop !== 2 || A.money !== 2) fail.push('caps ' + JSON.stringify(A));
  if (A.interstitial !== 'undefined') fail.push('must not have interstitial key');
  if (!(A.min >= 0.18 && A.max <= 0.4)) fail.push('envelope pct too spiky ' + A.min + '/' + A.max);

  await p.evaluate(() => {
    const S = NMGame.S;
    S.day = 8; S.xp = 200; S.coins = 3800; S.loc = 0; S.locs = [0];
    S.login.last = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
    NMGame.save(); NMGame.renderHome();
  });
  await p.waitForTimeout(200);
  const gap = await p.evaluate(() => {
    const off = NMGame.gapOffer();
    const btn = document.querySelector('[data-adgap]');
    return { off, has: !!btn, txt: btn ? btn.innerText.replace(/\s+/g, ' ') : '', left: NMGame.adsLeft() };
  });
  if (!gap.off || !gap.has) fail.push('gap offer missing at 3800/6000 ' + JSON.stringify(gap));
  const c0 = await p.evaluate(() => NMGame.S.coins);
  await p.click('[data-adgap]');
  await p.waitForTimeout(250);
  const afterGap = await p.evaluate(() => ({ coins: NMGame.S.coins, gap: NMGame.S.daily.ads.gap, left: NMGame.adsLeft(), btn: !!document.querySelector('[data-adgap]') }));
  if (afterGap.coins <= c0) fail.push('gap did not add coins ' + JSON.stringify(afterGap));
  if (afterGap.left !== 4) fail.push('gap should consume 1 of dailyCap, left=' + afterGap.left);
  if (afterGap.btn) fail.push('gap button should hide after use');

  await p.click('[data-act="shop"]');
  await p.waitForTimeout(250);
  await p.click('[data-tab="iap"]');
  await p.waitForTimeout(200);
  const shop0 = await p.evaluate(() => NMGame.shopAdsLeft());
  if (shop0 !== 2) fail.push('shopAdsLeft start ' + shop0);
  await p.evaluate(() => {
    document.querySelector('[data-adr="mastx2"]').click();
  });
  await p.waitForTimeout(200);
  await p.evaluate(() => { const b = document.querySelector('[data-adr="affinity"]'); if (b) b.click(); });
  await p.waitForTimeout(200);
  const shop2 = await p.evaluate(() => ({
    left: NMGame.shopAdsLeft(), used: NMGame.adsUsed(),
    disabled: [...document.querySelectorAll('[data-adr]')].filter((b) => b.disabled).length,
  }));
  if (shop2.left !== 0) fail.push('shop cap not hit ' + JSON.stringify(shop2));
  if (shop2.disabled < 5) fail.push('shop buttons should disable after cap ' + shop2.disabled);

  console.log(JSON.stringify({ A, gap, afterGap, shop2, pageErrors: errs, fail }));
  await b.close();
  process.exit(fail.length || errs.length ? 1 : 0);
})();
