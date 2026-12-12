const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const assert = require('node:assert/strict');
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await gotoReady(page, process.env.URL);
    await page.evaluate(() => {
      const s = NMGame.S;
      s.day = 120; s.xp = 40000;
      for (const d of NM.DISHES) s.learned[d.id] = s.owned[d.id] = 1;
      NMGame.renderHome();
    });
    await page.click('#plan-menu');
    await page.selectOption('#difficulty','pro');
    for (let i = 0; i < 3; i++) await page.locator('[data-feature]').nth(i).click();
    assert(await page.locator('[data-feature]').nth(3).isDisabled());
    await page.click('#apply-plan');
    const check = await page.evaluate(() => {
      NMGame.load();
      const c = NMGame.dayConfig();
      NMGame.startDay(true);
      return [c.difficulty,c.featured.length,c.featured.every(k => c.menu.includes(k)), c.winMul < NM.curve.winMul(120)];
    });
    assert.deepEqual(check,['pro',3,true,true]);
    await page.waitForFunction(() => NMPlay.scene()?.st?.parties > 0);
    await page.evaluate(() => NMPlay.scene().closeDay('測試'));
    await page.waitForSelector('.flow');
    assert.deepEqual(await page.evaluate(() => [NMGame.lastResult().r.flow.planned,NMGame.S.day,NMGame.dayConfig().featured.length]),[26,121,0]);
    assert.deepEqual(errs,[]);
    console.log('planner through closing OK');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
