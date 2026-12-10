const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = '/workspace/night-market-chef-shots/v5_3/';
const VIEWS = [
  { w: 390, h: 664, name: '390x664' },
  { w: 375, h: 667, name: '375x667' },
  { w: 390, h: 844, name: '390x844' },
];
function tidy(sExpr) {
  return `(() => {
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    s.clearHint && s.clearHint();
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店/.test(String(o.text))) o.destroy(); });
  })()`;
}
async function boot(browser, V, extra) {
  const p = await (await browser.newContext({ viewport: { width: V.w, height: V.h }, deviceScaleFactor: 3, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => console.log('ERR', V.name, e.message));
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate((extra) => {
    const S = NMGame.S;
    S.day = 32; S.xp = 20000; S.coins = 50000; S.loc = 0;
    S.up.woks = extra.woks || 1; S.up.fryer = 1; S.up.tableN = 3; S.up.tables = 1;
    NM.DISHES.slice(0, 24).forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    ['veg','clam','cabbage','shrimp','hardclam','squid','chive','oyster','beer'].forEach((id) => { S.owned[id] = 1; S.learned[id] = 1; });
    S.hints = { drag: 1, oil: 1, toss: 1, plate: 1, tab: 1, season: 1 };
    NMGame.save();
  }, extra || {});
  await p.evaluate(() => NMGame.startDay(true));
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.woks && s.woks.length; }, null, { timeout: 30000 });
  await p.waitForTimeout(280);
  return p;
}
async function seedTickets(p) {
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    s.clearHint && s.clearHint();
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店/.test(String(o.text))) o.destroy(); });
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
    const p0 = s.parties[0];
    const ki = p0.order.indexOf('veg') >= 0 ? p0.order.indexOf('veg') : 0;
    s.sel = { p: p0, k: ki };
    s.rcSig = ''; s.dirtyRecipe = true; s.drawRecipe();
    if (s.view !== 'wok') s.switchView('wok', true);
  });
  await p.waitForTimeout(180);
}

async function handleBoxes(p, kind) {
  return p.evaluate((kind) => {
    const s = NMPlay.scene(), c = document.querySelector('#stage canvas'), r = c.getBoundingClientRect(), k = r.width / NMPlay.game.config.width;
    const T = (x, y, w, h) => ({ x: r.left + (x - w / 2) * k, y: r.top + (y - h / 2) * k, width: w * k, height: h * k });
    if (kind === 'wok') return s.woks.map((w) => { const b = w.wokImg.getBounds(); return T(b.right - 30 * w.sz, b.top + b.height * 0.3, 90 * w.sz, b.height * 0.75); });
    return s.fryers.map((f) => { const b = f.bImg.getBounds(); return T(b.right - b.width * 0.25, b.top + b.height * 0.22, b.width * 0.6, b.height * 0.55); });
  }, kind);
}
async function zoomShots(p, kind, pref) {
  const bx = await handleBoxes(p, kind);
  for (let i = 0; i < bx.length; i++) await p.screenshot({ path: `${pref}_${kind}${i}_handle.png`, clip: bx[i] });
}
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const V of VIEWS) {
    const p = await boot(b, V, { woks: 1 });
    await seedTickets(p);
    const pref = `${OUT}${process.env.TAG||'after'}_${V.name}`;
    await p.screenshot({ path: `${pref}_full.png` }); await zoomShots(p, 'wok', pref + '_w2');
    const info = await p.evaluate(() => {
      const s = NMPlay.scene();
      return {
        nWok: s.woks.length, wokSz: s.woks[0] && +s.woks[0].sz.toFixed(3),
        tkMax: s.tkMaxScroll, nTk: s.parties.filter(x => x.ticket).length,
        tws: s.parties.map(x => x.tw), rcH: s.L.rcH, workTop: s.L.workTop,
        hasSign: (s.children.list || []).some(o => o.text === '活海鮮'),
      };
    });
    console.log('2wok', V.name, JSON.stringify(info));
    await p.evaluate(() => {
      const s = NMPlay.scene();
      s.tkScroll = Math.round((s.tkMaxScroll || 0) * 0.45);
      s.applyTkScroll(false);
    });
    await p.screenshot({ path: `${pref}_scrolled.png` });
    await p.evaluate(() => { const s = NMPlay.scene(); s.openTicketModal(s.parties[1], 0); });
    await p.waitForTimeout(120);
    await p.screenshot({ path: `${pref}_modal.png` });
    await p.evaluate(() => { const s = NMPlay.scene(); s.closeTicketModal(); if (s.views.fryer) s.switchView('fryer', true); });
    await p.waitForTimeout(180);
    await p.screenshot({ path: `${pref}_fryer.png` }); await zoomShots(p, 'fry', pref);
    await p.close();

    const p4 = await boot(b, V, { woks: 3 });
    await seedTickets(p4);
    await p4.screenshot({ path: `${pref}_woks4.png` }); await zoomShots(p4, 'wok', pref + '_w4');
    const info4 = await p4.evaluate(() => {
      const s = NMPlay.scene();
      return { nWok: s.woks.length, sz: s.woks[0] && +s.woks[0].sz.toFixed(3), xs: s.woks.map(w => Math.round(w.x)), ys: s.woks.map(w => Math.round(w.y)) };
    });
    console.log('4wok', V.name, JSON.stringify(info4));
    await p4.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
