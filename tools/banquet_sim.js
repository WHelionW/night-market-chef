// 年終尾牙宴難度試算（2026-12-17，擁有者指令第 6 點）。類型：自動化模擬（不是遊戲本身、不是真人）。
// 單手玩家逐秒模型：一次只能做一個動作；炸鍋、蒸籠、燉鍋放進去之後自己會熟，炒鍋要人顧（翻鍋）。
// 遊戲數值取自正式版：桌數、間隔、每桌限時、菜單（operations.js）；熟成秒數（play.js：炒＝t÷火力、炸＝t×1.15、蒸＝t×2.2、燉＝t×3.4）；
// 盤位 4（vessel_qa 量到的 plateMax）；辦桌每桌一進來就開始倒數，上菜不加時間，必須照菜單順序上。
// 動作秒數、換分頁秒數、失誤率是假設（一般玩家：每動作 1.0 秒、換頁 0.7 秒、炒焦 4%；熟練：0.65 秒、0.45 秒、1.5%）。
// 用法：node tools/banquet_sim.js [每組次數=400]
global.window = {};
require('../www/js/data.js'); require('../www/js/operations.js');
const D = window.NM, B = D.ops.banquets;
const N = +(process.argv[2] || 400);
function rngOf(seed) { return () => { let t = (seed += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 每道菜：站別、放料前動作數、熟成秒數（不用顧）、炒鍋顧鍋秒數、起鍋後動作數（含裝盤，不含上桌）
function recipe(id) {
  const d = D.DISH[id], ing = D.ING[d.ing], st = d.station || 'wok', steps = D.dishSteps(d);
  if (st === 'wok') return { st, pre: steps - 1, cook: 0, tend: ing.t / 1.5, post: 1 };          // 下料、加料／調味、翻鍋 → 裝盤；大火
  if (st === 'fryer') return { st, pre: 2, cook: ing.t * 1.15, tend: 0, post: Math.max(1, steps - 2) }; // 下籃、開炸 → 起鍋、調味、甩油、裝盤
  const mul = st === 'steamer' ? 2.2 : 3.4;
  return { st, pre: Math.max(1, steps - 1), cook: ing.t * mul, tend: 0, post: 1 };                 // 放料（＋調味）→ 裝盤
}
const STATIONS = { wok: 1, fryer: 2, steamer: 2, stew: 2, cold: 1 };   // 玩家自己能顧的炒鍋只算 1 口；其他依後期設備
const PLAYERS = { 一般: { act: 1.0, sw: 0.7, burn: 0.04 }, 熟練: { act: 0.65, sw: 0.45, burn: 0.015 }, 校準用機器人: { act: 0.35, sw: 0.2, burn: 0 } };
function simulate(v, player, strategy, seed) {
  const rnd = rngOf(seed), P = PLAYERS[player];
  const menu = v.menu, R = menu.map(recipe);
  const tables = Array.from({ length: v.tables }, (_, i) => ({ i, arrive: 0.4 + i * v.interval + 3, next: 0, done: false, failed: false }));
  tables.forEach((t) => { t.deadline = t.arrive + v.limit; });
  let now = 0, tab = 'wok', plates = 0;
  const units = { fryer: [], steamer: [], stew: [] }; // 進行中的自動熟成：{t, k, readyAt}
  const ready = []; // 已裝盤等上桌：{t, k}
  const started = new Set();
  const act = (n = 1) => { now += n * P.act * (0.85 + 0.4 * rnd()); };
  const go = (st) => { if (tab !== st) { now += P.sw * (0.85 + 0.4 * rnd()); tab = st; } };
  const alive = () => tables.filter((t) => !t.done && !t.failed);
  const expire = () => tables.forEach((t) => { if (!t.done && !t.failed && now > t.deadline) t.failed = true; });
  const serveReady = () => {
    let did = false;
    for (const r of ready.slice()) { const t = tables[r.t]; if (t.failed) { ready.splice(ready.indexOf(r), 1); plates--; continue; } if (now >= t.arrive && t.next === r.k) { act(1); expire(); if (!t.failed) { t.next++; if (t.next === menu.length) t.done = true; } ready.splice(ready.indexOf(r), 1); plates--; did = true; } }
    return did;
  };
  const cookWok = (t, k) => { const r = R[k]; go('wok'); act(r.pre); now += Math.max(0, r.tend - r.pre * 0.3); if (rnd() < P.burn) { act(1); return false; } act(r.post); ready.push({ t, k }); plates++; started.add(t + ':' + k); return true; };
  const loadUnit = (t, k) => { const r = R[k]; const u = units[r.st]; go(r.st); act(r.pre); const two = v.batch && r.st !== 'fryer' && t + 1 < tables.length && !started.has((t + 1) + ':' + k); u.push({ t, k, readyAt: now + r.cook, two }); started.add(t + ':' + k); if (two) started.add((t + 1) + ':' + k); };
  const plateUnit = (u, x) => { const r = R[x.k]; go(r.st); act(r.post); u.splice(u.indexOf(x), 1); ready.push({ t: x.t, k: x.k }); plates++; if (x.two) { act(1); ready.push({ t: x.t + 1, k: x.k }); plates++; } };
  let guard = 0;
  while (alive().length && guard++ < 5000) {
    expire();
    if (serveReady()) continue;
    // 熟了的自動站：如果是某桌下一道（或下兩道內）且有空盤，起鍋
    let moved = false;
    for (const st of ['fryer', 'steamer', 'stew']) for (const x of units[st].slice()) {
      if (x.readyAt > now || plates >= 4) continue;
      const t = tables[x.t];
      if (t.failed) { units[st].splice(units[st].indexOf(x), 1); continue; }
      if (strategy === 'seq' || x.k - t.next <= 1) { plateUnit(units[st], x); moved = true; break; }
    }
    if (moved) continue;
    if (strategy === 'seq') {
      // 一次做一道：最早到期那桌的下一道，從頭做到上桌
      const t = alive().filter((x) => now >= x.arrive - 0.01).sort((a, b) => a.deadline - b.deadline)[0];
      if (!t) { now = Math.min(...alive().map((x) => x.arrive)); continue; }
      const k = t.next, r = R[k];
      if (ready.some((x) => x.t === t.i && x.k === k)) { now += 0.2; continue; }
      if (r.st === 'wok') { cookWok(t.i, k); continue; }
      const u = units[r.st];
      if (!started.has(t.i + ':' + k)) { if (u.length >= STATIONS[r.st]) { now += 0.2; continue; } loadUnit(t.i, k); }
      const x = u.find((y) => y.t === t.i && y.k === k); if (x) { now = Math.max(now, x.readyAt); if (plates < 4) plateUnit(u, x); }
      continue;
    }
    // 同時開火：先把要等最久的自動站排下去（已入座或 lookahead 秒內會到的桌），再用空檔炒鍋
    const look = v.lookahead ?? 20;
    const cand = [];
    for (const t of alive()) { if (t.arrive - now > look) continue; for (let k = t.next; k < menu.length; k++) { if (started.has(t.i + ':' + k)) continue; cand.push({ t: t.i, k, st: R[k].st, due: t.deadline - (menu.length - k) * 6 }); } }
    cand.sort((a, b) => a.due - b.due);
    const auto = cand.find((c) => c.st !== 'wok' && units[c.st].length < STATIONS[c.st] && c.k - tables[c.t].next <= 2);
    if (auto) { loadUnit(auto.t, auto.k); continue; }
    const wok = cand.find((c) => c.st === 'wok' && plates < 4 && c.k - tables[c.t].next <= 1 && now >= tables[c.t].arrive - 4);
    if (wok) { cookWok(wok.t, wok.k); continue; }
    now += 0.2;
  }
  return tables.filter((t) => t.done).length;
}
const base = B.yearend;
const VARIANTS = [
  ['現行（5 桌、間隔 27 秒、每桌 58 秒）', {}],
  ['每桌時間 +10%（64 秒）', { limit: Math.round(base.limit * 1.10) }],
  ['每桌時間 +15%（67 秒）', { limit: Math.round(base.limit * 1.15) }],
  ['每桌時間 +20%（70 秒）', { limit: Math.round(base.limit * 1.20) }],
  ['出單順序：蒸蛤蜊先上、燉湯仍壓軸', { menu: ['s_clam', 'f_shrimp_pepsalt', 'shrimp_garlic', 'rice_garlic', 'st_clam_garlic'] }],
  ['出單順序：燉湯先上（與介面文案「最後一盅熱湯」衝突）', { menu: ['st_clam_garlic', 's_clam', 'f_shrimp_pepsalt', 'shrimp_garlic', 'rice_garlic'] }],
  ['降低同時壓力：桌與桌間隔 27→33 秒', { interval: 33 }],
  ['組合：+15% ＋ 蒸蛤蜊先上', { limit: Math.round(base.limit * 1.15), menu: ['s_clam', 'f_shrimp_pepsalt', 'shrimp_garlic', 'rice_garlic', 'st_clam_garlic'] }],
  ['組合：+10% ＋ 間隔 30 秒', { limit: Math.round(base.limit * 1.10), interval: 30 }],
  ['降低同時壓力：蒸籠／燉鍋一次出 2 桌份', { batch: true }],
  ['組合：+15% ＋ 蒸籠／燉鍋一次出 2 桌份', { limit: Math.round(base.limit * 1.15), batch: true }],
];
const rows = [];
for (const [name, ch] of VARIANTS) {
  const v = { tables: base.tables, interval: base.interval, limit: base.limit, menu: base.menu, ...ch };
  const cells = [];
  for (const player of Object.keys(PLAYERS)) for (const strategy of ['seq', 'par']) {
    let full = 0, sum = 0;
    for (let i = 0; i < N; i++) { const n = simulate(v, player, strategy, 1000 + i); sum += n; if (n === v.tables) full++; }
    cells.push((full / N * 100).toFixed(0) + '%（平均 ' + (sum / N).toFixed(1) + ' 桌）');
  }
  rows.push([name, ...cells]);
}
console.log('|方案|一般玩家・一次做一道|一般玩家・同時開火|熟練玩家・一次做一道|熟練玩家・同時開火|校準用機器人・一次做一道|校準用機器人・同時開火|');
console.log('|---|---:|---:|---:|---:|---:|---:|');
rows.forEach((r) => console.log('|' + r.join('|') + '|'));
console.log('\n數字＝' + N + ' 次模擬中 5 桌全部完席的比例（括號是平均完席桌數）。校準：真實拖放測試（tests/banquet_e2e.js，機器人）實測「一次做一道 2/5 桌、先下蒸籠燉鍋 5/5 桌」，模型的校準用機器人欄應落在相近位置。');
