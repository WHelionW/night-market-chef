// 回歸測試：結算／首頁時遊戲迴圈睡眠，下一天一定要醒來（v5 曾因 loop.sleeping 不存在而第 2 天凍結）
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => window.NMPlay && NMPlay.ready);
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForFunction(() => window.NMPlay && NMPlay.ready);
  const st = () => p.evaluate(() => { const s = NMPlay.scene(); return { t: s && s.st && +s.st.time.toFixed(2), running: NMPlay.game.loop.running, active: s && s.sys.isActive(), paused: s && s.sys.isPaused(), scr: [...document.querySelectorAll('.screen.active')].map((e) => e.id), modal: [...document.querySelectorAll('.modal, #modal, .overlay')].filter((e) => e.offsetParent).map((e) => e.id || e.className + ':' + e.innerText.slice(0, 60)) }; });
  let fail = 0;
  for (let d = 1; d <= 3; d++) {
    await p.evaluate(() => NMGame.startDay(true)); await p.waitForTimeout(1500);
    const a = await st(); await p.waitForTimeout(2000); const b2 = await st();
    console.log('day', d, JSON.stringify(a), '->', b2.t, b2.running);
    if (!(b2.t > a.t) || !b2.running) { fail++; console.log('FAIL day', d, 'clock did not advance'); }
    await p.evaluate(() => NMPlay.scene().closeDay('x')); await p.waitForTimeout(6000);
    console.log(' after close', JSON.stringify(await st()));
    await p.evaluate(() => { const b = document.querySelector('#scr-result [data-act="shop"]'); b && b.click(); }); await p.waitForTimeout(400);
    await p.evaluate(() => { const b = document.querySelector('#scr-shop [data-act="home"]'); b && b.click(); NMGame.renderHome && NMGame.renderHome(); }); await p.waitForTimeout(400);
  }
  await b.close();
  console.log(fail ? 'FAIL' : 'PASS game loop wakes every day'); process.exit(fail ? 1 : 0);
})();
