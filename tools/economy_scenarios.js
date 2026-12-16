// v7.0 經濟審查情境。只讀正式版資料（www/js/data.js、www/js/operations.js），不改任何數值。
//   node tools/economy_scenarios.js                 120 天情境（50 組固定種子），印出表格
//   node tools/economy_scenarios.js --long          另加 240／365 天長期情境
//   node tools/economy_scenarios.js --long --write  重寫 tools/economy_baseline_v7.json 與 ECONOMY-v7.0-REVIEW.md 的產生區段
//   node tools/economy_scenarios.js --long --check  重跑並與 tools/economy_baseline_v7.json 逐欄比對，不同則結束碼 1
// 不加 --long 時，--write 與 --check 只處理 120 天的部分。結果只由種子與資料表決定，沒有時間戳，重跑應逐位元相同。
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const { simulate, profiles, current, priority } = require('./economy_sim');
const D = window.NM;
const SEEDS = Array.from({length: 50}, (_, i) => 634 + i);
const WINDOW = 12; // 邊際效益的比較天數。3（每實際日場數）與 4（特殊日週期）的公倍數。
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
// 分位數採排序後線性內插。未達成以 Infinity 計，內插到 Infinity 時回傳 Infinity。
const quantile = (a, p) => {
  const b = a.slice().sort((x, y) => x - y), i = (b.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return lo === hi || !Number.isFinite(b[hi]) ? b[hi] : b[lo] + (b[hi] - b[lo]) * (i - lo);
};
const median = a => quantile(a, .5);

// ---------- 工作執行緒：每個工作是純資料，回傳 50 組種子的摘要 ----------
const tweak = (s, k, d) => {
  const t = {...s, up: {...s.up, [k]: s.up[k] + d}};
  Object.defineProperty(t, 'stats', {value: s.stats, enumerable: false, configurable: true});
  return t;
};
function digest(s) {
  const h = s.history;
  return {gross: s.gross, total: s.total, coins: s.coins, branch: s.branch, taps: s.taps, loc: s.loc, up: s.up, first: s.first, count: s.count, src: s.src, spent: s.spent,
    hist: {coins: h.map(x => x.coins), income: h.map(x => x.income), loc: h.map(x => x.loc), feast: h.map(x => x.feast || 0)}};
}
function runBatch(t) {
  const opt = {...t.opt, history: true};
  // 派駐到玩家不在的最高階自有店面。
  if (t.dispatch) opt.branches = s => Object.fromEntries(t.dispatch.map(k => [k, s.loc === 5 ? 4 : 3]));
  return SEEDS.map(seed => digest(simulate(t.days, profiles[t.p], current, seed, t.ads ?? true, t.auntie ?? true, t.machine ?? true, t.staffing || 'standard', opt)));
}
// 邊際效益：跑到 stage 天取得當時狀態，之後固定不購物再跑 WINDOW 天，同種子比較「多一級」與「少一級」。
// 該級還買得起時比較「買下一級」，已買滿或被條件擋住時比較「拿掉最後買的那一級」。
function runMarginal({stage, opt, keys, p}) {
  const player = profiles[p];
  const snaps = SEEDS.map(seed => simulate(stage, player, current, seed, true, true, true, 'standard', opt));
  const tail = (snap, seed) => simulate(stage + WINDOW, player, current, seed, true, true, true, 'standard', {...opt, resume: snap, fromDay: stage, noShop: true});
  const flat = SEEDS.map((seed, i) => tail(snaps[i], seed));
  const pick = s => ({total: s.total, taps: s.taps, manual: s.count.manual, auto: s.count.auto, served: s.count.served, perfect: s.count.perfect, parties: s.count.parties, fried: s.count.fried});
  const res = {};
  for (const k of keys) {
    const u = D.UPGRADES[k], pairs = [];
    SEEDS.forEach((seed, i) => {
      const s = snaps[i], lv = s.up[k], r = D.RANKS.findLastIndex(x => s.xp >= x.xp);
      const buyable = lv < u.max && r >= u.rank(lv) && (!u.needs || s.up[u.needs]) && !u.capReq?.(lv, s);
      if (buyable) pairs.push({kind: 'next', lv: lv + 1, cost: u.cost(lv), lo: pick(flat[i]), hi: pick(tail(tweak(s, k, 1), seed))});
      else if (lv > 0) pairs.push({kind: 'last', lv, cost: u.cost(lv - 1), lo: pick(tail(tweak(s, k, -1), seed)), hi: pick(flat[i])});
    });
    // 各種子所處等級可能不同，只取最多種子所在的那一組。
    const groups = {};
    for (const x of pairs) (groups[x.kind + x.lv] ||= []).push(x);
    const g = Object.values(groups).sort((a, b) => b.length - a.length)[0];
    if (!g || g.length < SEEDS.length / 2) { res[k] = null; continue; }
    const d = f => mean(g.map(x => x.hi[f] - x.lo[f])) / WINDOW;
    res[k] = {n: g.length, kind: g[0].kind, lv: g[0].lv, cost: g[0].cost, income: d('total'), taps: d('taps'), manual: d('manual'), served: d('served'), perfect: d('perfect')};
  }
  const day = f => mean(flat.map((s, i) => pick(s)[f] - pick(snaps[i])[f])) / WINDOW;
  return {res, loc: median(snaps.map(s => s.loc)),
    base: {income: day('total'), served: day('served'), parties: day('parties'), fried: day('fried'), taps: day('taps'), manual: day('manual'), auto: day('auto')}};
}
if (!isMainThread) {
  parentPort.on('message', t => parentPort.postMessage(t.kind === 'marginal' ? runMarginal(t) : runBatch(t)));
  return;
}

// ---------- 主執行緒：排程 ----------
const argv = new Set(process.argv.slice(2));
for (const a of argv) if (!['--long', '--write', '--check'].includes(a)) throw Error('unknown flag ' + a);
const workers = [], queue = [], memo = new Map();
function pump(w) {
  const job = queue.shift();
  if (!job) return void (w.idle = true);
  w.idle = false;
  w.once('message', r => { job.resolve(r); pump(w); });
  w.postMessage(job.task);
}
function schedule(task) {
  const key = JSON.stringify(task);
  if (!memo.has(key)) memo.set(key, new Promise((resolve, reject) => {
    queue.push({task, resolve, reject});
    const w = workers.find(x => x.idle);
    if (w) pump(w);
  }));
  return memo.get(key);
}
const run = tasks => Promise.all(tasks.map(schedule));
const T = (days, p, o = {}) => ({days, p, ...o});
const one = async task => (await run([task]))[0];

// ---------- 格式 ----------
const money = n => (n < 0 ? '−$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-US');
const signed = n => (n < 0 ? '−$' : '+$') + Math.round(Math.abs(n)).toLocaleString('en-US');
const num = (n, digits = 0) => (Math.round(n * 10 ** digits) / 10 ** digits).toLocaleString('en-US', {minimumFractionDigits: digits, maximumFractionDigits: digits});
const dayText = v => Number.isFinite(v) ? num(v, v % 1 ? 1 : 0) : '—';
const pct = (x, digits = 1) => (x >= 0 ? '+' : '−') + num(Math.abs(x) * 100, digits) + '%';
const share = (runs, f) => Math.round(100 * runs.filter(f).length / runs.length) + '%';
const m = (runs, f) => mean(runs.map(f));
const firsts = (runs, k) => runs.map(s => s.first[k] ?? Infinity);
const firstDay = (runs, k) => dayText(median(firsts(runs, k)));
const spread = a => `${dayText(median(a))}（${dayText(quantile(a, .1))}–${dayText(quantile(a, .9))}）`;
const versus = (runs, base) => pct(m(runs, s => s.total) / m(base, s => s.total) - 1);
const jnum = v => Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
const LOCS = [1, 2, 3, 4, 5];
const BASIC = ['營業額', '總收入', '餘額', '夜市', '熱炒', '海產', '連鎖', '飯店'];
const basic = runs => [money(m(runs, s => s.gross)), money(m(runs, s => s.total)), money(m(runs, s => s.coins)), ...LOCS.map(k => firstDay(runs, k))];
const visible = priority.filter(k => !D.UPGRADES[k].hidden);
const upCost = (k, lv) => Array.from({length: lv}, (_, i) => D.UPGRADES[k].cost(i)).reduce((a, b) => a + b, 0);
const STAFF = ['helper', 'waiter', 'cook2', 'automachine'];
const ORDERS = {
  income: 'sign woks stove tables tableN fryer steamer cold stew fridge takeout chairs porcelain cardpay luckycat lantern plates stability fan tea helper waiter dishwasher autoPlate tv fan2 rice menuboard fryTemp rag cook2 automachine'.split(' '),
  labor: 'rag helper dishwasher autoPlate waiter cook2 automachine plates stability fan woks stove fryer cold tables chairs fridge sign steamer tableN tea porcelain cardpay stew tv fan2 luckycat lantern rice menuboard takeout fryTemp'.split(' '),
  comfort: 'rag fan tea chairs tv rice menuboard fan2 stability fryTemp plates woks stove fryer cold tables fridge sign steamer helper tableN dishwasher autoPlate porcelain cardpay stew waiter luckycat lantern takeout cook2 automachine'.split(' ')
};
for (const list of Object.values(ORDERS)) if (list.slice().sort().join() !== visible.slice().sort().join()) throw Error('priority list mismatch');
// 一次性支出總額。尊榮版與新手禮包各送一口鍋，加鍋可買的級數相應減少。
const DECOR = 1800 * Object.keys(D.ops.decor).length, SHOPS = current.reduce((a, b) => a + b, 0);
const sinkTotal = (free = 0) => visible.reduce((n, k) => n + upCost(k, k === 'woks' ? Math.min(D.UPGRADES[k].max, 3 - free) : D.UPGRADES[k].max), 0) + SHOPS + DECOR;
const cum = a => { let n = 0; return a.map(x => n += x); };
// 每筆結果都核對：來源分項合計＝總收入、餘額＝總收入−支出分項。
function audit(runs) {
  for (const s of runs) {
    const src = Object.values(s.src).reduce((a, b) => a + b, 0) + s.branch, spent = Object.values(s.spent).reduce((a, b) => a + b, 0);
    if (src !== s.total || s.coins !== s.total - spent || s.hist.income.reduce((a, b) => a + b, 0) + s.src.iap !== s.total) throw Error('ledger mismatch');
  }
  return runs;
}
function doc() {
  const lines = [], tables = {};
  const say = (...x) => lines.push(...x);
  const table = (id, head, rows) => {
    rows = rows.map(r => r.map(String));
    tables[id] = {head, rows};
    say('|' + head.join('|') + '|', '|---|' + '---:|'.repeat(head.length - 1), ...rows.map(r => '|' + r.join('|') + '|'), '');
  };
  return {lines, tables, say, table};
}
// 基準檔的排版：只含純值的物件或陣列各佔一行，方便逐列比對。
const leaf = v => v === null || typeof v !== 'object';
function dump(v, indent = '') {
  if (leaf(v) || Object.values(v).every(leaf)) return JSON.stringify(v);
  const pad = indent + ' ';
  return Array.isArray(v) ? '[\n' + v.map(x => pad + dump(x, pad)).join(',\n') + '\n' + indent + ']'
    : '{\n' + Object.entries(v).map(([k, x]) => pad + JSON.stringify(k) + ': ' + dump(x, pad)).join(',\n') + '\n' + indent + '}';
}
// 與既有的 ECONOMY_v7.md 對帳：同一情境的格子必須逐字相同。
const v7 = fs.readFileSync(path.join(__dirname, '..', 'ECONOMY_v7.md'), 'utf8').split('\n');
function sameAsV7(label, runs) {
  const r = v7.find(l => l.startsWith('|' + label + '|'))?.split('|');
  const mine = [money(m(runs, s => s.gross)), money(m(runs, s => s.total)), money(m(runs, s => s.coins)), money(m(runs, s => s.branch)), ...LOCS.map(k => firstDay(runs, k)), firstDay(runs, 'helper'), firstDay(runs, 'dishwasher'), String(Math.round(m(runs, s => s.taps)))];
  if (!r || mine.some((x, i) => x !== r[i + 2])) throw Error('ECONOMY_v7.md mismatch: ' + label);
}
const SRC = [['sales', '出餐營業額'], ['tips', '結算小費'], ['takeout', '外帶窗口'], ['envelope', '打烊紅包'], ['checkin', '每日簽到'], ['missions', '每日任務'], ['branch', '分店派駐'], ['banquetReward', '辦桌賞金']];
const srcOf = (s, k) => k === 'branch' ? s.branch : s.src[k];

// =====================================================================
// 120 天
// =====================================================================
const core = [];

// ---------- A 基準 ----------
core.push(async () => {
  const {lines, tables, say, table} = doc(), metrics = {};
  const all = await run(profiles.flatMap((_, p) => [T(120, p), T(120, p, {ads: false})]));
  all.forEach(audit);
  const full = profiles.map((_, p) => all[p * 2]), none = profiles.map((_, p) => all[p * 2 + 1]);
  profiles.forEach((p, i) => sameAsV7('現價／' + p.name, full[i]));
  sameAsV7('現價／一般不領紅包', none[1]);
  say('### 表 A1　三種玩家的 120 天基準（預設模型、三場紅包全領、無付費）', '');
  say('金額為 50 組種子的平均，店面欄為首次取得的中位日。此表前八欄與 `ECONOMY_v7.md` 的「現價」三列相同（腳本逐格核對）。「買齊日」是所有看得到的升級都無法再買的中位日。', '');
  table('A1', ['玩家', ...BASIC, '買齊日', '期末已有飯店', '手洗次數'], profiles.map((p, i) => [p.name, ...basic(full[i]), firstDay(full[i], 'all'), share(full[i], s => s.loc === 5), num(m(full[i], s => s.taps))]));

  say('### 表 A2　金幣餘額的分位數（預設模型）', '');
  say('每格為「中位數（P10–P90）」，取 50 組種子在該營業日打烊並完成當日購物後的餘額。餘額會因為剛買店面或設備而驟降，所以同一天的 P10 與 P90 差距很大。', '');
  const DAYS = [30, 60, 90, 120];
  const coinRow = (label, runs) => [label, ...DAYS.map(d => { const a = runs.map(s => s.hist.coins[d - 1]); return `${money(median(a))}（${money(quantile(a, .1))}–${money(quantile(a, .9))}）`; })];
  table('A2', ['玩家／紅包', ...DAYS.map(d => `第 ${d} 天`)], profiles.flatMap((p, i) => [coinRow(p.name + '／全領', full[i]), coinRow(p.name + '／不領', none[i])]));
  metrics.coins = Object.fromEntries(profiles.map((p, i) => [p.name, Object.fromEntries([['ads_full', full[i]], ['ads_none', none[i]]].map(([k, runs]) =>
    [k, Object.fromEntries(DAYS.map(d => { const a = runs.map(s => s.hist.coins[d - 1]); return [d, {p10: quantile(a, .1), median: median(a), p90: quantile(a, .9), mean: mean(a)}]; }))]))]));

  say('### 表 A3　店面與主要升級的取得日分布（預設模型、紅包全領，120 天內）', '');
  say('每格為「中位日（P10–P90）｜120 天內取得比例」。「—」表示該分位的種子在 120 天內沒有取得。', '');
  const KEYS = [[1, '夜市攤位'], [2, '熱炒店'], [3, '海產餐廳'], [4, '連鎖分店'], [5, '飯店中餐廳'], ['helper', '清潔阿姨'], ['dishwasher', '洗碗機'], ['steamer', '蒸籠'], ['stew', '燉鍋'], ['takeout', '外帶窗口'], ['waiter', '外場幫手'], ['cook2', '二廚'], ['automachine', '自動料理機'], ['all', '全部買齊']];
  table('A3', ['項目', ...profiles.map(p => p.name)], KEYS.map(([k, name]) => [name, ...full.map(runs => spread(firsts(runs, k)) + '｜' + share(runs, s => s.first[k] !== undefined))]));
  metrics.unlock = Object.fromEntries(profiles.map((p, i) => [p.name, Object.fromEntries([...LOCS, ...visible, 'all'].map(k => { const a = firsts(full[i], k);
    return [k, {p10: jnum(quantile(a, .1)), median: jnum(median(a)), p90: jnum(quantile(a, .9)), reached: a.filter(Number.isFinite).length}]; }))]));

  say('### 表 A4　120 天的金幣來源與消耗（預設模型、紅包全領，50 組平均）', '');
  say('來源各列相加等於總收入，消耗各列相加再加期末餘額也等於總收入（腳本逐筆核對）。預設情境不買裝潢與行銷、不辦桌、不派駐。', '');
  const rows = [];
  for (const [k, name] of SRC) rows.push(['來源：' + name, ...full.flatMap(runs => [money(m(runs, s => srcOf(s, k))), num(100 * m(runs, s => srcOf(s, k)) / m(runs, s => s.total), 1) + '%'])]);
  rows.push(['來源合計（總收入）', ...full.flatMap(runs => [money(m(runs, s => s.total)), '100.0%'])]);
  for (const [k, name] of [['shops', '店面'], ['upgrades', '升級'], ['decor', '進階裝潢'], ['marketing', '行銷']]) rows.push(['消耗：' + name, ...full.flatMap(runs => [money(m(runs, s => s.spent[k])), num(100 * m(runs, s => s.spent[k]) / m(runs, s => s.total), 1) + '%'])]);
  rows.push(['期末餘額', ...full.flatMap(runs => [money(m(runs, s => s.coins)), num(100 * m(runs, s => s.coins) / m(runs, s => s.total), 1) + '%'])]);
  table('A4', ['項目', ...profiles.flatMap(p => [p.name, '佔總收入'])], rows);
  metrics.ledger = Object.fromEntries(profiles.map((p, i) => [p.name, {total: m(full[i], s => s.total), coins: m(full[i], s => s.coins),
    src: Object.fromEntries(SRC.map(([k]) => [k, m(full[i], s => srcOf(s, k))])), spent: Object.fromEntries(['shops', 'upgrades', 'decor', 'marketing'].map(k => [k, m(full[i], s => s.spent[k])]))}]));
  metrics.baseline = Object.fromEntries(profiles.map((p, i) => [p.name, {gross: m(full[i], s => s.gross), total: m(full[i], s => s.total), coins: m(full[i], s => s.coins), taps: m(full[i], s => s.taps), noTime: m(full[i], s => s.count.noTime)}]));
  return {id: 'baseline', lines, tables, metrics};
});

// ---------- B 情境矩陣 ----------
const MATRIX = {
  player: profiles.map(p => p.name),
  mode: Object.keys(D.MODES),
  ads: [['none', '不領紅包', 0], ['partial', '每實際日領 1 次', 1], ['cap', `每實際日領滿 ${D.ADS.envelope.moneyViews} 次`, D.ADS.envelope.moneyViews]],
  premium: [['f2p', '無尊榮版'], ['deluxe', '尊榮版']],
  strategy: [['default', '預設順序'], ['income', '收入優先'], ['labor', '省力優先']],
  staff: [['staff', '請員工'], ['nostaff', '不請員工']]
};
core.push(async () => {
  const {lines, tables, say, table} = doc();
  const cells = [];
  MATRIX.player.forEach((player, p) => { for (const mode of MATRIX.mode) for (const [ads, , adViews] of MATRIX.ads) for (const [premium] of MATRIX.premium) for (const [strategy] of MATRIX.strategy) for (const [staff] of MATRIX.staff) {
    const opt = {extended: true, mode, adViews};
    if (premium === 'deluxe') opt.premium = true;
    if (strategy !== 'default') opt.priority = ORDERS[strategy];
    if (staff === 'nostaff') opt.skip = STAFF;
    cells.push({f: {player, mode, ads, premium, strategy, staff}, task: T(120, p, {opt})});
  } });
  const res = await run(cells.map(c => c.task));
  res.forEach(audit);
  const stat = runs => ({total: m(runs, s => s.total), coins30: median(runs.map(s => s.hist.coins[29])), coins60: median(runs.map(s => s.hist.coins[59])), coins120: median(runs.map(s => s.hist.coins[119])),
    hotelMedian: median(firsts(runs, 5)), hotelReached: runs.filter(s => s.loc === 5).length, taps: m(runs, s => s.taps), manual: m(runs, s => s.count.manual)});
  cells.forEach((c, i) => { c.runs = res[i]; c.s = stat(res[i]); });
  const pooled = f => { const runs = cells.filter(f).flatMap(c => c.runs); return {...stat(runs), cells: cells.filter(f).length, runs: runs.length}; };
  say('### 表 B1　情境矩陣的主效果（延伸模型，120 天）', '');
  say(`完整矩陣為 玩家 3 × 難度 3 × 紅包 3 × 尊榮版 2 × 購買策略 3 × 員工 2 ＝ ${cells.length} 格，每格 50 組種子，共 ${cells.length * 50} 次 120 天模擬。全部數字在 \`tools/economy_baseline_v7.json\` 的 \`core.matrix.cells\`。`, '');
  say('下表把含有該水準的所有格子的種子合併後統計。難度需要延伸模型才有作用，因此整個矩陣都用延伸模型，金額不能與表 A1 的預設模型直接相比。', '');
  const names = {player: '玩家', mode: '難度', ads: '紅包', premium: '尊榮版', strategy: '購買策略', staff: '員工'};
  const label = (k, v) => k === 'player' ? v : k === 'mode' ? D.MODES[v].name : MATRIX[k].find(x => x[0] === v)[1];
  const main = {}, rows = [];
  for (const k of Object.keys(MATRIX)) for (const lv of MATRIX[k]) {
    const v = Array.isArray(lv) ? lv[0] : lv, s = pooled(c => c.f[k] === v);
    main[k + ':' + v] = s;
    rows.push([names[k] + '：' + label(k, v), s.cells, money(s.total), money(s.coins30), money(s.coins60), money(s.coins120), dayText(s.hotelMedian), num(100 * s.hotelReached / s.runs) + '%', num(s.taps), num(s.manual)]);
  }
  table('B1', ['因子：水準', '格數', '120 天總收入（平均）', '第 30 天餘額（中位）', '第 60 天餘額', '第 120 天餘額', '飯店中位日', '120 天內到飯店', '手洗次數', '手炒道數'], rows);

  say('### 表 B2　玩家 × 難度 × 紅包 × 尊榮版（預設購買順序、請員工）', '');
  say('每格為「120 天總收入（萬）／飯店中位日」。', '');
  const cell = f => { const c = cells.find(c => Object.entries(f).every(([k, v]) => c.f[k] === v)); return `${num(c.s.total / 1e4)} 萬／${dayText(c.s.hotelMedian)}`; };
  const cols = MATRIX.premium.flatMap(([premium, pn]) => MATRIX.ads.map(([ads, an]) => ({premium, ads, name: pn + '・' + an.replace('每實際日', '')})));
  table('B2', ['玩家／難度', ...cols.map(c => c.name)], MATRIX.player.flatMap(player => MATRIX.mode.map(mode =>
    [player + '／' + D.MODES[mode].name, ...cols.map(c => cell({player, mode, ads: c.ads, premium: c.premium, strategy: 'default', staff: 'staff'}))])));

  say('### 表 B3　玩家 × 購買策略 × 員工（標準難度、無尊榮版）', '');
  say('每格為「120 天總收入（萬）／飯店中位日／手洗次數」。', '');
  const cell3 = f => { const c = cells.find(c => Object.entries(f).every(([k, v]) => c.f[k] === v)); return `${num(c.s.total / 1e4)} 萬／${dayText(c.s.hotelMedian)}／${num(c.s.taps)}`; };
  const cols3 = MATRIX.ads.flatMap(([ads, an]) => MATRIX.staff.map(([staff, sn]) => ({ads, staff, name: an.replace('每實際日', '') + '・' + sn})));
  table('B3', ['玩家／購買策略', ...cols3.map(c => c.name)], MATRIX.player.flatMap(player => MATRIX.strategy.map(([strategy, sn]) =>
    [player + '／' + sn, ...cols3.map(c => cell3({player, mode: 'standard', premium: 'f2p', strategy, ads: c.ads, staff: c.staff}))])));

  say('### 表 B4　各玩家最好與最差的格子', '');
  const describe = c => ['mode', 'ads', 'premium', 'strategy', 'staff'].map(k => label(k, c.f[k])).join('・');
  table('B4', ['玩家', '總收入最高的情境', '總收入', '飯店中位日', '總收入最低的情境', '總收入', '飯店中位日', '120 天內到飯店的種子比例', '最高÷最低'], MATRIX.player.map(player => {
    const mine = cells.filter(c => c.f.player === player).sort((a, b) => b.s.total - a.s.total), hi = mine[0], lo = mine.at(-1);
    return [player, describe(hi), money(hi.s.total), dayText(hi.s.hotelMedian), describe(lo), money(lo.s.total), dayText(lo.s.hotelMedian), num(100 * lo.s.hotelReached / 50) + '%', num(hi.s.total / lo.s.total, 2)];
  }));
  const never = cells.filter(c => c.s.hotelReached < 25).length, always = cells.filter(c => c.s.hotelReached === 50).length;
  say(`${cells.length} 格中，${always} 格的 50 組種子全部在 120 天內取得飯店，${never} 格不到一半（中位日顯示為 —）。`, '');
  const pack = s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, jnum(v)]));
  return {id: 'matrix', lines, tables, metrics: {factors: MATRIX, main: Object.fromEntries(Object.entries(main).map(([k, v]) => [k, pack(v)])), cells: cells.map(c => ({...c.f, ...pack(c.s)})), hotelAlways: always, hotelUnderHalf: never}};
});

