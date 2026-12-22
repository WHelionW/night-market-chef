/* 存檔格式：預設值、結構驗證、版本遷移與語意修復。純資料邏輯，可在 Node 直接測試（tests/save_core.js）。
 * 讀檔順序：parse（大小與結構，不合格視為損毀）→ merge 預設值 → migrate（依 sv 逐版升級）→ repair（修正彼此矛盾的欄位）。
 * 結構不合格才拒絕。語意矛盾只修正該欄位並留下紀錄，不因一個欄位丟掉整份進度。 */
(function (D) {
  'use strict';
  const SV = 2;                    // 目前的存檔格式版本。sv 1＝v6.3.6～v6.6，sv 2＝v7.0 起（加入權益帳本 ent 與偏好 prefs）
  const MAX_CHARS = 1 << 20;       // 存檔 JSON 上限，正常進度約數十 KB
  const MAX_TX = 500, MAX_COUNT = 1e7;
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const numOk = (n, min) => typeof n === 'number' && isFinite(n) && n >= min;
  const int = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  const known = (dict, k) => typeof k === 'string' && Object.hasOwn(dict, k);
  const defaults = () => ({
    v: 3, ops: D.ops.make(), ent: D.ent.make(), transactions: [], coins: 0, xp: 0, day: 1, stars: {},
    up: Object.fromEntries(Object.keys(D.UPGRADES).map(k => [k, 0])),
    owned: { veg: 1, clam: 1, beer: 1 },     // 已買的食譜
    learned: { veg: 1, clam: 1, beer: 1 },   // 已上過教學
    iap: { starter: false, deluxe: false, pack_fry: false, pack_harbor: false, decor: [] },
    loc: 0, locs: [0], theme: 'lantern', sound: true,
    prefs: { motion: 'auto', fx: 'full', haptics: true },
    hints: {}, login: { last: '', streak: 0, lastAmt: 0 },
    daily: { date: '', missions: [], prog: {}, claimed: {}, ads: { env: 0, reward: 0 } },
    evRoll: {}, shards: 0, mastX2: false, themeTrial: null, seenUnlock: {},
    ach: {}, dishStats: {}, regulars: {},
    stats: { served: 0, perfect: 0, earned: 0, burnt: 0, beer: 0, wokhei: 0, maxCombo: 0, season: 0, clean: 0, fried: 0, group6: 0, days: 0, iapSpent: 0 },
  });
  // 合併舊存檔：保留 src 的所有鍵（owned/learned/stars 這類字典也能完整還原），略過會污染原型的鍵
  function merge(def, src) {
    if (!isObj(src)) return def;
    for (const k of Object.keys(src)) {
      if (['__proto__', 'prototype', 'constructor'].includes(k)) continue;
      const d = def[k], v = src[k];
      if (isObj(d) && isObj(v)) def[k] = merge(d, v);
      else if (v !== undefined) def[k] = v;
    }
    return def;
  }
  // 結構檢查：型別或範圍錯到無法安全使用才回傳 false。舊存檔缺的欄位不算錯（合併時會補預設值）
  function valid(o) {
    if (!isObj(o) || !Number.isSafeInteger(o.day) || !Number.isSafeInteger(o.coins) || !isObj(o.up)) return false;
    if (o.sv !== undefined && (!Number.isInteger(o.sv) || o.sv < 0 || o.sv > SV)) return false;
    const locOK = n => Number.isInteger(n) && n >= 0 && n < D.LOCS.length;
    if (o.loc !== undefined && !locOK(o.loc)) return false;
    if (o.locs !== undefined && (!Array.isArray(o.locs) || !o.locs.length || !o.locs.every(locOK))) return false;
    for (const [id, lv] of Object.entries(o.up)) {
      if (Object.hasOwn(D.UPGRADES, id) && (!Number.isInteger(lv) || lv < 0 || lv > D.UPGRADES[id].max)) return false;
    }
    for (const k of ['hints', 'evRoll', 'ach', 'regulars', 'dishStats', 'seenUnlock', 'prefs']) if (o[k] !== undefined && !isObj(o[k])) return false;
    for (const k of ['regulars', 'dishStats']) if (Object.values(o[k] || {}).some(x => !isObj(x))) return false;
    if (o.ops !== undefined && !D.ops.valid(o.ops)) return false;
    if (o.transactions !== undefined && (!Array.isArray(o.transactions) || !o.transactions.every(v => typeof v === 'string'))) return false;
    if (o.difficulty !== undefined && !Object.hasOwn(D.MODES, o.difficulty)) return false;
    if (o.plan != null && (!isObj(o.plan) || !Array.isArray(o.plan.ids) || o.plan.ids.length > 3 ||
        new Set(o.plan.ids).size !== o.plan.ids.length || !o.plan.ids.every(k => known(D.DISH, k)))) return false;
    if (o.theme !== undefined && (typeof o.theme !== 'string' || !/^[a-z0-9_-]+$/i.test(o.theme))) return false;
    if (o.boost != null && (!isObj(o.boost) || !D.MARKETING.some(b => b.id === o.boost.id))) return false;
    for (const [key, fields] of [['dishStats', ['n', 'perfect']], ['regulars', ['aff', 'visits']]]) {
      if (Object.values(o[key] || {}).some(x => fields.some(f => x[f] !== undefined && !numOk(x[f], 0)))) return false;
    }
    if (o.daily) {
      const { missions } = o.daily;
      if (missions !== undefined && (!Array.isArray(missions) || missions.some(m => !isObj(m) ||
        !D.MISSIONS.some(x => x.key === m.key) || ![m.coins, m.xp, m.target].every(x => numOk(x, 0))))) return false;
      for (const k of ['prog', 'claimed', 'ads']) if (o.daily[k] !== undefined && !isObj(o.daily[k])) return false;
    }
    if (o.login && o.login.streak !== undefined && !numOk(o.login.streak, 0)) return false;
    // 文字存檔只接受遊戲資料，排除可能被插入介面的標記及特殊物件鍵。
    if (/[<>]|"(?:__proto__|constructor|prototype)":/.test(JSON.stringify(o))) return false;
    if (o.coins !== undefined && !numOk(o.coins, 0)) return false;
    if (o.xp !== undefined && !numOk(o.xp, 0)) return false;
    if (o.day !== undefined && !numOk(o.day, 1)) return false;
    for (const k of ['up', 'owned', 'learned', 'stars', 'iap', 'stats', 'daily', 'login']) if (o[k] !== undefined && !isObj(o[k])) return false;
    if (isObj(o.iap)) {
      if (o.iap.decor !== undefined && (!Array.isArray(o.iap.decor) || !o.iap.decor.every(t => typeof t === 'string'))) return false;
      // 付費權益欄位只能是布林（舊版偶有 0／1），其他型別一律視為損毀
      if (D.ent.PAID.some(id => ![undefined, null, true, false, 0, 1].includes(o.iap[id]))) return false;
    }
    return true;
  }
  // 字串 → 結構有效的存檔物件。過大、不是 JSON 或結構錯誤都回傳 null
  function parse(str) {
    if (typeof str !== 'string' || str.length > MAX_CHARS) return null;
    try { const o = JSON.parse(str); return valid(o) ? o : null; } catch { return null; }
  }
  const future = str => { try { return JSON.parse(str)?.sv > SV; } catch { return false; } };
  // MIGRATIONS[n] 把 sv=n 的存檔升到 n+1。只能新增，不可修改已發行的步驟。
  const MIGRATIONS = {
    // sv 0（v6.3.5 以前，沒有 sv 欄位）→ 1：欄位相同，只補版本號
    0() {},
    // sv 1 → 2：依 S.iap 建立權益帳本。既有付費旗標與外觀來源不明，標為 legacy 保留，不會被商店結果撤銷
    1(s, now) { s.ent = D.ent.make(); D.ent.settle(s, now); },
  };
  function migrate(o, now = 0) {
    let sv = numOk(o.sv, 0) ? Math.floor(o.sv) : 0;
    while (sv < SV) { MIGRATIONS[sv]?.(o, now); sv++; }
    o.sv = SV;
    return o;
  }
  // 語意修復。回傳修正過的欄位名稱（沒有修正＝空陣列）。必須可重複執行且結果相同。
  function repair(s, now = 0) {
    const notes = [], fix = (what, cond, apply) => { if (cond) { apply(); notes.push(what); } };
    // 店面：不重複、由小到大、一定有路邊攤；營業中的店必須是自己的
    const locs = [...new Set(s.locs)].sort((a, b) => a - b);
    if (!locs.includes(0)) locs.unshift(0);
    fix('locs', locs.length !== s.locs.length || locs.some((v, i) => v !== s.locs[i]), () => { s.locs = locs; });
    fix('loc', !s.locs.includes(s.loc), () => { s.loc = Math.max(...s.locs); });
    fix('xp', !Number.isSafeInteger(s.xp), () => { s.xp = Math.min(Number.MAX_SAFE_INTEGER, Math.floor(s.xp)); });
    fix('shards', !int(s.shards, 0, 1000), () => { s.shards = numOk(s.shards, 0) ? Math.min(1000, Math.floor(s.shards)) : 0; });
    for (const k of ['owned', 'learned']) {
      for (const [id, v] of Object.entries(s[k])) fix(k + '.' + id, v !== 1, () => { if (v) s[k][id] = 1; else delete s[k][id]; });
    }
    for (const [day, n] of Object.entries(s.stars)) fix('stars.' + day, !int(n, 0, 5), () => { if (numOk(n, 0)) s.stars[day] = Math.min(5, Math.floor(n)); else delete s.stars[day]; });
    for (const [k, n] of Object.entries(s.stats)) fix('stats.' + k, !numOk(n, 0), () => { s.stats[k] = 0; });
    // 熟練度：次數為整數、完美不多於總數；營業中做過的菜一定學過
    for (const [id, x] of Object.entries(s.dishStats)) {
      for (const f of ['n', 'perfect']) fix('dishStats.' + id + '.' + f, !int(x[f], 0, MAX_COUNT), () => { x[f] = numOk(x[f], 0) ? Math.min(MAX_COUNT, Math.floor(x[f])) : 0; });
      fix('dishStats.' + id + '.perfect', x.perfect > x.n, () => { x.perfect = x.n; });
      const d = D.DISH[id];
      fix('learned.' + id, !!d && !d.beer && !d.drink && !d.tap && x.n > 0 && !s.learned[id], () => { s.learned[id] = 1; });
    }
    for (const [id, x] of Object.entries(s.regulars)) {
      fix('regulars.' + id + '.aff', x.aff !== undefined && !int(x.aff, 0, 10), () => { x.aff = Math.max(0, Math.min(10, Math.floor(x.aff))); });
      fix('regulars.' + id + '.visits', x.visits !== undefined && !int(x.visits, 0, MAX_COUNT), () => { x.visits = Math.min(MAX_COUNT, Math.floor(x.visits)); });
    }
    // 每日任務：目標與獎勵必須出自任務表的同一階，進度不可為負。不合就整組作廢，回首頁時重新抽
    const dl = s.daily, tier = m => { const M = D.MISSIONS.find(x => x.key === m.key), i = M.targets.indexOf(m.target); return i >= 0 && M.coins[i] === m.coins && M.xp[i] === m.xp; };
    const ms = Array.isArray(dl.missions) ? dl.missions : [];
    fix('daily.missions', !Array.isArray(dl.missions) || ms.length > 3 || new Set(ms.map(m => m.key)).size !== ms.length || !ms.every(tier) || typeof dl.date !== 'string',
      () => { s.daily = { date: '', missions: [], prog: {}, claimed: {}, ads: isObj(dl.ads) ? dl.ads : {} }; });
    for (const k of ['prog', 'claimed', 'ads']) if (!isObj(s.daily[k])) s.daily[k] = {};
    for (const [k, n] of Object.entries(s.daily.prog)) fix('daily.prog.' + k, !numOk(n, 0), () => { delete s.daily.prog[k]; });
    for (const [k, v] of Object.entries(s.daily.claimed)) fix('daily.claimed.' + k, v !== true || !int(+k, 0, s.daily.missions.length - 1), () => { delete s.daily.claimed[k]; });
    for (const k of ['env', 'reward']) fix('daily.ads.' + k, !int(s.daily.ads[k], 0, MAX_COUNT), () => { s.daily.ads[k] = numOk(s.daily.ads[k], 0) ? Math.min(MAX_COUNT, Math.floor(s.daily.ads[k])) : 0; });
    fix('login', !isObj(s.login) || typeof s.login.last !== 'string' || !int(s.login.streak, 0, MAX_COUNT), () => {
      s.login = { last: typeof s.login?.last === 'string' ? s.login.last : '', streak: numOk(s.login?.streak, 0) ? Math.min(MAX_COUNT, Math.floor(s.login.streak)) : 0, lastAmt: numOk(s.login?.lastAmt, 0) ? s.login.lastAmt : 0 };
    });
    // 行銷活動的倍率一律取自定義表，不採用存檔內的數字
    if (s.boost) {
      const m = D.MARKETING.find(x => x.id === s.boost.id);
      fix('boost', s.boost.mul !== m.mul || s.boost.tip !== (m.tip || 0), () => { s.boost = { id: m.id, mul: m.mul, tip: m.tip || 0 }; });
    }
    fix('plan', s.plan != null && !Number.isSafeInteger(s.plan.day), () => { s.plan = null; });
    fix('autoDishes', s.autoDishes !== undefined && !(Array.isArray(s.autoDishes) && s.autoDishes.every(k => known(D.DISH, k))), () => { s.autoDishes = Array.isArray(s.autoDishes) ? s.autoDishes.filter(k => known(D.DISH, k)) : []; });
    fix('inProgress', s.inProgress != null && !Number.isSafeInteger(s.inProgress), () => { s.inProgress = null; });
    for (const [day, n] of Object.entries(s.evRoll)) fix('evRoll.' + day, !int(n, 0, MAX_COUNT), () => { delete s.evRoll[day]; });
    // 交易識別碼：非空字串、不重複、只留最近 500 筆
    const tx = [...new Set(s.transactions.filter(t => t.length > 0 && t.length <= 200))].slice(-MAX_TX);
    fix('transactions', tx.length !== s.transactions.length, () => { s.transactions = tx; });
    // 店務：沒聘的員工不可有專精或派駐；派駐需要連鎖分店、目的地必須是自己的店；已完成的故事不可仍在邀約
    const o = s.ops;
    for (const k of Object.keys(o.jobs)) fix('ops.jobs.' + k, !s.up[k], () => { delete o.jobs[k]; });
    for (const [k, to] of Object.entries(o.branches)) fix('ops.branches.' + k, !s.up[k] || !s.locs.includes(4) || !s.locs.includes(to), () => { delete o.branches[k]; });
    fix('ops.invite', o.invite !== null && o.stories[o.invite] === true, () => { o.invite = null; });
    fix('ops.unlocks', new Set(o.unlocks).size !== o.unlocks.length, () => { o.unlocks = [...new Set(o.unlocks)]; });
    // 偏好設定
    const P = s.prefs;
    fix('prefs', !['auto', 'reduce'].includes(P.motion) || !['full', 'low'].includes(P.fx) || typeof P.haptics !== 'boolean', () => {
      s.prefs = { motion: P.motion === 'reduce' ? 'reduce' : 'auto', fx: P.fx === 'low' ? 'low' : 'full', haptics: P.haptics !== false };
    });
    fix('sound', typeof s.sound !== 'boolean', () => { s.sound = s.sound !== false && s.sound !== 0; });
    // 付費權益與外觀：依帳本重算 S.iap，再確認套用中的主題確實持有（或今天正在試用）
    const before = JSON.stringify(s.iap);
    D.ent.settle(s, now);
    fix('iap', JSON.stringify(s.iap) !== before, () => {});
    const paidTheme = t => D.THEMES.some(x => x.id === t && !x.free);
    fix('themeTrial', s.themeTrial != null && !(isObj(s.themeTrial) && paidTheme(s.themeTrial.id) && Number.isSafeInteger(s.themeTrial.day)), () => { s.themeTrial = null; });
    const has = t => t === 'lantern' || s.iap.decor.includes(t) || (s.themeTrial && s.themeTrial.id === t && s.themeTrial.day === s.day);
    fix('theme', !D.THEMES.some(t => t.id === s.theme) || !has(s.theme), () => { s.theme = 'lantern'; });
    return notes;
  }
  // 讀檔完整流程：結構有效的物件 → 可直接使用的存檔。附回修復紀錄
  function open(obj, now = 0) {
    const s = migrate(merge(defaults(), obj), now);
    return { save: s, notes: repair(s, now) };
  }
  D.saves = { SV, MAX_CHARS, defaults, merge, valid, parse, future, migrate, repair, open, MIGRATIONS };
})(window.NM);
