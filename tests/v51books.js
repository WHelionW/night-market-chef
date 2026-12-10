// 稽核食譜書、常客圖鑑：DOM 圖都要載入；遊戲內 Phaser 貼圖不得是 __MISSING
const { chromium } = require('playwright-core');
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v5_1/';
const URL = process.env.URL || 'http://localhost:8765/index.html';
const TAG = process.env.TAG || 'books';
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const http404 = []; const pageErrs = [];
  p.on('pageerror', (e) => pageErrs.push(String(e)));
  p.on('response', (r) => { if (r.url().includes('/assets/') && r.status() >= 400) http404.push(r.status() + ' ' + r.url()); });
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.NMGame, null, { timeout: 30000 });
  await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.NMGame && NMGame.S, null, { timeout: 30000 });
  await p.evaluate(() => {
    const S = NMGame.S;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    NM.REGULARS.forEach((g) => { S.regulars[g.id] = { visits: 3, aff: 7 }; });
    S.xp = 30000; S.coins = 900000; S.day = 30;
    S.up.fryer = 4; S.up.steamer = 4; S.up.stew = 4;
    NMGame.save();
  });
  await p.evaluate(() => NMGame.renderShop());
  await p.waitForTimeout(300);
  await p.click('[data-tab="recipes"]');
  await p.waitForTimeout(500);
  const scan = () => p.evaluate(() => {
    const root = document.querySelector('#scr-shop .scroll') || document.querySelector('#scr-shop');
    return [...root.querySelectorAll('img')].map((im) => ({ src: im.getAttribute('src'), w: im.naturalWidth, cw: im.clientWidth, ok: im.complete && im.naturalWidth > 0 && im.clientWidth > 0 }));
  });
  await p.screenshot({ path: `${OUT}${TAG}_recipes_top.png` });
  // 捲到炒飯、蒸籠，各拍一張
  await p.evaluate(() => {
    const r = document.querySelector('#scr-shop .scroll');
    const t = [...r.querySelectorAll('h4')].find((h) => h.textContent.includes('炒飯'));
    if (t) r.scrollTop = t.closest('.card').offsetTop - 80;
  });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}${TAG}_recipes_rice.png` });
  for (let i = 0; i < 10; i++) await p.evaluate(() => { const r = document.querySelector('#scr-shop .scroll'); if (r) r.scrollTop += 600; });
  await p.waitForTimeout(300);
  const recImgs = await scan();
  await p.screenshot({ path: `${OUT}${TAG}_recipes_end.png` });
  await p.click('[data-tab="regulars"]');
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${OUT}${TAG}_regulars_top.png` });
  for (let i = 0; i < 12; i++) await p.evaluate(() => { const r = document.querySelector('#scr-shop .scroll'); if (r) r.scrollTop += 700; });
  await p.waitForTimeout(300);
  const regImgs = await scan();
  await p.screenshot({ path: `${OUT}${TAG}_regulars_end.png` });

  const expect = await p.evaluate(() => {
    const dishes = NM.DISHES.map((d) => 'assets/' + NM.dishImg(d) + '.webp');
    if (NM.DISH.beer) dishes.push('assets/' + NM.dishImg(NM.DISH.beer) + '.webp');
    const regs = NM.REGULARS.map((g) => 'assets/c_' + g.char + '_walk.webp');
    return { dishes: [...new Set(dishes)], regs };
  });
  const have = new Set([...recImgs, ...regImgs].map((x) => x.src));
  const missDish = expect.dishes.filter((s) => !have.has(s));
  const missReg = expect.regs.filter((s) => !have.has(s));
  const broken = [...recImgs, ...regImgs].filter((x) => !x.ok);

  // Phaser 貼圖：開店後每一道菜、每一位常客的三姿勢都要存在
  await p.evaluate(() => { NMGame.startDay(true); });
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready && NMPlay.scene && NMPlay.scene(), null, { timeout: 30000 });
  await p.waitForTimeout(800);
  const tex = await p.evaluate(() => {
    const s = NMPlay.scene(), miss = [];
    const check = (k) => { if (!k) return; const t = s.textures.get(k); if (!s.textures.exists(k) || !t || t.key === '__MISSING' || (t.source && t.source[0] && t.source[0].glTexture === null && !t.source[0].image)) miss.push(k); };
    NM.DISHES.forEach((d) => check(NM.dishImg(d)));
    if (NM.DISH.beer) check(NM.dishImg(NM.DISH.beer));
    NM.REGULARS.forEach((g) => ['walk', 'sit', 'eat'].forEach((e) => check('c_' + g.char + '_' + e)));
    return { miss, nTex: Object.keys(s.textures.list).length };
  });

  const fail = [];
  if (broken.length) fail.push('broken imgs: ' + broken.map((x) => x.src + ' nat=' + x.w + ' css=' + x.cw).join(', '));
  if (missDish.length) fail.push('recipes missing ' + missDish.join(', '));
  if (missReg.length) fail.push('regulars missing ' + missReg.join(', '));
  if (tex.miss.length) fail.push('phaser __MISSING ' + tex.miss.join(', '));
  if (http404.length) fail.push('http ' + http404.join(', '));
  if (pageErrs.length) fail.push('page ' + pageErrs[0]);
  console.log(JSON.stringify({ rec: recImgs.length, reg: regImgs.length, missDish, missReg, broken, tex, http404, pageErrs }, null, 2));
  console.log(fail.length ? 'FAIL ' + fail.join(' | ') : 'PASS books images');
  await b.close();
  process.exit(fail.length ? 1 : 0);
})();
