const { launchProfile, profileFromEnv } = require('./lib/pw');
const assert = require('node:assert/strict');
(async () => {
  const { browser, page } = await launchProfile(profileFromEnv());
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    const error = page.locator('#resource-error[open]');
    for (const url of ['**/phaser.min.js', '**/assets/wok.webp*']) {
      await page.route(url, route => route.abort());
      await page.goto(process.env.URL);
      await error.waitFor({timeout: 60000});
      await page.unroute(url);
      await page.click('#resource-home');
      await page.click('#retry-game');
      await page.waitForFunction(() => window.NMPlay?.ready && NMPlay.bgLoaded, null, {timeout: 90000});
    }
    await page.route('**/assets/sink.webp*', route => route.abort());
    await page.evaluate(() => {
      NMPlay.game.textures.remove('sink');
      NMGame.S.day = 8;
      NMGame.S.coins = 9876;
      NMGame.save();
      NMGame.startDay(true);
    });
    await error.waitFor();
    assert.equal(await page.evaluate(() => NMGame.S.coins), 9876);
    await page.unroute('**/assets/sink.webp*');
    await page.click('#resource-retry');
    await page.waitForFunction(() => NMPlay.scene()?.st?.time > 0 && NMPlay.hasTex('sink'));
    assert.deepEqual(errors, []);
    console.log('engine, boot and scene retry OK');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
