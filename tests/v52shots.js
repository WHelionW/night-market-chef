// Viewport shots of the play scene with many tickets, 2 woks, tank, tabs.
// Usage: URL=http://localhost:8766/index.html TAG=before node tests/v52shots.js
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const TAG = process.env.TAG || 'after';
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v5_2/';
const VIEWS = [
  { w: 390, h: 664, name: '390x664' },
  { w: 375, h: 667, name: '375x667' },
  { w: 390, h: 844, name: '390x844' },
];
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const V of VIEWS) {
    const p = await (await b.newContext({ viewport: { width: V.w, height: V.h }, deviceScaleFactor: 3, serviceWorkers: 'block' })).newPage();
    p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
    await p.evaluate(() => {
      const S = NMGame.S;
      S.day = 32; S.xp = 20000; S.coins = 50000; S.loc = 0;
      S.up.woks = 1; S.up.fryer = 1; S.up.tableN = 3; S.up.tables = 1;
      ['veg','clam','cabbage','shrimp','hardclam','squid','chive','oyster','beer'].forEach((id) => { S.owned[id] = 1; S.learned[id] = 1; });
      // more menu dishes
      NM.DISHES.slice(0, 20).forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
      S.hints = { drag: 1, oil: 1, toss: 1, plate: 1, tab: 1, season: 1 };
      NMGame.save();
    });
    await p.evaluate(() => NMGame.startDay(true));
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.woks && s.woks.length; }, null, { timeout: 30000 });
    await p.waitForTimeout(400);
    await p.evaluate(async () => {
      const s = NMPlay.scene();
      s.paused = true; s.time.timeScale = 0;
      try { s.tweens.killAll(); } catch (e) {}
      s.clearHint && s.clearHint();
      // Build 4 waiting tickets like the iPhone shot
      (s.parties || []).slice().forEach((p) => { if (p.ticket) { p.ticket.destroy(); p.ticket = null; } p.state = 'gone'; });
      s.parties = [];
      const menus = [
        ['beer', 'veg', 'clam'],
        ['veg_garlic', 'cabbage', 'clam'],
        ['shrimp', 'hardclam_basil', 'beer'],
        ['chive_chili', 'oyster'],
      ];
      const regs = [null, (s.cfg.regulars && s.cfg.regulars.find((g) => g.critic)) || { name: '評論家羅老師', char: 'rcritic', critic: true }, null, null];
      s.tables.forEach((t, i) => {
        if (i >= menus.length) return;
        const order = menus[i].filter((k) => NM.DISH[k]);
        const p = {
          t: i, no: 3 + i, order, got: order.map(() => false), state: 'wait',
          pat: 70, patMax: 90, members: [], size: order.length > 2 ? 2 : 1,
          chars: ['lady', 'office'], reg: regs[i],
        };
        if (s.tables[i]) { s.tables[i].party = p; s.tables[i].reserved = true; }
        s.parties.push(p);
        s.makeTicket(p);
      });
      s.layoutTickets();
      // select 炒空心菜 on ticket 3-like
      const p0 = s.parties[0];
      const ki = p0.order.indexOf('veg') >= 0 ? p0.order.indexOf('veg') : 0;
      s.sel = { p: p0, k: ki };
      s.rcSig = ''; s.dirtyRecipe = true; s.drawRecipe();
      if (s.view !== 'wok') s.switchView('wok', true);
    });
    await p.waitForTimeout(200);
    const pref = `${OUT}${TAG}_${V.name}`;
    await p.screenshot({ path: `${pref}_full.png` });
    // also switch to fryer for handle shot
    await p.evaluate(() => { const s = NMPlay.scene(); if (s.views.fryer) s.switchView('fryer', true); });
    await p.waitForTimeout(200);
    await p.screenshot({ path: `${pref}_fryer.png` });
    await p.evaluate(() => { const s = NMPlay.scene(); if (s.views.wok) s.switchView('wok', true); });
    console.log('wrote', pref);
    await p.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
