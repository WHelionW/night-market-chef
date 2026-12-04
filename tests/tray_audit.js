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

// 2) 版面模擬（跟 p2.js buildWokView / buildFryView 同樣的規則）
function layout(menu) {
  const out = {};
  const wok = D.trayFor(menu, 'wok');
  if (!wok.some((i) => i.kind === 'oil')) wok.unshift({ kind: 'oil', k: 'oil' });
  const tanks = wok.filter((i) => i.kind === 'ing' && D.ING[i.k].box === 'tank'), others = wok.filter((i) => !tanks.includes(i));
  const nBottom = Math.min(3, Math.max(0, wok.length - 6));
  const bottomIdx = Array.from({ length: nBottom }, (_, j) => 6 + j), colIdx = [0, 1, 2, 3, 4, 5];
  const placed = [];
  tanks.forEach((it) => placed.push([it, bottomIdx.length ? bottomIdx.shift() : colIdx.pop()]));
  others.forEach((it) => placed.push([it, colIdx.length ? colIdx.shift() : bottomIdx.shift()]));
  out.wok = placed.filter(([, i]) => i !== undefined).map(([it]) => it.k);
  out.wokSlots = placed.map(([, i]) => i);
  const fr = D.trayFor(menu, 'fryer');
  if (!fr.some((i) => i.kind === 'oil')) fr.push({ kind: 'oil', k: 'oil' });
  if (!fr.some((i) => i.kind === 'season')) fr.splice(fr.length - 1, 0, { kind: 'season', k: 'pepsalt' });
  out.fryer = fr.slice(0, 6).map((i) => i.k);
  return out;
}
function auditMenu(menu, label) {
  ok(menu.length <= D.MENU_MAX + 1, `${label} menu too long ${menu.length}`);
  ok(new Set(menu).size === menu.length, `${label} duplicate dish in menu`);
  const L = layout(menu);
  ['wok', 'fryer'].forEach((st) => {
    const ks = L[st];
    ok(new Set(ks).size === ks.length, `${label} ${st} tray has duplicates: ${ks.join(',')}`);
    ok(ks.length <= D.TRAY_CAP[st], `${label} ${st} tray over cap ${ks.length}`);
  });
  ok(new Set(L.wokSlots).size === L.wokSlots.length && !L.wokSlots.includes(undefined), `${label} wok slot collision`);
  menu.forEach((k) => {
    const d = D.DISH[k]; if (d.beer) return;
    const ks = L[d.station];
    ok(ks.filter((x) => x === d.ing).length === 1, `${label} ${k}: ${d.ing} must appear exactly once in ${d.station} (${ks.join(',')})`);
    if (d.season) ok(ks.filter((x) => x === d.season).length === 1, `${label} ${k}: ${d.season} must appear exactly once in ${d.station} (${ks.join(',')})`);
  });
}
// 3) 所有菜（單獨、全部）
D.DISHES.forEach((d) => auditMenu([d.id], 'solo ' + d.id));
const all = D.DISHES.map((d) => d.id);
const seen = new Set();
for (let day = 1; day <= 60; day++) for (let seed = 0; seed < 3; seed++) { const m = D.pickMenu(all, day, seed); auditMenu(m, `all day${day}/${seed}`); m.forEach((k) => seen.add(k)); }
ok(seen.size === all.length, `rotation covers all dishes (${seen.size}/${all.length})`);
// 4) 依解鎖順序逐步解鎖（每一階段、每一天、每個地點都一樣：地點只影響價錢）
const order = D.DISHES.slice().sort((a, b) => a.rank - b.rank || a.cost - b.cost).map((d) => d.id);
for (let n = 1; n <= order.length; n++) {
  const learned = order.slice(0, n);
  for (const fryer of [false, true]) {
    const usable = learned.filter((k) => fryer || D.DISH[k].station !== 'fryer');
    for (let day = 1; day <= 40; day++) {
      const m = D.pickMenu(usable, day);
      auditMenu(m, `unlock${n}${fryer ? '+fry' : ''} day${day}`);
      ok(m.length >= Math.min(usable.length, 3), `unlock${n} day${day} menu too small`);
      const newest = usable.filter((k) => !D.DISH[k].beer).sort((a, b) => D.DISH[b].cost - D.DISH[a].cost)[0];
      if (newest) ok(m.includes(newest), `unlock${n} day${day}: newest dish ${newest} on menu`);
    }
  }
}
// 5) 隨機解鎖組合
let x = 12345; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
for (let i = 0; i < 3000; i++) {
  const learned = all.filter((k) => k === 'veg' || rnd() < 0.5);
  auditMenu(D.pickMenu(learned, 1 + Math.floor(rnd() * 60), Math.floor(rnd() * 5)), `random${i}`);
}
console.log(`tray audit: ${checks} checks, ${fails} failures`);
process.exit(fails ? 1 : 0);
