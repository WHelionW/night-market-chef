// 尊榮版（模擬 IAP）：購買、特權生效、重整後仍在、清檔後可恢復購買；恢復不可重發新手禮包金幣
// 用法：PROFILE=iphone-844 URL=http://localhost:8765/index.html node tests/premium_iap.js
const { launchProfile, profileFromEnv, gotoReady, shotDir, screenshotFail } = require('./lib/pw');

const URL = process.env.URL || 'http://localhost:8765/index.html';
const KEY = 'nmchef_save_v3';
const RECEIPT = 'nmchef_iap_receipts';
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const prof = profileFromEnv();
  const out = shotDir('handoff2');
  const { browser, page, errs } = await launchProfile(prof);
  const fails = [];
  const report = { profile: prof.name };

  try {
    await gotoReady(page, URL);
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });

    const baseline = await page.evaluate(() => {
      const S = NMGame.S;
      return { coins: S.coins, deluxe: !!S.iap.deluxe, nWoks: NMGame.dayConfig().nWoks, priceMul: NMGame.dayConfig().priceMul, adr: null };
    });
    report.baseline = baseline;
    assert(!baseline.deluxe, 'new save should not be deluxe');

    await page.click('[data-act="shop"]'); await page.waitForTimeout(300);
    await page.evaluate(() => { const t = document.querySelector('[data-tab="iap"]'); t && t.click(); });
    await page.waitForTimeout(300);

    const beforeBuy = await page.evaluate(() => ({
      deluxeBtn: !!document.querySelector('[data-iap="deluxe"]'),
      adrLabel: [...document.querySelectorAll('[data-adr]')].map((b) => b.textContent.trim()),
      autoPlate: (() => { const c = document.querySelector('[data-up="autoPlate"]'); return c ? (c.querySelector('[data-buyad]') || {}).textContent : null; })(),
    }));
    report.beforeBuy = beforeBuy;
    assert(beforeBuy.deluxeBtn, 'missing 尊榮版 buy button');
    assert(beforeBuy.adrLabel.every((t) => /看廣告/.test(t)), 'non-premium ad buttons should say 看廣告: ' + beforeBuy.adrLabel.join('|'));

    // purchase deluxe via mocked IAP (__NM_AUTOAPPROVE)
    await page.click('[data-iap="deluxe"]'); await page.waitForTimeout(400);
    const owned = await page.evaluate(() => ({
      deluxe: !!NMGame.S.iap.deluxe,
      done: /已擁有/.test((document.querySelector('.card.hot') || {}).innerText || ''),
      buyGone: !document.querySelector('[data-iap="deluxe"]'),
      adrLabel: [...document.querySelectorAll('[data-adr]')].map((b) => b.textContent.trim()),
      receipts: JSON.parse(localStorage.getItem('nmchef_iap_receipts') || '[]'),
      nWoks: NMGame.dayConfig().nWoks,
      priceMul: NMGame.dayConfig().priceMul,
    }));
    report.owned = owned;
    assert(owned.deluxe, 'purchase did not set S.iap.deluxe');
    assert(owned.buyGone && owned.done, 'shop did not show 已擁有');
    assert(owned.receipts.includes('deluxe'), 'mock receipt not stored');
    assert(owned.nWoks === baseline.nWoks + 1, 'deluxe extra wok missing: ' + owned.nWoks + ' vs ' + baseline.nWoks);
    assert(Math.abs(owned.priceMul - baseline.priceMul * 1.1) < 1e-6, 'deluxe +10% priceMul missing: ' + owned.priceMul + ' vs ' + baseline.priceMul);

    // 廣告好禮：尊榮版直接「領取」、不開 mock 廣告窗
    const ad = await page.evaluate(async () => {
      const mockWas = document.getElementById('mock').classList.contains('hidden');
      const b = document.querySelector('[data-adr="mastx2"]');
      if (!b) return { err: 'no mastx2' };
      b.click();
      await new Promise((r) => setTimeout(r, 200));
      const mockNow = document.getElementById('mock').classList.contains('hidden');
      return { mockWas, mockNow, mastX2: !!NMGame.S.mastX2, toast: (document.getElementById('toast') || {}).textContent };
    });
    report.adSkip = ad;
    assert(ad.mastX2, 'premium ad reward not applied');
    assert(ad.mockNow, 'premium still opened mock ad dialog');

    // 簽到 ×2
    const ck = await page.evaluate(() => {
      const b = document.querySelector('[data-act="checkin"]');
      const c0 = NMGame.S.coins;
      if (b) b.click();
      return { had: !!b, gain: NMGame.S.coins - c0, streak: NMGame.S.login.streak, label: b ? b.textContent : '' };
    });
    report.checkin = ck;
    assert(ck.had, 'checkin button missing');
    assert(ck.gain === 160, 'deluxe checkin should be 80×2=160, got ' + ck.gain);

    // 自動裝盤顯示「尊榮價」
    await page.evaluate(() => { NMGame.S.xp = 30000; NMGame.S.up.fryer = 1; NMGame.save(); NMGame.renderShop('kitchen'); });
    await page.waitForTimeout(200);
    const ap = await page.evaluate(() => {
      const c = document.querySelector('[data-up="autoPlate"]');
      const adb = c && c.querySelector('[data-buyad]');
      return adb ? adb.textContent.trim() : null;
    });
    report.autoPlate = ap;
    assert(ap && /尊榮價/.test(ap), 'autoPlate should say 尊榮價: ' + ap);

    await page.screenshot({ path: require('path').join(out, `premium_owned_${prof.name}.png`) });

    // persist after reload
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
    const afterReload = await page.evaluate(() => ({
      deluxe: !!NMGame.S.iap.deluxe, nWoks: NMGame.dayConfig().nWoks, coins: NMGame.S.coins, mastX2: !!NMGame.S.mastX2,
    }));
    report.afterReload = afterReload;
    assert(afterReload.deluxe, 'deluxe lost after reload');
    assert(afterReload.nWoks === owned.nWoks, 'wok count lost after reload');

    // wipe game save (keep receipts) → restore
    await page.evaluate(([k]) => { localStorage.removeItem(k); }, [KEY]);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
    const wiped = await page.evaluate(() => ({ deluxe: !!NMGame.S.iap.deluxe, coins: NMGame.S.coins, receipts: JSON.parse(localStorage.getItem('nmchef_iap_receipts') || '[]') }));
    report.wiped = wiped;
    assert(!wiped.deluxe, 'wipe did not clear deluxe');
    assert(wiped.receipts.includes('deluxe'), 'receipts should survive save wipe');

    await page.click('[data-act="shop"]'); await page.waitForTimeout(250);
    await page.evaluate(() => { const t = document.querySelector('[data-tab="iap"]'); t && t.click(); });
    await page.waitForTimeout(250);
    await page.click('[data-act="restore"]'); await page.waitForTimeout(400);
    const restored = await page.evaluate(() => ({
      deluxe: !!NMGame.S.iap.deluxe,
      nWoks: NMGame.dayConfig().nWoks,
      priceMul: NMGame.dayConfig().priceMul,
      done: /已擁有/.test((document.querySelector('.card.hot') || {}).innerText || ''),
      toast: (document.getElementById('toast') || {}).textContent,
    }));
    report.restored = restored;
    assert(restored.deluxe, 'restore did not grant deluxe');
    assert(restored.done, 'shop after restore not 已擁有');
    assert(/已恢復購買/.test(restored.toast || ''), 'restore toast missing: ' + restored.toast);

    // restore again must be idempotent (no extra coins if we also restore starter)
    const coins0 = await page.evaluate(() => NMGame.S.coins);
    await page.click('[data-act="restore"]'); await page.waitForTimeout(300);
    const coins1 = await page.evaluate(() => NMGame.S.coins);
    assert(coins1 === coins0, 'second restore changed coins (starter double-grant?): ' + coins0 + ' -> ' + coins1);

    // starter restore must not double-pay $3000
    await page.evaluate(() => {
      localStorage.setItem('nmchef_iap_receipts', JSON.stringify(['deluxe', 'starter']));
    });
    // grant starter once
    const st = await page.evaluate(async () => {
      const c0 = NMGame.S.coins;
      const ids = await Monet.restore();
      ids.forEach((id) => {
        // use click path: act restore already granted deluxe; simulate grant via buying starter if needed
      });
      return { ids, coins: NMGame.S.coins, c0, starter: !!NMGame.S.iap.starter };
    });
    // Click restore which grants starter if not owned
    const beforeStarter = await page.evaluate(() => ({ coins: NMGame.S.coins, starter: !!NMGame.S.iap.starter }));
    await page.click('[data-act="restore"]'); await page.waitForTimeout(400);
    const afterStarter = await page.evaluate(() => ({ coins: NMGame.S.coins, starter: !!NMGame.S.iap.starter, nWoks: NMGame.dayConfig().nWoks }));
    report.starterRestore = { beforeStarter, afterStarter, st };
    assert(afterStarter.starter, 'restore did not grant starter');
    const gain = afterStarter.coins - beforeStarter.coins;
    assert(gain === 3000 || beforeStarter.starter, 'starter restore coins ' + gain + ' (want 3000 once)');
    await page.click('[data-act="restore"]'); await page.waitForTimeout(300);
    const after2 = await page.evaluate(() => NMGame.S.coins);
    assert(after2 === afterStarter.coins, 'starter restore paid coins twice: ' + afterStarter.coins + ' -> ' + after2);

    if (errs.length) fails.push('page errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) {
    fails.push(String(e && e.message || e));
    await screenshotFail(page, out, `premium_fail_${prof.name}`);
  }

  report.fails = fails;
  report.errs = errs.slice(0, 8);
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('FAIL', e); process.exit(2); });
