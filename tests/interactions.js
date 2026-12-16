// 玩法交互檢查（v7.0 RC，2026-12-16）：隨機產生 400 組存檔狀態（天數、店面、設備、學會的菜、主打菜、行銷、邀約、辦桌、派駐、裝潢），
// 檢查當天設定不會出現「做不出來的菜」，再挑 24 組真的開店，確認前幾組客人點的菜都能做。
const { launchProfile, gotoReady } = require('./lib/pw');
const URL = process.env.URL || 'http://localhost:8080/index.html';
(async () => {
  const { browser, page, errs } = await launchProfile({ name: 'interactions', engine: 'chromium', vw: 390, vh: 664, hasTouch: true });
  let bad = [];
  try {
    await gotoReady(page, URL);
    const res = await page.evaluate(() => {
      const D = NM, S = NMGame.S, out = { n: 0, banq: 0, inv: 0, disp: 0, issues: [] };
      let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; const pick = (a) => a[Math.floor(rnd() * a.length)];
      const snap = JSON.stringify(S);
      const stOk = (c, st) => st === 'wok' ? c.nWoks > 0 : st === 'fryer' ? c.nFry > 0 : st === 'steamer' ? c.nSteam > 0 : st === 'stew' ? c.nStew > 0 : st === 'cold' ? c.nCold > 0 : true;
      for (let i = 0; i < 400; i++) {
        const fresh = JSON.parse(snap); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, fresh);
        S.day = 1 + Math.floor(rnd() * 120); const top = Math.floor(rnd() * D.LOCS.length); S.locs = [...Array(top + 1).keys()]; S.loc = Math.floor(rnd() * (top + 1));
        S.xp = Math.floor(rnd() * 60000); S.coins = Math.floor(rnd() * 50000);
        for (const k of ['fryer', 'steamer', 'stew', 'cold']) if (k in S.up) S.up[k] = rnd() < .5 ? 1 : 0;
        S.up.woks = Math.floor(rnd() * 3); for (const k of ['helper', 'waiter', 'cook2']) S.up[k] = rnd() < .5 ? 1 + Math.floor(rnd() * 2) : 0;
        for (const d of D.DISHES) if (!d.premium && rnd() < .6) { S.owned[d.id] = 1; S.learned[d.id] = 1; }
        for (const g of D.REGULARS) if (rnd() < .5) S.regulars[g.id] = { visits: 3, aff: Math.floor(rnd() * 5) };
        S.ops = D.ops.make(); S.ops.invite = rnd() < .5 ? pick(Object.keys(D.ops.stories)) : null; if (S.ops.invite && rnd() < .7) for (const g of D.ops.stories[S.ops.invite].pair) S.regulars[g] = { visits: 3, aff: 3 }; if (S.ops.invite && rnd() < .7) for (const k of D.ops.stories[S.ops.invite].menu) { S.owned[k] = S.learned[k] = 1; }
        for (const k of Object.keys(D.ops.jobs)) if (rnd() < .5) S.ops.branches[k] = pick(S.locs);
        S.ops.rooms[S.loc] = { wall: Math.floor(rnd() * 2), lamp: Math.floor(rnd() * 2) };
        S.boost = rnd() < .2 ? { id: 'test', mul: 1.2, tip: 0 } : null;
        const menuAll = NMGame.menuDishes(); S.plan = { day: S.day, ids: menuAll.slice(0, 3) };
        const bq = rnd() < .5 ? pick(Object.keys(D.ops.banquets)) : undefined;
        let c; try { c = NMGame.dayConfig(bq); } catch (e) { out.issues.push(i + ' dayConfig 例外 ' + e.message); continue; }
        if (!c) { if (bq === undefined) out.issues.push(i + ' 一般營業回傳 null'); continue; }
        out.n++;
        const food = c.menu.filter((k) => D.DISH[k] && !D.DISH[k].drink && !D.DISH[k].beer);
        for (const k of food) { const d = D.DISH[k]; if (!stOk(c, d.station)) out.issues.push(i + ' 菜單有沒設備的菜 ' + k + '/' + d.station + (c.banquet ? ' 辦桌' : '') + (c.invite && c.invite.menu.includes(k) ? ' 邀約' : '')); if (!S.learned[k]) out.issues.push(i + ' 菜單有沒學的菜 ' + k); }
        for (const k of c.featured || []) if (!c.menu.includes(k)) out.issues.push(i + ' 主打菜不在菜單 ' + k + (c.banquet ? '（辦桌日）' : '（一般日）'));
        if (c.banquet) { out.banq++; if (c.regulars.length) out.issues.push(i + ' 辦桌有常客'); if (c.event) out.issues.push(i + ' 辦桌有特殊日'); if (S.day < c.banquet.days) out.issues.push(i + ' 辦桌天數不足'); }
        if (c.invite) { out.inv++; if (!c.invite.menu.every((k) => c.menu.includes(k))) out.issues.push(i + ' 邀約菜不在菜單'); }
        for (const x of c.dispatch) { out.disp++; if (c[x.k] !== 0 || x.k in c.specialties) out.issues.push(i + ' 派駐員工仍在本店 ' + x.k); if (x.to === S.loc) out.issues.push(i + ' 派到本店'); }
        if (JSON.stringify(c.room) !== JSON.stringify(S.ops.rooms[S.loc] || {})) out.issues.push(i + ' 裝潢不是本店的');
        if (c.regulars.some((g) => g.minor && D.DISH[g.fav] && D.DISH[g.fav].beer)) out.issues.push(i + ' 未成年常客愛喝啤酒');
      }
      const fresh = JSON.parse(snap); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, fresh);
      return out;
    });
    console.log('隨機狀態', JSON.stringify({ n: res.n, banquets: res.banq, invites: res.inv, dispatch: res.disp, issues: res.issues.length }));
    bad.push(...res.issues);
    // 真的開店：檢查客人點的菜
    for (let j = 0; j < 24; j++) {
      const r = await page.evaluate((j) => {
        const D = NM, S = NMGame.S; let seed = 100 + j; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
        S.day = 5 + Math.floor(rnd() * 80); S.locs = [0, 1, 2, 3, 4]; S.loc = Math.floor(rnd() * 5); S.xp = 50000;
        for (const k of ['fryer', 'steamer', 'stew', 'cold']) if (k in S.up) S.up[k] = rnd() < .5 ? 1 : 0; S.up.woks = 1 + Math.floor(rnd() * 2);
        for (const d of D.DISHES) { if (!d.premium && rnd() < .5) S.owned[d.id] = S.learned[d.id] = 1; }
        for (const k of ['veg', 'clam', 'cabbage', 'shrimp', 'rice_garlic']) S.owned[k] = S.learned[k] = 1;
        S.ops.invite = j % 3 === 0 ? 'night' : null; S.regulars.ahsheng = { visits: 3, aff: 3 }; S.regulars.azhong = { visits: 3, aff: 3 }; S.boost = null;
        const bq = j % 4 === 1 ? 'temple' : j % 4 === 2 ? 'wedding' : undefined;
        NMGame.startDay(true, bq); return bq || (S.ops.invite ? 'invite' : 'normal');
      }, j);
      await page.waitForFunction(() => NMPlay.scene()?.sys.isActive() && NMPlay.scene().mode === 'day', null, { timeout: 30000 });
      await page.evaluate(() => NMPlay.setSpeed(8));
      await page.waitForFunction(() => NMPlay.scene().parties.length >= 2 || NMPlay.scene().st.time > 60, null, { timeout: 60000 }).catch(() => {});
      const chk = await page.evaluate(() => { const s = NMPlay.scene(), c = s.cfg, D = NM; const stOk = (st) => st === 'wok' ? c.nWoks > 0 : st === 'fryer' ? c.nFry > 0 : st === 'steamer' ? c.nSteam > 0 : st === 'stew' ? c.nStew > 0 : st === 'cold' ? c.nCold > 0 : true; const orders = s.parties.flatMap((p) => p.order); const badO = orders.filter((k) => !D.DISH[k] || (!D.DISH[k].drink && !D.DISH[k].beer && (!stOk(D.DISH[k].station) || !c.menu.includes(k)))); const minorBeer = s.parties.filter((p) => p.minor && p.order.some((k) => D.DISH[k] && D.DISH[k].beer)).length; s.closeDay('測試'); return { orders: orders.length, badO, minorBeer }; });
      if (chk.badO.length) bad.push('開店 ' + j + ' ' + r + ' 點了做不出來的菜 ' + chk.badO.join(','));
      if (chk.minorBeer) bad.push('開店 ' + j + ' 未成年點啤酒');
      await page.waitForSelector('#scr-result.active', { timeout: 20000 }).catch(() => {});
    }
  } catch (e) { bad.push('CRASH ' + (e.stack || e)); }
  if (errs.length) bad.push(...errs.slice(0, 5));
  console.log(bad.length ? 'FAIL\n' + [...new Set(bad)].slice(0, 30).join('\n') : 'PASS interactions 400 狀態＋24 次開店，沒有做不出來的菜、沒有頁面錯誤');
  await browser.close(); process.exit(bad.length ? 1 : 0);
})();