// ---------- C1 難度 ----------
core.push(async () => {
  const {lines, tables, say, table} = doc();
  say('### 表 C1　三種營業難度（延伸模型，120 天）', '');
  say('難度只改耐心與完美區間（data.js `MODES`），沒有收入倍率。延伸模型把耐心換成出餐率、把完美區間換成完美率，這兩個換算是模型假設。「標準」列與表 A1 的預設模型不同，只能在本表內互相比較。', '');
  const rows = [];
  for (const [p, player] of profiles.entries()) {
    const modes = Object.keys(D.MODES), res = await run(modes.map(mode => T(120, p, {opt: {extended: true, mode}}))), base = res[modes.indexOf('standard')];
    modes.forEach((mode, i) => { const runs = res[i], n = k => m(runs, s => s.count[k]);
      rows.push([player.name + '／' + D.MODES[mode].name, ...basic(runs), versus(runs, base), num(100 * n('served') / n('ordered'), 1) + '%', num(100 * n('perfect') / (n('manual') + n('auto')), 1) + '%', num(m(runs, s => s.count.grades.S || 0)), share(runs, s => s.loc === 5)]); });
  }
  table('C1', ['玩家／難度', ...BASIC, '總收入對標準', '出餐率', '完美率', 'S 評價天數', '期末已有飯店'], rows);
  return {id: 'difficulty', lines, tables};
});

