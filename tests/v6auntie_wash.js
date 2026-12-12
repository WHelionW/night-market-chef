// 真實場景，同一幀內推進時間，以免受繪圖速度影響。
const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const assert = require('node:assert/strict');

(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await gotoReady(page, process.env.URL || 'http://localhost:8080/index.html');
    for (const day of [8, 2, 1, 0]) {
      await page.evaluate(day => {
        const S = NMGame.S;
        S.day = day || 8;
        S.up.helper = 1;
        S.up.dishwasher = 1;
        if (day) NMGame.startDay(true);
        else NMGame.startPractice('veg');
      }, day);
      await page.waitForFunction(day => {
        const s = NMPlay.scene();
        return s && s.sys.isActive() && s.mode === (day ? 'day' : 'practice') &&
          s.cfg.day === (day || 8) && s.st.time > 0.1;
      }, day);
      await page.evaluate(day => {
        const s = NMPlay.scene(), d = s.dishes;
        const check = (ok, msg) => { if (!ok) throw Error(msg); };
        if (day < 3) {
          s.stepV6(5);
          return check(!d, 'early days / practice');
        }
        check(s.cfg.helper === 1 && s.cfg.dishwasher === 1, 'day config');
        const kinds = ['bowl', 'claypot', 'steamer', 'plate'];
        function fill() {
          const table = {};
          for (const k of kinds) { check(s.havePlate(), 'capacity'); s.plateOut(table, k); }
          s.platesBack(table);
        }
        function verify(n) {
          check(d.clean === d.cap - n && d.dirty === n, 'shared count');
          check(d.dirtyKinds.join() === kinds.slice(4 - n).join(), 'FIFO');
          check(s.sink.stack.list.map(x => x.texture.key).join() === d.dirtyKinds.map(k => NM.vesselTex(k, 0)).join(), 'sink art');
          check(s.sink.dirtyBadge.visible === !!n, 'badge');
        }
        s.cfg.dishwasher = 0;
        for (const lv of [1, 2, 3]) {
          s.cfg.helper = lv;
          fill();
          check(s.sink.dirtyBadge.text === '阿姨洗碗', 'helper badge');
          s.stepV6([0, 4.49, 3.49, 2.49][lv]); verify(4);
          s.stepV6(0.02); verify(3);
          s.washPlate(); s.washPlate(); s.washPlate(); verify(0);
        }
        s.cfg.helper = 0;
        fill(); s.stepV6(10); verify(4);
        s.cfg.dishwasher = 1;
        s.stepV6(3.21); verify(3);
        s.cfg.helper = 1;
        s.stepV6(4.51); verify(1);
        const before = s.st.washed;
        d.washT = 3.19; d.ladyWashT = 4.49;
        s.stepV6(0.02); verify(0);
        check(s.st.washed === before + 1 && !d.washT && !d.ladyWashT, 'last dish race');
        s.stepV6(30); fill(); s.stepV6(0.1); verify(4);
      }, day);
      await page.evaluate(() => NMPlay.stop());
      await page.waitForFunction(() => !NMPlay.scene() || !NMPlay.scene().sys.isActive());
    }
    assert.deepEqual(errs, []);
    console.log('wash OK');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
