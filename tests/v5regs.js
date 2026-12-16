// 常客 v5：圖鑑截圖、結果頁常客、挑戰、評論家門檻、未成年不點酒
const { chromium } = require('playwright-core');
const OUT = '/workspace/night-market-chef-shots/v5/';
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(1500);
  // 1) 未成年常客永遠不點酒、挑戰產生
  const r1 = await p.evaluate(() => {
    const S = NMGame.S; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    S.day = 30; S.xp = 30000; S.coins = 900000; S.up.fryer = 2; S.up.steamer = 1; S.up.stew = 1; S.up.tables = 2;
    NM.REGULARS.forEach((g) => { S.regulars[g.id] = { visits: 3, aff: 7 }; }); NMGame.save();
    return true;
  });
  await p.evaluate(() => NMGame.startDay(true)); await p.waitForTimeout(2500);
  const r2 = await p.evaluate(() => {
    const s = NMPlay.scene(); const out = { minorBeer: 0, chal: {}, friends: 0, n: 0, critic: 0 };
    for (let i = 0; i < 1500; i++) {
      s.st.parties = 1; s.regSeen = [];
      const q = s.makeParty(); if (!q.reg) continue; out.n++;
      if (q.chal) out.chal[q.chal.type] = (out.chal[q.chal.type] || 0) + 1;
      if (q.reg.withFriends) out.friends++;
      if (q.reg.critic) out.critic++;
      if (q.chars.some((c) => NM.isMinor(c)) && q.order.filter((k) => NM.DISH[k].alcohol || k === 'beer' || k === 'd_draft').length > q.chars.filter((c) => !NM.isMinor(c)).length) out.minorBeer++;
      if (q.chars.length === 1 && NM.isMinor(q.chars[0]) && q.order.some((k) => NM.DISH[k].alcohol || k === 'beer' || k === 'd_draft')) out.minorBeer++;
    }
    return out;
  });
  console.log('party gen', JSON.stringify(r2));
  // 2) 結果頁（模擬常客來訪＋挑戰）
  await p.evaluate(() => { const s = NMPlay.scene(); s.st.regVisits = [{ id: 'azhong', good: true, ch: 'fast', chOk: true, friends: false }, { id: 'luo', good: true, critic: true, ch: 'fire', chOk: false }, { id: 'xiaoan', good: true, friends: true }];
    s.st.mist = { f_shrimp_pepsalt: { burnt: 1, wrong: 0, meh: 2, waste: 0 }, clam_basil: { burnt: 0, wrong: 1, meh: 0, waste: 1 } }; s.st.wrongN = 1; s.st.tipIn = 180; s.st.burnt = 1; s.closeDay('打烊囉'); });
  await p.waitForSelector('#scr-result.on, #scr-result.show, #scr-result:not(.hidden)', { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(4000);
  await p.screenshot({ path: OUT + 'result_v5_top_390x844.png' });
  await p.evaluate(() => { const r = document.querySelector('#scr-result .rbody'); if (r) r.scrollTop = 520; }); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + 'result_v5_mid_390x844.png' });
  await p.evaluate(() => { const r = document.querySelector('#scr-result .rbody'); if (r) r.scrollTop = 99999; }); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + 'result_v5_bottom_390x844.png' });
  const res = await p.evaluate(() => ({ txt: (document.querySelector('#scr-result') || {}).innerText || '', reg: NMGame.S.regulars }));
  console.log('result has tips/comments/mist:', /今日小費/.test(res.txt), /客人留言/.test(res.txt), /失誤明細/.test(res.txt), /常客來訪/.test(res.txt), /解鎖/.test(res.txt));
  console.log('critOk', res.reg.luo && res.reg.luo.critOk, 'azhong aff', res.reg.azhong.aff);
  // 3) 圖鑑
  await p.evaluate(() => { document.querySelector('[data-act="shop"]') && document.querySelector('[data-act="shop"]').click(); }); await p.waitForTimeout(800);
  await p.evaluate(() => { const t = document.querySelector('[data-tab="regulars"]'); t && t.click(); }); await p.waitForTimeout(1200);
  await p.screenshot({ path: OUT + 'regulars_dex_390x844.png' });
  await p.evaluate(() => { const r = document.querySelector('#scr-shop .scroll'); if (r) r.scrollTop = 2600; }); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + 'regulars_dex2_390x844.png' });
  // 4) 店面評論家門檻
  await p.evaluate(() => { const S = NMGame.S; S.regulars.luo.critOk = 1; NMGame.save(); const b = document.querySelector('[data-act="loc"]'); }); 
  console.log('ERRORS', JSON.stringify(errs.slice(0, 8)));
  await b.close();
})();