// ---------- C2 紅包、尊榮版、新手禮包 ----------
core.push(async () => {
  const {lines, tables, say, table} = doc();
  const cap = D.ADS.envelope.moneyViews;
  say('### 表 C2　紅包影片、尊榮版與新手禮包（預設模型，120 天）', '');
  say(`假設每個實際日玩 3 場。金錢紅包每個實際日上限 ${cap} 次（data.js \`ADS.envelope.moneyViews\`），單次上限 ${money(D.ADS.envelope.cap)}。「部分」每個實際日只領第一場。尊榮版含售價 +10%、簽到加倍、多一口鍋，紅包免看影片直接領。新手禮包含多一口鍋、開局 $3,000 與抹布。沒有模擬料理包與營業金包。`, '');
  const cases = [['不看影片', {ads: false}], ['部分影片（每日 1 次）', {opt: {adViews: 1}}], [`全部影片（每日 ${cap} 次＝上限）`, {}], ['新手禮包＋全部影片', {opt: {starter: true}}],
    ['尊榮版（紅包全領、免影片）', {opt: {premium: true}}], ['尊榮版但不領紅包', {ads: false, opt: {premium: true}}], ['尊榮版＋新手禮包', {opt: {premium: true, starter: true}}]];
  const rows = [];
  for (const [p, player] of profiles.entries()) {
    const res = await run(cases.map(c => T(120, p, c[1])));
    res.forEach(audit);
    cases.forEach(([label], i) => { const runs = res[i];
      rows.push([player.name + '／' + label, ...basic(runs), versus(runs, res[2]), money(m(runs, s => s.src.envelope)), num(100 * m(runs, s => s.src.envelope) / m(runs, s => s.total), 1) + '%', money(m(runs, s => s.src.checkin + s.src.missions)), share(runs, s => s.loc === 5)]); });
  }
  table('C2', ['玩家／情境', ...BASIC, '總收入對全部影片', '紅包金幣', '紅包佔總收入', '簽到＋任務', '期末已有飯店'], rows);

  say('每個實際日玩幾場是假設。下表改變場數（一般玩家，預設模型，120 個營業日）：場數越少，每場分到的紅包、簽到與任務越多。', '');
  const per = [1, 3, 6], res = await run(per.flatMap(n => [T(120, 1, {opt: {perDay: n}}), T(120, 1, {ads: false, opt: {perDay: n}})]));
  table('C2b', ['每實際日場數', '紅包全領：總收入', '紅包金幣', '簽到＋任務', '飯店', '不領紅包：總收入', '飯店', '不領對全領'], per.map((n, i) => { const a = res[i * 2], b = res[i * 2 + 1];
    return [n + ' 場（120 個營業日＝' + num(120 / n) + ' 個實際日）', money(m(a, s => s.total)), money(m(a, s => s.src.envelope)), money(m(a, s => s.src.checkin + s.src.missions)), firstDay(a, 5), money(m(b, s => s.total)), firstDay(b, 5), versus(b, a)]; }));
  return {id: 'ads', lines, tables};
});

