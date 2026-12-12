// 估算營業日收入。遊戲常數與評分直接取自正式版，操作速度與購買策略為模型假設。
global.window = {};
require('../www/js/data.js');
require('../www/js/operations.js');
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

function shop(s, prices, buyMachine) {
  const next = s.loc + 1, r = rank(s.xp);
  const ready = next < prices.length && r >= D.LOCS[next].rank && s.critic >= D.CRITIC_GATE[next];
  let bought = 0;
  if (ready && s.coins >= prices[next]) {
    s.coins -= prices[next]; s.loc = next; s.first[next] = s.day; bought++;
  }
  // 一天至多三項。可搬遷時預留六成店價，避免把錢花光。
  const reserve = ready && !bought ? prices[next] * .6 : 0;
  for (const k of priority) {
    if (!buyMachine && k === 'dishwasher') continue;
    const u = D.UPGRADES[k], lv = s.up[k];
    if (bought >= 3) break;
    if (u.hidden || lv >= u.max || r < u.rank(lv) || (u.needs && !s.up[u.needs]) || u.capReq?.(lv, s)) continue;
    const cost = u.cost(lv);
    if (s.coins - cost < reserve) continue;
    s.coins -= cost; s.up[k]++; bought++;
    s.first[k] ??= s.day;
  }
}

