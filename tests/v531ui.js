// v5.3.1 UI 截圖：首頁、升級、食譜、店面、任務、設定、練習選單、遊戲中（橫幅）、暫停、結算
// 用法：VW=390 VH=664 TAG=before node tests/v531ui.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const VW = +(process.env.VW || 390), VH = +(process.env.VH || 664);
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v5_3/ui/';
const TAG = process.env.TAG || 'shot';
const DPR = +(process.env.DPR || 2);
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  const t0 = Date.now();
  await p.goto(URL);
  await p.waitForSelector('.logo-img'); await p.waitForFunction(() => document.fonts.status === 'loaded');
  const tLogo = Date.now() - t0;
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  const tReady = Date.now() - t0;
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => { const S = NMGame.S; S.xp = 3000; S.coins = 12345; S.day = 6; NM.DISHES.slice(0, 20).forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); S.dishStats = S.dishStats || {}; S.dishStats[NM.DISHES[1].id] = { n: 12, perfect: 4 }; NMGame.save(); NMGame.renderHome(); });
  await p.waitForTimeout(900);
  const shot = async (n) => { await p.waitForTimeout(450); await p.screenshot({ path: `${OUT}${TAG}_${VW}x${VH}_${n}.png` }); };
  const act = (a) => p.evaluate((a) => { const el = document.querySelector(`.screen.active [data-act="${a}"], #modal [data-act="${a}"]`) || document.querySelector(`[data-act="${a}"]`); el && el.click(); }, a);
  await shot('home');
  for (const a of ['shop', 'recipes', 'loc', 'missions']) { await act(a); await shot(a); await act('home'); await p.waitForTimeout(300); }
  await act('settings'); await shot('settings'); await p.evaluate(() => { const c = document.querySelector('#modal [data-act="close"], #modal .close, #modal button'); c && c.click(); }); await p.waitForTimeout(300);
  await act('practice'); await shot('practice'); await act('home'); await p.waitForTimeout(300);
  await p.evaluate(() => NMGame.startDay(true));
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.waitForTimeout(1200); await shot('play');
  await p.evaluate(() => NMPlay.setSpeed(40));
  await p.waitForFunction(() => document.getElementById('scr-result').classList.contains('active'), null, { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(1200); await shot('result');
  await p.evaluate(() => { const r = document.querySelector('#scr-result .rbody'); r && (r.scrollTop = 9999); }); await shot('result2');
  // 版面檢查：首頁按鈕是否超出畫面、可點大小
  await act('home'); await p.waitForTimeout(500);
  const lay = await p.evaluate(() => [...document.querySelectorAll('#scr-title button')].map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim().slice(0, 6), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));
  console.log(JSON.stringify({ VW, VH, tLogo, tReady, lay, errs }));
  await b.close();
})();