// ---------- C3 設備與員工 ----------
core.push(async () => {
  const {lines, tables, say, table} = doc();
  say('### 表 C3　買與不買設備、有無員工（預設模型，120 天）', '');
  say('「升級支出」為 120 天內實際花在升級的金幣，不含店面。「手炒道數」是玩家親手做的料理，「代炒道數」由二廚或料理機完成。', '');
  const STATIONS = ['fryer', 'steamer', 'stew', 'cold', 'fryTemp', 'autoPlate'];
  const cases = [['全部照買（基準）', null], ['完全不買升級', visible], ['不買料理台（炸蒸燉涼）', STATIONS], ['不請員工、不買料理機', STAFF],
    ['只請清潔阿姨', ['waiter', 'cook2', 'automachine']], ['不請二廚、不買料理機', ['cook2', 'automachine']], ['不買洗碗機', ['dishwasher']], ['不買洗碗機也不請阿姨', ['dishwasher', 'helper']],
    ['不買耐心類（風扇茶桶電視白飯看板）', ['fan', 'fan2', 'tea', 'tv', 'rice', 'menuboard']], ['不買小費類（椅子瓷盤刷卡招財貓燈籠）', ['chairs', 'porcelain', 'cardpay', 'luckycat', 'lantern']]];
  const rows = [];
  for (const [p, player] of profiles.entries()) {
    const res = await run(cases.map(([, skip]) => T(120, p, skip ? {opt: {skip}} : {})));
    cases.forEach(([label], i) => { const runs = res[i], n = k => m(runs, s => s.count[k]);
      rows.push([player.name + '／' + label, ...basic(runs), versus(runs, res[0]), money(m(runs, s => s.spent.upgrades)), num(m(runs, s => s.taps)), num(n('manual')), num(n('auto')), num(n('noTime'), 1)]); });
  }
  table('C3', ['玩家／情境', ...BASIC, '總收入對基準', '升級支出', '手洗次數', '手炒道數', '代炒道數', '因時間不夠而未出的菜'], rows);
  return {id: 'equipment', lines, tables};
});

// ---------- C4 專精與派駐 ----------
const staffCases = [['無專精、不派駐（基準）', {}], ['阿姨洗碗＋二廚完美', {staffing: 'specialist'}], ['只選二廚完美', {opt: {jobs: {cook2: 2}}}],
  ['不買洗碗機＋阿姨洗碗專精', {machine: false, opt: {jobs: {helper: 1}}}], ['不買洗碗機、無專精', {machine: false}],
  ['派駐阿姨', {dispatch: ['helper']}], ['派駐外場', {dispatch: ['waiter']}], ['派駐二廚', {dispatch: ['cook2']}], ['三人全派駐', {dispatch: ['helper', 'waiter', 'cook2']}]];
async function staffTable(days, id) {
  const {lines, tables, say, table} = doc();
  say(`### 表 ${id}　員工專精與派駐（一般玩家，預設模型，${days} 天）`, '');
  say('專精在預設模型只有「阿姨洗碗加快」與「二廚完美率 70%」有作用。派駐在取得連鎖分店後開始，派往玩家不在的最高階自有店面，收益由 operations.js `settle` 計算。', '');
  const res = await run(staffCases.map(c => T(days, 1, c[1])));
  res.forEach(audit);
  table(id, ['情境', '營業額', '總收入', '餘額', '分店收入', '總收入對基準', '飯店', '二廚首聘日', '手洗次數'], staffCases.map(([label], i) => { const runs = res[i];
    return [label, money(m(runs, s => s.gross)), money(m(runs, s => s.total)), money(m(runs, s => s.coins)), money(m(runs, s => s.branch)), versus(runs, res[0]), firstDay(runs, 5), firstDay(runs, 'cook2'), num(m(runs, s => s.taps))]; }));
  const ext = await run([{}, {jobs: {cook2: 1}}, {jobs: {cook2: 2}}].map(o => T(days, 1, {opt: {extended: true, ...o}})));
  say(`延伸模型 ${days} 天：二廚快炒專精總收入 ${versus(ext[1], ext[0])}、代炒 ${num(m(ext[1], s => s.count.auto))} 道。完美專精 ${versus(ext[2], ext[0])}、代炒 ${num(m(ext[2], s => s.count.auto))} 道。無專精代炒 ${num(m(ext[0], s => s.count.auto))} 道。`, '');
  return {id: 'staff' + days, lines, tables};
}
core.push(() => staffTable(120, 'C4'));

// ---------- C5 主打菜 ----------
core.push(async () => {
  const {lines, tables, say, table} = doc();
  say('### 表 C5　主打菜（一般與高手，預設模型加熟練度點菜權重，120 天）', '');
  say('主打菜讓該菜保留在菜單並使點菜權重加倍（p5.js `pickFood`）。三列都使用遊戲的熟練度點菜權重，與表 A1 的均勻抽樣不同，只能在本表內比較。', '');
  const cases = [['不設主打', {weighted: true}], ['主打最高價三道', {featured: 'price'}], ['主打步驟最少三道', {featured: 'quick'}]], rows = [];
  for (const p of [1, 2]) {
    const res = await run(cases.map(c => T(120, p, {opt: c[1]})));
    cases.forEach(([label], i) => rows.push([profiles[p].name + '／' + label, ...basic(res[i]), versus(res[i], res[0]), num(m(res[i], s => s.count.served))]));
  }
  table('C5', ['玩家／主打', ...BASIC, '總收入對不設主打', '出餐道數'], rows);
  return {id: 'featured', lines, tables};
});

