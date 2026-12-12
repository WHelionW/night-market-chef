const { launchProfile, profileFromEnv, gotoReady, shotDir } = require('./lib/pw');
const assert = require('node:assert/strict');
(async () => {
  const { browser, page, prof, errs } = await launchProfile(profileFromEnv());
  const shot = name => page.screenshot({path:shotDir('ui650')+'/'+name+prof.name+'.png',scale:'css'});
  try {
    await gotoReady(page, process.env.URL);
    await shot('home');
    await page.click('.menu-row [data-act=recipes]');
    await page.fill('#find-name','大鍋炒');
    assert.equal(await page.locator('[data-dish]:visible').count(),1);
    await page.selectOption('#find-station','cold');
    assert(await page.locator('.empty-find').isVisible());
    await page.click('[data-tab=kitchen]');
    await page.selectOption('#find-state','ready');
    assert.equal(await page.locator('[data-up]:visible').count(),0);
    await page.evaluate(() => {
      const s=NMGame.S; s.coins=12000; s.day=12; s.up.fryer=1; s.up.steamer=1;
      NMGame.renderShop('recipes');
    });
    assert(await page.evaluate(() => document.querySelector('.tabs').clientHeight >= 44));
    await shot('recipes');
    await page.evaluate(() => NMGame.startDay(true));
    await page.waitForFunction(() => NMPlay.scene()?.st?.time > .5);
    assert.deepEqual(await page.evaluate(() => {
      const s=NMPlay.scene(), u=s.pots.steamer[0];
      const results=[.8,1.1,2].map(p => {
        u.food={p,pEnd:1.5}; s.refreshTabBadges();
        return s.tabList.find(t => t.id === 'steamer').bt.text;
      });
      u.food=null;
      s.closeDay('測試');
      return results;
    }), ['近','好','速']);
    await page.waitForSelector('.bill-details');
    await shot('bill');
    assert.equal(await page.evaluate(() => NMGame.lastResult().rt.score),0);
    assert(!await page.locator('.rrow').first().isVisible());
    await page.click('.bill-details summary');
    assert(await page.locator('.rrow').first().isVisible());
    assert.deepEqual(errs,[]);
    console.log(prof.name,'UI OK');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