function simulate(days, player, prices, seed, ads = true, auntie = true, buyMachine = true, staffing = 'standard') {
  const runSeed = seed;
  // Mulberry32。相鄰種子的第一筆也需充分混合。
  function rng() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = a => a[Math.floor(rng() * a.length)];
  const up = Object.fromEntries(Object.keys(D.UPGRADES).map(k => [k, 0]));
  const ops = D.ops.make();
  if (staffing === 'specialist') ops.jobs = {helper:1, cook2:2};
  const s = { up, ops, branch:0, coins: 0, xp: 0, loc: 0, first: {}, critic: 0, aff: {}, gross: 0, total: 0, taps: 0 };
  const stats = Object.fromEntries(D.DISHES.map(d => [d.id, { n: 0, perfect: 0 }]));
  for (let day = 1; day <= days; day++) {
    seed = runSeed + day * 100003; // 讓各組在每天開店時使用相同的亂數起點
    s.day = day;
    const criticRoll = rng(); // 評論家判定與點餐亂數分開，方便比較不同店價
    const loc = D.LOCS[s.loc], ev = D.eventFor(day, 0), c = D.curve;
    s.locs = Array.from({length:s.loc+1}, (_,i) => i);
    if (staffing === 'branch' && s.loc >= 4) ops.branches.helper = 3;
    const crew = { ...up, tipMul:1+D.helperTip(up) };
    D.ops.configure(s, crew, []);
    const tables = Math.min(3 + up.tableN, D.TABLE_N_CAP[s.loc]);
    const mastery = Object.fromEntries(Object.entries(stats).map(([k, o]) => [k, D.masteryLv(o)]));
    const stations = ['fryer','steamer','stew','cold'].filter(k => up[k]).length;
    const woks = Math.min(4, 1 + up.woks);
    const learned = D.DISHES.filter(d => eligible(d, s, mastery)).map(d => d.id);
    const menu = D.pickMenu(learned, day, { mastery, cap: D.menuCap({ woks, stations }) });
    const sides = menu.filter(k => D.DISH[k].station === 'cold');
    const chef = crew.cook2 && woks >= 2 ? D.COOK2_DISHES[crew.cook2 - 1] : [];
    const machine = menu.filter(k => D.DISH[k].station === 'wok').sort((a,b) => D.DISH[a].price - D.DISH[b].price).slice(0, up.automachine);
    const fridge = D.fridgeOf(up), drinks = D.DRINKS.filter(d => d.lv <= fridge.drinks);
    const parties = D.arrivalPlan(day, loc.rate * (ev?.rateMul || 1), D.DAY_LEN, rng).times.length;
    const orders = [];
    for (let i = 0; i < parties; i++) {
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
        } else order.push(pick(menu));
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
    const eff = Math.min(.98, player.eff + .025 * crew.waiter + .01 * crew.helper + .015 * up.tableN);
    const pm = loc.price * (1 + .05 * up.sign);
    let earned = 0, food = 0, served = 0, wokhei = 0, perfect = 0;
    for (const k of orders) {
      const d = D.DISH[k];
      const drinkEff = Math.min(1, eff + .02 * fridge.slots + .03 * (+fridge.autoOpen + +fridge.autoServe));
      if (rng() >= (d.beer ? drinkEff : eff)) continue;
      const wash = !d.beer && food >= available ? .65 : 0;
      if (budget < wash) continue;
      // 二廚佔一口炒鍋，兩種自動廚師都只有指定菜單，各有自己的時間上限。
      let auto;
      for (const worker of ['chef', 'machine']) {
        if (!(worker === 'chef' ? chef : machine).includes(k)) continue;
        const ing = D.ING[d.ing];
        const duration = (ing.t + ing.wp * .5) * (worker === 'chef' ? 1.35 : 1.7) / (1 + .08 * up.stove) + 1.5;
        if (workTime[worker] < duration) continue;
        workTime[worker] -= duration;
        auto = worker;
        break;
      }
      const sec = d.beer || auto ? 0 : d.station === 'cold' ? 4 : d.station === 'fryer' && up.autoPlate ? 8 : 11;
      if (budget < sec / speed + wash) continue;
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
        if (roll < (auto === 'chef' ? (crew.specialties.cook2===2 ? .7 : .5) : auto === 'machine' ? 0 : player.perfect)) { stats[k].perfect++; perfect++; }
        else quality = auto === 'chef' && roll >= .8 ? .7 : .75;
        flame = !auto && d.station === 'wok' && rng() < player.wokhei;
        if (flame) wokhei++;
      }
      served++;
      earned += Math.round(price * pm * quality * 1.08 * (1 + (ev?.tipAdd || 0)) / 5) * 5;
      if (flame) earned += Math.round(price * pm * .25 / 5) * 5;
    }
    const loss = 1 - served / orders.length;
    const { grade } = D.rate({ ordered: orders.length, served, food, wokhei, technique: perfect + Math.round((served - food) * player.perfect), burnt: 0,
      waitN: 1, waitSum: 22 + 40 * loss, lost: Math.round(parties * loss * .3),
      messes: 1, dirtySec: crew.helper ? 6 : 12, maxCombo: Math.ceil(served / 5) }, s.loc);
    const tips = grade.tip + crew.helperTip + D.CHAIR_FX.tip * up.chairs
      + .03 * (up.porcelain + up.cardpay) + .02 * (up.luckycat + up.lantern);
    const realDay = Math.floor((day - 1) / 3), view = (day - 1) % 3;
    const envelope = ads && earned && view < D.ADS.envelope.moneyViews
      ? Math.max(10, Math.min(D.ADS.envelope.cap, round10(earned * D.envelopePct(view, .5)))) : 0;
    const tier = Math.min(2, Math.floor(rank(s.xp) / 2));
    const daily = view ? 0 : D.LOGIN_REWARDS[realDay % D.LOGIN_REWARDS.length] + 2 * D.MISSIONS[0].coins[tier];
    const income = earned + round10(earned * tips) + (up.takeout ? round10(earned * .08) : 0) + daily + envelope;
    s.xp += served * 3 + perfect + wokhei + grade.xp + (view ? 0 : 2 * D.MISSIONS[0].xp[tier]);
    const {bonus} = D.ops.settle(s,crew,{earned,served});
    s.branch += bonus;
    s.coins += income; s.total += income + bonus; s.gross += earned;
    for (const g of D.REGULARS) {
      if (day >= g.from && (day - g.from) % 3 === 0 && grade.stars >= 2) s.aff[g.id] = (s.aff[g.id] || 0) + 1;
    }
    if (rank(s.xp) >= 2 && day % 5 === 0 && criticRoll < player.perfect * eff) s.critic++;
    shop(s, prices, buyMachine);
    if (!(s.coins >= 0 && s.coins <= s.total)) throw Error('Invalid balance');
  }
  return s;
}

function report(days, compare) {
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  console.log(`# v${require('../package.json').version} 經濟試算（${days} 個營業日）\n`);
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
module.exports = { simulate, profiles, current, proposed };
