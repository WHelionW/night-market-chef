const { chromium } = require('playwright-core');
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v3/';
const URL = process.env.URL || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const out = [];
  for (const [w,h,n] of [[375,667,'iphoneSE'],[412,915,'android'],[430,932,'iphone15pm'],[768,1024,'ipad']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); const errs=[];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, {timeout: 25000}); await p.waitForTimeout(700);
    const box = async (s) => { const e = await p.$(s); return e && e.boundingBox(); };
    const logo = await box('.logo-img'), chip = await box('#login-chip'), start = await box('#btn-start'), row = await box('.menu-row'), chef = await box('.chef');
    const ov = (a, c) => !!(a && c && a.x < c.x + c.width && c.x < a.x + a.width && a.y < c.y + c.height && c.y < a.y + a.height);
    const font = await p.evaluate(() => document.fonts.check('40px NMBrush'));
    await p.screenshot({ path: `${OUT}title_${n}.png` });
    await p.locator('#btn-start').tap({ force: true }); await p.waitForTimeout(2500);
    await p.screenshot({ path: `${OUT}play_${n}.png` });
    const H = await p.evaluate(() => NMPlay.H);
    out.push({ n, w, h, gameH: H, chipOverLogo: ov(chip, logo), startOverLogo: ov(start, logo), menuRowVisible: !!row && row.y + row.height <= h, brushFontLoaded: font, errs });
    await ctx.close();
  }
  await b.close(); console.log(JSON.stringify(out, null, 1));
})();
