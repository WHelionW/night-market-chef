// v4 料理台食材格稽核：node tests/tray_audit.js
// 每一道菜、每一種解鎖狀態、每一天、每個地點：需要的食材／調味都剛好出現一次、圖檔存在、名稱正確
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', 'www');
const ctx = { window: {}, Math, console };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8'), ctx);
const D = ctx.window.NM;
const has = (tex) => fs.existsSync(path.join(root, 'assets', tex + '.webp'));
let fails = 0, checks = 0;
const fail = (m) => { if (fails++ < 30) console.log('FAIL', m); };
const ok = (c, m) => { checks++; if (!c) fail(m); };

// 1) 圖檔與名稱
D.DISHES.forEach((d) => {
  if (d.tap) { ok(has('draft_mug') && D.dishImg(d) === 'draft_mug', 'draught mug art'); return; }
  if (d.beer) { ok(has('beer') && has('beer_open'), 'beer art'); return; }
  ok(D.ING[d.ing] && D.ING[d.ing].name, `${d.id} ing name`);
  const states = d.station === 'cold' ? ['raw', 'ok'] : ['raw', d.station === 'fryer' ? 'fried' : 'ok', 'burnt'];
  states.forEach((s) => ok(has(`${d.ing}_${s}`), `${d.id} art ${d.ing}_${s}`));
  if (d.season) { ok(D.SEASON[d.season] && D.SEASON[d.season].name, `${d.id} season name`); ok(has(d.season), `${d.id} season art ${d.season}`); }
});
ok(D.SEASON.chili && D.SEASON.chili.name === '辣椒' && has('chili'), '辣椒 uses chili art');
ok(D.SEASON.basil && D.SEASON.basil.name === '九層塔' && has('basil'), '九層塔 art');
ok(has('oil'), 'oil art');
ok(has('soy') && D.SEASON.soy && D.SEASON.soy.name === '醬油', '醬油 art');
ok(has('coldcase') && D.TABS.some((t) => t.id === 'cold' && t.name === '涼拌'), 'cold tab + coldcase art');
ok(D.UPGRADES.cold && D.UPGRADES.cold.max === 1 && D.UPGRADES.cold.rank(0) === 1, 'cold station unlocks at 二廚, 1 slot');
// 水族箱：裡面是活海鮮（*_live），拿出來／下鍋用料理部位（*_raw），兩張一定不同
Object.entries(D.ING).filter(([, i]) => i.box === 'tank').forEach(([k]) => {
  ok(has(`${k}_live`), `tank ${k} live art`);
  ok(has(`${k}_raw`), `tank ${k} prepared art`);
  if (has(`${k}_live`) && has(`${k}_raw`)) ok(fs.readFileSync(path.join(root, 'assets', `${k}_live.webp`)).compare(fs.readFileSync(path.join(root, 'assets', `${k}_raw.webp`))) !== 0, `tank ${k} live differs from prepared`);
});
const p1 = fs.readFileSync(path.join(__dirname, '..', 'tools/play-src/p1.js'), 'utf8'), p2 = fs.readFileSync(path.join(__dirname, '..', 'tools/play-src/p2.js'), 'utf8'), p3 = fs.readFileSync(path.join(__dirname, '..', 'tools/play-src/p3.js'), 'utf8'), p4 = fs.readFileSync(path.join(__dirname, '..', 'tools/play-src/p4.js'), 'utf8'), p9 = fs.readFileSync(path.join(__dirname, '..', 'tools/play-src/p9.js'), 'utf8');
ok(/`\$\{k\}_live`/.test(p2) && /'tank'/.test(p2), 'tank bins draw tank art + live seafood');
ok(/D\.ING\[r\.item\] \? `\$\{r\.item\}_raw`/.test(p4), 'drag ghost uses prepared portion');
ok(/basket\.add\(\[bImg, foodL\]\)/.test(p2), 'fryer food drawn in front of mesh');
ok(/cancelDrag/.test(p4) && /pointerupoutside/.test(p4) && /sweepStuckDrag/.test(p4), 'drag has cancel, pointerupoutside and safety reset');
ok(/plateAt/.test(p4) && /resolvePlate/.test(p4), 'plate drop uses plateAt + resolvePlate (empty-plate fallback)');
ok(/addPlated/.test(p1) && /foodScale/.test(p1) && /vessel_bowl/.test(p1) && /vessel_bowl_front/.test(p1), 'one plated-dish helper; vessel art + front overlays preloaded');
ok(/vesselKey/.test(p4) && /setTexture\(tex\)/.test(p4) && /vesselLayout/.test(p4), 'pass slot swaps the same vessel sprite; food uses vesselLayout');
ok(/PLATE_SLOTS_MAX/.test(p2) && /永遠單排/.test(p2) && /passRightKeep/.test(p9), 'plates cap at 4 in one row; sink left edge drives plate width');
ok(/labelBand/.test(p2) && /leftPad/.test(p2) && !/Math\.min\(122/.test(p2), 'plates pack to sink with no 122px cap');
ok(D.PLATE_SLOTS_MAX === 4, 'PLATE_SLOTS_MAX is 4');
ok(/sinkTrashGap/.test(p9) && /sinkRight \+ 2/.test(p9), 'sink sits close to trash with a 2px tap-zone gap');
ok(/第二指/.test(p4) && /q\.id === this\.drag\.id/.test(p4), 'extra finger during drag is ignored');
ok(/inStation/.test(p4) && /workTop \+ 6/.test(p4), 'station drop zones clip at pass shelf');

// 1b) v4b 升級、店面、飲料、菜色圖示
const tabs = D.SHOP_TABS.map((t) => t[0]);
Object.entries(D.UPGRADES).forEach(([k, u]) => {
  ok(tabs.includes(u.cat), `upgrade ${k} in a shop tab (${u.cat})`);
  for (let lv = 0; lv < u.max; lv++) { ok(u.cost(lv) > 0 && typeof u.desc(lv) === 'string', `upgrade ${k} lv${lv} cost/desc`); if (lv) ok(u.cost(lv) > u.cost(lv - 1), `upgrade ${k} cost rises`); }
});
['luckycat', 'ricecooker', 'cardpay', 'automachine', 'h_cook2', 'h_waiter', 'h_cashier'].forEach((t) => ok(has(t), `upgrade art ${t}`));
D.LOCS.forEach((l, i) => { ok(has(l.bg), `loc ${l.id} background ${l.bg}`); if (i) ok(l.cost > D.LOCS[i - 1].cost && l.rate >= D.LOCS[i - 1].rate && l.price > D.LOCS[i - 1].price, `loc ${l.id} progression`); });
['bg_stall', 'bg_market', 'bg_rechao', 'bg_harbor'].forEach((b, i) => ok(D.LOCS[i].bg === b, `first 4 tiers have own art (${b})`));
D.DRINKS.forEach((d) => { ok(has(d.id) && D.DISH[d.id] && D.DISH[d.id].drink, `drink ${d.id}`); });
ok(D.DRINKS.some((d) => !d.alcohol), 'minors have a drink');
D.DISHES.forEach((d) => ok(has(D.dishImg(d)), `dish icon ${d.id}`));
['vessel_bowl', 'vessel_steamer', 'vessel_claypot', 'plate', 'vessel_bowl_front', 'vessel_steamer_front', 'vessel_claypot_front', 'broth_clam', 'broth_oyster', 'broth_lamb', 'broth_lamb_sesame'].forEach((t) => ok(has(t), `vessel art ${t}`));
ok(D.FOOD_INSET && D.FOOD_INSET <= 0.8, 'FOOD_INSET leaves rim');
ok(typeof D.vesselOf === 'function' && typeof D.vesselTex === 'function' && typeof D.inferVessel === 'function' && typeof D.vesselLayout === 'function' && typeof D.vesselFront === 'function' && typeof D.brothTex === 'function', 'vessel helpers');
D.DISHES.filter((d) => !d.beer && !d.drink).forEach((d) => {
  ok(d.vessel, `vessel field ${d.id}`);
  ok(D.vesselOf(d) === d.vessel, `vesselOf matches field ${d.id}`);
  ok(has(D.vesselTex(d.vessel, 0)), `vessel tex ${d.id} ${d.vessel}`);
});
ok(D.DISHES.filter((d) => d.ing === 'rice').every((d) => D.vesselOf(d) === 'plate'), '炒飯 in plate');
ok(D.vesselOf(D.DISH.st_clam_garlic) === 'bowl' && D.vesselOf(D.DISH.st_oyster) === 'bowl', '湯 in bowl');
ok(D.vesselOf(D.DISH.st_lamb) === 'claypot' && D.vesselOf(D.DISH.st_lamb_sesame) === 'claypot', '羊肉爐 in claypot');
ok(D.DISHES.filter((d) => d.station === 'steamer').every((d) => D.vesselOf(d) === 'steamer'), '蒸籠菜 in steamer');
ok(!D.vesselOf(D.DISH.beer) && !D.vesselOf(D.DISH.d_draft), 'drinks have no vessel');
ok(D.vesselOf({ station: 'wok', ing: 'veg' }) === 'plate', 'old save without vessel field still infers plate');
ok(D.inferVessel({ station: 'wok', ing: 'rice' }) === 'plate', 'old save fried rice infers plate');
ok(D.vesselFront('steamer') === 'vessel_steamer_front' && !D.vesselFront('plate'), 'front overlay only on deep vessels');
ok(D.brothTex(D.DISH.st_clam_garlic) === 'broth_clam' && D.brothTex(D.DISH.st_lamb_sesame) === 'broth_lamb_sesame' && !D.brothTex(D.DISH.veg), 'soup/claypot have broth fill, stir-fry does not');
ok(/乾淨餐具/.test(p9) && /dirtyKinds/.test(p9) && /沒有乾淨的餐具/.test(p9), 'shared dishware pool + 乾淨餐具 label');
// 同食材不同調味的菜，圖示一定不同
D.DISHES.forEach((a) => D.DISHES.forEach((b) => { if (a.id < b.id && a.station === b.station && !a.beer && !b.beer) ok(D.dishImg(a) !== D.dishImg(b), `look-alike icons ${a.id} / ${b.id}`); }));
ok(D.dishImg(D.DISH.clam) !== D.dishImg(D.DISH.hardclam_basil), '炒蛤蜊 vs 塔香海瓜子 icons differ');

// 2) 版面模擬（跟 p2.js stationLayout / pagedGrid / pagedRow 同一套規則）
// v5：一個料理台的食材盡量一次全部列出 — 1 欄放不下就 2 欄；390x844（H=1558）一定一頁，375x667（H=1281）最多 2 頁
const M = D.LAYOUT_MIN, W = 720, STATIONS = ['wok', 'fryer', 'steamer', 'stew', 'cold'];
function rowGeom(n, avail, minW, maxW) {
  if (!n) return { per: 0, w: 0, pages: 0 };
  let per = n, aw = 0;
  if (avail / n < minW) { aw = 56; per = Math.max(1, Math.floor((avail - 2 * aw) / minW)); }
  return { per, w: Math.min(maxW, Math.floor((avail - 2 * aw) / per) - 4), pages: Math.ceil(n / per) };
}
function colGeom(n, colH, rows1) {
  if (!n) return { cols: 0, w: 0, h: 999, pages: 0, width: 0 };
  const G = M.gap, cols = n <= rows1 ? 1 : 2, cw = cols === 2 ? M.bin2W : M.binW, width = cols === 2 ? 2 * M.bin2W + G : M.binW;
  let rows = rows1, pg = false;
  if (n > rows * cols) { pg = true; rows = Math.max(1, Math.floor((colH - M.pager - 4 + G) / (M.binMin + G))); } else rows = Math.ceil(n / cols);
  const h = Math.min(Math.floor((colH - (pg ? M.pager + 4 : 0) - G * (rows - 1)) / rows), 118);
  return { cols, w: cw, h, pages: Math.ceil(n / (rows * cols)), width };
}
function stationGeom(items, H) {
  const workTop = 596 + Math.round(0.4 * (H - 1240)), workBot = H - 86, top = workTop + 6, bot = workBot - 6;
  const rack = items.filter((i) => i.kind !== 'ing'), tanks = items.filter((i) => i.kind === 'ing' && D.ING[i.k] && (D.ING[i.k].box === 'tank' || D.ING[i.k].box === 'cold')), baskets = items.filter((i) => i.kind === 'ing' && D.ING[i.k] && D.ING[i.k].box !== 'tank' && D.ING[i.k].box !== 'cold');
  let midBot = bot, T = { pages: 0, w: 999 }, th = 0;
  if (tanks.length) { th = Math.max(M.tank + 24, Math.min(200, Math.floor((bot - top) * 0.3))); midBot = bot - th - 6; T = rowGeom(tanks.length, W - 36, M.tankW, 200); }
  const colH = midBot - top, rows1 = Math.floor((colH + M.gap) / (M.binMin + M.gap));
  const B = colGeom(baskets.length, colH, rows1), R = colGeom(rack.length, colH, rows1);
  const left = 6 + (baskets.length ? B.width : 0) + 6, right = W - 12 - R.width;
  return { B, R, T, th, centerW: right - left, colH, keys: [...rack, ...baskets, ...tanks].map((i) => i.k), pages: Math.max(B.pages, R.pages, T.pages) };
}
function layout(menu, H) {
  const out = {};
  STATIONS.forEach((st) => {
    const items = D.trayFor(menu, st);
    if (!items.length) return;
    if (st === 'fryer' && !items.some((i) => i.kind === 'season')) items.splice(items.length - 1, 0, { kind: 'season', k: 'pepsalt' });
    out[st] = stationGeom(items, H);
  });
  return out;
}
const PT = 375 / 720; // 375pt 寬手機：1 遊戲單位 ≈ 0.52pt
const H_390x844 = 1558, H_375x667 = 1281, H_SAFARI = 1240;
function auditMenu(menu, label, learned) {
  ok(new Set(menu).size === menu.length, `${label} duplicate dish in menu`);
  if (learned) learned.filter((k) => D.DISH[k]).forEach((k) => ok(menu.includes(k), `${label}: unlocked ${k} on today's menu (no daily cap)`));
  for (const H of [H_SAFARI, H_375x667, H_390x844]) {
    const L = layout(menu, H);
    Object.entries(L).forEach(([st, g]) => {
      ok(new Set(g.keys).size === g.keys.length, `${label} ${st} tray has duplicates: ${g.keys.join(',')}`);
      if (H === H_390x844) ok(g.pages <= 1, `${label} ${st} at 390x844 must fit one page (pages ${g.pages})`);
      if (H === H_375x667) ok(g.pages <= 2, `${label} ${st} at 375x667 at most 2 pages (pages ${g.pages})`);
      ok(!g.B.cols || g.B.w * PT >= 40 && (g.B.h === 999 || g.B.h * PT >= 36), `${label} H${H} ${st} basket bin ${g.B.w}x${g.B.h} too small`);
      ok(!g.R.cols || g.R.w * PT >= 40 && (g.R.h === 999 || g.R.h * PT >= 36), `${label} H${H} ${st} rack bin ${g.R.w}x${g.R.h} too small`);
      if (g.th) ok(g.T.w * PT >= 52 && (g.th - 18) * PT >= 70, `${label} H${H} ${st} tank compartment too small`);
      ok(g.centerW >= 300, `${label} H${H} ${st} station space ${g.centerW} too narrow`);
    });
    menu.forEach((k) => {
      const d = D.DISH[k]; if (d.beer || d.drink) return;
      const g = L[d.station]; ok(g, `${label} ${k}: station ${d.station} has a tray`); if (!g) return;
      const P = D.dishParts(d);
      [d.ing].concat(P.adds, P.seasons).filter(Boolean).forEach((x) => ok(g.keys.filter((y) => y === x).length === 1, `${label} ${k}: ${x} must be reachable exactly once in ${d.station} (${g.keys.join(',')})`));
    });
  }
}
// 客人只點今天菜單上的菜；熟客的最愛不在菜單上就不點
const p5 = fs.readFileSync(path.join(__dirname, '..', 'tools/play-src/p5.js'), 'utf8');
ok(/const foods = cfg\.menu\.filter/.test(p5), 'orders drawn from today\'s menu');
ok(/\[reg\.fav\]\.concat\(reg\.favs \|\| \[\]\)\.find\(\(k\) => foods\.includes\(k\)\)/.test(p5), 'regular fav only if on menu');
ok(/favs = .*filter\(\(k\) => foods\.includes\(k\)\)/.test(p5), 'type favourites filtered to menu');
// 3) 所有菜（單獨、全部）
D.DISHES.forEach((d) => auditMenu(D.pickMenu([d.id], 1), 'solo ' + d.id, [d.id]));
const all = D.DISHES.map((d) => d.id);
for (let day = 1; day <= 60; day++) auditMenu(D.pickMenu(all, day, day % 3), `all day${day}`, all);
// 胡椒蝦：一開始就學會，所以每天都在菜單、蝦子每天都在海鮮櫃
// 4) 依解鎖順序逐步解鎖到全解鎖（每一階段、每一天）
const order = D.DISHES.slice().sort((a, b) => a.rank - b.rank || a.cost - b.cost).map((d) => d.id);
for (let n = 1; n <= order.length; n++) {
  const learned = order.slice(0, n);
  for (const fryer of [false, true]) {
    const usable = learned.filter((k) => fryer || D.DISH[k].station === 'wok' || D.DISH[k].beer);
    for (let day = 1; day <= 40; day++) {
      const m = D.pickMenu(usable, day);
      auditMenu(m, `unlock${n}${fryer ? '+fry' : ''} day${day}`, usable);
      if (usable.includes('shrimp')) ok(D.trayFor(m, 'wok').some((i) => i.k === 'shrimp'), `unlock${n} day${day}: shrimp in tank`);
    }
  }
}
// 5) 隨機解鎖組合
let x = 12345; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
for (let i = 0; i < 3000; i++) {
  const learned = all.filter((k) => k === 'veg' || rnd() < 0.5);
  auditMenu(D.pickMenu(learned, 1 + Math.floor(rnd() * 60), Math.floor(rnd() * 5)), `random${i}`, learned);
}

// 6) 損耗扣分／冰箱分階
ok(D.WASTE && D.WASTE.scoreIng === 3 && D.WASTE.scoreDish === 4 && D.WASTE.scoreBurnt === 6, 'waste score points 3/4/6');
ok(D.WASTE.capIng === 30 && D.WASTE.capDish === 50, 'waste money caps');
ok(D.WASTE.ofIng('veg') >= 8 && D.WASTE.ofIng('veg') <= 30, 'ing waste in range');
ok(D.WASTE.ofDish('veg', false) >= 12 && D.WASTE.ofDish('veg', true) <= 50, 'dish waste in range');
ok(D.WASTE.ofDish('veg', true) >= D.WASTE.ofDish('veg', false), 'burnt costs at least as much as a plain dump');
// v6：分數 ≥90 還不夠拿 S，還要零損耗、平均上菜時間、最高連擊（店面越高級越嚴）。舊測沒帶 maxCombo，會被連擊門檻擋成 A。
ok(D.S_RULE && D.S_RULE.length === D.LOCS.length, `S_RULE one entry per location (${(D.S_RULE || []).length} vs ${D.LOCS.length})`);
D.S_RULE.forEach((r, i) => {
  if (!i) return;
  const p = D.S_RULE[i - 1];
  ok(r.min >= p.min && r.wait <= p.wait && r.combo >= p.combo, `S_RULE[${i}] ${D.LOCS[i].id} stricter than ${D.LOCS[i - 1].id}`);
});
const perfectSt = { ordered: 10, served: 10, waitN: 10, waitSum: 100, lost: 0, messes: 0, dirtySec: 0, food: 10, wokhei: 5, burnt: 0, wasteN: 0, wasteScore: 0 };
const rNoCombo = D.rate(perfectSt, 0);
ok(rNoCombo.score >= 90 && rNoCombo.grade.g === 'A' && rNoCombo.sBlocked && (rNoCombo.sMiss || []).includes('combo'), `score 100 without combo is A at stall (${rNoCombo.score} ${rNoCombo.grade.g} miss=${(rNoCombo.sMiss || []).join(',')})`);
const rPerfect = D.rate(Object.assign({}, perfectSt, { maxCombo: D.S_RULE[0].combo }), 0);
ok(rPerfect.score >= 90 && rPerfect.grade.g === 'S' && !rPerfect.sBlocked, `clean perfect day with stall combo is S (${rPerfect.score} ${rPerfect.grade.g})`);
const hotel = D.LOCS.length - 1;
const rHotelNeed = D.rate(Object.assign({}, perfectSt, { maxCombo: D.S_RULE[0].combo }), hotel);
ok(rHotelNeed.grade.g === 'A' && rHotelNeed.sBlocked && (rHotelNeed.sMiss || []).includes('combo'), `stall-tier combo is not enough for hotel S (got ${rHotelNeed.grade.g} miss=${(rHotelNeed.sMiss || []).join(',')})`);
const rHotelOk = D.rate(Object.assign({}, perfectSt, { maxCombo: D.S_RULE[hotel].combo }), hotel);
ok(rHotelOk.grade.g === 'S' && !rHotelOk.sBlocked, `hotel S when wait+combo meet S_RULE (${rHotelOk.score} ${rHotelOk.grade.g})`);
const rSlow = D.rate(Object.assign({}, perfectSt, { waitSum: (D.S_RULE[0].wait + 1) * 10, maxCombo: D.S_RULE[0].combo }), 0);
ok(rSlow.sBlocked && (rSlow.sMiss || []).includes('wait') && rSlow.grade.g === 'A', `slow service blocks stall S (score ${rSlow.score} miss=${(rSlow.sMiss || []).join(',')})`);
const rWaste = D.rate(Object.assign({}, perfectSt, { maxCombo: D.S_RULE[0].combo, wasteN: 1, wasteScore: 4, waste: 20 }), 0);
ok(rWaste.score === rPerfect.score - 4, `waste subtracts score (${rWaste.score} vs ${rPerfect.score})`);
ok(rWaste.grade.g === 'A' && rWaste.sBlocked && (rWaste.sMiss || []).includes('waste'), `any waste caps grade at A even with combo (got ${rWaste.grade.g})`);
ok(D.FRIDGE.length === 5 && D.fridgeOf({ fridge: 0 }).name === '保冷箱' && D.fridgeOf({ fridge: 4 }).name === '精釀生啤機', '5 fridge tiers');
ok(D.fridgeOf({ fridge: 3 }).autoOpen && D.fridgeOf({ fridge: 4 }).autoServe, 'tower opens, tap auto-serves');
ok(D.UPGRADES.fridge.max === 4 && D.UPGRADES.beertower.hidden && D.UPGRADES.drinks.hidden, 'menu+opener merged into fridge');
ok(D.DRINKS[0].id === 'd_soda' && D.DRINKS[0].lv === 0, 'soda unlocked from fridge tier 0');
ok(D.drinkName('beer', false) === '啤酒' && D.drinkName('beer', true) === '冰啤酒', 'room vs chilled beer names');
ok(D.drinkPrice('beer', false) === 45 && D.drinkPrice('beer', true) === 55, 'room beer 80% rounded to $45');
ok(D.drinkPrice('d_soda', false) === 30 && D.drinkPrice('d_soda', true) === 35, 'room soda $30 / chilled $35');
ok(D.DISH.d_draft && D.DISH.d_draft.tap && D.DISH.d_draft.alcohol && D.DISH.d_draft.price === 70, '生啤酒 is a distinct tap item at $70');
ok(D.dishImg(D.DISH.d_draft) === 'draft_mug' && has('draft_mug'), '生啤酒 ticket uses draft_mug');
ok(D.drinkName('d_draft', false) === '生啤酒' && D.drinkName('d_draft', true) === '生啤酒', 'draught name never 冰');
ok(D.drinkPrice('d_draft', false) === 70 && D.drinkPrice('d_draft', true) === 70, 'draught never room-temp discounted');
ok(!D.pickMenu(['beer', 'veg'], 3).includes('d_draft') && D.pickMenu(['beer', 'veg', 'd_draft'], 4).includes('d_draft'), 'draught on menu from day 4 when unlocked');
ok(D.DISH.d_draft.price / D.DISH.beer.price >= 1.25 && D.DISH.d_draft.price / D.DISH.beer.price <= 1.35, 'draught ~1.3× chilled bottled');
ok(D.DRAFT.fillSec >= 2.6 && D.DRAFT.perfect[0] <= 0.72 && (D.DRAFT.perfect[1] - D.DRAFT.perfect[0]) >= 0.2, 'draught perfect window is wider and a bit slower to fill');
ok(D.DRAFT.ok[0] <= 0.52 && D.DRAFT.ok[1] >= 1.06, 'draught ok window includes grace past a full mug');
ok(((D.DRAFT.perfect[1] - D.DRAFT.perfect[0]) / (D.DRAFT.slowMul || 1)) * D.DRAFT.fillSec >= 0.55, 'perfect lasts ≥0.55s after the near-top slowdown');
ok(/draftBody/.test(p9) && /setCrop/.test(p9) && /draft_fill_3/.test(p9) && /draftFillTex/.test(p9) && !/draftFillKey/.test(p9) && !/fillStyle\(0xe08a10/.test(p9), 'draught mug reveals painted fill_3 with a crop, no flat orange fill');
ok(/artW \* 0\.58/.test(p9) && /artW \* 0\.42/.test(p9) && /-artW \* 0\.18/.test(p9) && /artW \* 0\.28, -6/.test(p9), 'tap card mug+tap keep original main size and position');
ok(/fitSlotDrink/.test(p9) && /slotDrinkH/.test(p9) && /texOpaqueBox/.test(p9) && /slotArtAlignX/.test(p9) && /slotArtFootX/.test(p9) && /slotMugStageY/.test(p9) && /draftMugH\(\) \+ 40/.test(p9) && !/130 \/ b\.img\.height/.test(p4), 'center drinks sit on the slot shadow: opaque foot centered, bottoms aligned; bottles taller than the mug');
ok(/placeSoda/.test(p4) && /it === 'd_soda' && t\.kind === 'beerslot'/.test(p4), 'soda can sit in a center serving slot');
ok(/draftShowStage/.test(p9) && /state = 'pouring'/.test(p9) && /拉霸 按住倒/.test(p9), 'draught pour fills a large mug on a reserved beer slot; tap card is hold-only');
ok(/看中間杯子倒到綠線/.test(p3) && /把中間的生啤酒拖給客人/.test(p3), 'draft / draftserve hints point at the center mug');
ok(/看中間杯子倒到綠線/.test(p2) && /wordWrap/.test(p2) && /gapW/.test(p2), 'drinks-view tip wraps in the gap between tap and opener');
ok(/b\.state === 'pouring'/.test(p4) && /這裡正在倒生啤/.test(p4), 'pouring slot blocks bottles and drag');
ok(/on\('pointercancel', holdUp\)/.test(p4), 'hold release also fires on pointercancel');
ok(!D.isChilled({ fridge: 0 }) && D.isChilled({ fridge: 1 }) && D.isChilled({ fridgeLv: 2 }), 'chilled pricing at fridge ≥1');
ok(!/解鎖汽水/.test(D.FRIDGE.map((f) => f.blurb).join('')) && /冰鎮售價/.test(D.FRIDGE[1].blurb), 'tier 1 blurb is chilled price, not soda unlock');
const play = fs.readFileSync(path.join(__dirname, '..', 'www/js/play.js'), 'utf8');
const meta = fs.readFileSync(path.join(__dirname, '..', 'www/js/meta.js'), 'utf8');
ok(has('crate_soda'), 'soda crate is a cutout sprite (crate_soda.webp)');
ok(/buildDrinkCrates/.test(play) && /crate_soda/.test(play) && /啤酒箱/.test(play) && /汽水箱/.test(play), 'tier 0 drinks view uses beer+soda crates');
ok(/crate_soda/.test(p2) && !/_wide/.test(p2) && /\(w - 10\) \/ im\.width/.test(p2), 'crate art uses v607 contain scale (uncropped); fridge bottles stay single');
ok(/artW \+ side \* 2/.test(p2) && /minTouch/.test(p2) && /啤酒箱/.test(p2), 'drink buttons keep proportional art and a 64css min touch target');
ok(!/pagedRow\('drinks_crates'/.test(p2), 'tier-0 crate cards are hug-frames, not pagedRow 200px');
ok(/drinkPanelCardY/.test(p2) && /headerBot/.test(p2) && /panelBot/.test(p2) && !/texBBox/.test(play), 'drink crate frames are vertically centered in the tray panel below the header strip');
ok(/drinkPanelH/.test(p2) && /bluePad/.test(p2) && /glassH = cardH \+ bluePad \* 2/.test(p2) && /minTouch = 118/.test(p2), 'taller drink panel; fridge blue well contains bigger beer/soda buttons');
ok(/source-atop/.test(play), 'crate_soda fallback tint keeps transparent pixels');
ok(/b\.draft \? 'd_draft' : 'beer'/.test(p4) && /這桌點的是生啤酒/.test(p5), 'draught mug serves 生啤酒; bottle is rejected for that order');
ok(/canTap && \(!canBot \|\| Math\.random\(\) < 0\.45\)/.test(p5), 'about 45% of beer orders are 生啤酒 once the tap is on');
ok(/open\.draft \? 'd_draft' : \(open\.drink \|\| 'beer'\)/.test(play), 'autoServe matches mug type to the order');
ok(/chilled: \(S\.up\.fridge \|\| 0\) >= 1/.test(meta) && /drinkPrice/.test(meta) && /drinkName/.test(meta), 'shop/recipe uses chilled names and prices');
ok(/chargeWaste\(/.test(play) && /−\$\{pts\} 分/.test(play), 'in-game waste popup shows -N 分');
ok(/mode !== 'day'/.test(play) && /Math.min\(amt, Math.max\(0, this.st.earned\)\)/.test(play), 'tutorial skipped; money never negative');
ok(/kind: 'bin'/.test(play) && /r.item !== 'opener'/.test(play), 'raw ingredients can be trashed');
ok(/評分 (<b class="num">)?\$\{rt.score\}/.test(meta) && !/有損耗/.test(meta) && !/有損耗/.test(play), 'result shows 評分; 「有損耗，無法拿 S」 removed everywhere');
ok(/resultTips\(/.test(meta) && /今日小費/.test(meta) && /客人留言/.test(meta) && /失誤明細/.test(meta), 'result: tips, total tips, comments, mistakes');
ok(/fridgeCfg\(/.test(meta) && /beertower && \(S.up.fridge \|\| 0\) < 3/.test(meta), 'old fridge upgrades migrate');
// 7) v5：每道菜的圖示獨一無二、多槽工作站、火力條分開、炒飯、常客、幫手、送錯菜
const imgs = D.DISHES.filter((d) => !d.beer && !d.drink).map((d) => D.dishImg(d));
const dupArt = imgs.filter((x, i) => imgs.indexOf(x) !== i);
ok(!dupArt.length, `every dish has its own icon (dupes: ${dupArt.join(',')})`);
const bufs = {}; D.DISHES.filter((d) => !d.beer && !d.drink && has(D.dishImg(d))).forEach((d) => { const h = fs.readFileSync(path.join(root, 'assets', D.dishImg(d) + '.webp')).toString('base64'); ok(!bufs[h], `dish art file duplicated: ${d.id} = ${bufs[h]}`); bufs[h] = d.id; });
['fryer', 'steamer', 'stew'].forEach((k) => ok(D.UPGRADES[k] && D.UPGRADES[k].max === 4, `${k} goes 1→4 slots`));
// v5.3 放大炒鍋時把 HEAT_STRIP.gap 從 18 收到 10；要測的是翻鍋觸控區跟火力列不重疊，不是舊的 ≥12。
ok(D.HEAT_STRIP && D.HEAT_STRIP.segMin >= 60 && D.HEAT_STRIP.h >= 60 && D.HEAT_STRIP.gap >= 10, `heat strip separated from wok (gap ${D.HEAT_STRIP && D.HEAT_STRIP.gap}) with wide segments`);
ok(/y \+ 92 \* sz \+ HS\.gap/.test(p2) && /190 \* sz/.test(p2) && /HS\.h \+ HS\.pad/.test(p2), 'makeWok places heat strip with gap below toss zone');
function heatTouchGap(sz) {
  const HS = D.HEAT_STRIP;
  const tossBot = -6 * sz + 190 * sz / 2;
  const heatTop = 92 * sz + HS.gap + HS.h / 2 - (HS.h + HS.pad) / 2;
  return heatTop - tossBot;
}
ok(heatTouchGap(1) >= 4 && heatTouchGap(0.5) >= 2 && heatTouchGap(0.3) > 0, `heat strip touch zone below toss zone (Δ ${heatTouchGap(1).toFixed(1)} at sz=1)`);
ok(/role = \{ type: 'knob'/.test(p2) && !/toss[^\n]*setFire|shake[^\n]*fire =/.test(p4), 'heat only changes from the heat strip, never from tossing');
ok(D.ING.rice && D.ING.rice.toss >= 4 && D.RICE_ADD.length >= 4, '白飯 ingredient needs more tosses; fried-rice add-ins');
D.DISHES.filter((d) => d.ing === 'rice').forEach((d) => { ok(d.station === 'wok', `${d.id} on the wok`); if (d.add) ok(D.RICE_ADD.includes(d.add) && D.trayFor([d.id], 'wok').some((i) => i.k === d.add), `${d.id} add-in ${d.add} in tray`); });
ok(D.DISHES.filter((d) => d.ing === 'rice').length >= 5, 'fried-rice family');
ok(D.REGULARS.length >= 15, `15+ regulars (${D.REGULARS.length})`);
const regChars = D.REGULARS.filter((g) => g.story).map((g) => g.char);
ok(new Set(regChars).size === regChars.length, 'each new regular has own character art');
D.REGULARS.forEach((g) => {
  ['walk', 'sit', 'eat'].forEach((e) => ok(has(`c_${g.char}_${e}`), `regular ${g.id} art ${e}`));
  if (g.story) { ok(g.story.length === 3 && g.persona && (g.ch || []).every((c) => D.REG_CHALLENGE[c]), `regular ${g.id} story/persona/challenges`); ok(!D.CHARS.includes(g.char), `regular ${g.id} art not in random pool`); }
  [g.fav].concat(g.favs || []).forEach((k) => ok(D.DISH[k], `regular ${g.id} fav ${k} exists`));
  if (D.isMinor(g.char)) [g.fav].concat(g.favs || []).forEach((k) => ok(!D.DISH[k].alcohol && !D.DISH[k].beer, `minor regular ${g.id} never orders alcohol`));
});
ok(D.REGULARS.some((g) => g.critic) && D.CRITIC_GATE.every((v, i) => !i || v >= D.CRITIC_GATE[i - 1]), 'critic gate for promotion');
ok(D.helperTip({ helper: 1, waiter: 0 }) === 0 && Math.abs(D.helperTip({ helper: 3, waiter: 0 }) - 0.10) < 1e-9 && Math.abs(D.helperTip({ helper: 0, waiter: 1 }) - 0.10) < 1e-9 && D.helperTip({ helper: 3, waiter: 3 }) <= D.HELPER_TIP.cap + 1e-9, 'helper/waiter tip tiers + cap');
ok(D.UPGRADES.cashier.hidden && /cashier > 0/.test(meta), 'cashier merged into 外場 (with save migration)');
ok(D.WRONG.score === 5 && /wrongDish\(/.test(play) && /臭臉/.test(play), 'wrong dish −5 + 臭臉');
ok(D.TABLE_N_CAP.every((v) => v >= 3 && v <= 5) && D.CHAIRS && D.CHAIRS.length === 4, 'tables count cap + chairs line');
console.log(`tray audit: ${checks} checks, ${fails} failures`);
process.exit(fails ? 1 : 0);
