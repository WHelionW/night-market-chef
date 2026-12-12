// v5.3.4 存檔 → v6：用 git 歷史的 v5.3.4 欄位組真實存檔，確認不丟進度、不崩潰、不重複發登入獎勵
// 用法：PROFILE=iphone-664 URL=http://localhost:8765/index.html node tests/v534_migrate.js
const { launchProfile, profileFromEnv, gotoReady, shotDir, screenshotFail } = require('./lib/pw');
const saves = require('./lib/v534_saves');

const URL = process.env.URL || 'http://localhost:8765/index.html';
const KEY = 'nmchef_save_v3';
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const prof = profileFromEnv();
  const out = shotDir('handoff2');
  const { browser, page, errs } = await launchProfile(prof);
  // 固定單位數月、日，全年都能覆蓋未補零日期。
  await page.clock.setFixedTime(new Date(2026, 1, 7, 12));
  const fails = [];
  const report = { profile: prof.name, cases: [] };

  const loadBlob = async (blob) => {
    if (page.url() === "about:blank") await gotoReady(page, URL);
    await page.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, s); }, [KEY, JSON.stringify(blob)]);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.NMPlay && NMPlay.ready && NMPlay.bgLoaded && window.NMGame, null, { timeout: 90000 });
  };

  const snap = async () => page.evaluate(() => {
    const S = NMGame.S;
    const cfg = NMGame.dayConfig ? NMGame.dayConfig() : {};
    const ckBtn = !!document.querySelector('[data-act="checkin"]');
    return {
      coins: S.coins, xp: S.xp, day: S.day, loc: S.loc, locs: S.locs.slice(),
      fryer: S.up.fryer, woks: S.up.woks, autoPlate: S.up.autoPlate || 0,
      waiter: S.up.waiter || 0, cashier: S.up.cashier || 0, cashMig: S._cashMig || 0,
      fridge: S.up.fridge, fridgeMig: S._fridgeMigrated || 0,
      ownedSquid: !!S.owned.squid_basil, learnedSquid: !!S.learned.squid_basil,
      deluxe: !!S.iap.deluxe, starter: !!S.iap.starter, decor: (S.iap.decor || []).slice(),
      theme: S.theme, streak: S.login.streak, last: S.login.last, lastAmt: S.login.lastAmt,
      dailyDate: S.daily.date, adsEnv: S.daily.ads && S.daily.ads.env, adsReward: S.daily.ads && S.daily.ads.reward,
      shards: S.shards, evRoll: typeof S.evRoll, mastX2: !!S.mastX2,
      served: S.stats.served, dishVegN: (S.dishStats.veg || {}).n || 0,
      nWoks: cfg.nWoks, priceMul: cfg.priceMul, drinks: (cfg.drinks || []).slice(),
      checkinBtnInShop: ckBtn,
      homeText: (document.querySelector('#home-info') || {}).innerText || '',
    };
  });

  try {
    // ---- 1. mid-game, padded dates, already claimed today ----
    await loadBlob(saves.midgame());
    let r = await snap();
    report.cases.push({ name: 'midgame', r });
    assert(r.coins === 12345, 'midgame coins lost: ' + r.coins);
    assert(r.xp === 5000, 'midgame xp lost');
    assert(r.day === 9, 'midgame day lost');
    assert(r.fryer === 1, 'midgame fryer lost');
    assert(r.ownedSquid && r.learnedSquid, 'midgame squid_basil lost');
    assert(r.streak === 3, 'midgame streak lost');
    assert(r.loc === 1 && r.locs.includes(1), 'midgame loc lost');
    assert(r.served === 86, 'midgame stats.served lost');
    assert(r.dishVegN === 24, 'midgame dishStats lost');
    assert(r.autoPlate === 0, 'autoPlate should default 0');
    assert(r.adsEnv === 0 && r.adsReward === 0, 'v6 ads.env/reward missing after merge: ' + JSON.stringify({ e: r.adsEnv, w: r.adsReward }));
    assert(r.evRoll === 'object' && r.shards === 0, 'v6 fields evRoll/shards missing');
    // v5 already auto-claimed login today → v6 must NOT show 簽到 (no double pay)
    await page.click('[data-act="shop"]'); await page.waitForTimeout(250);
    await page.evaluate(() => { const t = document.querySelector('[data-tab="iap"]'); t && t.click(); });
    await page.waitForTimeout(250);
    const ck = await page.evaluate(() => ({
      btn: !!document.querySelector('[data-act="checkin"]'),
      disabled: !!(document.querySelector('#scr-shop button[disabled]') && /今天已簽到/.test(document.body.innerText)),
      coins: NMGame.S.coins,
      text: document.body.innerText.slice(0, 400),
    }));
    assert(r.coins === ck.coins, 'checkin double-paid coins ' + r.coins + ' -> ' + ck.coins);
    assert(!ck.btn, 'checkin still clickable after v5 already claimed today');
    await page.evaluate(() => { const b = document.querySelector('[data-act="home"]'); b && b.click(); });

    // start a day, no crash
    await page.evaluate(() => NMGame.startDay(true));
    await page.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.st.time > 0.4 && s.mode === 'day'; }, null, { timeout: 30000 });
    const dayRun = await page.evaluate(() => {
      const s = NMPlay.scene();
      return { parties: (s.parties || []).length, menu: (s.cfg.menu || []).length, woks: s.woks.length, fry: (s.fryers || []).length, dishes: !!(s.dishes) };
    });
    assert(dayRun.woks >= 2, 'midgame should have extra wok from upgrade: ' + dayRun.woks);
    assert(dayRun.fry >= 1, 'midgame fryer station missing');
    await page.evaluate(() => { const s = NMPlay.scene(); s && s.closeDay && s.closeDay('x'); });
    await page.waitForSelector('#scr-result.active', { timeout: 20000 });
    await page.evaluate(() => { const b = document.querySelector('#scr-result [data-act="home"]'); b && b.click(); });
    report.cases[0].dayRun = dayRun;

    // ---- 2. unpadded date must canon to today and still not double-claim ----
    await loadBlob(saves.midgameUnpadded());
    r = await snap();
    report.cases.push({ name: 'unpadded', last: r.last, dailyDate: r.dailyDate, coins: r.coins });
    const want = saves.today(true);
    assert(r.last === want, 'unpadded login.last not canonicalized: ' + r.last + ' want ' + want);
    assert(r.dailyDate === want, 'unpadded daily.date not canonicalized: ' + r.dailyDate);
    await page.click('[data-act="shop"]'); await page.waitForTimeout(200);
    await page.evaluate(() => { const t = document.querySelector('[data-tab="iap"]'); t && t.click(); });
    await page.waitForTimeout(200);
    const ck2 = await page.evaluate(() => ({ btn: !!document.querySelector('[data-act="checkin"]'), coins: NMGame.S.coins }));
    assert(!ck2.btn, 'unpadded date still offered checkin (would double-pay)');
    assert(ck2.coins === 12345, 'unpadded date double-paid coins');
    await page.evaluate(() => { const b = document.querySelector('[data-act="home"]'); b && b.click(); });

    // ---- 3. veteran cashier → waiter, deluxe perks, neon theme ----
    await loadBlob(saves.veteranCashier());
    r = await snap();
    report.cases.push({ name: 'veteran', r });
    assert(r.waiter >= 1, 'cashier did not migrate to waiter');
    assert(r.cashMig === 1, '_cashMig flag missing');
    assert(r.deluxe, 'deluxe flag lost');
    assert(r.starter, 'starter flag lost');
    assert(r.theme === 'neon' && r.decor.includes('neon'), 'decor theme lost');
    assert(r.nWoks >= 4, 'deluxe+woks extra wok missing: ' + r.nWoks);
    assert(r.priceMul > 1.5, 'deluxe 10% priceMul not applied: ' + r.priceMul);
    assert(r.fridge === 1 && r.fridgeMig === 1, 'fridge migration flag');
    assert(r.drinks.includes('d_soda'), 'fridge lv1 should unlock soda');

    // ---- 4. fresh day1: 0 coins, 簽到 available, not auto-paid ----
    await loadBlob(saves.freshDay1());
    r = await snap();
    report.cases.push({ name: 'fresh', coins: r.coins, last: r.last });
    assert(r.coins === 0, 'fresh day1 should keep 0 coins (v6 no auto login): ' + r.coins);
    await page.click('[data-act="shop"]'); await page.waitForTimeout(200);
    await page.evaluate(() => { const t = document.querySelector('[data-tab="iap"]'); t && t.click(); });
    await page.waitForTimeout(200);
    const ck3 = await page.evaluate(() => !!document.querySelector('[data-act="checkin"]'));
    assert(ck3, 'fresh day1 should show checkin');

    // ---- 5. yesterday streak continues ----
    await loadBlob(saves.yesterdayStreak());
    await page.click('[data-act="shop"]'); await page.waitForTimeout(200);
    await page.evaluate(() => { const t = document.querySelector('[data-tab="iap"]'); t && t.click(); });
    await page.waitForTimeout(200);
    const ck4 = await page.evaluate(() => {
      const b = document.querySelector('[data-act="checkin"]');
      return { btn: !!b, label: b ? b.textContent : '', coins: NMGame.S.coins, streak: NMGame.S.login.streak };
    });
    report.cases.push({ name: 'yesterday', ck4 });
    assert(ck4.btn, 'yesterday streak should offer checkin');
    assert(/連續第 5 天/.test(ck4.label), 'streak did not continue to day 5: ' + ck4.label);
    await page.click('[data-act="checkin"]'); await page.waitForTimeout(250);
    const after = await page.evaluate(() => ({ coins: NMGame.S.coins, streak: NMGame.S.login.streak, last: NMGame.S.login.last }));
    assert(after.streak === 5, 'claim did not set streak 5');
    assert(after.coins > ck4.coins, 'checkin did not add coins');

    if (errs.length) fails.push('page errors: ' + errs.slice(0, 3).join(' | '));
  } catch (e) {
    fails.push(String(e && e.message || e));
    await screenshotFail(page, out, `migrate_fail_${prof.name}`);
  }

  report.fails = fails;
  report.errs = errs.slice(0, 8);
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('FAIL', e); process.exit(2); });
