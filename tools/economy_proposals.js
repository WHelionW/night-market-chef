// v7.0 擁有者決策指令（2026-12-17）第 3、4、5 點的數值方案試算。只產生提案數據，不修改任何正式遊戲參數。
// 用法：node tools/economy_proposals.js            → 印出 Markdown 表格
//       node tools/economy_proposals.js --write    → 另寫入 notes/economy-proposals-2026-12-17.md
// 模型：沿用 tools/economy_sim.js（同一組固定種子 634–683、紅包全領、無付費、標準難度、預設購買順序）。
// 「方案」的新支出與新賞金只在這支腳本裡用包裝函式模擬，正式 data.js／operations.js 沒有改。
const fs = require('fs'), path = require('path');
const E = require('./economy_sim.js');
const D = window.NM;
const SEEDS = Array.from({ length: 50 }, (_, i) => 634 + i);
const P = E.profiles; // 0 手生、1 一般、2 高手
const fmt = (n) => (n < 0 ? '−' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US');
const pct = (x, d = 0) => (x * 100).toFixed(d) + '%';
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const median = (a) => { const s = a.filter((x) => x !== undefined).sort((x, y) => x - y); if (!s.length) return '—'; return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const table = (head, rows) => ['|' + head.join('|') + '|', '|' + head.map((_, i) => (i ? '---:' : '---')).join('|') + '|', ...rows.map((r) => '|' + r.join('|') + '|')].join('\n');
const out = [];
const say = (s = '') => out.push(s);
const run = (days, p, seed, opt = {}) => E.simulate(days, P[p], E.current, seed, true, true, true, 'standard', { history: true, ...opt });

// ───────────── 第 3 點：後期金幣過剩 ─────────────
const STAGES = [[1, 60], [61, 120], [121, 180], [181, 365]];
const LP = D.LOCS.map((l) => l.price);
// 方案的支出清單：[名稱, 金額, 收入效果（乘在之後每天收入上的比例）]
const SINKS = {
  A: { name: '員工培訓（二廚／阿姨／外場各 10 級）', items: [] },
  B: { name: '設備職人升級（炒鍋／炸鍋／蒸籠／燉鍋／涼拌 各 3 級）', items: [] },
  C: { name: '逐店裝潢＋分店擴建（6 店 × 6 類 × 2 款；6 店 × 5 級擴建）', items: [] },
  D: { name: '名菜收藏（招牌金牌：每道料理一面）', items: [] },
};
for (const job of ['cook2', 'helper', 'waiter']) for (let L = 0; L < 10; L++) SINKS.A.items.push([job + L, Math.round(60000 * 1.3 ** L / 1000) * 1000, 0.003]);
for (const st of ['woks', 'fryer', 'steamer', 'stew', 'cold']) [150000, 300000, 600000].forEach((c, L) => SINKS.B.items.push([st + L, c, 0.004]));
LP.forEach((pr, i) => { for (let k = 0; k < 6; k++) { SINKS.C.items.push(['decor' + i + k + 'a', Math.round(10000 * pr / 100) * 100, 0]); SINKS.C.items.push(['decor' + i + k + 'b', Math.round(25000 * pr / 100) * 100, 0]); } for (let L = 0; L < 5; L++) SINKS.C.items.push(['branch' + i + L, Math.round(50000 * pr * 1.6 ** L / 1000) * 1000, 0]); });
D.DISHES.filter((d) => !d.beer && !d.drink).forEach((d) => SINKS.D.items.push(['plaque_' + d.id, 20000 * (2 + (d.rank || 0)), 0]));
Object.values(SINKS).forEach((s) => { s.items.sort((a, b) => a[1] - b[1]); s.total = s.items.reduce((a, x) => a + x[1], 0); s.maxFx = s.items.reduce((a, x) => a + x[2], 0); });
SINKS.ALL = { name: 'A＋B＋C＋D 一起', items: [].concat(SINKS.A.items, SINKS.B.items, SINKS.C.items, SINKS.D.items).sort((a, b) => a[1] - b[1]) };
SINKS.ALL.total = SINKS.ALL.items.reduce((a, x) => a + x[1], 0); SINKS.ALL.maxFx = SINKS.ALL.items.reduce((a, x) => a + x[2], 0);
// 事後套用：從「全部一次性項目買齊」那天起，每天把錢花在最便宜的下一項（保留 1 天收入當週轉金），收入效果從隔天起生效。
function applySinks(s, key) {
  const H = s.history, items = key ? SINKS[key].items.slice() : [];
  let coins = 0, fx = 0, spentSink = 0, doneDay;
  const start = s.first.all ?? Infinity, rows = [];
  for (const h of H) {
    const inc = h.income * (1 + fx);
    const baseSpend = (H[h.day - 2] ? H[h.day - 2].coins : 0) + h.income - h.coins; // 原本模擬中當天的一次性支出
    coins += inc - baseSpend;
    let sink = 0;
    if (h.day >= start) while (items.length && coins - items[0][1] >= inc) { const [, c, f] = items.shift(); coins -= c; sink += c; fx += f; }
    if (key && !items.length && doneDay === undefined && h.day >= start) doneDay = h.day;
    spentSink += sink;
    rows.push({ day: h.day, inc, spend: baseSpend + sink, coins, loc: h.loc });
  }
  return { rows, spentSink, doneDay, fx };
}
function surplus(p, days) {
  const base = SEEDS.map((seed) => run(days, p, seed));
  const res = {};
  for (const key of [null, 'A', 'B', 'C', 'D', 'ALL']) {
    const per = base.map((s) => applySinks(s, key));
    const stage = STAGES.filter(([a]) => a <= days).map(([a, b]) => { b = Math.min(b, days); const sl = per.map((x) => x.rows.slice(a - 1, b)); return { a, b, inc: mean(sl.map((r) => mean(r.map((x) => x.inc)))), spend: mean(sl.map((r) => mean(r.map((x) => x.spend)))), end: median(sl.map((r) => r[r.length - 1].coins)) }; });
    const totalInc = mean(per.map((x) => x.rows.reduce((a, r) => a + r.inc, 0)));
    const endCoins = mean(per.map((x) => x.rows[x.rows.length - 1].coins));
    res[key || 'now'] = { stage, totalInc, endCoins, idle: endCoins / totalInc, done: median(per.map((x) => x.doneDay)), sink: mean(per.map((x) => x.spentSink)), fx: mean(per.map((x) => x.fx)) };
  }
  res.allDay = median(base.map((s) => s.first.all)); res.hotelDay = median(base.map((s) => s.first[5]));
  return res;
}
say('# 第 3 點：後期金幣過剩——現行與四種最小方案');
say();
say('新支出都只在玩家「全部一次性項目買齊」之後才開始買，全部是自願的，不降收入、不漲現有價格、沒有強制每日開銷。收入效果是方案的假設值。');
say();
say(table(['方案', '項目數', '合計金額', '收入效果上限（假設）'], Object.entries(SINKS).map(([k, s]) => [k + '. ' + s.name, s.items.length, fmt(s.total), s.maxFx ? '+' + pct(s.maxFx, 1) : '無（純外觀／收藏）'])));
const SUR = {};
for (const p of [0, 1, 2]) for (const days of [120, 180, 365]) {
  const r = (SUR[p + '_' + days] = surplus(p, days));
  if (days === 120 && p !== 1) continue;
  say();
  say('### ' + P[p].name + '玩家，' + days + ' 天（50 組種子；買齊中位日第 ' + r.allDay + ' 天、飯店第 ' + r.hotelDay + ' 天）');
  say();
  say(table(['方案', ...r.now.stage.map((x) => '第 ' + x.a + '–' + x.b + ' 天 日均收入／日均支出／期末餘額中位'), '總收入', '期末沒用掉的比例', '新支出買完日（中位）'],
    ['now', 'A', 'B', 'C', 'D', 'ALL'].map((k) => [k === 'now' ? '現行' : k, ...r[k].stage.map((x) => fmt(x.inc) + '／' + fmt(x.spend) + '／' + fmt(x.end)), fmt(r[k].totalInc), pct(r[k].idle, 1), k === 'now' ? '—' : (r[k].done === '—' ? '期間內買不完' : '第 ' + r[k].done + ' 天')])));
}
// ───────────── 第 4 點：辦桌收益 ─────────────
// 同條件比較：先照常玩到第 d 天，從同一個存檔分別跑「隔天一般營業」與「隔天辦某一種桌」（同店面、設備、員工、標準難度、營業時間都是 180 秒）。
const BQ = D.ops.banquets, ALLB = { ...BQ };
function oneDay(state, d, p, seed, banquet, success, extra = {}) {
  for (const k of Object.keys(BQ)) delete BQ[k];
  Object.assign(BQ, banquet ? { [banquet]: ALLB[banquet] } : ALLB);
  try {
    const s = E.simulate(d + 1, P[p], E.current, seed, extra.ads ?? true, true, true, 'standard', { resume: state, fromDay: d, noShop: true, history: true, premium: extra.premium, ...(banquet ? { banquet: { every: 1, success } } : {}) });
    const h = s.history[s.history.length - 1];
    return { income: h.income, earned: h.earned, feast: h.feast, loc: h.loc };
  } finally { for (const k of Object.keys(BQ)) delete BQ[k]; Object.assign(BQ, ALLB); }
}
const CHECK = [5, 10, 15, 20, 30, 40, 50, 60, 75, 90, 105, 120, 150];
function banquetData(p, extra = {}) {
  const rows = [];
  for (const seed of SEEDS.slice(0, 30)) {
    for (const d of CHECK) {
      const st = E.simulate(d, P[p], E.current, seed, extra.ads ?? true, true, true, 'standard', { premium: extra.premium });
      if (st.boost) continue;
      const normal = oneDay(st, d, p, seed, null, 0, extra);
      for (const b of Object.keys(ALLB)) {
        const full = oneDay(st, d, p, seed, b, 1, extra);
        if (full.feast !== b) continue;
        const fail = oneDay(st, d, p, seed, b, 0, extra);
        // 7 天平均：用前 7 天一般營業的收入（從同一存檔的模擬歷史取不到時，用當天一般營業代替）
        rows.push({ seed, d, loc: st.loc, b, normal: normal.income, nEarned: normal.earned, full: full.income, fEarned: full.earned, fail: fail.income, failEarned: fail.earned, reward: ALLB[b].reward });
      }
    }
  }
  return rows;
}
const LOCN = D.LOCS.map((l) => l.name);
const target = { temple: [1.10, 1.25], wedding: [1.25, 1.50], yearend: [1.50, 1.80] };
const mid = { temple: 1.175, wedding: 1.375, yearend: 1.65 };
const OPT = {
  now: { name: '現行（固定賞金 $600／$1,800／$4,500）', R: (r) => r.reward, sales: 1 },
  B1: { name: '賞金 × 店面售價倍率', R: (r) => r.reward * LP[r.loc], sales: 1 },
  B2: { name: '賞金＝當天一般營業收入估計 × 比例（不低於現行）', R: (r, k) => Math.max(r.reward, k[r.b] * r.normal), sales: 1, fit: true },
  B3: { name: '辦桌價（宴席菜 ×2）＋固定賞金', R: (r) => r.reward, sales: 2 },
  B4: { name: 'B2，但比例拆成完席 70%＋準時 30%（每桌準時才給）', R: (r, k) => Math.max(r.reward, k[r.b] * r.normal), sales: 1, fit: true, split: true },
};
function fitK(rows) { const k = {}; for (const b of Object.keys(ALLB)) { const rs = rows.filter((r) => r.b === b && r.loc >= 1); k[b] = +median(rs.map((r) => (mid[b] * r.normal - (r.full - r.reward)) / r.normal)).toFixed(2); } return k; }
function evalOpt(rows, key, k) {
  const o = OPT[key];
  return rows.map((r) => { const base = r.full - r.reward + (o.sales - 1) * r.fEarned; const R = o.R(r, k); const failBase = r.fail + (o.sales - 1) * r.failEarned; const partial = key === 'B4' ? 0.3 * R * (ALLB[r.b].tables - 1) / ALLB[r.b].tables : 0; return { ...r, ratio: (base + R) / r.normal, failRatio: (failBase + partial) / r.normal, R }; });
}
say(); say('# 第 4 點：辦桌收益');
say(); say('計算方式：照常營業到第 d 天，從同一份存檔分別模擬「隔天一般營業」與「隔天辦桌」。同一店面、設備、員工、標準難度，營業時間同為 180 秒。比值＝辦桌當天總收入（含小費、紅包、賞金）÷ 一般營業當天總收入。30 組種子 × 13 個檢查日。');
const BR = banquetData(1);
const K = fitK(BR);
say(); say('B2／B4 依「夜市之後」的中位數反推的比例：' + Object.entries(K).map(([b, v]) => ALLB[b].name + ' ' + v).join('、') + '。');
for (const key of Object.keys(OPT)) {
  const ev = evalOpt(BR, key, K);
  say(); say('### ' + key + '. ' + OPT[key].name);
  say();
  say(table(['店面', ...Object.keys(ALLB).map((b) => ALLB[b].name + ' 完席（目標 ' + target[b].map((x) => pct(x)).join('–') + '）'), ...Object.keys(ALLB).map((b) => ALLB[b].name + ' 差一桌')],
    D.LOCS.map((l, i) => [LOCN[i], ...Object.keys(ALLB).map((b) => { const rs = ev.filter((r) => r.loc === i && r.b === b); return rs.length ? pct(median(rs.map((r) => r.ratio))) : '—'; }), ...Object.keys(ALLB).map((b) => { const rs = ev.filter((r) => r.loc === i && r.b === b); return rs.length ? pct(median(rs.map((r) => r.failRatio))) : '—'; })])));
}
// 疊加：尊榮版、不看紅包
for (const [label, extra] of [['尊榮版（售價 ×1.1）', { premium: true }], ['不看紅包影片', { ads: false }]]) {
  const rows = banquetData(1, extra), ev = evalOpt(rows, 'B2', K), ev0 = evalOpt(rows, 'now', K);
  say(); say('### 疊加檢查：' + label + '（B2 與現行，夜市之後中位數）');
  say(); say(table(['宴席', '現行', 'B2'], Object.keys(ALLB).map((b) => [ALLB[b].name, pct(median(ev0.filter((r) => r.b === b && r.loc >= 1).map((r) => r.ratio))), pct(median(ev.filter((r) => r.b === b && r.loc >= 1).map((r) => r.ratio)))])));
}
// 長期供給：全年每 N 天辦一次（全席機率 85%），B2 賞金
function yearWithBanquets(p, every, formula) {
  const orig = D.ops.settle;
  const tot = [], idle = [], hotel = [];
  for (const seed of SEEDS) {
    let lastNormal = 0;
    D.ops.settle = function (s, c, r) { if (c.banquet && formula) { c.banquet = { ...c.banquet, reward: Math.max(c.banquet.reward, Math.round(K[c.banquet.id] * lastNormal / 10) * 10) }; } return orig.call(this, s, c, r); };
    const s = E.simulate(365, P[p], E.current, seed, true, true, true, 'standard', { history: true, banquet: every ? { every, success: 0.85 } : undefined, _hook: true });
    D.ops.settle = orig;
    tot.push(s.total); idle.push(s.coins / s.total); hotel.push(s.first[5]);
    void lastNormal;
  }
  return { tot: mean(tot), idle: mean(idle), hotel: median(hotel) };
}
// lastNormal 需要逐日更新：改用歷史近似（前一天一般營業收入），在 settle 包裝裡從 s.history 取
function yearB2(p, every) {
  const orig = D.ops.settle; const tot = [], idle = [], hotel = [];
  for (const seed of SEEDS) {
    D.ops.settle = function (s, c, r) { if (c.banquet) { const H = (s.history || []).filter((h) => !h.feast).slice(-7); const ref = H.length ? mean(H.map((h) => h.income)) : 0; c.banquet = { ...c.banquet, reward: Math.max(c.banquet.reward, Math.round(K[c.banquet.id] * ref / 10) * 10) }; } return orig.call(this, s, c, r); };
    try { const s = E.simulate(365, P[p], E.current, seed, true, true, true, 'standard', { history: true, banquet: every ? { every, success: 0.85 } : undefined }); tot.push(s.total); idle.push(s.coins / s.total); hotel.push(s.first[5]); }
    finally { D.ops.settle = orig; }
  }
  return { tot: mean(tot), idle: mean(idle), hotel: median(hotel) };
}
say(); say('### 長期金幣供給（一般玩家 365 天；辦桌全席機率假設 85%；B2 的賞金參考「前 7 個一般營業日的平均收入」）');
const Y = { none: yearWithBanquets(1, 0, false), now3: yearWithBanquets(1, 3, false), b23: yearB2(1, 3), now7: yearWithBanquets(1, 7, false), b27: yearB2(1, 7) };
say(); say(table(['情境', '365 天總收入', '比不辦桌', '期末沒用掉的比例', '飯店中位日'], [['不辦桌', Y.none], ['現行，每 3 天辦一次', Y.now3], ['B2，每 3 天辦一次', Y.b23], ['現行，每 7 天辦一次', Y.now7], ['B2，每 7 天辦一次', Y.b27]].map(([n, y]) => [n, fmt(y.tot), pct(y.tot / Y.none.tot - 1, 1), pct(y.idle, 1), '第 ' + y.hotel + ' 天'])));
// ───────────── 第 5 點：二廚、自動料理機（模型部分） ─────────────
say(); say('# 第 5 點：二廚與自動料理機（經濟模型，一般玩家 365 天）');
const CFG5 = [['兩項都不買', ['cook2', 'automachine']], ['只買二廚', ['automachine']], ['只買自動料理機', ['cook2']], ['兩項都買（現行預設）', []]];
const R5 = CFG5.map(([n, skip]) => { const ss = SEEDS.map((seed) => run(365, 1, seed, { skip })); return { n, total: mean(ss.map((s) => s.total)), coins: mean(ss.map((s) => s.coins)), served: mean(ss.map((s) => s.count.served / 365)), lost: mean(ss.map((s) => 1 - s.count.served / s.count.ordered)), auto: mean(ss.map((s) => s.count.auto / Math.max(1, s.count.auto + s.count.manual))), manual: mean(ss.map((s) => s.count.manual / 365)), perfect: mean(ss.map((s) => s.count.perfect / Math.max(1, s.count.auto + s.count.manual))), hotel: median(ss.map((s) => s.first[5])), last30: mean(ss.map((s) => mean(s.history.slice(-30).map((h) => h.income)))) }; });
const price5 = { cook2: 640000, automachine: 980000 };
say(); say(table(['組合', '365 天總收入', '最後 30 天日均收入', '每天出餐', '每天手做', '自動代做比例', '沒出到的比例（流失）', '完美率', '飯店中位日', '回本天數（以最後 30 天日均差額計）'],
  R5.map((r, i) => { const cost = (i === 1 || i === 3 ? price5.cook2 : 0) + (i === 2 || i === 3 ? price5.automachine : 0); const diff = r.last30 - R5[0].last30; return [r.n, fmt(r.total), fmt(r.last30), r.served.toFixed(1), r.manual.toFixed(1), pct(r.auto, 1), pct(r.lost, 1), pct(r.perfect, 1), '第 ' + r.hotel + ' 天', i === 0 ? '—' : diff > 0 ? Math.round(cost / diff) + ' 天' : '不回本（差額 ' + fmt(diff) + '）']; })));
const text = out.join('\n');
console.log(text);
if (process.argv.includes('--write')) { fs.writeFileSync(path.join(__dirname, '..', 'notes', 'economy-proposals-2026-12-17.md'), '<!-- 由 node tools/economy_proposals.js --write 產生，請勿手改 -->\n' + text + '\n'); console.error('wrote notes/economy-proposals-2026-12-17.md'); }
