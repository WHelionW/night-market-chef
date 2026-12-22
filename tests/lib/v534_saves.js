// Realistic v5.3.4 save blobs (git 93750e6 defSave + a few days of play).
// Shape matches v5.3.4: no autoPlate / evRoll / shards / mastX2 / themeTrial / seenUnlock;
// daily.ads uses { double, coins, discount, patience }; login may be padded or not.

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function dkey(d, padded) {
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  return padded ? `${y}-${pad(m)}-${pad(day)}` : `${y}-${m}-${day}`;
}
function today(padded = true) { return dkey(new Date(2026, 1, 7, 12), padded); }
function daysAgo(n, padded = true) {
  const d = new Date(2026, 1, 7, 12); d.setDate(d.getDate() - n); return dkey(d, padded);
}

const V534_UP_ZERO = {
  woks: 0, fryer: 0, steamer: 0, stew: 0, stability: 0, stove: 0, fryTemp: 0,
  plates: 0, fridge: 0, tables: 0, chairs: 0, tableN: 0, fan: 0, tea: 0, tv: 0,
  sign: 0, rag: 0, helper: 0, porcelain: 0, dishwasher: 0, rice: 0, menuboard: 0,
  cardpay: 0, takeout: 0, fan2: 0, drinks: 0, beertower: 0, luckycat: 0, lantern: 0,
  cashier: 0, waiter: 0, cook2: 0, automachine: 0,
};

function baseV534(over) {
  return Object.assign({
    v: 3, coins: 0, xp: 0, day: 1, stars: {},
    up: Object.assign({}, V534_UP_ZERO),
    owned: { veg: 1, clam: 1, beer: 1 },
    learned: { veg: 1, clam: 1, beer: 1 },
    iap: { starter: false, deluxe: false, pack_fry: false, pack_harbor: false, decor: [] },
    loc: 0, locs: [0], theme: 'lantern', sound: true,
    hints: {}, login: { last: '', streak: 0, lastAmt: 0 },
    daily: { date: '', missions: [], prog: {}, claimed: {}, ads: { double: 0, coins: 0, discount: 0, patience: 0 } },
    ach: {}, dishStats: {}, regulars: {},
    stats: { served: 0, perfect: 0, earned: 0, burnt: 0, beer: 0, wokhei: 0, maxCombo: 0, season: 0, clean: 0, fried: 0, group6: 0, days: 0, iapSpent: 0 },
  }, over);
}

// Mid-game: day 9, 總舖師-ish XP, fryer, 塔香中卷 bought, login already claimed today (v5 auto-login)
function midgame() {
  const t = today(true);
  return baseV534({
    coins: 12345, xp: 5000, day: 9,
    stars: { 1: 2, 2: 3, 3: 2, 4: 3, 5: 2, 6: 3, 7: 2, 8: 3 },
    up: Object.assign({}, V534_UP_ZERO, { woks: 1, fryer: 1, stability: 2, stove: 1, plates: 1, fridge: 1, tables: 1, fan: 1, tea: 1, sign: 1, rag: 1, drinks: 1 }),
    owned: { veg: 1, clam: 1, beer: 1, cabbage: 1, shrimp: 1, veg_garlic: 1, hardclam_basil: 1, f_shrimp_pepsalt: 1, squid: 1, chive_chili: 1, squid_basil: 1, rice_garlic: 1, rice_cabbage: 1, clam_basil: 1 },
    learned: { veg: 1, clam: 1, beer: 1, cabbage: 1, shrimp: 1, veg_garlic: 1, hardclam_basil: 1, f_shrimp_pepsalt: 1, squid: 1, chive_chili: 1, squid_basil: 1, rice_garlic: 1, rice_cabbage: 1, clam_basil: 1 },
    loc: 1, locs: [0, 1],
    hints: { toss: 1, plate: 1, beer: 1, fry: 1 },
    login: { last: t, streak: 3, lastAmt: 140, fresh: false },
    daily: {
      date: t,
      missions: [{ key: 'serve', target: 16, coins: 180, xp: 20 }, { key: 'beer', target: 5, coins: 150, xp: 15 }, { key: 'clean', target: 6, coins: 150, xp: 15 }],
      prog: { serve: 8, beer: 2 }, claimed: {},
      ads: { double: 1, coins: 2, discount: 1, patience: 0 },
    },
    ach: { first: true, rank2: true, loc2: true },
    dishStats: { veg: { n: 24, perfect: 10 }, clam: { n: 18, perfect: 8 }, squid_basil: { n: 4, perfect: 1 }, f_shrimp_pepsalt: { n: 6, perfect: 2 } },
    regulars: { ahsheng: { visits: 5, aff: 4 }, meiyu: { visits: 2, aff: 2 } },
    stats: { served: 86, perfect: 31, earned: 9800, burnt: 7, beer: 22, wokhei: 12, maxCombo: 6, season: 40, clean: 20, fried: 8, group6: 0, days: 8, iapSpent: 0 },
  });
}