// ---------- C6 辦桌、裝潢、行銷 ----------
core.push(async () => {
  const {lines, tables, say, table} = doc();
  say('### 表 C6　辦桌、裝潢與行銷（一般玩家，預設模型，120 天）', '');
  say('辦桌取代當天一般營業。模型無法判斷玩家能否在時限內全席，因此分別假設全席機率 100%、50%、0%，未全席時假設最後一桌沒上齊。每次都接條件許可的最高階宴席。常客邀約只給紀念品，沒有金幣，不列入。', '');
  const base = await one(T(120, 1));
  const combos = [7, 3].flatMap(every => [1, .5, 0].map(success => ({every, success})));
  const res = await run(combos.map(banquet => T(120, 1, {opt: {banquet}})));
  res.forEach(audit);
  table('C6', ['情境', ...BASIC, '總收入對基準', '辦桌場數', '全席場數', '辦桌賞金合計', '辦桌日平均收入'], [['不辦桌（基準）', ...basic(base), '—', '—', '—', '—', '—'],
    ...combos.map(({every, success}, i) => { const runs = res[i], n = k => m(runs, s => s.count[k]);
      return [`每 ${every} 天辦桌／全席 ${success * 100}%`, ...basic(runs), versus(runs, base), num(n('banquets'), 1), num(n('feasts'), 1), money(m(runs, s => s.src.banquetReward)), money(n('banquetCoins') / n('banquets'))]; })]);

  say('辦桌日與前後一般營業日的收入比較（每 7 天辦桌、全席 100%，50 組種子所有辦桌日）：', '');
  const byId = {};
  for (const s of res[0]) s.hist.feast.forEach((id, i) => {
    if (!id) return;
    const near = [i - 1, i + 1].filter(j => j >= 0 && j < 120 && !s.hist.feast[j]).map(j => s.hist.income[j]);
    if (near.length) (byId[id + '｜' + D.LOCS[s.hist.loc[i]].name] ||= []).push([s.hist.income[i], mean(near), i + 1]);
  });
  const order = Object.keys(D.ops.banquets);
  table('C6b', ['宴席｜當時店面', '場次', '天數範圍', '辦桌日收入（含賞金）', '相鄰一般日收入', '辦桌／一般'],
    Object.entries(byId).sort((a, b) => order.indexOf(a[0].split('｜')[0]) - order.indexOf(b[0].split('｜')[0]) || mean(a[1].map(x => x[2])) - mean(b[1].map(x => x[2]))).map(([k, v]) => {
      const [id, loc] = k.split('｜'), b = D.ops.banquets[id];
      return [`${b.name}（賞金 ${money(b.reward)}）｜${loc}`, v.length, Math.min(...v.map(x => x[2])) + '–' + Math.max(...v.map(x => x[2])), money(mean(v.map(x => x[0]))), money(mean(v.map(x => x[1]))), num(100 * mean(v.map(x => x[0])) / mean(v.map(x => x[1]))) + '%'];
    }));

  const [deco, mk, both] = await run([{decor: 1}, {marketing: 'best'}, {decor: 1, marketing: 'best', banquet: {every: 7, success: .5}}].map(opt => T(120, 1, {opt})));
  [deco, mk, both].forEach(audit);
  const extra = runs => [versus(runs, base), signed(m(runs, s => s.total) - m(base, s => s.total)), money(m(runs, s => s.spent.decor)), money(m(runs, s => s.spent.marketing))];
  table('C6c', ['情境', ...BASIC, '總收入對基準', '總收入增減', '裝潢支出', '行銷支出'], [['買齊六類進階裝潢', ...basic(deco), ...extra(deco)], ['每天買最高階行銷', ...basic(mk), ...extra(mk)], ['裝潢＋行銷＋每 7 天辦桌（全席 50%）', ...basic(both), ...extra(both)]]);

  say('行銷的客人倍率受每日 26 組上限限制。下表是各店面「不買行銷也已排滿 26 組」的最早營業日，之後行銷只剩小費加成。', '');
  table('C6d', ['店面', '客流倍率', '排滿 26 組的最早營業日', ...D.MARKETING.map(x => x.name + '後')], D.LOCS.map(l => {
    const full = mul => { for (let d = 1; d <= 400; d++) if (D.arrivalPlan(d, l.rate * mul, D.DAY_LEN, () => .5).times.length >= 26) return d; return '—'; };
    return [l.name, l.rate, full(1), ...D.MARKETING.map(x => full(x.mul))];
  }));
  return {id: 'operations', lines, tables};
});

// ---------- C7 購買策略 ----------
core.push(async () => {
  const {lines, tables, say, table} = doc();
  say('### 表 C7　升級購買順序與存錢比例（預設模型，120 天）', '');
  say('購買策略是模型假設，不是玩家實際行為。此表用來看結果對策略有多敏感。', '');
  const cases = [['預設順序、預留六成店價（基準）', {}], ['收入優先（招牌、鍋、桌、料理台先買）', {priority: ORDERS.income}], ['省力優先（阿姨、洗碗機、外場、二廚先買）', {priority: ORDERS.labor}],
    ['舒適優先（耐心與火候先買）', {priority: ORDERS.comfort}], ['有錢就花（不預留店價）', {reserve: 0}], ['全額存店價（存滿才買升級）', {reserve: 1}], ['一天只買一項', {maxBuys: 1}]];
  const rows = [];
  for (const [p, player] of profiles.entries()) {
    const res = await run(cases.map(c => T(120, p, {opt: c[1]})));
    cases.forEach(([label], i) => rows.push([player.name + '／' + label, ...basic(res[i]), versus(res[i], res[0]), firstDay(res[i], 'helper'), firstDay(res[i], 'waiter'), firstDay(res[i], 'cook2'), num(m(res[i], s => s.taps))]));
  }
  table('C7', ['玩家／策略', ...BASIC, '總收入對基準', '阿姨', '外場', '二廚', '手洗次數'], rows);
  return {id: 'strategy', lines, tables};
});

