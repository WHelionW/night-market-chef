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
  if (d.beer) { ok(has('beer') && has('beer_open'), 'beer art'); return; }
  ok(D.ING[d.ing] && D.ING[d.ing].name, `${d.id} ing name`);
  ['raw', d.station === 'fryer' ? 'fried' : 'ok', 'burnt'].forEach((s) => ok(has(`${d.ing}_${s}`), `${d.id} art ${d.ing}_${s}`));
  if (d.season) { ok(D.SEASON[d.season] && D.SEASON[d.season].name, `${d.id} season name`); ok(has(d.season), `${d.id} season art ${d.season}`); }
});
ok(D.SEASON.chili && D.SEASON.chili.name === '辣椒' && has('chili'), '辣椒 uses chili art');
ok(D.SEASON.basil && D.SEASON.basil.name === '九層塔' && has('basil'), '九層塔 art');
ok(has('oil'), 'oil art');
// 水族箱：裡面是活海鮮（*_live），拿出來／下鍋用料理部位（*_raw），兩張一定不同
Object.entries(D.ING).filter(([, i]) => i.box === 'tank').forEach(([k]) => {
  ok(has(`${k}_live`), `tank ${k} live art`);
  ok(has(`${k}_raw`), `tank ${k} prepared art`);
  if (has(`${k}_live`) && has(`${k}_raw`)) ok(fs.readFileSync(path.join(root, 'assets', `${k}_live.webp`)).compare(fs.readFileSync(path.join(root, 'assets', `${k}_raw.webp`))) !== 0, `tank ${k} live differs from prepared`);
});
const p2 = fs.readFileSync(path.join(__dirname, '..', 'tools/play-src/p2.js'), 'utf8'), p4 = fs.readFileSync(path.join(__dirname, '..', 'tools/play-src/p4.js'), 'utf8');
ok(/`\$\{k\}_live`/.test(p2) && /'tank'/.test(p2), 'tank bins draw tank art + live seafood');
ok(/D\.ING\[r\.item\] \? `\$\{r\.item\}_raw`/.test(p4), 'drag ghost uses prepared portion');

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
// 同食材不同調味的菜，圖示一定不同
D.DISHES.forEach((a) => D.DISHES.forEach((b) => { if (a.id < b.id && a.station === b.station && !a.beer && !b.beer) ok(D.dishImg(a) !== D.dishImg(b), `look-alike icons ${a.id} / ${b.id}`); }));
ok(D.dishImg(D.DISH.clam) !== D.dishImg(D.DISH.hardclam_basil), '炒蛤蜊 vs 塔香海瓜子 icons differ');