// Same mid-game but login.last / daily.date without zero-padding (older clients)
function midgameUnpadded() {
  const s = midgame();
  s.login.last = today(false);
  s.daily.date = today(false);
  return s;
}

// Veteran: cashier (must become waiter), fridge=1, deluxe already bought, loc 熱炒店
function veteranCashier() {
  const t = today(true);
  return baseV534({
    coins: 88000, xp: 7200, day: 28,
    stars: { 1: 3, 10: 3, 20: 2, 27: 3 },
    up: Object.assign({}, V534_UP_ZERO, {
      woks: 2, fryer: 2, steamer: 1, stew: 1, stability: 3, stove: 2, fryTemp: 1,
      plates: 2, fridge: 1, tables: 2, chairs: 1, fan: 2, tea: 1, tv: 1, sign: 2,
      rag: 1, helper: 1, porcelain: 1, dishwasher: 1, rice: 1, cashier: 1, waiter: 0,
      drinks: 2, luckycat: 1,
    }),
    owned: { veg: 1, clam: 1, beer: 1, cabbage: 1, shrimp: 1, veg_garlic: 1, squid: 1, squid_basil: 1, hakka: 1, s_clam: 1, st_clam_garlic: 1, f_shrimp_pepsalt: 1, f_oyster_pepsalt: 1, rice_garlic: 1, rice_shrimp: 1 },
    learned: { veg: 1, clam: 1, beer: 1, cabbage: 1, shrimp: 1, veg_garlic: 1, squid: 1, squid_basil: 1, hakka: 1, s_clam: 1, st_clam_garlic: 1, f_shrimp_pepsalt: 1, f_oyster_pepsalt: 1, rice_garlic: 1, rice_shrimp: 1 },
    iap: { starter: true, deluxe: true, pack_fry: false, pack_harbor: false, decor: ['neon'] },
    loc: 2, locs: [0, 1, 2], theme: 'neon',
    login: { last: t, streak: 7, lastAmt: 840, fresh: false },
    daily: { date: t, missions: [], prog: {}, claimed: {}, ads: { double: 0, coins: 3, discount: 3, patience: 1 } },
    ach: { first: true, rank5: true, loc2: true, streak7: true },
    dishStats: { veg: { n: 80, perfect: 40 }, squid_basil: { n: 22, perfect: 9 } },
    regulars: { ahsheng: { visits: 12, aff: 8 }, luo: { visits: 4, aff: 5, critOk: 3 } },
    stats: { served: 410, perfect: 140, earned: 62000, burnt: 18, beer: 90, wokhei: 55, maxCombo: 8, season: 120, clean: 80, fried: 40, group6: 2, days: 27, iapSpent: 330 },
  });
}

// Day-1 v5 player who never opened the game today (empty login) — v6 should offer 簽到, not auto-pay
function freshDay1() {
  return baseV534({ coins: 0, xp: 0, day: 1, login: { last: '', streak: 0, lastAmt: 0 } });
}

// Yesterday login: streak should continue on v6 check-in
function yesterdayStreak() {
  return baseV534({
    coins: 400, xp: 80, day: 4,
    owned: { veg: 1, clam: 1, beer: 1, cabbage: 1 },
    learned: { veg: 1, clam: 1, beer: 1, cabbage: 1 },
    login: { last: daysAgo(1, true), streak: 4, lastAmt: 180 },
    daily: { date: daysAgo(1, true), missions: [], prog: {}, claimed: {}, ads: { double: 0, coins: 0, discount: 0, patience: 0 } },
    stats: { served: 20, perfect: 6, earned: 900, burnt: 1, beer: 4, wokhei: 2, maxCombo: 3, season: 5, clean: 4, fried: 0, group6: 0, days: 3, iapSpent: 0 },
  });
}

module.exports = {
  V534_UP_ZERO, today, daysAgo, baseV534, midgame, midgameUnpadded, veteranCashier, freshDay1, yesterdayStreak,
};