// ---------- D 設備投資報酬 ----------
// 各升級在模型中的收入管道。「真實」表示直接讀正式版公式或資料表，「假設」表示模型自訂係數。
const CHANNEL = {
  sign: '售價 +5%／級（真實）', tables: '每桌人數上限→每組點菜數（資料真實、點菜式為近似）', tableN: '出餐率 +1.5%／級（假設）', takeout: '營業額 +8%（真實）',
  chairs: '小費 +2%／級（真實）；耐心僅延伸模型', porcelain: '小費 +3%／級（真實）', cardpay: '小費 +3%／級（真實）', luckycat: '小費 +2%／級（真實）', lantern: '小費 +2%／級（真實）',
  helper: '小費（真實）、出餐率 +1%／級與洗碗（假設）', waiter: '小費（真實）、出餐率 +2.5%／級（假設）', fridge: '飲料售價與冰鎮加成（真實）、飲料出餐率（假設）',
  fryer: '首級解鎖炸物與菜單上限（真實）；加口只算速度（假設）', steamer: '首級解鎖蒸物與菜單上限（真實）；加座只算速度（假設）', stew: '首級解鎖燉品與菜單上限（真實）；加口只算速度（假設）', cold: '解鎖涼拌與加點小菜（真實）',
  woks: '菜單上限（真實）、速度（假設）', stove: '只算速度（假設）', stability: '完美區間 +15%／級，僅延伸模型（假設換算）', fryTemp: '炸物完美區間 +20%／級，僅延伸模型（假設換算）',
  fan: '耐心，僅延伸模型（假設換算）', fan2: '耐心，僅延伸模型（假設換算）', tea: '耐心，僅延伸模型（假設換算）', tv: '耐心，僅延伸模型（假設換算）', rice: '耐心，僅延伸模型（假設換算）', menuboard: '耐心，僅延伸模型（假設換算）',
  plates: '無（模型未模擬出菜盤）', rag: '無（模型未模擬清理）', autoPlate: '炸物操作秒數 11→8（假設）', dishwasher: '只減少手洗次數（假設）',
  cook2: '代炒：完美率 50%、無鑊氣（真實）、佔一口鍋（假設）', automachine: '代炒：品質普通、無鑊氣（真實）'
};
const STAGES = [15, 40, 65, 85, 115];
core.push(async () => {
  const {lines, tables, say, table} = doc(), metrics = {};
  for (const k of visible) if (!CHANNEL[k]) throw Error('channel missing ' + k);
  const mTask = (p, opt) => STAGES.map(stage => ({kind: 'marginal', stage, opt, keys: visible, p}));
  const [ext, def, extNovice, extExpert] = await Promise.all([run(mTask(1, {extended: true})), run(mTask(1, {})), run(mTask(0, {extended: true})), run(mTask(2, {extended: true}))]);
  const cell = (r, f) => r ? f(r) : '—';
  const lvText = r => `${r.kind === 'next' ? '買' : '已有'} Lv${r.lv} ${money(r.cost)}`;
  const payback = r => r && r.income > 0 ? r.cost / r.income : Infinity;
  say('### 表 D1　設備單級邊際效益與回本天數（一般玩家，延伸模型）', '');
  say(`做法：以延伸模型、預設購買順序跑到指定營業日，取得當時的設備與熟練度，接著固定不再購物連跑 ${WINDOW} 個營業日，同一組 50 個種子比較「多一級」與「少一級」。該級當時買得起時比較「買下一級」（標「買」），已買滿或被階級、前置、店面上限擋住時比較「拿掉最後買的那一級」（標「已有」）。回本天數＝該級價格 ÷ 每個營業日的總收入增量，「—」表示增量不大於 0 或當時還沒有這項。耐心與完美區間的收入效果來自延伸模型的假設換算，不是實測。`, '');
  say('各階段背景（每個營業日平均）：', '');
  table('D1a', ['營業日', '多數種子所在店面', '每日總收入', '到店組數', '出餐道數', '手炒', '代炒', '炸物', '手洗'], STAGES.map((st, i) => {
    const b = ext[i].base; return ['第 ' + st + ' 天後', D.LOCS[ext[i].loc].name, money(b.income), num(b.parties, 1), num(b.served, 1), num(b.manual, 1), num(b.auto, 1), num(b.fried, 1), num(b.taps, 1)]; }));
  const detail = (id, data) => table(id, ['升級', ...STAGES.flatMap(st => [`${st} 天：級與價格`, '每日增量', '回本天數'])], visible.map(k => [D.UPGRADES[k].name,
    ...STAGES.flatMap((_, i) => { const r = data[i].res[k]; return [cell(r, lvText), cell(r, r => signed(r.income)), cell(r, r => { const d = payback(r); return Number.isFinite(d) && d > 365 ? '超過 365' : dayText(Math.round(d * 10) / 10); })]; })]));
  detail('D1', ext);
  say('### 表 D2　同樣的比較改用預設模型（與 `ECONOMY_v7.md` 相同的模型）', '');
  say('預設模型沒有耐心與完美區間的換算，這些設備的增量必然接近 0。', '');
  detail('D2', def);

  say('### 表 D3　整段 120 天「買」與「完全不買」的差額（一般玩家）', '');
  say('做法：同一組 50 個種子，基準照預設順序全買，對照組只把該項排除、其餘照舊。差額＝基準−對照，正值表示買了比較好。這個比較包含「省下的錢提早搬店」的連鎖效果，因此沒有收入管道的設備會得到負值。「期末餘額差」大於 0 表示 120 天內連本帶利回收。', '');
  const [base, baseExt] = await run([T(120, 1), T(120, 1, {opt: {extended: true}})]);
  const loo = await run(visible.flatMap(k => [T(120, 1, {opt: {skip: [k]}}), T(120, 1, {opt: {extended: true, skip: [k]}})]));
  const diff = (a, b, f) => m(a, f) - m(b, f);
  const wins = (a, b) => num(100 * a.filter((s, i) => s.total > b[i].total).length / a.length) + '%';
  metrics.loo = {};
  table('D3', ['升級', '全部等級總價', '基準首購日', '基準 120 天花費', '預設模型：總收入差', '期末餘額差', '買了較高的種子', '延伸模型：總收入差', '期末餘額差', '買了較高的種子', '手洗次數差', '手炒道數差'], visible.map((k, i) => {
    const a = loo[i * 2], b = loo[i * 2 + 1], spent = s => upCost(k, s.up[k]);
    metrics.loo[k] = {priceAll: upCost(k, D.UPGRADES[k].max), spent: m(base, spent), firstBuyMedian: jnum(median(firsts(base, k))), default: {total: diff(base, a, s => s.total), coins: diff(base, a, s => s.coins)}, extended: {total: diff(baseExt, b, s => s.total), coins: diff(baseExt, b, s => s.coins)},
      taps: diff(base, a, s => s.taps), manual: diff(base, a, s => s.count.manual)};
    return [D.UPGRADES[k].name, money(upCost(k, D.UPGRADES[k].max)), firstDay(base, k), money(m(base, spent)), signed(diff(base, a, s => s.total)), signed(diff(base, a, s => s.coins)), wins(base, a),
      signed(diff(baseExt, b, s => s.total)), signed(diff(baseExt, b, s => s.coins)), wins(baseExt, b), num(diff(base, a, s => s.taps)), num(diff(base, a, s => s.count.manual))];
  }));

  say('### 表 D4　設備投資報酬總表', '');
  say('「最短回本」取表 D1（延伸模型）五個階段中最短的回本天數與所在階段，三種玩家各算一次。「預設模型」欄取表 D2。回本天數的單位是營業日，「—」表示五個階段的增量都不大於 0。超過 365 天的數值來自極小的增量，應視為沒有可量到的回本。', '');
  const best = data => k => { let b = null; STAGES.forEach((st, i) => { const r = data[i].res[k], d = payback(r); if (Number.isFinite(d) && (!b || d < b.days)) b = {days: d, stage: st, lv: r.lv, kind: r.kind}; }); return b; };
  const bestText = b => !b ? '—' : b.days > 365 ? `超過 365 天（第 ${b.stage} 天、Lv${b.lv}）` : `${dayText(Math.round(b.days * 10) / 10)} 天（第 ${b.stage} 天、Lv${b.lv}）`;
  metrics.roi = {};
  table('D4', ['升級', '全部等級總價', '模型中的收入管道', '最短回本：一般', '手生', '高手', '預設模型最短回本（一般）', '120 天買與不買（預設模型總收入差）'], visible.map(k => {
    const b = [ext, extNovice, extExpert, def].map(d => best(d)(k));
    metrics.roi[k] = {name: D.UPGRADES[k].name, priceAll: upCost(k, D.UPGRADES[k].max), channel: CHANNEL[k], paybackDays: {normalExt: b[0] && jnum(b[0].days), noviceExt: b[1] && jnum(b[1].days), expertExt: b[2] && jnum(b[2].days), normalDefault: b[3] && jnum(b[3].days)}};
    return [D.UPGRADES[k].name, money(upCost(k, D.UPGRADES[k].max)), CHANNEL[k], bestText(b[0]), bestText(b[1]), bestText(b[2]), bestText(b[3]), signed(metrics.loo[k].default.total)];
  }));
  metrics.marginal = {window: WINDOW, stages: STAGES, normalExt: ext.map(x => x.res), normalDefault: def.map(x => x.res), noviceExt: extNovice.map(x => x.res), expertExt: extExpert.map(x => x.res)};
  return {id: 'roi', lines, tables, metrics};
});

// ---------- E 洗碗機 ----------
core.push(async () => {
  const {lines, tables, say, table} = doc(), metrics = {};
  const combos = [['洗碗機＋阿姨洗碗（基準）', {}], ['只有洗碗機（阿姨只收桌收錢）', {auntie: false}], ['只有阿姨洗碗（不買洗碗機）', {machine: false}], ['全手洗（阿姨只收桌收錢）', {auntie: false, machine: false}]];
  say('### 表 E1　洗碗機與清潔阿姨的四種組合（預設模型，120 天）', '');
  say(`「一般」四列與 \`ECONOMY_v7.md\` 的對應列相同（腳本逐格核對）。手洗自第 3 天起才有（\`platesOn\`），每日手洗以 118 天計。模型假設手洗一件佔用 0.65 秒。`, '');
  const rows = [], all = [];
  for (const [p, player] of profiles.entries()) {
    const res = await run(combos.map(c => T(120, p, c[1])));
    all.push(res);
    if (p === 1) ['現價／一般', '現價／一般阿姨只收桌收錢', '現價／一般不買洗碗機', '現價／一般全手洗'].forEach((label, i) => sameAsV7(label, res[i]));
    combos.forEach(([label], i) => { const runs = res[i];
      rows.push([player.name + '／' + label, money(m(runs, s => s.total)), versus(runs, res[0]), signed(m(runs, s => s.total) - m(res[0], s => s.total)), money(m(runs, s => s.coins)), money(m(runs, s => upCost('dishwasher', s.up.dishwasher))), firstDay(runs, 5),
        num(m(runs, s => s.taps)), num(m(runs, s => s.taps) / 118, 1), num(m(runs, s => s.taps) * .65 / 118, 1) + ' 秒', num(m(runs, s => s.count.noTime), 1)]); });
  }
  table('E1', ['玩家／組合', '總收入', '對基準', '總收入差', '餘額', '洗碗機支出', '飯店', '手洗次數', '每日手洗', '每日手洗佔用', '因時間不夠而未出的菜（120 天合計）'], rows);

  say('### 表 E2　「不買洗碗機」對「買洗碗機」的逐種子差額（預設模型，阿姨照常洗碗）', '');
  say('同一個種子兩種做法的客人與點單相同。差額＝不買−買。', '');
  metrics.paired = {};
  table('E2', ['玩家', '總收入差：平均', '中位數', 'P10', 'P90', '不買較高的種子', '相對差（平均）', '期末餘額差（平均）', '飯店提早天數（中位）', '多出的手洗次數（平均）', '每個營業日多洗'], profiles.map((player, p) => {
    const a = all[p][2], b = all[p][0], d = a.map((s, i) => s.total - b[i].total), both = a.map((s, i) => [s.first[5], b[i].first[5]]).filter(x => x[0] !== undefined && x[1] !== undefined);
    const early = both.length >= 25 ? median(both.map(x => x[1] - x[0])) : Infinity, taps = m(a, s => s.taps) - m(b, s => s.taps);
    metrics.paired[player.name] = {mean: mean(d), median: median(d), p10: quantile(d, .1), p90: quantile(d, .9), seedsHigherWithout: d.filter(x => x > 0).length, relative: jnum(100 * (m(a, s => s.total) / m(b, s => s.total) - 1)),
      coins: m(a, s => s.coins) - m(b, s => s.coins), hotelEarlierMedian: jnum(early), extraTaps: jnum(taps), dishwasherSpent: m(b, s => upCost('dishwasher', s.up.dishwasher))};
    return [player.name, signed(mean(d)), signed(median(d)), signed(quantile(d, .1)), signed(quantile(d, .9)), `${d.filter(x => x > 0).length}／50`, versus(a, b), signed(m(a, s => s.coins) - m(b, s => s.coins)), dayText(early), num(taps), num(taps / 118, 1)];
  }));

  say('一般玩家的領先幅度隨時間變化（不買−買）：', '');
  const a = all[1][2], b = all[1][0], ca = a.map(s => cum(s.hist.income)), cb = b.map(s => cum(s.hist.income));
  table('E2b', ['營業日', '餘額差（平均）', '累計收入差（平均）'], [30, 60, 90, 120].map(d => ['第 ' + d + ' 天', signed(mean(a.map((s, i) => s.hist.coins[d - 1] - b[i].hist.coins[d - 1]))), signed(mean(ca.map((x, i) => x[d - 1] - cb[i][d - 1])))]));

  say('### 表 E3　手洗秒數的敏感度（一般玩家，預設模型，120 天）', '');
  say('0.65 秒是模型假設，沒有實機量測。下表只改這個假設，看「買洗碗機」何時轉為有利。差額＝不買−買。', '');
  const secs = [.65, 1.5, 3, 5, 8], sens = await run(secs.flatMap(washSec => [T(120, 1, {opt: {washSec}}), T(120, 1, {machine: false, opt: {washSec}}), T(120, 1, {auntie: false, opt: {washSec}}), T(120, 1, {auntie: false, machine: false, opt: {washSec}})]));
  metrics.washSensitivity = [];
  table('E3', ['手洗一件秒數', '阿姨洗碗：買', '不買', '差額', '不買時每日手洗', '不買時未出的菜', '阿姨不洗碗：買', '不買', '差額', '不買時每日手洗', '不買時未出的菜'], secs.map((sec, i) => {
    const [w1, w0, n1, n0] = sens.slice(i * 4, i * 4 + 4), t = runs => m(runs, s => s.total);
    metrics.washSensitivity.push({washSec: sec, auntieWashes: {with: t(w1), without: t(w0)}, auntieIdle: {with: t(n1), without: t(n0)}});
    return [sec + ' 秒' + (sec === .65 ? '（基準）' : ''), money(t(w1)), money(t(w0)), `${signed(t(w0) - t(w1))}（${versus(w0, w1)}）`, num(m(w0, s => s.taps) / 118, 1), num(m(w0, s => s.count.noTime)),
      money(t(n1)), money(t(n0)), `${signed(t(n0) - t(n1))}（${versus(n0, n1)}）`, num(m(n0, s => s.taps) / 118, 1), num(m(n0, s => s.count.noTime))];
  }));

  const [e1, e0] = await run([T(120, 1, {opt: {extended: true}}), T(120, 1, {machine: false, opt: {extended: true}})]);
  say(`延伸模型對照（一般玩家，阿姨洗碗）：買 ${money(m(e1, s => s.total))}、不買 ${money(m(e0, s => s.total))}，差額 ${signed(m(e0, s => s.total) - m(e1, s => s.total))}（${versus(e0, e1)}），不買較高的種子 ${e0.filter((s, i) => s.total > e1[i].total).length}／50，手洗次數 ${num(m(e1, s => s.taps))} → ${num(m(e0, s => s.taps))}。`, '');
  metrics.extended = {with: m(e1, s => s.total), without: m(e0, s => s.total), seedsHigherWithout: e0.filter((s, i) => s.total > e1[i].total).length};
  metrics.combos = Object.fromEntries(profiles.map((player, p) => [player.name, Object.fromEntries(combos.map(([label], i) => [label, {total: m(all[p][i], s => s.total), coins: m(all[p][i], s => s.coins), taps: m(all[p][i], s => s.taps), noTime: m(all[p][i], s => s.count.noTime), hotelMedian: jnum(median(firsts(all[p][i], 5)))}]))]));
  return {id: 'dishwasher', lines, tables, metrics};
});