// 2) 版面模擬（跟 p2.js buildWokView / pagedRow / buildFryView 同樣的規則；最矮畫面 H=1240、也測 1600）
const M = D.LAYOUT_MIN, W = 720;
function rowGeom(n, avail, minW, maxW) {
  if (!n) return { per: 0, w: 0, pages: 0 };
  let per = n, aw = 0;
  if (avail / n < minW) { aw = 56; per = Math.max(1, Math.floor((avail - 2 * aw) / minW)); }
  return { per, w: Math.min(maxW, Math.floor((avail - 2 * aw) / per) - 4), pages: Math.ceil(n / per) };
}
function layout(menu, H) {
  const out = {};
  const wok = D.trayFor(menu, 'wok');
  if (!wok.some((i) => i.kind === 'oil')) wok.unshift({ kind: 'oil', k: 'oil' });
  const rack = wok.filter((i) => i.kind !== 'ing'), tanks = wok.filter((i) => i.kind === 'ing' && D.ING[i.k].box === 'tank'), baskets = wok.filter((i) => i.kind === 'ing' && D.ING[i.k].box !== 'tank');
  const ex = H - 1240, workTop = 76 + Math.round(326 + ex * 0.4) + 150 + 60 + 104, workBot = H - 96;
  const top = workTop + 6, bot = workBot - 6;
  // 跟 p2.js stationLayout / pagedGrid / pagedRow 同一套規則：左＝主食材、右＝調味料、下＝海鮮櫃
  let midBot = bot, T = { per: 0, w: 999, pages: 0 }, th = 0;
  if (tanks.length) { th = Math.max(M.tank + 18, Math.min(170, Math.floor((bot - top) * 0.36))); midBot = bot - th - 6; T = rowGeom(tanks.length, W - 36, M.tank, 200); }
  const fit = (ch) => Math.max(1, Math.floor((midBot - top + 4) / (ch + 4)));
  const grid = (n, cols, cw, ch) => { let rows = fit(ch), pg = false; if (n > rows * cols) { pg = true; rows = Math.max(1, Math.floor((midBot - top - 50 + 4) / (ch + 4))); } const h = Math.min(Math.floor((midBot - top - (pg ? 50 : 0) - 4 * (rows - 1)) / rows), ch + 40); return { per: rows * cols, h, w: cw, pages: Math.ceil(n / (rows * cols)) }; };
  const lc = baskets.length > fit(M.bin) ? 2 : 1, rc = rack.length > fit(M.rack) ? 2 : 1;
  const B = grid(baskets.length, lc, M.binW, M.bin), R = grid(rack.length, rc, M.rack, M.rack);
  const lw = baskets.length ? lc * M.binW + (lc - 1) * 4 : 0, rw = rc * M.rack + (rc - 1) * 4;
  out.geom = { rackW: R.w, rackH: rack.length ? R.h : 999, tankW: T.w, tankH: th ? th - 18 : 0, binW: M.binW, binH: baskets.length ? B.h : 999, wokW: (W - 12 - rw) - (6 + lw + 6), pagesB: B.pages, pagesT: T.pages, pagesR: R.pages };
  out.wok = [...rack, ...baskets, ...tanks].map((i) => i.k); // 每一頁都翻得到 → 全部都拿得到
  const fr = D.trayFor(menu, 'fryer');
  if (!fr.some((i) => i.kind === 'oil')) fr.push({ kind: 'oil', k: 'oil' });
  if (!fr.some((i) => i.kind === 'season')) fr.splice(fr.length - 1, 0, { kind: 'season', k: 'pepsalt' });
  ok(fr.length <= 6, `fryer tray fits 6 columns (${fr.length})`);
  out.fryer = fr.slice(0, 6).map((i) => i.k);
  return out;
}
const PT = 720 / 375; // 最窄手機 375pt 寬：1pt ≈ 1.92 遊戲單位
function auditMenu(menu, label, learned) {
  ok(new Set(menu).size === menu.length, `${label} duplicate dish in menu`);
  if (learned) learned.filter((k) => D.DISH[k]).forEach((k) => ok(menu.includes(k), `${label}: unlocked ${k} on today's menu (no daily cap)`));
  for (const H of [1240, 1600]) {
    const L = layout(menu, H), g = L.geom;
    ['wok', 'fryer'].forEach((st) => { const ks = L[st]; ok(new Set(ks).size === ks.length, `${label} ${st} tray has duplicates: ${ks.join(',')}`); });
    ok(g.rackW >= 48 * PT - 1 && g.rackH >= 48 * PT, `${label} H${H} spice rack cell ${g.rackW}x${g.rackH} < 48pt`);
    ok(g.binW >= 64 * PT - 1 && g.binH >= 64 * PT - 1, `${label} H${H} basket bin ${g.binW}x${g.binH} < 64pt`);
    if (g.tankH) ok(g.tankW >= 64 * PT - 1 && g.tankH >= 64 * PT - 1, `${label} H${H} tank compartment ${g.tankW}x${g.tankH} < 64pt`);
    ok(g.wokW >= 150, `${label} H${H} wok space ${g.wokW}`);
    menu.forEach((k) => {
      const d = D.DISH[k]; if (d.beer) return;
      const ks = L[d.station];
      ok(ks.filter((x) => x === d.ing).length === 1, `${label} ${k}: ${d.ing} must be reachable exactly once in ${d.station} (${ks.join(',')})`);
      if (d.season) ok(ks.filter((x) => x === d.season).length === 1, `${label} ${k}: ${d.season} must be reachable exactly once in ${d.station}`);
    });
  }
}
// 客人只點今天菜單上的菜；熟客的最愛不在菜單上就不點
const p5 = fs.readFileSync(path.join(__dirname, '..', 'tools/play-src/p5.js'), 'utf8');
ok(/const foods = cfg\.menu\.filter/.test(p5), 'orders drawn from today\'s menu');
ok(/reg && foods\.includes\(reg\.fav\)/.test(p5), 'regular fav only if on menu');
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
    const usable = learned.filter((k) => fryer || D.DISH[k].station !== 'fryer');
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
console.log(`tray audit: ${checks} checks, ${fails} failures`);
process.exit(fails ? 1 : 0);
