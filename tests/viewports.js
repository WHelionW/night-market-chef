const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  for (const [w,h,n] of [[375,667,'se'],[412,915,'android']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); const errs=[];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
    await p.goto('http://localhost:8765/index.html');
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready);
    await p.screenshot({ path: `/workspace/night-market-chef-shots/v2/16_title_${n}.png` });
    await p.locator('#btn-start').tap({ force: true }); await p.waitForTimeout(2500);
    await p.screenshot({ path: `/workspace/night-market-chef-shots/v2/17_play_${n}.png` });
    console.log(n, errs);
    await ctx.close();
  }
  await b.close();
})();
