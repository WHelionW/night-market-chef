// PROFILE=iphone-664 OUT=/tmp/harbor node tests/harbor_layout.js
const assert = require('node:assert/strict');
const path = require('node:path');
const { profileFromEnv, launchProfile, gotoReady, shotDir } = require('./lib/pw');

(async () => {
  const { browser, page, prof, errs } = await launchProfile(profileFromEnv());
  try {
    await gotoReady(page, process.env.URL || 'http://localhost:8080/index.html');
    await page.evaluate(() => {
      const S = NMGame.S;
      S.loc = NM.LOCS.findIndex(l => l.id === 'harbor');
      S.locs = NM.LOCS.slice(0, S.loc + 1).map((_, i) => i);
      S.day = 25; S.xp = 12000; S.menuAll = true;
      Object.assign(S.up, { helper: 2, waiter: 1, woks: 1, dishwasher: 1, tables: 2 });
      NM.DISHES.forEach(d => { S.learned[d.id] = S.owned[d.id] = 1; });
      NMGame.startDay(true);
    });
    await page.waitForFunction(() => NMPlay.scene()?.st?.time > 0);
    await page.evaluate(() => NMPlay.setSpeed(4));
    await page.waitForFunction(() => NMPlay.scene().parties.some(p => p.state === 'wait'));
    await page.waitForTimeout(750);
    const info = await page.evaluate(() => {
      NMPlay.setSpeed(1);
      const s = NMPlay.scene();
      return {
        bg: s.cfg.loc.bg, helper: !!s.helper, sink: !!s.sink,
        tanks: s.bins.filter(b => b.tank && b.c.visible).map(b => b.img.texture.key),
        loaded: NMPlay.hasTex(s.cfg.loc.bg),
      };
    });
    await page.screenshot({ path: path.join(shotDir('harbor'), prof.name + '.png'), scale: 'css' });
    console.log(prof.name, info);
    assert.equal(info.bg, 'bg_harbor');
    assert(info.loaded && info.helper && info.sink && info.tanks.some(k => k.endsWith('_live')));
    assert.deepEqual(errs, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
