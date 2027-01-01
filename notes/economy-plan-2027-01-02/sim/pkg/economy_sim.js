// 估算營業日收入。遊戲常數與評分直接取自正式版，操作速度與購買策略為模型假設。
// 第九個參數 opt 供 tools/economy_scenarios.js 加情境。省略時的亂數順序與輸出和 ECONOMY_v7.md 逐位元相同。
// 手抄自 meta.js 與 play-src 的公式都標了來源，正式程式改動時要一起改，清單見 ECONOMY-v7.0-REVIEW.md。
global.window = {};
require(require('path').join(__dirname, '../../../../www/js/data.js'));
require(require('path').join(__dirname, '../../../../www/js/operations.js'));
const D = window.NM;
const { parseArgs } = require('node:util');
const proposed = [0, 6000, 22000, 60000, 160000, 360000];
const current = D.LOCS.map(l => l.cost);
const profiles = [
  { name: '手生', eff: .68, perfect: .40, wokhei: .18 },
  { name: '一般', eff: .85, perfect: .60, wokhei: .35 },
  { name: '高手', eff: .94, perfect: .80, wokhei: .52 },
];
const priority = 'rag stability fan plates woks stove fryer cold tables chairs fridge sign steamer helper tableN tea dishwasher autoPlate porcelain cardpay stew waiter tv fan2 luckycat lantern rice menuboard takeout fryTemp cook2 automachine'.split(' ');
const round10 = x => Math.round(x / 10) * 10;
const rank = xp => D.RANKS.findLastIndex(r => xp >= r.xp);
function eligible(d, s, mastery) {
  if (d.quarter !== undefined && (s.day < 2 || D.seasonAt(s.day) !== d.quarter)) return false;
  if (d.beer || (D.DISH_LOC[d.id] || 0) > s.loc) return false;
  if (d.station && d.station !== 'wok' && !s.up[d.station]) return false;
  const u = d.unlock || { rank: d.rank }, r = rank(s.xp);
  if (u.reg) return r >= Math.min(5, d.rank + 2) || (s.aff[u.reg] || 0) >= u.aff;
  if (u.mast) return r >= d.rank && Object.entries(u.mast).every(([k, n]) => mastery[k] >= n);
  return r >= (u.rank || 0) && s.day >= (u.day || 0);
}

// meta.js nWoks：付費商品送的鍋。
const freeWoks = opt => (opt.premium ? 1 : 0) + (opt.starter ? 1 : 0);
const wokCapped = (lv, opt) => freeWoks(opt) > 0 && 1 + lv + freeWoks(opt) >= 4;

function shop(s, prices, buyMachine, opt = {}) {
  const next = s.loc + 1, r = rank(s.xp);
  const ready = next < prices.length && r >= D.LOCS[next].rank && s.critic >= D.CRITIC_GATE[next];
  let bought = 0;
  if (ready && s.coins >= prices[next]) {
    s.coins -= prices[next]; s.spent.shops += prices[next]; s.loc = next; s.first[next] = s.day; bought++; (s.log ||= []).push([s.day,'loc'+next,prices[next]]);
  }
  // 一天至多三項。可搬遷時預留六成店價，避免把錢花光。
  const reserve = ready && !bought ? prices[next] * (opt.reserve ?? .6) : 0;
  for (const k of opt.priority || priority) {
    if (!buyMachine && k === 'dishwasher') continue;
    if (opt.skip?.includes(k)) continue;
    const u = D.UPGRADES[k], lv = s.up[k];
    if (bought >= (opt.maxBuys ?? 3)) break;
    if (u.hidden || lv >= u.max || r < u.rank(lv) || (u.needs && !s.up[u.needs]) || u.capReq?.(lv, s)) continue;
    // meta.js upgradeInfo：尊榮版與新手禮包各多一口鍋，四口後加鍋視為滿級。
    if (k === 'woks' && wokCapped(lv, opt)) continue;
    // 新手禮包附抹布（meta.js baseCfg），假設不再重複購買。
    if (opt.starter && k === 'rag') continue;
    const cost = u.cost(lv);
    if (s.coins - cost < reserve) continue;
    s.coins -= cost; s.spent.upgrades += cost; s.up[k]++; bought++; (s.log ||= []).push([s.day,k+s.up[k],cost]);
    s.first[k] ??= s.day;
  }
  // 店務手冊進階裝潢每類 1,800（meta.js openBook），六類全店共用。
  if (opt.decor && s.day >= opt.decor && s.ops.unlocks.length < Object.keys(D.ops.decor).length && s.coins - 1800 >= reserve) {
    s.coins -= 1800; s.spent.decor += 1800;
    s.ops.unlocks.push(Object.keys(D.ops.decor)[s.ops.unlocks.length] + '2'); (s.log ||= []).push([s.day,'decor',1800]);
  }
  // 行銷只影響下一個營業日。辦桌前一天不買，因為有行銷時不能接席。
  if (opt.marketing && !(opt.banquet && (s.day + 1) % opt.banquet.every === 0)) {
    const m = D.MARKETING.filter(x => r >= x.rank && (opt.marketing === 'best' || x.id === opt.marketing)).at(-1);
    if (m && s.coins - m.cost >= reserve) { s.coins -= m.cost; s.spent.marketing += m.cost; s.boost = m; }
  }
}

