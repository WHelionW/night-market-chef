// 生啤拉霸：左上按住、中間大杯子填到綠帶；按住不同秒數應對 perfect／ok／low／overflow。
// 用法：OUT=/opt/cursor/artifacts URL=http://localhost:8765/index.html node tests/draft_pour.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const { execFileSync } = require('child_process');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
fs.mkdirSync(OUT, { recursive: true });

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

  await p.evaluate(() => {
    const S = NMGame.S, D = NM;
    D.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    S.day = 8; S.xp = 800; S.menuAll = true; S.coins = 5000; S.hints = {};
    NMGame.save(); NMGame.startDay(true);
  });
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    return s && s.st && s.st.time > 0.2 && s.draft && s.beerSlots && s.beerSlots.length;
  }, null, { timeout: 30000 });
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.switchView('drinks', true);
    NMPlay.setSpeed(0);
  });
  await p.waitForTimeout(250);

  const css = 390 / 720;
  const measureBtns = () => p.evaluate((css) => {
    const s = NMPlay.scene();
    const beer = s.tools.beer, soda = s.tools.d_soda;
    const one = (sl) => sl ? {
      k: sl.k, w: sl.w, h: sl.h,
      cssW: +(sl.w * css).toFixed(1), cssH: +(sl.h * css).toFixed(1),
      zoneW: sl.zone && sl.zone.width, zoneH: sl.zone && sl.zone.height,
    } : null;
    const tray = s.drinkTray;
    return {
      lv: s.fridgeArt && s.fridgeArt.lv,
      panelH: tray && tray.fh,
      panelCssH: tray ? +(tray.fh * css).toFixed(1) : null,
      beer: one(beer),
      soda: one(soda),
    };
  }, css);

  const panelClip = () => p.evaluate(() => {
    const s = NMPlay.scene();
    const c = document.querySelector('#stage canvas').getBoundingClientRect();
    const k = c.width / 720;
    const t = s.drinkTray;
    let x = Math.floor(c.left + t.fx * k - 4);
    let y = Math.floor(c.top + t.fy * k - 4);
    let width = Math.ceil(t.fw * k + 8);
    let height = Math.ceil(t.fh * k + 8);
    if (x < 0) { width += x; x = 0; }
    if (y < 0) { height += y; y = 0; }
    width = Math.min(width, 390 - x);
    height = Math.min(height, 844 - y);
    return { x, y, width, height };
  });

  const crateBtns = await measureBtns();
  const cratePanelPath = `${OUT}/draft_drink_crate_390x844.png`;
  await p.screenshot({ path: cratePanelPath });
  const crateClosePath = `${OUT}/draft_drink_crate_btns_390x844.png`;
  await p.screenshot({ path: crateClosePath, clip: await panelClip() });

  const meta = await p.evaluate(() => {
    const D = NM;
    const before = { fillSec: 2.4, perfect: [0.8, 0.92], ok: [0.62, 1.0] };
    const P = D.DRAFT;
    const linBefore = (before.perfect[1] - before.perfect[0]) * before.fillSec;
    const linAfter = (P.perfect[1] - P.perfect[0]) * P.fillSec;
    const slowAfter = linAfter / (P.slowMul || 1);
    return { P, linBefore, linAfter, slowAfter };
  });

  const resetPour = () => p.evaluate(() => {
    const s = NMPlay.scene();
    s.draft.pouring = false; s.draft.f = 0; s.holdR = null;
    if (s.draft.tap) s.draft.tap.clearTint();
    s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
    if (s.draft.stage && s.draft.stage.active) s.draftHideStage();
  });

  const pourFor = (sec) => p.evaluate((sec) => {
    const s = NMPlay.scene();
    s.draft.pouring = false; s.draft.f = 0; s.holdR = null;
    s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
    const waste0 = (s.st.wasteN || 0) + (s.st.waste || 0);
    const perf0 = (s.st.draftPerfect || 0);
    s.pourStart();
    let left = sec;
    while (left > 0 && s.draft.pouring) {
      const step = Math.min(1 / 60, left);
      s.stepDraft(step);
      left -= step;
    }
    const f = +s.draft.f.toFixed(4);
    const pouring = s.draft.pouring;
    const gradeFn = s.draftGrade(f);
    const midX = s.draft.stage ? s.draft.stage.x : (s.draft.slot && s.draft.slot.x);
    if (s.draft.pouring) s.pourEnd();
    const slot = s.beerSlots.find((b) => b.draft);
    return {
      holdSec: sec,
      f,
      autoEnded: !pouring,
      gradeFn,
      slot: slot ? slot.draft : null,
      overflow: ((s.st.wasteN || 0) + (s.st.waste || 0)) > waste0,
      perfectInc: (s.st.draftPerfect || 0) > perf0,
      mugAt: midX == null ? null : +midX.toFixed(1),
    };
  }, sec);

  // 液面對準綠帶：perfect[0] 的泡沫頂 = 綠帶底，perfect[1] = 綠帶頂（畫在中間大杯子上）
  const align = await p.evaluate(() => {
    const s = NMPlay.scene(), P = NM.DRAFT;
    s.draft.pouring = false; s.draft.f = 0;
    s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
    s.pourStart();
    const check = (f) => {
      s.draft.f = f; s.drawDraft();
      const B = s.draftBody();
      const fillTop = B.bottomY - f * B.bodyH;
      return { f, fillTop: +fillTop.toFixed(2), y0: +B.y0.toFixed(2), y1: +(B.y0 + B.bh).toFixed(2), bodyH: +B.bodyH.toFixed(2) };
    };
    const lo = check(P.perfect[0]);
    const hi = check(P.perfect[1]);
    const mid = check((P.perfect[0] + P.perfect[1]) / 2);
    const t = s.draft;
    const artW = t.w - 10, artH = t.h - 28;
    const mini = t.mini;
    const mainMugScale = mini ? Math.min((artW * 0.58) / mini.width, (artH - 4) / mini.height) : 0;
    const mainTapScale = t.tap ? Math.min((artW * 0.42) / t.tap.width, artH / t.tap.height) : 0;
    return {
      lo, hi, mid,
      loOk: Math.abs(lo.fillTop - lo.y1) < 1.5,
      hiOk: Math.abs(hi.fillTop - hi.y0) < 1.5,
      midIn: mid.fillTop < mid.y1 && mid.fillTop > mid.y0,
      centerMug: !!(t.stage && t.mug && t.filled && t.filled.isCropped && t.marks && t.slot && t.slot.state === 'pouring'),
      painted: !!(t.filled && t.filled.texture && /draft_fill_3|draft_mug/.test(t.filled.texture.key) && !t.liq),
      mugX: t.stage ? +t.stage.x.toFixed(1) : null,
      tapX: +t.x.toFixed(1),
      mugH: t.mug ? +t.mug.displayHeight.toFixed(1) : 0,
      split: t.stage && Math.abs(t.stage.x - t.x) > 80,
      miniScale: mini ? +mini.scaleX.toFixed(4) : 0,
      tapScale: t.tap ? +t.tap.scaleX.toFixed(4) : 0,
      miniX: mini ? +mini.x.toFixed(1) : null,
      tapCardX: t.tap ? +t.tap.x.toFixed(1) : null,
      mainMugScale: +mainMugScale.toFixed(4),
      mainTapScale: +mainTapScale.toFixed(4),
      miniOk: !!(mini && Math.abs(mini.scaleX - mainMugScale) < 0.002 && Math.abs(mini.x - (-artW * 0.18)) < 0.6),
      tapOk: !!(t.tap && Math.abs(t.tap.scaleX - mainTapScale) < 0.002 && Math.abs(t.tap.x - artW * 0.28) < 0.6),
    };
  });

  const mugClip = () => p.evaluate(() => {
    const s = NMPlay.scene();
    const c = document.querySelector('#stage canvas').getBoundingClientRect();
    const k = c.width / 720;
    const t = s.draft, mug = t.mug, stage = t.stage;
    const mw = mug.displayWidth, mh = mug.displayHeight, pad = 18;
    let x = Math.floor(c.left + (stage.x - mw / 2) * k - pad);
    let y = Math.floor(c.top + (stage.y - mh / 2) * k - pad);
    let width = Math.ceil(mw * k + pad * 2);
    let height = Math.ceil(mh * k + pad * 2);
    if (x < 0) { width += x; x = 0; }
    if (y < 0) { height += y; y = 0; }
    width = Math.min(width, 390 - x);
    height = Math.min(height, 844 - y);
    return { x, y, width, height };
  });
  const tapClip = () => p.evaluate(() => {
    const s = NMPlay.scene();
    const c = document.querySelector('#stage canvas').getBoundingClientRect();
    const k = c.width / 720;
    const t = s.draft, pad = 8;
    let x = Math.floor(c.left + (t.x - t.w / 2) * k - pad);
    let y = Math.floor(c.top + (t.y - t.h / 2) * k - pad);
    let width = Math.ceil(t.w * k + pad * 2);
    let height = Math.ceil(t.h * k + pad * 2);
    if (x < 0) { width += x; x = 0; }
    if (y < 0) { height += y; y = 0; }
    width = Math.min(width, 390 - x);
    height = Math.min(height, 844 - y);
    return { x, y, width, height };
  });
  const setFill = (f) => p.evaluate((f) => {
    const s = NMPlay.scene();
    s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
    if (!s.draft.mug) {
      s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
      s.pourStart();
    }
    s.draft.f = f;
    s.drawDraft();
  }, f);

  await setFill(0.45);
  await p.waitForTimeout(80);
  const midFullPath = `${OUT}/draft_pour_mid_390x844.png`;
  await p.screenshot({ path: midFullPath });
  const midClosePath = `${OUT}/draft_pour_mid_closeup_390x844.png`;
  await p.screenshot({ path: midClosePath, clip: await mugClip() });

  const perfectF = await p.evaluate(() => (NM.DRAFT.perfect[0] + NM.DRAFT.perfect[1]) / 2);
  await setFill(perfectF);
  await p.waitForTimeout(80);
  const fullPath = `${OUT}/draft_pour_band_390x844.png`;
  await p.screenshot({ path: fullPath });
  const closePath = `${OUT}/draft_pour_band_closeup_390x844.png`;
  await p.screenshot({ path: closePath, clip: await mugClip() });
  const tapCardPath = `${OUT}/draft_pour_tapcard_390x844.png`;
  await p.screenshot({ path: tapCardPath, clip: await tapClip() });

  const hintBox = await p.evaluate(() => {
    const s = NMPlay.scene();
    const texts = [];
    const walk = (o) => {
      if (!o) return;
      if (o.type === 'Text' && o.text && /生啤|瓶裝|倒到綠線/.test(o.text)) texts.push(o);
      if (o.list) o.list.forEach(walk);
    };
    walk({ list: s.children.list });
    const tip = texts.sort((a, b) => a.y - b.y)[0];
    const tap = s.draft;
    if (!tip) return { ok: false, reason: 'no tip' };
    const b = tip.getBounds();
    const tapRight = tap.x + tap.w / 2 + 4;
    const openLeft = (720 - 68) - tap.w / 2;
    return {
      text: tip.text,
      x: +b.x.toFixed(1), w: +b.width.toFixed(1), y: +b.y.toFixed(1), h: +b.height.toFixed(1),
      tapRight, openLeft,
      ok: b.x >= tapRight - 8 && (b.x + b.width) <= openLeft + 8,
    };
  });

  const holds = [0.80, 1.20, 1.60, 2.40, 3.10, 3.70];
  const results = [];
  for (const sec of holds) results.push(await pourFor(sec));

  // 倒好的杯子留在中間出餐位
  await resetPour();
  const poured = await p.evaluate(() => {
    const s = NMPlay.scene();
    s.pourStart();
    const P = NM.DRAFT;
    let f = 0;
    while (f < (P.perfect[0] + P.perfect[1]) / 2 && s.draft.pouring) s.stepDraft(1 / 60), (f = s.draft.f);
    s.pourEnd();
    const slot = s.beerSlots.find((b) => b.state === 'open' && b.draft);
    return {
      state: slot && slot.state,
      grade: slot && slot.draft,
      hasImg: !!(slot && slot.img && slot.img.active),
      x: slot ? +slot.x.toFixed(1) : null,
      pouring: s.draft.pouring,
      detached: !s.draft.stage && !s.draft.mug,
    };
  });
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
  });
  await p.waitForTimeout(80);
  const pouredPath = `${OUT}/draft_pour_center_390x844.png`;
  await p.screenshot({ path: pouredPath });
  const oneSlotMug = await p.evaluate(() => {
    const s = NMPlay.scene();
    const slot = s.beerSlots[0];
    const mug = slot && slot.img && slot.img.list && slot.img.list[0];
    const sh = s.slotShadowY(slot);
    const bot = mug ? s.slotArtBottomY(mug) : null;
    return { slots: s.beerSlots.length, shadowY: +sh.toFixed(2), mugBottom: bot != null ? +bot.toFixed(2) : null, d: bot != null ? +Math.abs(bot - sh).toFixed(2) : null };
  });

  // 把中間的杯子端給點了生啤的客人
  const served = await p.evaluate(() => {
    const s = NMPlay.scene();
    const table = s.tables.find((t) => !t.disabled);
    const char = (NM.CHARS && NM.CHARS[0]) || 'uncle';
    if (table.party) {
      const pt = table.party;
      pt.order = ['d_draft']; pt.got = [false]; pt.state = 'wait';
    } else {
      const pt = s.makeParty();
      pt.order = ['d_draft']; pt.got = [false]; pt.size = 1; pt.chars = [char];
      pt.members = [s.mkPerson(char, table.x)];
      pt.members[0].y = s.L.floorY;
      s.setPose(pt.members[0], 'sit');
      pt.t = table.i; pt.state = 'wait'; pt.seatT = s.st.time;
      table.party = pt; s.parties.push(pt);
      s.placeOrder(pt);
    }
    const slot = s.beerSlots.find((b) => b.state === 'open' && b.draft);
    if (!slot) return { ok: false, reason: 'no poured mug' };
    const beer0 = s.st.beer || 0;
    const ok = s.serve(table, { key: 'd_draft', beer: true, draft: slot.draft }, () => s.clearBeer(slot), slot);
    return {
      ok,
      beerInc: (s.st.beer || 0) > beer0,
      slotEmpty: !s.beerSlots.some((b) => b.state),
      foodOnTable: table.food && table.food.length > 0,
      partyGot: table.party && table.party.got[0],
    };
  });
  await p.waitForTimeout(320);
  const servedPath = `${OUT}/draft_pour_served_390x844.png`;
  await p.screenshot({ path: servedPath });

  // 1 格：先放瓶子，倒酒應被拒絕
  await resetPour();
  const blocked = await p.evaluate(() => {
    const s = NMPlay.scene();
    const b0 = s.beerSlots[0];
    s.placeBeer(b0);
    const n = s.beerSlots.length;
    s.pourStart();
    return {
      slots: n,
      bottle: b0.state,
      pouring: s.draft.pouring,
      stage: !!s.draft.stage,
      say: s.lastSay || '',
    };
  });
  const oneSlotBot = await p.evaluate(() => {
    const s = NMPlay.scene();
    const slot = s.beerSlots[0];
    if (slot && slot.img && slot.img.texture) { s.tweens.killTweensOf(slot.img); s.fitSlotDrink(slot.img, slot); }
    const img = slot && slot.img;
    const sh = s.slotShadowY(slot);
    const bot = img && img.texture ? s.slotArtBottomY(img) : null;
    return { slots: s.beerSlots.length, state: slot && slot.state, shadowY: +sh.toFixed(2), botBottom: bot != null ? +bot.toFixed(2) : null, d: bot != null ? +Math.abs(bot - sh).toFixed(2) : null };
  });
  const oneSlotBotPath = `${OUT}/draft_slot_1slot_bottle_390x844.png`;
  await p.screenshot({ path: oneSlotBotPath });

  // 2 格（冰箱 lv1）：一格瓶子、另一格倒生啤
  await p.evaluate(() => {
    const S = NMGame.S;
    S.up.fridge = 1;
    NMGame.save();
    NMGame.startDay(true);
  });
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    return s && s.beerSlots && s.beerSlots.length >= 2 && s.draft;
  }, null, { timeout: 30000 });
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.switchView('drinks', true);
    NMPlay.setSpeed(0);
  });
  await p.waitForTimeout(200);
  const fridgeBtns = await measureBtns();
  const fridgePanelPath = `${OUT}/draft_drink_fridge_390x844.png`;
  await p.screenshot({ path: fridgePanelPath });
  const fridgeClosePath = `${OUT}/draft_drink_fridge_btns_390x844.png`;
  await p.screenshot({ path: fridgeClosePath, clip: await panelClip() });
  const measureSlotPair = () => p.evaluate(() => {
    const s = NMPlay.scene();
    const mugSlot = s.beerSlots.find((b) => (b.state === 'open' || b.state === 'pouring') && (b.draft || (s.draft && s.draft.slot === b)));
    const other = s.beerSlots.find((b) => b !== mugSlot && b.state && b.img);
    const mugImg = mugSlot && mugSlot.img && mugSlot.img.list && mugSlot.img.list[0];
    const bot = other && other.img;
    if (!mugImg || !bot) return { ok: false, reason: 'missing pair' };
    const mugH = mugImg.displayHeight, mugW = mugImg.displayWidth;
    const botH = bot.displayHeight, botW = bot.displayWidth;
    const gap = Math.abs(other.x - mugSlot.x) - mugW / 2 - botW / 2;
    const shadowY = s.slotShadowY(other);
    const mugBottom = s.slotArtBottomY(mugImg);
    const botBottom = s.slotArtBottomY(bot);
    return {
      slots: s.beerSlots.length,
      bottle: other.i,
      mug: mugSlot.i,
      drink: other.drink || 'beer',
      state: other.state,
      mugH: +mugH.toFixed(1), mugW: +mugW.toFixed(1),
      botH: +botH.toFixed(1), botW: +botW.toFixed(1),
      taller: botH > mugH + 8,
      gap: +gap.toFixed(1),
      overlap: gap < 4,
      shadowY: +shadowY.toFixed(2),
      mugBottom: +mugBottom.toFixed(2),
      botBottom: +botBottom.toFixed(2),
      gameDiff: +Math.abs(mugBottom - botBottom).toFixed(2),
      onShadow: Math.abs(botBottom - shadowY) < 1.1 && Math.abs(mugBottom - shadowY) < 1.1,
      pouring: !!(s.draft && s.draft.pouring),
    };
  });
  const shotRegions = () => p.evaluate(() => {
    const s = NMPlay.scene();
    const c = document.querySelector('#stage canvas').getBoundingClientRect();
    const k = c.width / 720;
    const dsf = window.devicePixelRatio || 1;
    const box = (img, name) => {
      const b = img.getBounds();
      return {
        name,
        x: Math.floor((c.left + b.x * k) * dsf),
        y: Math.floor((c.top + b.y * k) * dsf),
        w: Math.ceil(b.width * k * dsf),
        h: Math.ceil((b.height + 8) * k * dsf),
        gameBottom: +s.slotArtBottomY(img).toFixed(2),
        key: img.texture.key,
      };
    };
    const items = [];
    s.beerSlots.forEach((slot) => {
      if (!slot.img) return;
      if (slot.img.list && slot.img.list[0] && slot.img.list[0].texture) items.push(box(slot.img.list[0], 'mug'));
      else if (slot.img.texture) items.push(box(slot.img, slot.drink === 'd_soda' ? 'soda' : 'beer'));
    });
    return { items, shadow: +s.slotShadowY(s.beerSlots[0]).toFixed(2) };
  });
  const measurePng = (png, regions) => {
    const raw = execFileSync('python3', [require('path').join(__dirname, 'opaque_bottom.py'), png, JSON.stringify({ regions })], { encoding: 'utf8' });
    return JSON.parse(raw);
  };
  const snapPair = async (placeFn, shotName, pouringName) => {
    await p.evaluate((placeFn) => {
      const s = NMPlay.scene();
      s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
      const fn = s[placeFn];
      fn.call(s, s.beerSlots[0]);
      const img = s.beerSlots[0].img;
      if (img) { s.tweens.killTweensOf(img); s.fitSlotDrink(img, s.beerSlots[0]); }
      if (placeFn === 'placeBeer') s.openBeer(s.beerSlots[0]);
      s.pourStart();
      const P = NM.DRAFT;
      while (s.draft.pouring && s.draft.f < (P.perfect[0] + P.perfect[1]) / 2) s.stepDraft(1 / 60);
      s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
    }, placeFn);
    await p.waitForTimeout(80);
    const pouringM = await measureSlotPair();
    const pouringPath = pouringName ? `${OUT}/${pouringName}` : null;
    if (pouringPath) await p.screenshot({ path: pouringPath });
    const pouringPng = pouringPath ? measurePng(pouringPath, (await shotRegions()).items) : null;
    await p.evaluate(() => {
      const s = NMPlay.scene();
      if (s.draft && s.draft.pouring) s.pourEnd();
      s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
    });
    await p.waitForTimeout(80);
    const m = await measureSlotPair();
    const path = `${OUT}/${shotName}`;
    await p.screenshot({ path });
    const png = measurePng(path, (await shotRegions()).items);
    return { m, path, png, pouringM, pouringPath, pouringPng };
  };
  const beerPair = await snapPair('placeBeer', 'draft_slot_bottle_vs_mug_390x844.png', 'draft_slot_pouring_vs_bottle_390x844.png');
  const coexist = beerPair.m;
  const coexistPath = beerPair.path;
  const servedBottle = await p.evaluate(() => {
    const s = NMPlay.scene();
    const table = s.tables.find((t) => !t.disabled);
    const slot = s.beerSlots.find((b) => b.state === 'open' && !b.draft);
    if (!slot || !table) return { ok: false, reason: 'no bottle or table' };
    const char = (NM.CHARS && NM.CHARS[0]) || 'uncle';
    if (table.party) {
      const pt = table.party;
      pt.order = ['beer']; pt.got = [false]; pt.state = 'wait';
    } else {
      const pt = s.makeParty();
      pt.order = ['beer']; pt.got = [false]; pt.size = 1; pt.chars = [char];
      pt.members = [s.mkPerson(char, table.x)];
      pt.members[0].y = s.L.floorY;
      s.setPose(pt.members[0], 'sit');
      pt.t = table.i; pt.state = 'wait'; pt.seatT = s.st.time;
      table.party = pt; s.parties.push(pt);
      s.placeOrder(pt);
    }
    table.dirty = false;
    const beer0 = s.st.beer || 0;
    const ok = s.serve(table, { key: 'beer', beer: true }, () => s.clearBeer(slot), slot);
    return { ok, beerInc: (s.st.beer || 0) > beer0, slotEmpty: !slot.state, say: s.lastSay || '' };
  });
  const sodaPair = await snapPair('placeSoda', 'draft_slot_soda_vs_mug_390x844.png');
  const sodaPath = sodaPair.path;

  // 用真實 update 迴圈按住到綠帶（timeScale=1）
  await resetPour();
  await p.evaluate(() => {
    const s = NMPlay.scene();
    if (s.paused) s.resume && s.resume();
    NMPlay.setSpeed(1);
    s.pourStart();
  });
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    return s && s.draft && s.draft.pouring && s.draft.f >= 0.70;
  }, null, { timeout: 8000 });
  const liveHold = await p.evaluate(() => {
    const s = NMPlay.scene();
    const f = +s.draft.f.toFixed(4);
    const pouring = s.draft.pouring;
    const mugX = s.draft.stage ? s.draft.stage.x : (s.draft.slot && s.draft.slot.x);
    if (s.draft.pouring) s.pourEnd();
    const slot = s.beerSlots.find((b) => b.draft);
    return { f, pouring, slot: slot ? slot.draft : null, grade: slot ? slot.draft : null, mugX };
  });
  await p.screenshot({ path: `${OUT}/draft_pour_after_hold_390x844.png` });

  const expectMap = [
    { sec: 0.80, want: null, note: 'too short, ignored' },
    { sec: 1.20, want: 'low', note: 'below ok' },
    { sec: 1.60, want: 'ok', note: 'ok below band' },
    { sec: 2.40, want: 'perfect', note: 'in green band' },
    { sec: 3.10, want: 'ok', note: 'past band, before overflow' },
    { sec: 3.70, want: 'overflow', note: 'past 1.08 grace' },
  ];
  let fail = 0;
  const lines = [];
  lines.push(`DRAFT ${JSON.stringify(meta.P)}`);
  lines.push(`perfect window seconds: before ${meta.linBefore.toFixed(3)}s  after linear ${meta.linAfter.toFixed(3)}s  after slow ${meta.slowAfter.toFixed(3)}s`);
  lines.push(`align loOk=${align.loOk} hiOk=${align.hiOk} midIn=${align.midIn} centerMug=${align.centerMug} painted=${align.painted} split=${align.split} mugH=${align.mugH} miniOk=${align.miniOk} tapOk=${align.tapOk} ${JSON.stringify({ lo: align.lo, hi: align.hi, mid: align.mid, mugX: align.mugX, tapX: align.tapX, miniScale: align.miniScale, mainMugScale: align.mainMugScale, tapScale: align.tapScale, mainTapScale: align.mainTapScale })}`);
  if (!align.loOk || !align.hiOk || !align.midIn || !align.centerMug || !align.painted || !align.split || align.mugH < 140) fail++;
  if (!align.miniOk || !align.tapOk) fail++;
  lines.push(`${hintBox.ok ? 'OK' : 'FAIL'} hint in gap ${JSON.stringify(hintBox)}`);
  if (!hintBox.ok) fail++;
  results.forEach((r, i) => {
    const exp = expectMap[i];
    const got = r.overflow ? 'overflow' : (r.slot || r.gradeFn);
    const ok = got === exp.want || (exp.want === null && got == null);
    if (!ok) fail++;
    lines.push(`${ok ? 'OK' : 'FAIL'} hold ${r.holdSec.toFixed(2)}s → f=${r.f} grade=${got} auto=${r.autoEnded} mugAt=${r.mugAt} want=${exp.want} (${exp.note})`);
  });
  const pouredOk = poured.state === 'open' && poured.hasImg && poured.detached && !poured.pouring;
  if (!pouredOk) fail++;
  lines.push(`${pouredOk ? 'OK' : 'FAIL'} poured mug stays in center ${JSON.stringify(poured)}`);
  const servedOk = !!(served && served.ok && served.beerInc && served.slotEmpty && served.foodOnTable);
  if (!servedOk) fail++;
  lines.push(`${servedOk ? 'OK' : 'FAIL'} served mug to table ${JSON.stringify(served)}`);
  const oneSlotOk = oneSlotMug && oneSlotMug.slots === 1 && oneSlotMug.d != null && oneSlotMug.d <= 1.1
    && oneSlotBot && oneSlotBot.d != null && oneSlotBot.d <= 1.1
    && Math.abs((oneSlotMug.mugBottom - oneSlotMug.shadowY) - (oneSlotBot.botBottom - oneSlotBot.shadowY)) <= 1.1;
  if (!oneSlotOk) fail++;
  lines.push(`${oneSlotOk ? 'OK' : 'FAIL'} 1-slot mug/bottle on same shadow baseline mug=${JSON.stringify(oneSlotMug)} bottle=${JSON.stringify(oneSlotBot)}`);
  const blockedOk = blocked.slots === 1 && blocked.bottle === 'closed' && !blocked.pouring && !blocked.stage;
  if (!blockedOk) fail++;
  lines.push(`${blockedOk ? 'OK' : 'FAIL'} 1-slot bottle blocks pour ${JSON.stringify(blocked)}`);
  const pngSpread = (png) => (png && png.spread != null ? png.spread : 99); // screenshot px; DSF=2 so 0–1 CSS px ≈ 0–2 px here; target ≤1 CSS, allow 2 shot px
  const coexistOk = coexist.slots >= 2 && coexist.bottle != null && coexist.mug != null && !coexist.overlap && coexist.taller && coexist.onShadow && coexist.gameDiff <= 1.1;
  if (!coexistOk) fail++;
  lines.push(`${coexistOk ? 'OK' : 'FAIL'} 2-slot opened bottle taller than mug, baseline ${JSON.stringify(coexist)}`);
  const beerPngOk = pngSpread(beerPair.png) <= 2;
  if (!beerPngOk) fail++;
  lines.push(`${beerPngOk ? 'OK' : 'FAIL'} screenshot opaque bottoms beer vs mug spread=${pngSpread(beerPair.png)}px ${JSON.stringify(beerPair.png)}`);
  const pourOk = beerPair.pouringM && beerPair.pouringM.onShadow && beerPair.pouringM.gameDiff <= 1.1 && pngSpread(beerPair.pouringPng) <= 2;
  if (!pourOk) fail++;
  lines.push(`${pourOk ? 'OK' : 'FAIL'} pouring mug already on baseline ${JSON.stringify(beerPair.pouringM)} png=${JSON.stringify(beerPair.pouringPng)}`);
  const sodaOk = sodaPair.m && sodaPair.m.taller && sodaPair.m.onShadow && !sodaPair.m.overlap && sodaPair.m.drink === 'd_soda' && sodaPair.m.gameDiff <= 1.1 && pngSpread(sodaPair.png) <= 2;
  if (!sodaOk) fail++;
  lines.push(`${sodaOk ? 'OK' : 'FAIL'} 2-slot soda taller than mug, baseline ${JSON.stringify(sodaPair.m)} png=${JSON.stringify(sodaPair.png)}`);
  const servedBottleOk = !!(servedBottle && servedBottle.ok && servedBottle.beerInc && servedBottle.slotEmpty);
  if (!servedBottleOk) fail++;
  lines.push(`${servedBottleOk ? 'OK' : 'FAIL'} served center bottle to table ${JSON.stringify(servedBottle)}`);
  const liveOk = liveHold.slot === 'perfect' || liveHold.slot === 'ok';
  if (!liveOk) fail++;
  lines.push(`${liveOk ? 'OK' : 'FAIL'} live mouse hold → ${JSON.stringify(liveHold)}`);
  const beforeBtns = {
    crate: { beer: { w: 126, h: 124, cssW: 68.3, cssH: 67.2 }, panelH: 162, panelCssH: 87.8 },
    fridge: { beer: { w: 52, h: 116, cssW: 28.2, cssH: 62.8 }, soda: { w: 52, h: 116, cssW: 28.2, cssH: 62.8 }, panelH: 162, panelCssH: 87.8 },
  };
  const crateWide = crateBtns.beer && crateBtns.beer.cssW >= 64 && crateBtns.soda && crateBtns.soda.cssW >= 64 && crateBtns.beer.cssH >= 70;
  const fridgeWide = fridgeBtns.beer && fridgeBtns.beer.cssW >= 64 && fridgeBtns.soda && fridgeBtns.soda.cssW >= 64 && fridgeBtns.beer.cssH >= 70;
  if (!crateWide) fail++;
  if (!fridgeWide) fail++;
  lines.push(`${crateWide ? 'OK' : 'FAIL'} crate buttons ${JSON.stringify(crateBtns)} (before beer ${JSON.stringify(beforeBtns.crate.beer)})`);
  lines.push(`${fridgeWide ? 'OK' : 'FAIL'} fridge buttons ${JSON.stringify(fridgeBtns)} (before beer ${JSON.stringify(beforeBtns.fridge.beer)})`);
  if (errs.length) { fail++; lines.push('pageErrors ' + errs.join(' | ')); }
  else lines.push('pageErrors=0');
  const shots = [fullPath, closePath, midFullPath, midClosePath, tapCardPath, pouredPath, servedPath, coexistPath, sodaPath, beerPair.pouringPath, oneSlotBotPath, cratePanelPath, crateClosePath, fridgePanelPath, fridgeClosePath, `${OUT}/draft_pour_after_hold_390x844.png`].filter(Boolean);
  lines.push(`shots ${shots.join(' ')}`);
  const summary = { fail, meta, results, align, hintBox, poured, served, servedBottle, blocked, coexist, soda: sodaPair.m, beerPng: beerPair.png, pouringPng: beerPair.pouringPng, sodaPng: sodaPair.png, oneSlotMug, oneSlotBot, liveHold, crateBtns, fridgeBtns, beforeBtns, errs, shots };
  fs.writeFileSync(`${OUT}/draft_pour_log.json`, JSON.stringify(summary, null, 2));
  console.log(lines.join('\n'));
  console.log(JSON.stringify(summary));
  await b.close();
  if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
