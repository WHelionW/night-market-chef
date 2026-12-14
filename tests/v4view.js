// v4 版面測試：各種手機視窗下的遊戲畫面、結算（含很長的解鎖文字）、彈窗都看得到主要按鈕
const { chromium } = require('playwright-core');
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v4/view/';
const URL = process.env.URL || 'http://localhost:8765/index.html';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = [];
  const VPS = [[430, 740, 'iphone_safari'], [390, 664, 'iphone14_safari'], [375, 560, 'se_safari'], [375, 667, 'se'], [412, 915, 'android'], [430, 932, 'iphone15pm'], [768, 1024, 'ipad']];
  for (const [w, h, n] of VPS) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 25000 }); await p.waitForTimeout(500);
    const inView = async (sel) => { const e = await p.$(sel); if (!e) return false; const bb = await e.boundingBox(); return !!bb && bb.y >= -1 && bb.y + bb.height <= h + 1 && bb.x >= -1 && bb.x + bb.width <= w + 1; };
    const r = { n, w, h };
    await p.screenshot({ path: `${OUT}title_${n}.png` });
    r.titleStart = await inView('#btn-start');
    // 遊戲中：食材格大小（CSS px ≈ iPhone pt）
    await p.evaluate(() => { const S = NMGame.S; ['cabbage', 'shrimp', 'veg_garlic', 'hardclam_basil', 'squid', 'chive_chili'].forEach((d) => { S.owned[d] = 1; S.learned[d] = 1; }); S.up.woks = 1; S.day = 9; NMGame.save(); NMGame.startDay(true); });
    await p.waitForTimeout(1200);
    const g = await p.evaluate(() => { const s = NMPlay.scene(), k = NMPlay.game.canvas.getBoundingClientRect().width / 720; return { H: NMPlay.H, k, minBinW: Math.min(...s.bins.filter((q) => q.view === 'wok').map((q) => q.w * k)), minBinH: Math.min(...s.bins.filter((q) => q.view === 'wok').map((q) => q.h * k)), nBins: s.bins.length, tabH: s.L.tabH * k }; });
    Object.assign(r, g);
    await p.evaluate(() => NMPlay.setSpeed(4)); await p.waitForTimeout(5000); await p.evaluate(() => NMPlay.setSpeed(1));
    await p.screenshot({ path: `${OUT}play_${n}.png` });
    // 結算：讓階級剛好升兩級，出現很長的解鎖文字
    await p.evaluate(() => { const S = NMGame.S; S.xp = 590; const s = NMPlay.scene(); s.st.xp = 1200; s.st.earned = 1234; s.closeDay('打烊囉！'); });
    await p.waitForSelector('#scr-result.active', { timeout: 12000 }); await p.waitForTimeout(900);
    await p.screenshot({ path: `${OUT}result_${n}.png` });
    r.resultNext = await inView('#scr-result [data-act="next"]');
    r.resultHome = await inView('#scr-result [data-act="home"]');
    r.resultScroll = await p.evaluate(() => { const e = document.querySelector('.result .rbody'); const need = e.scrollHeight > e.clientHeight + 2; e.scrollTop = e.scrollHeight; return { need, canScroll: getComputedStyle(e).overflowY, atBottom: Math.abs(e.scrollTop + e.clientHeight - e.scrollHeight) < 3, unlockLen: (document.querySelector('.result .unlock') || { innerText: '' }).innerText.length }; });
    await p.screenshot({ path: `${OUT}result_${n}_scrolled.png` });
    // 彈窗：說明、設定、練習選單
    await p.evaluate(() => document.querySelector('#scr-result [data-act="home"]').click()); await p.waitForTimeout(400);
    for (const a of ['help', 'settings', 'practice']) {
      await p.evaluate((a) => { const b = document.querySelector(`[data-act="${a}"]`); b && b.click(); }, a); await p.waitForTimeout(500);
      const vis = await p.evaluate(() => !document.querySelector('#modal').classList.contains('hidden'));
      r['modal_' + a] = vis ? await p.evaluate((h) => { const bx = document.querySelector('.modal-box').getBoundingClientRect(); const bts = [...document.querySelectorAll('.modal-btns .btn')].map((x) => x.getBoundingClientRect()); return bx.top >= 0 && bx.bottom <= h + 1 && bts.every((q) => q.bottom <= h + 1 && q.top >= 0); }, h) : 'no-modal';
      if (vis) await p.screenshot({ path: `${OUT}modal_${a}_${n}.png` });
      await p.evaluate(() => { const m = document.querySelector('#modal'); m.classList.add('hidden'); m.innerHTML = ''; });
    }
    // 商店（食譜書、常客簿）
    await p.evaluate(() => NMGame.renderShop('recipes')); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}recipes_${n}.png` });
    await p.evaluate(() => NMGame.renderShop('regulars')); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}regulars_${n}.png` });
    r.errs = errs;
    out.push(r); await ctx.close();
  }
  await b.close(); console.log(JSON.stringify(out, null, 1));
})();