// =====================================================================
// 240／365 天
// =====================================================================
const long = [];
const HORIZON = [120, 180, 240, 300, 365];
// 累計收入第一次達到全部一次性支出的營業日：從這天起，之後賺的每一塊錢都沒有一次性項目可買。
const coverDay = (s, total) => { const i = cum(s.hist.income).findIndex(x => x + s.src.iap >= total); return i < 0 ? Infinity : i + 1; };

long.push(async () => {
  const {lines, tables, say, table} = doc(), metrics = {};
  const res = await run(profiles.flatMap((_, p) => [T(240, p), T(365, p), T(120, p)]));
  res.forEach(audit);
  const r240 = profiles.map((_, p) => res[p * 3]), r365 = profiles.map((_, p) => res[p * 3 + 1]), r120 = profiles.map((_, p) => res[p * 3 + 2]);
  // 每天只用當天的種子，較長的模擬前段必須與較短的完全相同。
  profiles.forEach((_, p) => r365[p].forEach((s, i) => { for (const [short, n] of [[r240[p][i], 240], [r120[p][i], 120]])
    if (short.coins !== s.hist.coins[n - 1] || JSON.stringify(short.hist.income) !== JSON.stringify(s.hist.income.slice(0, n))) throw Error('prefix mismatch'); }));
  say('### 表 L1　240 天與 365 天（預設模型、紅包全領、無付費，各 50 組種子）', '');
  say('240 天與 365 天各自獨立執行。腳本另外核對 365 天的前 240 天、前 120 天與較短的模擬逐日相同。餘額分位數為「中位數（P10–P90）」。', '');
  table('L1', ['玩家／天數', '營業額', '總收入', '餘額（平均）', '餘額分位數', '期末已有飯店', '全部買齊的種子', '手洗次數'], profiles.flatMap((player, p) => [[240, r240[p]], [365, r365[p]]].map(([days, runs]) => { const a = runs.map(s => s.coins);
    return [`${player.name}／${days} 天`, money(m(runs, s => s.gross)), money(m(runs, s => s.total)), money(mean(a)), `${money(median(a))}（${money(quantile(a, .1))}–${money(quantile(a, .9))}）`, share(runs, s => s.loc === 5), share(runs, s => s.first.all !== undefined), num(m(runs, s => s.taps))]; })));

  say('### 表 L2　店面與升級的取得日分布（365 天，預設模型、紅包全領）', '');
  say('每格為「中位日（P10–P90）｜365 天內取得比例」。', '');
  const KEYS = [[1, '夜市攤位'], [2, '熱炒店'], [3, '海產餐廳'], [4, '連鎖分店'], [5, '飯店中餐廳'], ['helper', '清潔阿姨'], ['dishwasher', '洗碗機'], ['steamer', '蒸籠'], ['stew', '燉鍋'], ['takeout', '外帶窗口'], ['waiter', '外場幫手'], ['cook2', '二廚'], ['automachine', '自動料理機'], ['all', '全部買齊（之後無一次性項目可買）']];
  const total = sinkTotal();
  table('L2', ['項目', ...profiles.map(p => p.name)], [...KEYS.map(([k, name]) => [name, ...r365.map(runs => spread(firsts(runs, k)) + '｜' + share(runs, s => s.first[k] !== undefined))]),
    [`累計收入達到全部一次性支出 ${money(total)}`, ...r365.map(runs => spread(runs.map(s => coverDay(s, total))) + '｜' + share(runs, s => Number.isFinite(coverDay(s, total))))]]);
  metrics.unlock = Object.fromEntries(profiles.map((player, p) => [player.name, Object.fromEntries([...LOCS, ...visible, 'all', 'cover'].map(k => { const a = k === 'cover' ? r365[p].map(s => coverDay(s, total)) : firsts(r365[p], k);
    return [k, {p10: jnum(quantile(a, .1)), median: jnum(median(a)), p90: jnum(quantile(a, .9)), reached: a.filter(Number.isFinite).length}]; }))]));

  say('### 表 L3　長期金幣水位（365 天，預設模型、紅包全領）', '');
  const upgrades = total - SHOPS - DECOR;
  say(`一次性支出總額：升級 ${money(upgrades)}（${visible.length} 項，不含隱藏的舊項目）、店面 ${money(SHOPS)}、進階裝潢 ${money(DECOR)}，合計 ${money(total)}。重複性支出只有行銷（每個營業日最多 ${money(D.MARKETING.at(-1).cost)}）。正式版扣金幣的地方只有店面、升級、進階裝潢與行銷四種（meta.js），模型都有。成就獎金合計 ${money(D.ACH.reduce((n, a) => n + a.coins, 0))}、常客帶朋友獎勵（每位 $2,000）與食材損耗扣款，模型沒有計入。`, '');
  table('L3', ['玩家', '飯店中位日', '買齊中位日', ...HORIZON.map(d => `第 ${d} 天餘額（中位）`), '最後 30 天日均收入', '全部一次性支出÷日均收入', '365 天總收入', '一次性支出佔 365 天總收入', '第 365 天餘額÷全部一次性支出'], profiles.map((player, p) => { const runs = r365[p];
    const late = m(runs, s => mean(s.hist.income.slice(335)));
    return [player.name, firstDay(runs, 5), firstDay(runs, 'all'), ...HORIZON.map(d => money(median(runs.map(s => s.hist.coins[d - 1])))), money(late), num(total / late, 1) + ' 天', money(m(runs, s => s.total)), num(100 * total / m(runs, s => s.total), 1) + '%', num(median(runs.map(s => s.coins)) / total, 1) + ' 倍']; }));
  metrics.coins = Object.fromEntries(profiles.map((player, p) => [player.name, Object.fromEntries(HORIZON.map(d => { const a = r365[p].map(s => s.hist.coins[d - 1]); return [d, {p10: quantile(a, .1), median: median(a), p90: quantile(a, .9), mean: mean(a)}]; }))]));

  say('### 表 L4　各時期的收入與支出（365 天，預設模型、紅包全領，每個營業日平均）', '');
  say('支出＝累計收入−餘額的變化量，含店面與升級。', '');
  const spans = [[1, 30], [31, 60], [61, 90], [91, 120], [121, 180], [181, 240], [241, 365]];
  table('L4', ['期間', ...profiles.flatMap(p => [p.name + '：日均收入', '日均支出', '支出佔收入'])], spans.map(([a, b]) => [`第 ${a}–${b} 天`, ...r365.flatMap(runs => {
    const inc = m(runs, s => s.hist.income.slice(a - 1, b).reduce((x, y) => x + y, 0)) / (b - a + 1);
    const spent = m(runs, s => { const c = cum(s.hist.income), at = d => d ? c[d - 1] - s.hist.coins[d - 1] : 0; return at(b) - at(a - 1); }) / (b - a + 1);
    return [money(inc), money(spent), num(100 * spent / inc, 1) + '%']; })]));

  say('### 表 L5　365 天的金幣來源與消耗（預設模型、紅包全領，50 組平均）', '');
  const rows = [];
  for (const [k, name] of SRC) rows.push(['來源：' + name, ...r365.flatMap(runs => [money(m(runs, s => srcOf(s, k))), num(100 * m(runs, s => srcOf(s, k)) / m(runs, s => s.total), 1) + '%'])]);
  rows.push(['來源合計（總收入）', ...r365.flatMap(runs => [money(m(runs, s => s.total)), '100.0%'])]);
  for (const [k, name] of [['shops', '店面'], ['upgrades', '升級'], ['decor', '進階裝潢'], ['marketing', '行銷']]) rows.push(['消耗：' + name, ...r365.flatMap(runs => [money(m(runs, s => s.spent[k])), num(100 * m(runs, s => s.spent[k]) / m(runs, s => s.total), 1) + '%'])]);
  rows.push(['期末餘額（沒有花掉）', ...r365.flatMap(runs => [money(m(runs, s => s.coins)), num(100 * m(runs, s => s.coins) / m(runs, s => s.total), 1) + '%'])]);
  table('L5', ['項目', ...profiles.flatMap(p => [p.name, '佔總收入'])], rows);
  metrics.ledger = Object.fromEntries(profiles.map((player, p) => [player.name, {total: m(r365[p], s => s.total), coins: m(r365[p], s => s.coins),
    src: Object.fromEntries(SRC.map(([k]) => [k, m(r365[p], s => srcOf(s, k))])), spent: Object.fromEntries(['shops', 'upgrades', 'decor', 'marketing'].map(k => [k, m(r365[p], s => s.spent[k])]))}]));
  metrics.sinkTotal = {upgrades, shops: SHOPS, decor: DECOR, total};
  return {id: 'horizon', lines, tables, metrics};
});

