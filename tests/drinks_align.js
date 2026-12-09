// 飲料頁對齊：每件出餐物的不透明著地 bbox 必須落在自己的影子上（誤差 ≤1 遊戲像素），
// 並檢查拉霸／開瓶器對稱、提示置中、冰箱／常溫按鈕置中等距。
// 用法：OUT=/opt/cursor/artifacts URL=http://localhost:8765/index.html node tests/drinks_align.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const { execFileSync } = require('child_process');
const path = require('path');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
fs.mkdirSync(OUT, { recursive: true });

const LIM = 1.1;

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });

  const boot = async (fridge) => {
    await p.evaluate((fridge) => {
      const S = NMGame.S, D = NM;
      D.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
      S.day = 8; S.xp = 800; S.menuAll = true; S.coins = 5000; S.hints = {};
      S.up.fridge = fridge;
      NMGame.save(); NMGame.startDay(true);
    }, fridge);
    await p.waitForFunction((n) => {
      const s = NMPlay.scene();
      return s && s.st && s.st.time > 0.2 && s.draft && s.beerSlots && s.beerSlots.length >= n;
    }, fridge >= 1 ? 2 : 1, { timeout: 30000 });
    await p.evaluate(() => { const s = NMPlay.scene(); s.switchView('drinks', true); NMPlay.setSpeed(0); });
    await p.waitForTimeout(200);
  };

  const layout = () => p.evaluate(() => {
    const s = NMPlay.scene(), W = 720, L = s.L;
    const tap = s.draft, op = s.opener;
    const texts = [];
    const walk = (o) => {
      if (!o) return;
      if (o.type === 'Text' && o.text && /生啤|瓶裝|倒到綠線/.test(o.text)) texts.push(o);
      if (o.list) o.list.forEach(walk);
    };
    walk({ list: s.children.list });
    const tip = texts.sort((a, b) => a.y - b.y)[0];
    const tipB = tip && tip.getBounds();
    const beer = s.tools.beer, soda = s.tools.d_soda;
    const tray = s.drinkTray;
    const btn = (sl) => {
      if (!sl) return null;
      const lb = sl.lbl && sl.lbl.getBounds();
      return {
        k: sl.k, x: +sl.x.toFixed(2), y: +sl.y.toFixed(2), w: sl.w, h: sl.h,
        lblDx: lb ? +(lb.centerX - sl.x).toFixed(2) : null,
        lblDy: lb ? +(lb.centerY - (sl.y + sl.h / 2 - 13)).toFixed(2) : null,
      };
    };
    const gap = beer && soda ? +(soda.x - beer.x).toFixed(2) : null;
    const pairMid = beer && soda ? +((beer.x + soda.x) / 2).toFixed(2) : null;
    const panelMid = tray ? +(tray.fx + tray.fw / 2).toFixed(2) : null;
    const tapX = tap ? tap.x : null, openX = op ? op.x : (s.openerHome && s.openerHome.x);
    return {
      W, slots: s.beerSlots.length,
      tapX, openX, tapOpenMid: tapX != null && openX != null ? +((tapX + openX) / 2).toFixed(2) : null,
      tapOpenSym: tapX != null && openX != null ? +Math.abs((tapX + openX) / 2 - W / 2).toFixed(2) : null,
      tapW: tap && tap.w, openW: 124,
      hintX: tip ? +tip.x.toFixed(2) : null,
      hintCx: tipB ? +tipB.centerX.toFixed(2) : null,
      hintOff: tipB ? +Math.abs(tipB.centerX - W / 2).toFixed(2) : 99,
      hintInGap: tipB && tap && openX ? tipB.x > tap.x + (tap.w || 124) / 2 + 4 && tipB.x + tipB.width < openX - 62 : false,
      beer: btn(beer), soda: btn(soda), gap, pairMid, panelMid,
      pairOff: pairMid != null && panelMid != null ? +Math.abs(pairMid - panelMid).toFixed(2) : null,
      sameW: beer && soda ? beer.w === soda.w : null,
      shadows: s.beerSlots.map((sl) => ({ i: sl.i, x: sl.x, y: sl.y, shadowX: s.slotShadowX(sl), shadowY: s.slotShadowY(sl) })),
    };
  });

  const slotReport = () => p.evaluate(() => {
    const s = NMPlay.scene();
    return s.beerSlots.map((sl) => {
      const shadowX = s.slotShadowX(sl), shadowY = s.slotShadowY(sl);
      let img = sl.img, kind = sl.drink || (sl.draft || sl.state === 'pouring' ? 'mug' : sl.state);
      if (img && img.list && img.list[0] && img.list[0].texture) { img = img.list[0]; kind = 'mug'; }
      if (!img || !img.texture) return { i: sl.i, state: sl.state, kind, empty: true };
      const footX = s.slotArtFootX(img), bot = s.slotArtBottomY(img), boxX = s.slotArtBoxCenterX(img);
      const b = img.getBounds();
      return {
        i: sl.i, state: sl.state, kind, key: img.texture.key,
        shadowX, shadowY, footX: +footX.toFixed(2), boxX: +boxX.toFixed(2), bottom: +bot.toFixed(2),
        dx: +Math.abs(footX - shadowX).toFixed(2),
        dy: +Math.abs(bot - shadowY).toFixed(2),
        boundsW: +b.width.toFixed(1), boundsH: +b.height.toFixed(1),
        pouring: sl.state === 'pouring',
      };
    });
  });

  const shotRegions = () => p.evaluate(() => {
    const s = NMPlay.scene();
    const c = document.querySelector('#stage canvas').getBoundingClientRect();
    const k = c.width / 720, dsf = window.devicePixelRatio || 1;
    const toS = (gx) => (c.left + gx * k) * dsf;
    const items = [];
    s.beerSlots.forEach((slot) => {
      if (!slot.img) return;
      const img = (slot.img.list && slot.img.list[0] && slot.img.list[0].texture) ? slot.img.list[0] : slot.img;
      if (!img || !img.texture) return;
      const b = img.getBounds();
      items.push({
        name: (slot.draft || slot.state === 'pouring') ? 'mug' : (slot.drink === 'd_soda' ? 'soda' : 'beer'),
        x: Math.floor(toS(b.x) - 4), y: Math.floor(toS(b.y) - 4),
        w: Math.ceil(b.width * k * dsf + 8), h: Math.ceil((b.height + 10) * k * dsf),
        shadowX: +s.slotShadowX(slot).toFixed(2),
        shadowY: +s.slotShadowY(slot).toFixed(2),
        footX: +s.slotArtFootX(img).toFixed(2),
      });
    });
    return { items, k, dsf, canvasLeft: c.left, canvasTop: c.top };
  });

  const measurePng = (png, regions) => {
    const raw = execFileSync('python3', [path.join(__dirname, 'opaque_bottom.py'), png, JSON.stringify({ regions })], { encoding: 'utf8' });
    return JSON.parse(raw);
  };

  const place = (fn, slotI) => p.evaluate(({ fn, slotI }) => {
    const s = NMPlay.scene();
    const sl = s.beerSlots[slotI];
    s[fn].call(s, sl);
    if (sl.img && sl.img.texture) { s.tweens.killTweensOf(sl.img); s.fitSlotDrink(sl.img, sl); }
    if (fn === 'placeBeer') s.openBeer(sl);
    s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
  }, { fn, slotI });

  const pourMid = () => p.evaluate(() => {
    const s = NMPlay.scene();
    s.pourStart();
    const P = NM.DRAFT;
    while (s.draft.pouring && s.draft.f < (P.perfect[0] + P.perfect[1]) / 2) s.stepDraft(1 / 60);
    s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
  });

  const clear = () => p.evaluate(() => {
    const s = NMPlay.scene();
    s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
    if (s.draft && s.draft.stage && s.draft.stage.active) s.draftHideStage();
  });

  const rows = [];
  const failRow = (row) => row.dx > LIM || row.dy > LIM;
  let fail = 0;
  const lines = [];

  const addRows = (label, list) => {
    list.forEach((r) => {
      if (r.empty) return;
      const row = { label, ...r };
      rows.push(row);
      const bad = failRow(row);
      if (bad) fail++;
      lines.push(`${bad ? 'FAIL' : 'OK  '} ${label} i${r.i} ${r.kind}/${r.key} footΔx=${r.dx} botΔy=${r.dy} (lim ${LIM})`);
    });
  };

  await boot(0);
  const lay1 = await layout();
  const cratePanel = `${OUT}/drinks_align_crate_390x844.png`;
  await p.screenshot({ path: cratePanel });

  await clear();
  await pourMid();
  addRows('1-slot pouring mug', await slotReport());
  const onePourPath = `${OUT}/drinks_align_1slot_pouring_390x844.png`;
  await p.screenshot({ path: onePourPath });
  await p.evaluate(() => {
    const s = NMPlay.scene();
    if (s.draft && s.draft.pouring) s.pourEnd();
    s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
  });
  addRows('1-slot finished mug', await slotReport());
  const oneMugPath = `${OUT}/drinks_align_1slot_mug_390x844.png`;
  await p.screenshot({ path: oneMugPath });

  await clear();
  await place('placeBeer', 0);
  addRows('1-slot beer', await slotReport());
  const oneBeerPath = `${OUT}/drinks_align_1slot_beer_390x844.png`;
  await p.screenshot({ path: oneBeerPath });

  await clear();
  await place('placeSoda', 0);
  addRows('1-slot soda', await slotReport());
  const oneSodaPath = `${OUT}/drinks_align_1slot_soda_390x844.png`;
  await p.screenshot({ path: oneSodaPath });

  await boot(1);
  const lay2 = await layout();
  const fridgePanel = `${OUT}/drinks_align_fridge_390x844.png`;
  await p.screenshot({ path: fridgePanel });

  await clear();
  await place('placeBeer', 0);
  await pourMid();
  addRows('2-slot pouring+beer', await slotReport());
  const pairPourPath = `${OUT}/drinks_align_2slot_pouring_390x844.png`;
  await p.screenshot({ path: pairPourPath });
  const pairPourRegions = await shotRegions();
  await p.evaluate(() => {
    const s = NMPlay.scene();
    if (s.draft && s.draft.pouring) s.pourEnd();
    s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
  });
  addRows('2-slot mug+beer', await slotReport());
  const pairPath = `${OUT}/drinks_align_2slot_mug_beer_390x844.png`;
  await p.screenshot({ path: pairPath });
  const pairRegions = await shotRegions();

  await clear();
  await place('placeSoda', 0);
  await pourMid();
  await p.evaluate(() => {
    const s = NMPlay.scene();
    if (s.draft && s.draft.pouring) s.pourEnd();
    s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
  });
  addRows('2-slot mug+soda', await slotReport());
  const sodaPath = `${OUT}/drinks_align_2slot_mug_soda_390x844.png`;
  await p.screenshot({ path: sodaPath });

  const pngPair = measurePng(pairPath, pairRegions.items);
  const pngPour = measurePng(pairPourPath, pairPourRegions.items);

  const layFail = [];
  const chk = (ok, msg) => { if (!ok) { fail++; layFail.push(msg); } lines.push(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
  chk(lay1.tapOpenSym != null && lay1.tapOpenSym <= LIM, `tap/opener symmetric midΔ=${lay1.tapOpenSym}px`);
  chk(lay1.hintOff <= 2, `hint centered Δ=${lay1.hintOff}px`);
  chk(lay1.hintInGap, `hint in gap between tap and opener`);
  chk(lay1.sameW === true, `crate buttons equal width beer=${lay1.beer && lay1.beer.w} soda=${lay1.soda && lay1.soda.w}`);
  chk(lay1.pairOff != null && lay1.pairOff <= LIM, `crate pair centered in panel Δ=${lay1.pairOff}`);
  chk(lay1.beer && Math.abs(lay1.beer.lblDx) <= LIM, `crate beer label Δx=${lay1.beer && lay1.beer.lblDx}`);
  chk(lay1.soda && Math.abs(lay1.soda.lblDx) <= LIM, `crate soda label Δx=${lay1.soda && lay1.soda.lblDx}`);
  chk(lay2.sameW === true, `fridge buttons equal width beer=${lay2.beer && lay2.beer.w} soda=${lay2.soda && lay2.soda.w}`);
  chk(lay2.pairOff != null && lay2.pairOff <= LIM, `fridge pair centered in panel Δ=${lay2.pairOff}`);
  chk(lay2.beer && Math.abs(lay2.beer.lblDx) <= LIM, `fridge beer label Δx=${lay2.beer && lay2.beer.lblDx}`);
  chk(lay2.soda && Math.abs(lay2.soda.lblDx) <= LIM, `fridge soda label Δx=${lay2.soda && lay2.soda.lblDx}`);
  chk((lay2.beer && lay2.soda && Math.abs(Math.abs(lay2.soda.x - lay2.beer.x) - (lay2.beer.w + 10)) <= 1.1), `fridge even gap ${lay2.gap}`);

  const k = 390 / 720, dsf = 2;
  const shotOff = [];
  (pngPair.items || []).forEach((it, i) => {
    const region = (pngPair.items || [])[i];
    const meta = (pngPair._meta || [])[i];
    void region; void meta;
  });
  pngPair.items.forEach((it) => {
    const m = pairRegions.items.find((x) => x.name === it.name);
    if (!m || it.footCx == null) return;
    const footGame = (it.footCx / dsf - pairRegions.canvasLeft) / k;
    const d = Math.abs(footGame - m.shadowX);
    shotOff.push({ name: it.name, d: +d.toFixed(2), footCx: it.footCx, shadowX: m.shadowX });
    chk(d <= 2.2, `screenshot ${it.name} foot vs shadow Δ=${d.toFixed(2)} game px`);
  });
  pngPour.items.forEach((it) => {
    const m = pairPourRegions.items.find((x) => x.name === it.name);
    if (!m || it.footCx == null) return;
    const footGame = (it.footCx / dsf - pairPourRegions.canvasLeft) / k;
    const d = Math.abs(footGame - m.shadowX);
    chk(d <= 2.2, `screenshot pouring ${it.name} foot vs shadow Δ=${d.toFixed(2)} game px`);
  });

  // 3x closeup of the 2-slot mug+beer bases with a red centerline at each shadow
  const closeup = `${OUT}/drinks_align_slots_closeup_x3.png`;
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw
im=Image.open(${JSON.stringify(pairPath)}).convert('RGB')
c=im.crop((170, 900, 640, 1220))
d=ImageDraw.Draw(c)
# slot x 262 and 458 -> shot 283.8 and 496.2, crop x0=170
for sx in (262, 458):
    x = sx * 780/720 - 170
    d.line([(x,0),(x,c.size[1])], fill=(255,40,70), width=1)
c2=c.resize((c.size[0]*3, c.size[1]*3), Image.NEAREST)
c2.save(${JSON.stringify(closeup)})
print('closeup', c2.size)
`]);

  lines.push(`pageErrors=${errs.length} ${errs.join(' | ')}`);
  if (errs.length) fail++;
  const table = rows.map((r) => ({
    label: r.label, i: r.i, kind: r.kind, key: r.key,
    footX: r.footX, shadowX: r.shadowX, dx: r.dx,
    bottom: r.bottom, shadowY: r.shadowY, dy: r.dy,
  }));
  const summary = { fail, lim: LIM, table, layout1: lay1, layout2: lay2, pngPair, shotOff, errs, shots: [cratePanel, onePourPath, oneMugPath, oneBeerPath, oneSodaPath, fridgePanel, pairPourPath, pairPath, sodaPath, closeup] };
  fs.writeFileSync(`${OUT}/drinks_align_log.json`, JSON.stringify(summary, null, 2));
  console.log(lines.join('\n'));
  console.log('TABLE ' + JSON.stringify(table));
  console.log(`fail=${fail}`);
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
