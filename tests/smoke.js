const { chromium } = require('playwright-core');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/workspace/night-market-chef/www', SHOTS = '/workspace/night-market-chef-shots';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await new Promise((r) => srv.listen(8099, r));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8099/');
  await sleep(500);
  const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png` });
  const click = async (sel) => { const b = await page.locator(sel + ':visible').first().boundingBox(); if (!b) throw new Error('no box ' + sel); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  const log = (...a) => console.log(...a);

  // 1. 登入獎勵
  await shot('01-home-login');
  await page.getByRole('button', { name: '領取' }).click();
  await sleep(2000);
  await shot('02-home');
  log('coins after login', await page.evaluate(() => NMGame.S.coins));

  // 2. 遊戲 + 教學
  await click('[data-act="play"]'); await sleep(400);
  await shot('03-tutorial');
  for (let i = 0; i < 6; i++) { await page.locator('.modal-btns .btn.gold').click(); await sleep(150); }
  await page.evaluate(() => NMGame.advance(3));
  await shot('04-play-start');

  // 3. 手動互動：點選 + 拖曳
  await click('.ing[data-src="ing:shrimp"]'); log(await page.evaluate(()=>[document.querySelector('.screen.active').id, !!NMGame.R, NMGame.R&&NMGame.R.sel])); await click('.wok[data-src="wok:0"] .pan');
  let st = await page.evaluate(() => NMGame.R.woks[0].state); log('tap place ->', st);
  const ib = await page.locator('.ing[data-src="ing:veg"]').boundingBox(), wb = await page.locator('.wok[data-src="wok:1"] .pan').boundingBox();
  await page.mouse.move(ib.x + 20, ib.y + 20); await page.mouse.down(); await page.mouse.move(ib.x + 40, ib.y - 30, { steps: 4 }); await page.mouse.move(wb.x + wb.width / 2, wb.y + wb.height / 2, { steps: 8 }); await page.mouse.up();
  st = await page.evaluate(() => NMGame.R.woks[1].state); log('drag place ->', st);
  await page.evaluate(() => NMGame.advance(1)); await shot('05-cooking');
  // 讓第 1 鍋燒焦
  await page.evaluate(() => NMGame.advance(8));
  log('wok0 state', await page.evaluate(() => NMGame.R.woks[0].state));
  await shot('06-burnt');
  // 拖到垃圾桶
  const w0 = await page.locator('.wok[data-src="wok:0"] .pan').boundingBox(), tb = await page.locator('#trash').boundingBox();
  await page.mouse.move(w0.x + 20, w0.y + 20); await page.mouse.down(); await page.mouse.move(w0.x + 30, w0.y + 60, { steps: 4 }); await page.mouse.move(tb.x + 20, tb.y + 20, { steps: 8 }); await page.mouse.up();
  log('wok0 after trash', await page.evaluate(() => NMGame.R.woks[0].state));

  // 4. 機器人玩完一天（用真實點擊）
  const plan = () => page.evaluate(() => {
    const R = NMGame.R, D = NM; if (!R || R.over) return null;
    const acts = [];
    const stage = (w) => { if (w.state !== 'cook') return w.state; const c = w.dish.cook * R.cfg.cookMul; return w.t < c * 0.6 ? 'raw' : w.t < c ? 'almost' : 'perfect'; };
    const wanted = {}; R.customers.forEach((c) => c && c.order.forEach((d, k) => { if (!c.got[k]) wanted[d] = (wanted[d] || 0) + 1; }));
    const inWok = {}; R.woks.forEach((w) => { if (w.dish) inWok[w.dish.id] = (inWok[w.dish.id] || 0) + 1; });
    R.woks.forEach((w, i) => { const s = stage(w); if (s === 'burnt') acts.push(['trash', i]); else if (s === 'perfect' && wanted[w.dish.id]) { acts.push(['serve', i]); wanted[w.dish.id]--; } });
    const empty = R.woks.map((w, i) => (w.state === 'empty' ? i : -1)).filter((i) => i >= 0);
    for (const id in wanted) { if (wanted[id] > (inWok[id] || 0) && empty.length) { const i = empty.shift(); acts.push(['cook', i, D.DISH[id].ing]); inWok[id] = (inWok[id] || 0) + 1; } }
    return acts.slice(0, 2);
  });
  let steps = 0;
  while (true) {
    const acts = await plan(); if (acts === null) break;
    for (const a of acts) {
      if (a[0] === 'serve') await click(`.wok[data-src="wok:${a[1]}"] .pan`);
      else if (a[0] === 'trash') { await click(`.wok[data-src="wok:${a[1]}"] .pan`); await click('#trash'); }
      else if (a[0] === 'cook') { for (const ing of a[2]) { await click(`.ing[data-src="ing:${ing}"]`); await click(`.wok[data-src="wok:${a[1]}"] .pan`); } }
    }
    await page.evaluate(() => NMGame.advance(0.6)); steps++;
    if (steps === 60) await shot('07-play-mid');
    if (steps > 400) break;
  }
  await sleep(1200);
  await shot('08-result');
  const res = await page.evaluate(() => ({ S: NMGame.S }));
  log('after day: day', res.S.day, 'coins', res.S.coins, 'xp', res.S.xp, 'stars', JSON.stringify(res.S.stars), 'served', res.S.stats.served, 'perfect', res.S.stats.perfect, 'burnt', res.S.stats.burnt);

  // 5. 雙倍獎勵廣告（模擬）
  const before = res.S.coins;
  await click('[data-act="double"]'); await sleep(300); await shot('09-mock-ad');
  await sleep(2300); await page.locator('#mk-ok').click(); await sleep(300);
  log('double coins delta', (await page.evaluate(() => NMGame.S.coins)) - before);

  // 6. 商店 + IAP 模擬
  await click('[data-act="shop"]'); await sleep(200);
  await page.evaluate(() => { NMGame.S.coins += 1000; });
  await click('[data-tab="up"]');
  await click('[data-buy="stove"]'); await sleep(100); await shot('10-shop-upgrades');
  await click('[data-tab="iap"]'); await sleep(200); await shot('11-shop-iap');
  await click('[data-iap="recipes"]'); await sleep(200); await page.locator('#mk-ok').click(); await sleep(300);
  log('recipes owned', await page.evaluate(() => NMGame.S.iap.recipes));
  await click('[data-iap="deluxe"]'); await sleep(200); await page.locator('#mk-ok').click(); await sleep(300);
  log('deluxe', await page.evaluate(() => [NMGame.S.iap.premium, NMGame.S.coins]));
  await click('[data-theme="neon"]'); await sleep(200); await shot('12-shop-neon');
  // 7. 場地 / 任務
  await click('[data-act="home"]'); await sleep(200);
  await click('[data-act="loc"]'); await sleep(200); await shot('13-locations');
  await page.evaluate(() => { NMGame.S.xp = 1000; NMGame.S.coins += 5000; });
  await click('[data-act="home"]'); await click('[data-act="loc"]');
  await click('[data-locbuy="1"]'); await sleep(200); await click('[data-locbuy="2"]'); await sleep(200); await click('[data-locbuy="3"]'); await sleep(300); await shot('14-locations-unlocked');
  await click('[data-act="home"]'); await click('[data-act="missions"]'); await sleep(200); await shot('15-missions');
  await click('[data-act="home"]'); await sleep(200); await shot('16-home-rank');
  // 8. 海港餐廳實玩（全食譜、combo）
  await click('[data-act="play"]'); await sleep(300);
  await page.evaluate(() => NMGame.advance(20));
  const comboTest = await page.evaluate(() => { const R = NMGame.R; return { cust: R.customers.filter(Boolean).length, woks: R.woks.length, ings: document.querySelectorAll('.ing').length }; });
  log('harbor', JSON.stringify(comboTest));
  await click('.ing[data-src="ing:crab"]'); await click('.wok[data-src="wok:0"] .pan');
  await click('.ing[data-src="ing:egg"]'); await click('.wok[data-src="wok:0"] .pan');
  log('combo dish', await page.evaluate(() => NMGame.R.woks[0].dish && NMGame.R.woks[0].dish.name));
  await page.evaluate(() => NMGame.advance(2)); await shot('17-harbor-play');
  // 暫停 + 耐心廣告
  await click('#btn-ad-pat'); await sleep(200);
  log('ad pat button hidden?', await page.evaluate(() => document.getElementById('btn-ad-pat').classList.contains('hidden')));
  await page.evaluate(() => { window.__NM_AUTOAPPROVE = true; });
  // 存檔持久
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nmchef_save_v1')).day);
  log('saved day', saved);
  await page.reload(); await sleep(500);
  log('after reload day', await page.evaluate(() => NMGame.S.day), 'loc', await page.evaluate(() => NMGame.S.loc), 'premium', await page.evaluate(() => NMGame.S.iap.premium));
  log('ERRORS:', errors.length, JSON.stringify(errors));
  await br.close(); srv.close();
})().catch((e) => { console.error('TEST FAIL', e); process.exit(1); });