long.push(async () => {
  const {lines, tables, say, table} = doc();
  say('### 表 L6　紅包與尊榮版對長期水位的影響（365 天，預設模型）', '');
  say('「買齊日」與「累計收入達到全部一次性支出」為「中位日（P10–P90）」。尊榮版因為多一口鍋，加鍋少買一級，一次性支出總額較低。', '');
  const cases = [['不領紅包', {ads: false}, 0], ['每實際日領 1 次', {opt: {adViews: 1}}, 0], ['全領', {}, 0], ['尊榮版（全領）', {opt: {premium: true}}, 1]], rows = [];
  for (const [p, player] of profiles.entries()) {
    const res = await run(cases.map(c => T(365, p, c[1])));
    res.forEach(audit);
    cases.forEach(([label, , free], i) => { const runs = res[i], total = sinkTotal(free);
      rows.push([player.name + '／' + label, money(m(runs, s => s.total)), firstDay(runs, 5), spread(firsts(runs, 'all')), spread(runs.map(s => coverDay(s, total))), money(median(runs.map(s => s.coins))), num(100 * m(runs, s => s.coins) / m(runs, s => s.total), 1) + '%', share(runs, s => s.first.all !== undefined)]); });
  }
  table('L6', ['玩家／情境', '365 天總收入', '飯店中位日', '買齊日', '累計收入達到全部一次性支出', '第 365 天餘額（中位）', '餘額佔總收入', '365 天內買齊的種子'], rows);
  return {id: 'adsLong', lines, tables};
});

long.push(async () => {
  const {lines, tables, say, table} = doc();
  say('### 表 L7　把行銷與裝潢當成長期消耗（365 天，預設模型、紅包全領）', '');
  say('「每天買行銷」每個營業日都買階級允許的最高階行銷，「裝潢」從第 1 天起每天買一類進階裝潢直到六類買齊。', '');
  const cases = [['基準（都不買）', {}], ['買齊進階裝潢', {decor: 1}], ['每天買最高階行銷', {marketing: 'best'}], ['裝潢＋每天行銷', {decor: 1, marketing: 'best'}]], rows = [];
  for (const p of [1, 2]) {
    const res = await run(cases.map(c => T(365, p, {opt: c[1]})));
    res.forEach(audit);
    cases.forEach(([label], i) => { const runs = res[i];
      rows.push([profiles[p].name + '／' + label, money(m(runs, s => s.total)), signed(m(runs, s => s.total) - m(res[0], s => s.total)), money(m(runs, s => s.spent.marketing)), money(m(runs, s => s.spent.decor)), signed(m(runs, s => s.coins) - m(res[0], s => s.coins)), money(median(runs.map(s => s.coins))), num(100 * m(runs, s => s.coins) / m(runs, s => s.total), 1) + '%']); });
  }
  table('L7', ['玩家／情境', '365 天總收入', '總收入增減', '行銷支出', '裝潢支出', '期末餘額增減', '第 365 天餘額（中位）', '餘額佔總收入'], rows);
  return {id: 'sinksLong', lines, tables};
});
long.push(() => staffTable(240, 'L8'));

// =====================================================================
(async () => {
  const started = Date.now(), n = Math.max(1, Math.min(os.availableParallelism(), 8));
  for (let i = 0; i < n; i++) {
    const w = new Worker(__filename);
    w.idle = true;
    w.on('error', e => { console.error(e); process.exit(2); });
    workers.push(w);
  }
  const groups = {core};
  if (argv.has('--long')) groups.long = long;
  const result = {};
  for (const [name, list] of Object.entries(groups)) result[name] = await Promise.all(list.map(f => f()));
  await Promise.all(workers.map(w => w.terminate()));
  const sha = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, '..', f))).digest('hex');
  const header = {tool: 'tools/economy_scenarios.js', command: 'node tools/economy_scenarios.js --long --write', version: require('../package.json').version, seeds: SEEDS, profiles,
    inputs: Object.fromEntries(['www/js/data.js', 'www/js/operations.js', 'tools/economy_sim.js'].map(f => [f, sha(f)]))};
  const pack = parts => ({tables: Object.assign({}, ...parts.map(x => x.tables)), ...Object.fromEntries(parts.filter(x => x.metrics).map(x => [x.id, x.metrics]))});
  const text = name => result[name].flatMap(x => x.lines).join('\n');
  const file = path.join(__dirname, 'economy_baseline_v7.json'), review = path.join(__dirname, '..', 'ECONOMY-v7.0-REVIEW.md');
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const fresh = {...header};
  for (const name of ['core', 'long']) if (result[name]) fresh[name] = JSON.parse(JSON.stringify(pack(result[name]), (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v)); else if (old[name]) fresh[name] = old[name];
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  if (argv.has('--check')) {
    let bad = 0;
    for (const k of ['version', 'seeds', 'profiles', 'inputs', ...Object.keys(result)]) if (JSON.stringify(old[k]) !== JSON.stringify(fresh[k])) { console.error('與基準不同：' + k); bad++; }
    console.log(bad ? `基準比對失敗（${bad} 處）` : `基準比對相同：${Object.keys(result).join('、')}（${memo.size} 個批次，${secs} 秒）`);
    process.exit(bad ? 1 : 0);
  }
  if (argv.has('--write')) {
    fs.writeFileSync(file, dump(fresh) + '\n');
    let md = fs.readFileSync(review, 'utf8');
    for (const name of Object.keys(result)) {
      const a = `<!-- 以下由 tools/economy_scenarios.js 產生：${name} -->`, b = `<!-- 產生區段結束：${name} -->`;
      if (!md.includes(a) || !md.includes(b)) throw Error('markers missing: ' + name);
      md = md.slice(0, md.indexOf(a) + a.length) + '\n\n' + text(name) + '\n' + md.slice(md.indexOf(b));
    }
    fs.writeFileSync(review, md);
    console.log(`已寫入 ${path.relative(process.cwd(), file)} 與 ${path.relative(process.cwd(), review)}（${Object.keys(result).join('、')}；${memo.size} 個批次，${secs} 秒）`);
  } else console.log(Object.keys(result).map(text).join('\n\n'));
})();