// 常態分布累積函數與反函數，把完美區間倍率換算成完美率。
const cdf = x => { const t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2);
  const p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
function widen(p, w) {
  let lo = 0, hi = 6;
  for (let i = 0; i < 40; i++) { const z = (lo + hi) / 2; if (2 * cdf(z) - 1 < p) lo = z; else hi = z; }
  return 2 * cdf(lo * w) - 1;
}

function simulate(days, player, prices, seed, ads = true, auntie = true, buyMachine = true, staffing = 'standard', opt = {}) {
  const runSeed = seed;
  // Mulberry32。相鄰種子的第一筆也需充分混合。
  function rng() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = a => a[Math.floor(rng() * a.length)];
  // opt.resume 從先前回傳的狀態接續，供單日邊際效益比較。
  const from = opt.resume ? structuredClone({...opt.resume, stats:opt.resume.stats}) : null;
  const up = from ? from.up : Object.fromEntries(Object.keys(D.UPGRADES).map(k => [k, 0]));
  const ops = from ? from.ops : D.ops.make();
  if (staffing === 'specialist') ops.jobs = {helper:1, cook2:2};
  if (opt.jobs) ops.jobs = {...opt.jobs};
  const s = from || { up, ops, branch:0, coins: 0, xp: 0, loc: 0, first: {}, critic: 0, aff: {}, gross: 0, total: 0, taps: 0 };
  const stats = from ? from.stats : Object.fromEntries(D.DISHES.map(d => [d.id, { n: 0, perfect: 0 }]));
  if (from) delete s.stats;
  // 以下計數與花費不列入預設結果的比較欄位以外，只供情境報告使用。
  s.spent ??= {decor:0, marketing:0};
  s.spent.shops ??= 0; s.spent.upgrades ??= 0;
  // 金幣來源分項。合計等於 total（派駐收益另記在 branch）。
  s.src ??= {sales:0, tips:0, takeout:0, checkin:0, missions:0, envelope:0, banquetReward:0, iap:0};
  // 新手禮包（meta.js grant）：開局 +3,000。
  if (opt.starter && !from) { s.coins += 3000; s.total += 3000; s.src.iap += 3000; }
  s.count ??= {served:0, ordered:0, manual:0, auto:0, perfect:0, wokhei:0, parties:0, banquets:0, feasts:0, banquetCoins:0, fried:0, noTime:0, grades:{}};
  Object.defineProperty(s, 'stats', {value:stats, enumerable:false, configurable:true});
  if (opt.history) s.history = [];
  const modeCfg = D.MODES[opt.mode || 'standard'];
  const adViews = opt.adViews ?? (ads ? D.ADS.envelope.moneyViews : 0);
  const perDay = opt.perDay ?? 3, washSec = opt.washSec ?? .65; // 每個實際日的營業場數、手洗一件佔用秒數（皆為假設）
  for (let day = (opt.fromDay || 0) + 1; day <= days; day++) {
    seed = runSeed + day * 100003; // 讓各組在每天開店時使用相同的亂數起點
    s.day = day;
    const criticRoll = rng(); // 評論家判定與點餐亂數分開，方便比較不同店價
    const boost = s.boost; s.boost = null;
    const loc = D.LOCS[s.loc], ev = D.eventFor(day, 0), c = D.curve;
    s.locs = Array.from({length:s.loc+1}, (_,i) => i);
    if (staffing === 'branch' && s.loc >= 4) ops.branches.helper = 3;
    if (opt.branches && s.loc >= 4) Object.assign(ops.branches, typeof opt.branches === 'function' ? opt.branches(s) : opt.branches);
    const crew = { ...up, tipMul:1+D.helperTip(up) };
    D.ops.configure(s, crew, []);
    const tables = Math.min(3 + up.tableN, D.TABLE_N_CAP[s.loc]);
    const mastery = Object.fromEntries(Object.entries(stats).map(([k, o]) => [k, D.masteryLv(o)]));
    const stations = ['fryer','steamer','stew','cold'].filter(k => up[k]).length;
    const woks = Math.min(4, 1 + up.woks + freeWoks(opt)); // meta.js nWoks
    const learned = D.DISHES.filter(d => eligible(d, s, mastery)).map(d => d.id);
    // 主打菜策略：最多三道，只從可上菜的料理挑（meta.js featured）。
    const featured = !opt.featured ? [] : learned.slice().sort(opt.featured === 'price'
      ? (a,b) => D.priceOf(b, mastery) - D.priceOf(a, mastery)
      : (a,b) => D.dishSteps(D.DISH[a]) - D.dishSteps(D.DISH[b]) || D.priceOf(b, mastery) - D.priceOf(a, mastery)).slice(0, 3);
    const menu = D.pickMenu(learned, day, { mastery, cap: D.menuCap({ woks, stations }), ...(featured.length ? {featured} : {}) });
    // 點菜權重手抄自 p5.js pickFood。預設沿用舊版的均勻抽樣以保留基準。
    const weights = opt.weighted || featured.length ? menu.map(k => (1 + D.MASTERY.orderW * (mastery[k] || 0)) * (D.DISH[k].kungfu ? .7 : 1) * (featured.includes(k) ? 2 : 1)) : null;
    const pickFood = () => {
      if (!weights) return pick(menu);
      let r = rng() * weights.reduce((a,b) => a + b, 0);
      for (let i = 0; i < menu.length; i++) { r -= weights[i]; if (r <= 0) return menu[i]; }
      return menu.at(-1);
    };
    const sides = menu.filter(k => D.DISH[k].station === 'cold');
    const chef = crew.cook2 && woks >= 2 ? D.COOK2_DISHES[crew.cook2 - 1] : [];
    const machine = menu.filter(k => D.DISH[k].station === 'wok').sort((a,b) => D.DISH[a].price - D.DISH[b].price).slice(0, up.automachine);
    const fridge = D.fridgeOf(up), drinks = D.DRINKS.filter(d => d.lv <= fridge.drinks);
    // 辦桌取代當天一般營業（operations.js configure）：無特殊日與行銷，每桌照固定菜單。
    const feast = opt.banquet && day % opt.banquet.every === 0 && !boost
      ? Object.values(D.ops.banquets).filter(b => day >= b.days && b.menu.every(k => learned.includes(k))).at(-1) : null;
    const parties = feast ? feast.tables : D.arrivalPlan(day, loc.rate * (ev?.rateMul || 1) * (boost ? boost.mul : 1), D.DAY_LEN, rng).times.length;
    // 全席與否不由出餐率推定。opt.banquet.success 指定全席機率，另用不影響點餐的亂數。未全席時假設最後一桌沒上齊。
    const full = feast && Math.abs(Math.sin((runSeed + day) * 12.9898) * 43758.5453) % 1 < opt.banquet.success;
    const tipAdd = feast ? 0 : ev?.tipAdd || 0;
    const orders = [];
    if (feast) for (let i = 0; i < parties; i++) orders.push(...feast.menu);
    else for (let i = 0; i < parties; i++) {
      const size = 1 + Math.floor(rng() ** .8 * D.TABLES[up.tables].cap);
      const multi = rng() < c.multiChance(day) ? Math.ceil(rng() * (c.itemsMax(day) - 1)) : 0;
      const n = Math.min(6, Math.min(5, 1 + multi + Math.floor((size - 1) / 2)) + (ev?.itemsAdd || 0));
      const order = [];
      let beers = 0;
      for (let j = 0; j < n; j++) {
        if (rng() < .14) order.push(pick(drinks).id);
        else if (beers < Math.ceil(size / 2) && rng() < c.beerChance(day)) {
          beers++;
          order.push(day >= D.DRAFT.unlockDay && rng() < .45 ? 'd_draft' : 'beer');
        } else order.push(pickFood());
      }
      if (sides.length && n < 6 && order.some(k => !D.DISH[k].beer && !sides.includes(k)) && rng() < .42) {
        const side = pick(sides);
        if (!order.includes(side)) order.push(side);
      }
      orders.push(...order);
    }
    const P = D.PLATES;
    const automatic = (up.dishwasher ? 1 / P.autoSec[up.dishwasher] : 0)
      + (auntie && crew.helper ? (crew.specialties.helper===1 ? 1.25 : 1) / P.ladySec[crew.helper] : 0);
    // 假設六成時間有髒餐具可洗。只有實際出餐、且超出共用備量才計手洗。
    const available = day < 3 ? Infinity : P.base + tables + P.perDw * up.dishwasher
      + Math.floor(automatic * D.DAY_LEN * .6);
    const workTime = { chef: D.DAY_LEN, machine: D.DAY_LEN };
    const lanes = 1 + .65 * (woks - 1 - Number(chef.length > 0)) + .35 * up.fryer + .26 * up.steamer + .2 * up.stew + .3 * up.cold;
    const speed = lanes * (1 + .08 * up.stove);
    let budget = D.DAY_LEN;
    let eff = Math.min(.98, player.eff + .025 * crew.waiter + .01 * crew.helper + .015 * up.tableN);
    let perfectRate = player.perfect, fryRate = player.perfect;
    if (opt.extended) {
      // 延伸模型（假設）。耐心倍率手抄自 meta.js baseCfg／dayConfig，完美區間手抄自 p4.js winMul。
      const patience = feast ? 1 : (1 + D.CHAIR_FX.pat * up.chairs + .12 * up.tea + (up.menuboard ? .08 : 0)) * modeCfg.patience
        / ((1 - .1 * up.fan - .06 * up.fan2) * (up.tv ? .85 : 1) * (up.rice ? .9 : 1));
      eff = Math.min(.98, 1 - (1 - eff) / patience);
      const windowMul = c.winMul(day) * (feast ? 1 : modeCfg.window) * (1 + .15 * up.stability);
      perfectRate = widen(player.perfect, windowMul);
      fryRate = widen(player.perfect, windowMul * (1 + .2 * up.fryTemp));
    }
    const pm = loc.price * (1 + .05 * up.sign) * (opt.premium ? 1.1 : 1); // meta.js dayConfig priceMul
    let earned = 0, food = 0, served = 0, wokhei = 0, perfect = 0;
    for (const [i, k] of orders.entries()) {
      const d = D.DISH[k];
      const drinkEff = Math.min(1, eff + .02 * fridge.slots + .03 * (+fridge.autoOpen + +fridge.autoServe));
      if (feast ? !full && i >= orders.length - feast.menu.length : rng() >= (d.beer ? drinkEff : eff)) continue;
      const wash = !d.beer && food >= available ? washSec : 0;
      if (budget < wash) { s.count.noTime++; continue; }
      // 二廚佔一口炒鍋，兩種自動廚師都只有指定菜單，各有自己的時間上限。
      let auto;
      for (const worker of ['chef', 'machine']) {
        if (!(worker === 'chef' ? chef : machine).includes(k)) continue;
        const ing = D.ING[d.ing];
        const duration = (ing.t + ing.wp * .5) * (worker === 'chef' ? 1.35 : 1.7) / (1 + .08 * up.stove)
          / (opt.extended && worker === 'chef' && crew.specialties.cook2 === 1 ? 1.2 : 1) + 1.5; // p7.js 快炒專精
        if (workTime[worker] < duration) continue;
        workTime[worker] -= duration;
        auto = worker;
        break;
      }
      const sec = d.beer || auto ? 0 : d.station === 'cold' ? 4 : d.station === 'fryer' && up.autoPlate ? 8 : 11;
      if (budget < sec / speed + wash) { s.count.noTime++; continue; }
      budget -= sec / speed + wash;
      if (wash) s.taps++;
      let price, quality = 1, flame = false;
      if (d.beer) {
        price = D.drinkPrice(k, up.fridge > 0, mastery);
        quality += d.tap ? D.DRAFT.tip * player.perfect : fridge.cold;
      } else {
        food++; stats[k].n++;
        price = D.priceOf(k, mastery);
        const roll = rng();
        if (roll < (auto === 'chef' ? (crew.specialties.cook2===2 ? .7 : .5) : auto === 'machine' ? 0 : d.station === 'fryer' ? fryRate : perfectRate)) { stats[k].perfect++; perfect++; }
        else quality = auto === 'chef' && roll >= .8 ? .7 : .75;
        flame = !auto && d.station === 'wok' && rng() < player.wokhei;
        if (flame) wokhei++;
        s.count[auto ? 'auto' : 'manual']++;
        if (d.station === 'fryer') s.count.fried++;
      }
      served++;
      earned += Math.round(price * pm * quality * 1.08 * (1 + tipAdd) / 5) * 5;
      if (flame) earned += Math.round(price * pm * .25 / 5) * 5;
    }
    const loss = 1 - served / orders.length;
    const { grade } = D.rate({ ordered: orders.length, served, food, wokhei, technique: perfect + Math.round((served - food) * player.perfect), burnt: 0,
      waitN: 1, waitSum: 22 + 40 * loss, lost: Math.round(parties * loss * .3),
      messes: 1, dirtySec: crew.helper ? 6 : 12, maxCombo: Math.ceil(served / 5) }, s.loc);
    const tips = grade.tip + crew.helperTip + D.CHAIR_FX.tip * up.chairs
      + .03 * (up.porcelain + up.cardpay) + .02 * (up.luckycat + up.lantern) + (boost?.tip || 0);
    const realDay = Math.floor((day - 1) / perDay), view = (day - 1) % perDay;
    const envelope = earned && view < Math.min(D.ADS.envelope.moneyViews, adViews)
      ? Math.max(10, Math.min(opt.pctRewards ? Infinity : D.ADS.envelope.cap, round10(earned * D.envelopePct(view, .5)))) : 0;
    const tier = Math.min(2, Math.floor(rank(s.xp) / 2));
    let checkin = view ? 0 : D.LOGIN_REWARDS[realDay % D.LOGIN_REWARDS.length] * (opt.premium ? 2 : 1), missions = view ? 0 : 2 * D.MISSIONS[0].coins[tier];
    if (opt.pctRewards && !view) {
      const base = s.avgEarn || earned;
      const ci = (opt.pctRewards === 'small' ? [0.04, 0.05, 0.07, 0.09, 0.11, 0.14, 0.20] : [0.10, 0.12, 0.15, 0.18, 0.22, 0.28, 0.40])[realDay % 7] * (opt.premium ? 2 : 1);
      s.pctExtra = (s.pctExtra || 0) + Math.max(0, round10(base * ci) - checkin) + Math.max(0, round10(base * (opt.pctRewards === 'small' ? 0.05 : 0.12)) * 2 - missions);
      checkin = Math.max(checkin, round10(base * ci)); missions = Math.max(missions, round10(base * (opt.pctRewards === 'small' ? 0.05 : 0.12)) * 2);
    }
    const daily = checkin + missions, tipCoins = round10(earned * tips), takeout = up.takeout ? round10(earned * .08) : 0;
    const income = earned + tipCoins + takeout + daily + envelope;
    s.xp += served * 3 + perfect + wokhei + grade.xp + (view ? 0 : 2 * D.MISSIONS[0].xp[tier]);
    let flow = {};
    if (feast) {
      flow = {flow:{served: full ? feast.tables : feast.tables - 1}};
      crew.banquet = {...feast, id:Object.keys(D.ops.banquets).find(k => D.ops.banquets[k] === feast)};
      s.count.banquets++; if (full) s.count.feasts++;
    }
    let {bonus} = D.ops.settle(s,crew,{earned,served,...flow});
    if (feast && opt.banquetScale && s.loc >= 2 && full) {
      const id = crew.banquet.id, frac = {temple: 1.10, wedding: 1.23, yearend: 1.43}[id];
      const target = (s.avgNormal || 0) * frac;
      const cur = income + bonus;
      if (target > cur) { const add = round10(target - cur); bonus += add; s.coins += add; s.total += add; }
    }
    if (!feast) { s.normHist = (s.normHist || []).concat([income]).slice(-7); s.avgNormal = s.normHist.reduce((a,b)=>a+b,0)/s.normHist.length; }
    s.earnHist = (s.earnHist || []).concat([earned]).slice(-9); s.avgEarn = s.earnHist.reduce((a,b)=>a+b,0)/s.earnHist.length;
    if (feast) s.count.banquetCoins += income + bonus;
    s.branch += bonus - (full ? feast.reward : 0);
    const src = s.src;
    src.sales += earned; src.tips += tipCoins; src.takeout += takeout; src.checkin += checkin; src.missions += missions; src.envelope += envelope;
    if (full) src.banquetReward += feast.reward;
    s.coins += income; s.total += income + bonus; s.gross += earned;
    const n = s.count;
    n.served += served; n.ordered += orders.length; n.perfect += perfect; n.wokhei += wokhei; n.parties += parties;
    n.grades[grade.g] = (n.grades[grade.g] || 0) + 1;
    for (const g of D.REGULARS) {
      if (day >= g.from && (day - g.from) % 3 === 0 && grade.stars >= 2) s.aff[g.id] = (s.aff[g.id] || 0) + 1;
    }
    if (rank(s.xp) >= 2 && day % 5 === 0 && criticRoll < player.perfect * eff) s.critic++;
    const before = s.loc;
    if (!opt.noShop) shop(s, prices, buyMachine, opt);
    // 所有看得到的升級都買不了更高一級（滿級或受上限限制）的第一天。
    if (!opt.noShop && s.first.all === undefined && s.loc === prices.length - 1 && priority.every(k => {
      const u = D.UPGRADES[k], lv = up[k];
      return u.hidden || lv >= u.max || u.capReq?.(lv, s) || (k === 'woks' && wokCapped(lv, opt)) || (opt.starter && k === 'rag');
    })) s.first.all = day;
    if (opt.history) s.history.push({day, income:income + bonus, earned, coins:s.coins, loc:before, grade:grade.g, feast:crew.banquet?.id});
    if (!(s.coins >= 0 && s.coins <= s.total)) throw Error('Invalid balance');
  }
  return s;
}

