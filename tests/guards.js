const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const assert = require('node:assert/strict');
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await gotoReady(page, process.env.URL);
    await page.evaluate(async () => {
      const s = NMGame.S;
      const check = (ok, detail) => { if (!ok) throw Error(detail); };
      const click = (kind, id) => {
        const button = document.createElement('button');
        button.dataset[kind] = id;
        document.body.append(button);
        button.click();
        button.remove();
      };
      const buy = id => click('buy', id);
      const reward = id => click('adr', id);
      const settle = () => new Promise(resolve => setTimeout(resolve, 5));
      let views = 0;
      Monet.showRewarded = async () => { views++; return true; };
      s.coins = 1000000;
      click('locgo','1'); click('locbuy','99'); click('locbuy','0'); click('mkt','unknown');
      check(s.loc===0 && s.locs.length===1 && !s.boost, 'invalid store or duplicate location');
      buy('autoPlate'); buy('helper'); buy('unknown'); buy('cashier');
      s.xp = 40000; s.up.tableN = 1;
      buy('autoPlate'); buy('tableN');
      click('buyad', 'autoPlate'); click('buyad', 'woks');
      s.up.porcelain = 2;
      buy('plates');
      s.up.woks = 1; s.iap.starter = s.iap.deluxe = true;
      buy('woks');
      check(!views && s.coins === 1000000 && !s.up.plates && s.up.woks === 1, 'locked purchase charged');
      s.iap.deluxe = false; s.up.porcelain = 1; s.up.plates = 1;
      NMGame.renderShop('kitchen');
      check(document.querySelector('[data-buy=plates]').disabled, 'no-op still enabled');
      check(document.querySelector('[data-up=porcelain]').textContent.includes('3%'), 'missing actual benefit');
      buy('porcelain');
      check(s.up.porcelain === 2 && s.coins === 1000000 - NM.UPGRADES.porcelain.cost(1), 'porcelain tip upgrade');
      const balance = s.coins;
      buy('porcelain');
      check(s.coins === balance, 'charged past maximum');
      s.up.fryer = 1;
      click('buyad', 'autoPlate'); click('buyad', 'autoPlate');
      s.up.fryer = 0;
      await settle();
      check(views === 1 && !s.up.autoPlate && s.coins === balance, 'changed prerequisites during ad');
      s.up.fryer = 1;
      click('buyad', 'autoPlate'); await settle();
      check(views === 2 && s.up.autoPlate === 1 && s.coins === balance - 10800, 'eligible discount');
      s.iap.decor = NM.THEMES.filter(t => !t.free).map(t => t.id);
      s.mastX2 = true;
      NMGame.renderShop('iap');
      for (const id of ['theme', 'shards', 'affinity', 'mastx2']) {
        check(document.querySelector('[data-adr=' + id + ']').disabled, 'unavailable ' + id);
        reward(id);
      }
      const who = NM.REGULARS[0].id;
      s.regulars[who] = { visits: 1, aff: 10 };
      reward('affinity'); await settle();
      check(views === 2 && !s.daily.ads.reward, 'empty rewards');
      s.regulars[who].aff = 9;
      reward('affinity'); reward('affinity'); await settle();
      check(s.regulars[who].aff === 10 && views === 3 && s.daily.ads.reward === 1, 'single grant');
      s.mastX2 = false;
      Monet.showRewarded = async () => false;
      reward('mastx2'); await settle();
      check(!s.mastX2 && s.daily.ads.reward === 1, 'cancelled ad');
      const text = JSON.stringify(s);
      for (const patch of [{loc: -1}, {day: 1.5}, {up: {tables: 99}}, {daily: {missions: [null]}}, {sv: 999}]) {
        check(!NMGame.decodeSave(JSON.stringify({...s, ...patch})).ok, 'bad import ' + JSON.stringify(patch));
      }
      check(!NMGame.decodeSave(text.replace('{','{"__proto__":{"x":1},')).ok, 'unsafe keys');
      const incoming = JSON.parse(text);
      incoming.iap.deluxe = true;
      check(NMGame.importSave(incoming) && !NMGame.S.iap.deluxe, 'imported premium');
      const key = 'nmchef_save_v3', newer = JSON.stringify({...NMGame.S, sv: 999});
      localStorage.setItem(key, newer);
      NMGame.load(); NMGame.save();
      check(localStorage.getItem(key) === newer, 'downgrade lost save');
    });
    assert.deepEqual(errs, []);
    console.log('shop, rewards and import guards OK');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
