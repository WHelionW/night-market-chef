// 多尺寸畫面檢查（v7.0 RC，2026-12-16）
// 每個尺寸跑：首頁（新存檔、進度存檔）、升級商店九個分頁、店務手冊五個分頁、任務、店面、設定、營業畫面、結算。
// 檢查：頁面錯誤、橫向捲動、按鈕跑出畫面左右、首頁按鈕跑出畫面下方（且沒有捲動容器）、按鈕太小（<32px）、按鈕文字被切。
// 用法：VIEWPORTS=390x664,360x640 ENGINE=chromium|webkit|both OUT=dir node tests/viewports.js
const { launchProfile, gotoReady } = require('./lib/pw');
const fs = require('fs'), path = require('path');
const URL = process.env.URL || 'http://localhost:8080/index.html';
const OUT = process.env.OUT || path.join(require('os').tmpdir(), 'viewports'); fs.mkdirSync(OUT, { recursive: true });
const ALL = '320x568,360x640,360x800,375x667,390x664,390x844,414x896,430x932,768x1024,1024x768,1280x800';
const WK = '390x664,390x844,768x1024';
const list = (process.env.VIEWPORTS || ALL).split(',');
const engines = (process.env.ENGINE || 'both');
const jobs = [];
for (const v of list) {
  if (engines !== 'webkit') jobs.push(['chromium', v]);
  if (engines !== 'chromium' && (process.env.VIEWPORTS || WK.split(',').includes(v))) jobs.push(['webkit', v]);
}
const audit = (name) => {
  const W = innerWidth, H = innerHeight, out = { name, issues: [], small: [] };
  const root = document.querySelector('#modal:not(.hidden)') || document.querySelector('.screen.active');
  if (document.documentElement.scrollWidth > W + 1) out.issues.push('橫向捲動 ' + document.documentElement.scrollWidth + '>' + W);
  const scrollX = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
  const scrollable = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) return true; } return false; };
  for (const b of (root || document).querySelectorAll('button, select, input, [role=button]')) {
    const r = b.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') continue;
    const t = (b.innerText || b.getAttribute('aria-label') || b.tagName).trim().replace(/\s+/g, ' ').slice(0, 16);
    if ((r.right > W + 1 || r.left < -1) && !scrollX(b)) out.issues.push('按鈕超出左右：' + t + ' [' + Math.round(r.left) + '→' + Math.round(r.right) + ']');
    if (r.bottom > H + 1 && !scrollable(b)) out.issues.push('按鈕超出下方且無法捲動：' + t + ' bottom=' + Math.round(r.bottom));
    if (r.height < 32 || r.width < 32) out.small.push(t + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    if (b.tagName === 'BUTTON' && b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflow !== 'visible') out.issues.push('按鈕文字被切：' + t);
  }
  return out;
};
(async () => {
  const report = []; let fail = 0;
  for (const [engine, v] of jobs) {
    const [vw, vh] = v.split('x').map(Number);
    const { browser, page, errs } = await launchProfile({ name: engine + '-' + v, engine, vw, vh, ua: undefined, hasTouch: true });
    const tag = engine + '-' + v; const rows = [];
    const snap = async (name) => { await page.waitForTimeout(250); const a = await page.evaluate(audit, name); rows.push(a); await page.screenshot({ path: path.join(OUT, tag + '_' + name + '.png') }); };
    try {
      await gotoReady(page, URL);
      await snap('home_new');
      await page.evaluate(() => { const s = NMGame.S; s.coins = 123456; s.day = 40; s.xp = 20000; s.up.fryer = 1; s.up.steamer = 1; s.up.stew = 1; NMGame.renderHome(); });
      await snap('home_mid');
      for (const t of ['kitchen', 'dining', 'drinks', 'decor', 'helper', 'market', 'recipes', 'regulars', 'iap']) { await page.evaluate((t) => NMGame.renderShop(t), t); await snap('shop_' + t); }
      await page.evaluate(() => NMGame.renderHome());
      await page.click('#open-book'); await snap('book_feast');
      for (const t of ['room', 'story', 'season', 'staff']) { await page.click('[data-book=' + t + ']'); await snap('book_' + t); }
      await page.evaluate(() => { document.querySelector('#modal').classList.add('hidden'); NMGame.renderHome(); });
      for (const a of ['missions', 'loc', 'settings']) { await page.evaluate(() => { document.querySelector('#modal').classList.add('hidden'); NMGame.renderHome(); }); await page.click('.menu-row [data-act=' + a + ']'); await snap('m_' + a); }
      await page.evaluate(() => { document.querySelector('#modal').classList.add('hidden'); NMGame.startDay(true); });
      await page.waitForFunction(() => NMPlay.scene()?.st?.time > 1.5, null, { timeout: 60000 });
      const cv = await page.evaluate(() => { const r = document.querySelector('#stage canvas, canvas').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, W: innerWidth, H: innerHeight }; });
      await snap('play');
      if (cv.r > cv.W + 1 || cv.b > cv.H + 1 || cv.l < -1 || cv.t < -1) rows[rows.length - 1].issues.push('遊戲畫布超出畫面 ' + JSON.stringify(cv));
      await page.evaluate(() => NMPlay.scene().closeDay('測試'));
      await page.waitForSelector('.bill-details', { timeout: 20000 });
      await snap('result');
    } catch (e) { rows.push({ name: 'CRASH', issues: [String(e.message || e).slice(0, 200)], small: [] }); }
    const bad = rows.filter((r) => r.issues.length);
    if (errs.length) bad.push({ name: 'pageErrors', issues: errs.slice(0, 5) });
    if (bad.length) fail++;
    report.push({ tag, screens: rows.length, pageErrors: errs.length, bad, small: [...new Set(rows.flatMap((r) => r.small.map((s) => r.name + ':' + s)))].slice(0, 30) });
    console.log((bad.length ? 'FAIL ' : 'PASS ') + tag + ' screens=' + rows.length + ' pageErrors=' + errs.length + (bad.length ? '\n  ' + bad.map((b) => b.name + ': ' + b.issues.join(' | ')).join('\n  ') : ''));
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, 'viewports.json'), JSON.stringify(report, null, 1));
  console.log(fail ? fail + ' 個尺寸有問題' : '全部尺寸通過'); process.exitCode = fail ? 1 : 0;
})();