function report(days, compare) {
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  console.log(`# v${require(require('path').join(__dirname, '../../../../package.json')).version} 經濟試算（${days} 個營業日）\n`);
  console.log('使用 50 組固定種子。收入為平均值，首次購買日為中位數，至少半數未取得時顯示 —。');
  console.log('營業額為出餐收入。總收入另含結算小費、外帶、簽到、任務及所選紅包。餘額已扣設備及店面支出。\n');
  console.log('一般專精組選擇加快洗碗與二廚完美率。派駐組在連鎖後將清潔阿姨留在海產餐廳，計入分店收益並移除本店的洗碗、收桌與小費效果。其他各組員工都留在本店且無專精。均採日常營業，未計辦桌、邀約及裝潢。\n');
  console.log('現價依序為 ' + current.slice(1).map(money).join('、') + '。');
  if (compare) console.log('#13 提案價依序為 ' + proposed.slice(1).map(money).join('、') + '，僅供比較。');
  console.log('\n|店價與玩家|營業額|總收入|餘額|其中分店收入|夜市|熱炒|海產|連鎖|飯店|阿姨|洗碗機|手洗次數|');
  console.log('|---|' + '---:|'.repeat(12));
  function row(label, player, prices, ads = true, auntie = true, buyMachine = true, staffing = 'standard') {
    const runs = Array.from({length: 50}, (_, i) => simulate(days, player, prices, 634 + i, ads, auntie, buyMachine, staffing));
    const mean = k => runs.reduce((n,s) => n + s[k], 0) / runs.length;
    const median = k => {
      const a = runs.map(s => s.first[k] ?? Infinity).sort((a,b) => a-b);
      return Number.isFinite(a[25]) ? (a[24] + a[25]) / 2 : '—';
    };
    console.log('|' + [label, ...['gross','total','coins','branch'].map(k => money(mean(k))), ...[1,2,3,4,5,'helper','dishwasher'].map(median), Math.round(mean('taps'))].join('|') + '|');
  }
  for (const p of profiles) {
    row('現價／' + p.name, p, current);
    if (compare) row('提案／' + p.name, p, proposed);
  }
  row('現價／一般專精', profiles[1], current, true, true, true, 'specialist');
  row('現價／一般派駐', profiles[1], current, true, true, true, 'branch');
  row('現價／一般不領紅包', profiles[1], current, false);
  row('現價／一般阿姨只收桌收錢', profiles[1], current, true, false);
  row('現價／一般不買洗碗機', profiles[1], current, true, true, false);
  row('現價／一般全手洗', profiles[1], current, true, false, false);
  console.log('\n假設與限制見 [ECONOMY.md](ECONOMY.md)。');
}
if (require.main === module) {
  const { values } = parseArgs({ options: { days: { type: 'string', default: '120' }, compare: { type: 'boolean' } } });
  const days = Number(values.days);
  if (!Number.isSafeInteger(days) || days < 1) throw Error('days must be a positive integer');
  report(days, values.compare);
}
module.exports = { simulate, profiles, current, proposed, priority, widen };
