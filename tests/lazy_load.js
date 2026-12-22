// 分階段載入回歸測試（2026-12-17，擁有者指令第 7 點）。
// 驗證：新玩家的背景預載不含沒買的店面背景與沒學的料理圖；各種開店情境（六種店面、四種設備、三種辦桌、練習廚房、常客專屬立繪）
//       開店時按需補齊素材，營業中沒有任何「畫面要用但還沒載入」的貼圖（NMPlay.missing 必須是空的），也沒有頁面錯誤。
const fs = require('fs'), path = require('path');
const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const URL = process.env.URL || 'http://localhost:8765/index.html';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } };
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await gotoReady(page, URL);
    console.log('▶ 新玩家預載');
    const f = await page.evaluate(() => ({ deferred: NMPlay.deferred.slice(), has: (k) => 0, loaded: ['bg_stall', 'bg_market', 'bg_hotel', 'dish_lobster', 'c_rtaxi_walk', 'steamer_lid'].map((k) => [k, NMPlay.hasTex(k)]), missing: NMPlay.missing.slice() }));
    const L = Object.fromEntries(f.loaded);
    ok(L.bg_stall && !L.bg_market && !L.bg_hotel, '目前店面背景已載入；沒買的夜市、飯店背景延後');
    ok(!L.dish_lobster && !L.c_rtaxi_walk && !L.steamer_lid, '沒學的料理圖、常客專屬立繪、沒買的設備配件延後');
    ok(f.deferred.length > 100, '延後載入 ' + f.deferred.length + ' 個素材');
    ok(f.missing.length === 0, '預載完成時沒有缺圖');
    await page.evaluate(fs.readFileSync(path.join(__dirname, 'soak_bot.js'), 'utf8'));
    const run = async (label, setup, banquet, practice) => {
      await page.evaluate(({ setup }) => { const S = NMGame.S; (new Function('S', setup))(S); NMGame.save(); }, { setup });
      const t0 = Date.now();
      await page.evaluate(({ banquet, practice }) => { NMPlay.missing.length = 0; __bot.start(); if (practice) NMGame.startPractice(practice); else NMGame.startDay(true, banquet || undefined); }, { banquet, practice });
      await page.waitForFunction(() => NMPlay.scene() && NMPlay.scene().sys.isActive() && NMPlay.scene().st && NMPlay.scene().st.time > 0.5, null, { timeout: 60000 });
      const ms = Date.now() - t0;
      await page.evaluate(() => NMPlay.setSpeed(8)); await page.waitForTimeout(3500);
      const r = await page.evaluate(() => { const s = NMPlay.scene(); const bg = s.cfg && s.cfg.bg; const out = { bq: s.cfg && s.cfg.banquet && s.cfg.banquet.id, mode: s.mode, missing: NMPlay.missing.slice(), bg, bgOk: !bg || NMPlay.hasTex(bg), served: __bot.served }; __bot.stop && __bot.stop(); if (s.mode === 'day' && !s.st.over) s.closeDay('perf'); else NMPlay.stop(); return out; });
      await page.waitForTimeout(400);
      await page.evaluate(() => { if (window.NMGame) { NMGame.renderHome(); } });
      if (banquet) ok(r.bq === banquet, label + '：確實是辦桌場景（' + r.bq + '）');
      if (practice) ok(r.mode === 'practice', label + '：確實是練習模式（' + r.mode + '）');
      ok(r.missing.length === 0 && r.bgOk, label + '：開店 ' + ms + ' ms，沒有缺圖' + (r.missing.length ? '（缺 ' + r.missing.join(',') + '）' : '') + (r.bgOk ? '' : '（背景 ' + r.bg + ' 沒載入）'));
    };
    await run('新手第 1 天', '');
    const LOC = 'S.day = Math.max(S.day, 30); S.xp = Math.max(S.xp, 1e7); S.locs = [0,1,2,3,4,5]; ';
    for (let i = 1; i < 6; i++) await run('店面 ' + i, LOC + 'S.loc = ' + i + ';');
    await run('炸鍋＋炸物', 'S.up.fryer = Math.max(1, S.up.fryer || 0); NM.DISHES.filter(d => d.station === "fryer").forEach(d => { S.owned[d.id] = S.learned[d.id] = 1; });');
    await run('蒸籠、燉鍋、涼拌台、冰箱', 'Object.assign(S.up, { steamer: 1, stew: 1, cold: 1, fridge: 4 }); NM.DISHES.filter(d => !d.premium).forEach(d => { S.owned[d.id] = S.learned[d.id] = 1; });');
    for (const b of ['temple', 'wedding', 'yearend']) await run('辦桌 ' + b, 'S.day = Math.max(S.day, 30); S.boost = null; S.inProgress = 0;', b);
    await run('練習廚房（沒擁有的龍蝦）', '', null, (await page.evaluate(() => (NM.DISHES.find(d => d.premium && /lobster/.test(d.id)) || NM.DISHES.find(d => d.premium)).id)));
    // 安全網自我檢查：把一張已載入的貼圖移除後再要求它，必須被記錄並自動補回
    const sn = await page.evaluate(async () => { const k = 'dish_lobster'; NMPlay.game.textures.remove(k); NMPlay.missing.length = 0; NMPlay.game.textures.get(k); const rec = NMPlay.missing.slice(); for (let i = 0; i < 50 && !NMPlay.hasTex(k); i++) await new Promise(r => setTimeout(r, 100)); NMPlay.missing.length = 0; return { rec, back: NMPlay.hasTex(k) }; });
    ok(sn.rec.includes('dish_lobster') && sn.back, '缺圖偵測有效：缺的貼圖會被記錄並自動補載');
    ok(errs.length === 0, '沒有頁面錯誤' + (errs.length ? '：' + errs.slice(0, 3).join(' | ') : ''));
  } catch (e) { fail++; console.error(e); }
  finally { await browser.close(); }
  console.log('\nlazy_load：' + pass + ' 通過、' + fail + ' 失敗');
  process.exit(fail ? 1 : 0);
})();
