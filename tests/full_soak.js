// ~10-day soak：開店 → 炒／炸／飲料／裝盤／洗碗 → 結算廣告 → 商店購買 → 搬店面（可的話）→ 存檔重整
// 用法：DAYS=10 SPEED=8 PROFILE=iphone-844 URL=http://localhost:8765/index.html node tests/full_soak.js
const fs = require('fs');
const path = require('path');
const { launchProfile, profileFromEnv, gotoReady, shotDir, screenshotFail } = require('./lib/pw');

const URL = process.env.URL || 'http://localhost:8765/index.html';
const DAYS = +(process.env.DAYS || 10);
const SPEED = +(process.env.SPEED || 8);
const MAX_HEAP_GROWTH_MB = +(process.env.MAX_HEAP_GROWTH_MB || 40);
const KEY = 'nmchef_save_v3';
const botSrc = fs.readFileSync(path.join(__dirname, 'soak_bot.js'), 'utf8');

(async () => {
  const prof = profileFromEnv();
  const out = shotDir('handoff2');
  const { browser, ctx, page, errs } = await launchProfile(prof);
  const fails = [];
  const rows = [];
  let cdp = null;
  if (prof.engine === 'chromium') {
    try { cdp = await ctx.newCDPSession(page); await cdp.send('HeapProfiler.enable'); } catch (e) { cdp = null; }
  }

  const metrics = async () => {
    if (cdp) {
      try { await cdp.send('HeapProfiler.collectGarbage'); } catch (e) {}
    }
    return page.evaluate(() => {
      const mem = performance.memory;
      const s = NMPlay.scene && NMPlay.scene();
      const g = NMPlay.game;
      return {
        heapMB: mem ? +(mem.usedJSHeapSize / 1048576).toFixed(1) : null,
        nodes: document.getElementsByTagName('*').length,
        children: s && s.children ? s.children.list.length : 0,
        tweens: s && s.tweens ? (s.tweens.tweens || s.tweens._active || []).length : 0,
        textures: g && g.textures ? Object.keys(g.textures.list).length : 0,
      };
    });
  };
  const stuck = () => page.evaluate(() => {
    const s = NMPlay.scene(); const out = { drag: false, ghosts: 0, blockers: [] };
    if (s && s.sys && s.sys.isActive()) { out.drag = !!s.drag; out.ghosts = s.children.list.filter((o) => o.depth === 120 && o.active).length; }
    if (document.body.classList.contains('playing') && !document.querySelector('#modal:not(.hidden)')) {
      const cv = NMPlay.game.canvas, r = cv.getBoundingClientRect();
      for (let i = 1; i < 6; i++) for (let j = 1; j < 10; j++) {
        const x = r.left + (r.width * i) / 6, y = r.top + (r.height * j) / 10; const el = document.elementFromPoint(x, y);
        if (el && el !== cv) out.blockers.push((el.id || el.className || el.tagName).toString().slice(0, 30));
      }
    }
    return out;
  });

  try {
    await gotoReady(page, URL);
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.NMPlay && NMPlay.ready && NMPlay.bgLoaded, null, { timeout: 90000 });
    await page.evaluate(botSrc);

    // Capable kitchen so soak hits drinks / plates / sink / fryer, but still at 路邊攤 so we can 搬店面
    await page.evaluate(() => {
      const S = NMGame.S;
      NM.DISHES.forEach((d) => { if (!d.premium) { S.owned[d.id] = 1; S.learned[d.id] = 1; } });
      Object.assign(S.up, { woks: 1, fryer: 1, fridge: 2, plates: 1, tables: 1, fan: 1, rag: 1, dishwasher: 0 });
      S.xp = 2000; S.coins = 90000; S.day = 12; S.loc = 0; S.locs = [0];
      S.regulars.luo = { visits: 2, aff: 3, critOk: 2 };
      NMGame.save();
    });

    const t0 = Date.now();
    const m0 = await metrics();

    for (let d = 1; d <= DAYS; d++) {
      const dayT0 = Date.now();
      await page.evaluate(() => { __bot.resetDay && __bot.resetDay(); __bot.start(); NMGame.startDay(true); });
      await page.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.sys.isActive() && s.mode === 'day'; }, null, { timeout: 30000 });

      // Exercise station tabs (wok / fryer / drinks)
      for (const v of ['wok', 'fryer', 'drinks', 'wok']) {
        await page.evaluate((v) => { const s = NMPlay.scene(); s.switchView && s.views && s.views[v] && s.switchView(v); }, v);
        await page.waitForTimeout(400);
      }
      await page.evaluate((sp) => NMPlay.setSpeed(sp), SPEED);
      await page.waitForTimeout(800);
      const phPlay = await page.evaluate(() => {
        const s = NMPlay.scene();
        return {
          children: s && s.children ? s.children.list.length : 0,
          tweens: s && s.tweens ? (s.tweens.tweens || s.tweens._active || []).length : 0,
          time: s && s.st ? +s.st.time.toFixed(1) : 0,
        };
      });
      // 軟體 WebGL 在 CI 可能慢於實時。限制停滯時間，避免慢幀被誤報為卡死。
      let closed = false;
      let lastTime = -1;
      while (!closed && Date.now() - dayT0 < 600000) {
        const state = await page.evaluate(() => ({
          time: NMPlay.scene()?.st?.time,
          done: document.getElementById('scr-result').classList.contains('active'),
        }));
        closed = state.done;
        if (closed) break;
        if (state.time > lastTime) lastTime = state.time;
        const advanced = await page.waitForFunction(t =>
          document.getElementById('scr-result').classList.contains('active') || NMPlay.scene()?.st?.time >= t + 5,
          lastTime, { timeout: 45000, polling: 500 }).then(() => true).catch(e => {
            if (e.name !== 'TimeoutError') throw e;
            return false;
          });
        if (!advanced) break;
      }
      if (!closed) {
        fails.push(`day ${d}: did not reach result (stuck)`);
        await screenshotFail(page, out, `soak_stuck_day${d}_${prof.name}`);
        await page.evaluate(() => { const s = NMPlay.scene(); s && s.closeDay && s.closeDay('timeout'); });
        await page.waitForTimeout(1500);
      }
      await page.waitForTimeout(600);
      const onResult = await page.evaluate(() => document.getElementById('scr-result').classList.contains('active'));
      if (!onResult) fails.push(`day ${d}: missing result screen`);
      const stk = await stuck();
      const bot = await page.evaluate(() => ({ served: __bot.served, washed: __bot.washed, drinks: __bot.drinks, errors: __bot.errors.slice(0, 3) }));

      // Ads mock on result (envelope / 尊榮好禮)
      const ad = await page.evaluate(async () => {
        window.__NM_AUTOAPPROVE = true;
        const b = document.querySelector('#scr-result [data-act="double"]');
        if (!b) return { clicked: false };
        const c0 = NMGame.S.coins;
        b.click();
        await new Promise((r) => setTimeout(r, 250));
        return { clicked: true, coinsDelta: NMGame.S.coins - c0, mockHidden: document.getElementById('mock').classList.contains('hidden') };
      });

      // Shop: buy one affordable upgrade + claim one ad reward
      await page.evaluate(() => { const b = document.querySelector('#scr-result [data-act="shop"]'); b && b.click(); });
      await page.waitForTimeout(250);
      for (const tb of ['kitchen', 'dining', 'drinks', 'decor', 'helper', 'market', 'recipes', 'regulars', 'iap']) {
        await page.evaluate((tb) => { const e = document.querySelector(`[data-tab="${tb}"]`); e && e.click(); }, tb);
        await page.waitForTimeout(50);
      }
      const shop = await page.evaluate(async () => {
        window.__NM_AUTOAPPROVE = true;
        const out = { bought: null, adr: null };
        document.querySelector('[data-tab="kitchen"]').click();
        const buy = [...document.querySelectorAll('[data-buy]')].find((b) => !b.disabled);
        if (buy) { out.bought = buy.getAttribute('data-buy'); buy.click(); }
        document.querySelector('[data-tab="iap"]').click();
        const adr = document.querySelector('[data-adr="shards"]') || document.querySelector('[data-adr]');
        if (adr && !adr.disabled) { out.adr = adr.getAttribute('data-adr'); adr.click(); }
        await new Promise((r) => setTimeout(r, 200));
        return out;
      });

      // Store move once if reachable
      let loc = null;
      if (d === 1 || d === 5) {
        await page.evaluate(() => { const b = document.querySelector('[data-act="home"]'); b && b.click(); });
        await page.waitForTimeout(150);
        await page.evaluate(() => { const b = document.querySelector('[data-act="loc"]'); b && b.click(); });
        await page.waitForTimeout(250);
        loc = await page.evaluate(() => {
          const before = { loc: NMGame.S.loc, locs: NMGame.S.locs.slice() };
          const buy = [...document.querySelectorAll('[data-locbuy]')].find((b) => !b.disabled && +b.dataset.locbuy > before.loc);
          if (buy) buy.click();
          else {
            const go = [...document.querySelectorAll('[data-locgo]')].find((b) => !b.disabled && +b.dataset.locgo > before.loc);
            if (go) go.click();
          }
          return { before, after: { loc: NMGame.S.loc, locs: NMGame.S.locs.slice() }, clicked: NMGame.S.loc !== before.loc };
        });
        await page.waitForTimeout(200);
      }

      const saveSnap = await page.evaluate((k) => {
        NMGame.save();
        return { json: localStorage.getItem(k), day: NMGame.S.day, coins: NMGame.S.coins, xp: NMGame.S.xp, loc: NMGame.S.loc };
      }, KEY);

      // Save/load round-trip
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.NMPlay && NMPlay.ready && NMPlay.bgLoaded, null, { timeout: 90000 });
      await page.evaluate(botSrc);
      const loaded = await page.evaluate((k) => {
        const S = NMGame.S;
        return { day: S.day, coins: S.coins, xp: S.xp, loc: S.loc, hasKey: !!localStorage.getItem(k) };
      }, KEY);
      if (!loaded.hasKey || loaded.loc !== saveSnap.loc || loaded.day !== saveSnap.day || loaded.coins !== saveSnap.coins || loaded.xp !== saveSnap.xp) {
        fails.push(`day ${d}: save/load mismatch ${JSON.stringify(saveSnap)} vs ${JSON.stringify(loaded)}`);
        await screenshotFail(page, out, `soak_saveload_day${d}_${prof.name}`);
      }

      const m = await metrics();
      const row = {
        day: d, onResult, closed, wallSec: +((Date.now() - dayT0) / 1000).toFixed(0),
        bot, ad, shop, loc, stk, m, phPlay, save: { day: saveSnap.day, coins: saveSnap.coins, loc: saveSnap.loc }, loaded,
      };
      rows.push(row);
      console.log(`day ${d}: served ${bot.served} wash ${bot.washed} drinks ${bot.drinks} result ${onResult} heap ${m.heapMB} children ${m.children} bought ${shop.bought} loc ${loaded.loc}`);
      if (stk.drag || stk.ghosts || (stk.blockers && stk.blockers.length > 4)) fails.push(`day ${d}: stuck ${JSON.stringify(stk)}`);
      if (bot.errors.length) fails.push(`day ${d}: bot ${bot.errors[0]}`);
      if (d === 1 && bot.served < 1) fails.push('day 1: bot served 0');
      if (d === 1 && bot.washed < 1) fails.push('day 1: sink never used (washed 0)');
    }

    const last = rows[rows.length - 1], first = rows[1] || rows[0];
    const heap0 = (first.m && first.m.heapMB) || 0, heap1 = (last.m && last.m.heapMB) || 0;
    const heapGrowth = (heap0 && heap1) ? heap1 - heap0 : 0;
    if (heapGrowth > MAX_HEAP_GROWTH_MB) fails.push(`heap grew ${heapGrowth.toFixed(1)}MB > ${MAX_HEAP_GROWTH_MB}`);
    const ch0 = (first.phPlay && first.phPlay.children) || 0, ch1 = (last.phPlay && last.phPlay.children) || 0;
    if (ch0 && ch1 && ch1 > ch0 * 1.8 + 40) fails.push(`phaser children grew ${ch0} → ${ch1}`);
    if (errs.length) fails.push('page errors: ' + errs.slice(0, 3).join(' | '));
    const didLoc = rows.some((r) => r.loc && r.loc.clicked && r.loc.after && r.loc.after.loc !== r.loc.before.loc);
    const didAd = rows.some((r) => r.ad && r.ad.clicked);
    const didBuy = rows.some((r) => r.shop && r.shop.bought);
    const didDrink = rows.some((r) => r.bot && r.bot.drinks > 0);
    const didWash = rows.some((r) => r.bot && r.bot.washed > 0);

    if (!didLoc) fails.push('no location change');
    if (!didWash) fails.push('sink never used across all days');
    if (!didBuy) fails.push('no shop purchase');
    const summary = {
      profile: prof.name, days: DAYS, heapGrowthMB: +heapGrowth.toFixed(1),
      didLoc, didAd, didBuy, didDrink, didWash,
      firstDay: rows[0] && { served: rows[0].bot.served, washed: rows[0].bot.washed, drinks: rows[0].bot.drinks, loc: rows[0].loaded.loc },
      lastDay: last && { served: last.bot.served, washed: last.bot.washed, day: last.loaded.day, coins: last.loaded.coins },
      wallMin: +((Date.now() - t0) / 60000).toFixed(1),
      m0, errs: errs.slice(0, 8), fails,
    };
    fs.writeFileSync(path.join(out, `soak_${prof.name}.json`), JSON.stringify({ summary, rows }, null, 1));
    console.log(JSON.stringify(summary, null, 2));
    if (!didAd) console.warn('note: result envelope button never appeared (ok if envAmt=0)');
  } catch (e) {
    console.error(e);
    fails.push(String(e && e.message || e));
    await screenshotFail(page, out, `soak_fail_${prof.name}`);
  }

  await browser.close();
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('FAIL', e); process.exit(2); });
