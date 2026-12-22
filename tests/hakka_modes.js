// 用遊戲的 stepWok 推進時間，控制每次拖放間距及幀率，另由 kungfu_window 驗證真實拖放。
const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const assert = require('node:assert/strict');
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await gotoReady(page, process.env.URL);
    for (const mode of ['lesson','practice','day']) {
      await page.evaluate(mode => {
        const s = NMGame.S;
        Object.assign(s, { day: 120, xp: 40000, menuAll: true });
        s.up.woks = 2;
        s.learned.kf_hakka = s.owned.kf_hakka = 1;
        if (mode === 'day') NMGame.startDay(true);
        else if (mode === 'practice') NMGame.startPractice('kf_hakka');
        else NMGame.startLesson('kf_hakka');
      }, mode);
      await page.waitForFunction(mode => {
        const s = NMPlay.scene();
        return s?.sys.isActive() && s.cfg.mode === mode && s.woks?.length;
      }, mode);
      const results = await page.evaluate(() => {
        const s = NMPlay.scene(), results = [];
        for (const fps of [60, 15, 8]) {
          const woks = s.woks;
          const advance = seconds => {
            for (let i = 0; i < seconds * fps; i++)
              for (const w of woks) s.stepWok(w, 1/fps);
          };
          for (const key of ['hakka','squid','chive','garlic','chili']) {
            for (const w of woks) {
              if (!(NM.ING[key] ? s.addIng(w, key) : s.addSeason(w, key))) throw Error(key);
            }
            advance(1.25);
          }
          for (let i = 0; i < 4; i++) {
            for (const w of woks) s.toss(w);
            advance(0.65);
          }
          for (const w of woks) {
            const p = s.plates[0];
            if (!s.plateFood(w, p)) throw Error('plating at ' + fps);
            results.push([p.dish.key, p.dish.q]);
            s.clearPlate(p);
          }
        }
        return results;
      });
      assert.equal(results.length, mode === 'day' ? 9 : 3);
      results.forEach(result => assert.deepEqual(result, ['kf_hakka','完美']));
      console.log(mode, results.length, 'perfect');
      await page.evaluate(() => NMPlay.stop());
      await page.waitForFunction(() => !NMPlay.scene()?.sys.isActive());
    }
    assert.deepEqual(errs, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
