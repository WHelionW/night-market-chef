/* 台式熱炒王 v3 — 存檔、進度、選單（首頁/升級商店/食譜/練習/場地/任務/結算） */
(function () {
  'use strict';
  // play.js 延後載入：先放一個空殼，避免首屏就出現 NMPlay is not defined
  if (!window.NMPlay) window.NMPlay = { ready: false, boot() {}, start() {}, stop() {}, pause() {}, resume() {}, sleep() {}, wake() {}, scene() { return null; }, ensure(k) { return Promise.resolve(); }, hasTex() { return false; } };
  const D = window.NM;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  // v5 全域錯誤防護：記錄（window.__nmErrors）、放掉卡住的拖曳、確保沒有看不見的遮罩擋住點擊
  const guard = (e, where) => {
    try { window.NMPlay && NMPlay.logError ? NMPlay.logError(e, where) : (window.__nmErrors = window.__nmErrors || []).push({ msg: String(e), n: 1 }); } catch (x) {}
    try { const s = window.NMPlay && NMPlay.scene(); if (s && s.cancelDrag) s.cancelDrag(true); } catch (x) {}
    try { const m = document.getElementById('modal'); if (m && !m.classList.contains('hidden') && !m.querySelector('.modal-box')) m.classList.add('hidden'); } catch (x) {}
  };
  window.addEventListener('error', (ev) => guard(ev.error || ev.message, 'window'));
  window.addEventListener('unhandledrejection', (ev) => guard(ev.reason, 'promise'));
  const KEY = 'nmchef_save_v3';
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const coin = '<img class="ic" src="assets/coin.webp" alt="">';
  const uico = (n, cls) => `<img class="uico ${cls || ''}" src="assets/${n}.webp" alt="">`;

  // ---------- 存檔 ----------
  let S;
  const defSave = () => ({
    v: 3, coins: 0, xp: 0, day: 1, stars: {},
    up: Object.fromEntries(Object.keys(D.UPGRADES).map((k) => [k, 0])),
    owned: { veg: 1, clam: 1, beer: 1 },     // 已買的食譜
    learned: { veg: 1, clam: 1, beer: 1 },   // 已上過教學
    iap: { starter: false, deluxe: false, pack_fry: false, pack_harbor: false, decor: [] },
    loc: 0, locs: [0], theme: 'lantern', sound: true,
    hints: {}, login: { last: '', streak: 0, lastAmt: 0 },
    daily: { date: '', missions: [], prog: {}, claimed: {}, ads: { double: 0, coins: 0, discount: 0, patience: 0 } },
    ach: {}, dishStats: {}, regulars: {},
    stats: { served: 0, perfect: 0, earned: 0, burnt: 0, beer: 0, wokhei: 0, maxCombo: 0, season: 0, clean: 0, fried: 0, group6: 0, days: 0, iapSpent: 0 },
  });
  // 合併舊存檔：保留 src 的所有鍵（owned/learned/stars 這類字典也能完整還原）
  function merge(def, src) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return def;
    for (const k in src) {
      const d = def[k], v = src[k];
      if (d && typeof d === 'object' && !Array.isArray(d) && v && typeof v === 'object' && !Array.isArray(v)) def[k] = merge(d, v);
      else if (v !== undefined) def[k] = v;
    }
    return def;
  }
  function load() { try { S = merge(defSave(), JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { S = defSave(); }
    // 舊的「啤酒冰箱／自動開瓶器／飲料菜單」併入新的冰箱分階
    if (S.up) {
      if (S.up.beertower && (S.up.fridge || 0) < 3) S.up.fridge = 3;
      // v5：收銀員併入外場幫手；舊的外場工讀生（會送菜）＝新外場 1 級
      if (S.up.cashier > 0 && !S._cashMig) { S._cashMig = 1; S.up.waiter = Math.max(S.up.waiter || 0, 1); }
      if (S.up.fridge === 1 && !S.up.beertower && !S._fridgeMigrated) { /* 舊冰箱只有 1 級＝現在的單門 */ S._fridgeMigrated = 1; }
    }
  }
  function fridgeCfg() {
    const F = D.fridgeOf(S.up);
    // 若玩家以前買過飲料菜單，已解鎖的飲料保留
    const fromMenu = D.DRINKS.filter((d) => d.lv <= (S.up.drinks || 0)).map((d) => d.id);
    const fromFridge = D.DRINKS.filter((d) => d.lv <= F.drinks).map((d) => d.id);
    const drinks = Array.from(new Set(fromMenu.concat(fromFridge)));
    return { F, drinks, beerSlots: F.slots, beertower: F.autoOpen || S.up.beertower > 0, cold: F.cold, autoBeer: F.autoServe, drinkStock: F.stock, restock: F.restock, fridgeName: F.name };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayKey = () => dkey(new Date());
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dkey(d); };
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const rankIdx = (xp = S.xp) => { let r = 0; D.RANKS.forEach((x, i) => { if (xp >= x.xp) r = i; }); return r; };
  const hasStation = (st) => !st || st === 'wok' || S.up[st] > 0;
  const nWoks = () => Math.min(4, 1 + S.up.woks + (S.iap.starter ? 1 : 0) + (S.iap.deluxe ? 1 : 0));
  const hasTheme = (id) => id === 'lantern' || S.iap.decor.includes(id);
  const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
  const adsLeft = (k) => Math.max(0, D.ADS[k] - (S.daily.ads[k] || 0));
  const premium = () => S.iap.deluxe;
  // 料理狀態：menu（可上菜）/ lesson（買了還沒教）/ buy（可以買）/ rank（階級不夠）/ station（缺設備）
  function dishState(d) {
    if (S.owned[d.id]) return !hasStation(d.station) ? 'station' : S.learned[d.id] ? 'menu' : 'lesson';
    if (d.station && d.station !== 'wok' && !S.up[d.station]) return 'station';
    if (d.premium && S.iap.pack_harbor) return 'buy';
    if (d.rank > rankIdx()) return 'rank';
    if (D.DISH_LOC[d.id] && Math.max(...S.locs) < D.DISH_LOC[d.id]) return 'loc';
    return 'buy';
  }
  // 評論家門檻：下一個要買的店面需要的評論家好評次數（0 = 不用）
  const criticOk = () => (S.regulars.luo || {}).critOk || 0;
  const criticNeed = () => { const nx = D.LOCS.findIndex((l, i) => !S.locs.includes(i)); return nx < 0 ? 0 : Math.max(0, (D.CRITIC_GATE[nx] || 0) - criticOk()); };
  const menuDishes = () => D.DISHES.filter((d) => dishState(d) === 'menu').map((d) => d.id);
  const pendingLessons = () => D.DISHES.filter((d) => dishState(d) === 'lesson').map((d) => d.id);

  function ensureDaily() {
    const t = todayKey();
    if (S.daily.date !== t) {
      const r = rng(parseInt(t.replace(/-/g, ''), 10));
      const pool = D.MISSIONS.slice(), picks = [];
      while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      const tier = Math.min(2, Math.floor(rankIdx() / 2));
      S.daily = { date: t, prog: {}, claimed: {}, ads: { double: 0, coins: 0, discount: 0, patience: 0 }, missions: picks.map((m) => ({ key: m.key, target: m.targets[tier], coins: m.coins[tier], xp: m.xp[tier] })) };
    }
    // 每日登入獎勵：自動領取，顯示在首頁資訊卡（不會蓋住標題）
    if (S.login.last !== t) {
      S.login.streak = S.login.last === yesterdayKey() ? S.login.streak + 1 : 1;
      S.login.last = t;
      const amt = D.LOGIN_REWARDS[(S.login.streak - 1) % 7] * (premium() ? 2 : 1);
      S.coins += amt; S.login.lastAmt = amt; S.login.fresh = true;
    }
    save();
  }
  const prog = (k, n) => { S.daily.prog[k] = (S.daily.prog[k] || 0) + n; };
  const progMax = (k, n) => { S.daily.prog[k] = Math.max(S.daily.prog[k] || 0, n); };
  function checkAch() {
    const r = rankIdx();
    D.ACH.forEach((a) => { if (!S.ach[a.id] && a.test(S, r)) { S.ach[a.id] = true; S.coins += a.coins; toast(`成就解鎖：${a.name}　+$${fmt(a.coins)}`, 2400); } });
    save();
  }
  const claimable = () => (S.daily.missions || []).some((m, i) => (S.daily.prog[m.key] || 0) >= m.target && !S.daily.claimed[i]);

  // ---------- UI 工具 ----------
  function show(name) { if (window.NMPlay) { if (name === 'play') NMPlay.wake(); else NMPlay.sleep(); } $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'scr-' + name)); document.body.classList.toggle('playing', name === 'play'); document.body.classList.toggle('on-result', name === 'result'); }
  let toastT;
  function toast(msg, ms = 1700) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
  function modal(o) {
    const m = $('#modal'); m.classList.remove('hidden');
    m.innerHTML = `<div class="modal-box"><h3>${o.title || ''}</h3><div class="mbody">${o.body || ''}</div><div class="modal-btns"></div></div>`;
    const box = $('.modal-btns', m);
    (o.buttons || [{ text: '好' }]).forEach((b) => {
      const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.innerHTML = b.text;
      if (b.id) el.id = b.id;
      el.onclick = () => { Sfx.click(); if (!b.keep) closeModal(); b.fn && b.fn(); };
      box.appendChild(el);
    });
  }
  function closeModal() { const m = $('#modal'); m.classList.add('hidden'); m.innerHTML = ''; }
  const header = (title) => `<div class="topbar"><button class="btn ghost small" data-act="home">返回</button><h2>${title}</h2><div class="coins">${coin}${fmt(S.coins)}</div></div>`;
  function applyTheme() { document.body.dataset.theme = S.theme; Sfx.setOn(S.sound); }
  const imgOnErr = 'this.onerror=null;this.src="assets/plate.webp"';
  const dishIcon = (d, cls = '') => `<div class="dimg ${cls}"><img src="assets/${D.dishImg(d)}.webp" alt="${d.name || ''}" onerror="${imgOnErr}">${d.season ? `<img class="s" src="assets/${d.season}.webp" alt="" onerror="${imgOnErr}">` : ''}${{ fryer: '炸', steamer: '蒸', stew: '燉' }[d.station] ? `<i class="fry">${{ fryer: '炸', steamer: '蒸', stew: '燉' }[d.station]}</i>` : ''}</div>`;

  // ---------- 首頁 ----------
  function renderHome() {
    ensureDaily(); applyTheme();
    const ri = rankIdx(), rk = D.RANKS[ri], nx = D.RANKS[ri + 1];
    const pct = nx ? ((S.xp - rk.xp) / (nx.xp - rk.xp)) * 100 : 100;
    const loc = D.LOCS[S.loc];
    const fresh = S.login.fresh;
    $('#home-info').innerHTML = `<div class="rank"><b>${rk.name}</b><div class="bar"><i style="width:${pct}%"></i></div><small>${nx ? `再 ${nx.xp - S.xp} XP 升「${nx.name}」` : '最高階級！'}</small></div>
      <div class="meta"><span>第 <b>${S.day}</b> 天 · ${loc.name}</span><span>${coin}${fmt(S.coins)}</span></div>
      <div class="today-menu">今日菜單：${D.pickMenu(menuDishes(), S.day).map((k) => D.DISH[k].name).join('、')}</div>
      ${fresh ? `<div class="login-chip" id="login-chip">每日登入第 ${S.login.streak} 天　${coin}+${fmt(S.login.lastAmt)}</div>` : ''}`;
    if (fresh) { S.login.fresh = false; save(); setTimeout(() => { const c = $('#login-chip'); if (c) c.classList.add('fade'); }, 4200); }
    $('#badge-m').classList.toggle('hidden', !claimable());
    const nNew = pendingLessons().length;
    $('#badge-r').classList.toggle('hidden', !nNew);
    show('title');
  }

  // ---------- 遊戲設定（給 Phaser 場景） ----------
  function baseCfg() {
    const loc = D.LOCS[S.loc], th = D.THEMES.find((t) => t.id === S.theme);
    return {
      loc, tableLv: S.up.tables,
      stability: S.up.stability, fryTemp: S.up.fryTemp, cookMul: 1 + 0.08 * S.up.stove,
      fan: S.up.fan, tea: S.up.tea, tv: S.up.tv > 0,
      patMul: 1 + D.CHAIR_FX.pat * (S.up.chairs || 0) + 0.12 * S.up.tea + (S.up.menuboard ? 0.08 : 0), patDrain: (1 - 0.1 * S.up.fan - 0.06 * S.up.fan2) * (S.up.tv ? 0.85 : 1) * (S.up.rice ? 0.9 : 1),
      rag: S.up.rag > 0 || S.iap.starter, helper: S.up.helper > 0,
      plates: 2 + S.up.plates + S.up.porcelain, porcelain: S.up.porcelain,
      dishwasher: S.up.dishwasher, rice: S.up.rice > 0, menuboard: S.up.menuboard > 0, cardpay: S.up.cardpay, takeout: S.up.takeout > 0,
      ...((() => { const f = fridgeCfg(); return { beerSlots: f.beerSlots, beertower: f.beertower, drinks: f.drinks, cold: f.cold, autoBeer: f.autoBeer, drinkStock: f.drinkStock, restock: f.restock, fridgeName: f.fridgeName }; })()), luckycat: S.up.luckycat, lantern: S.up.lantern, cashier: S.up.cashier, waiter: S.up.waiter > 0,
      cook2: S.up.cook2, automachine: S.up.automachine, autoDishes: (S.autoDishes || []).slice(0, S.up.automachine),
      helper: S.up.helper, waiter: S.up.waiter, nTables: Math.min(3 + (S.up.tableN || 0), D.TABLE_N_CAP[S.loc || 0] || 3), chairs: S.up.chairs || 0, helperTip: D.helperTip(S.up),
      tipMul: 1 + D.helperTip(S.up) + D.CHAIR_FX.tip * (S.up.chairs || 0) + 0.03 * S.up.porcelain + 0.03 * S.up.cardpay + 0.02 * S.up.luckycat + 0.02 * S.up.lantern,
      bg: loc.bg,
      decor: S.theme, decorTint: th && th.tint,
    };
  }
  function dayConfig() {
    const loc = D.LOCS[S.loc], day = S.day;
    return Object.assign(baseCfg(), {
      mode: 'day', day, dayLen: D.DAY_LEN,
      nWoks: nWoks(), fryer: S.up.fryer > 0, nFry: S.up.fryer, nSteam: S.up.steamer, nStew: S.up.stew,
      winMul: D.curve.winMul(day),
      priceMul: loc.price * (1 + 0.05 * S.up.sign) * (premium() ? 1.1 : 1),
      menu: D.pickMenu(menuDishes(), day).concat(fridgeCfg().drinks), hints: S.hints,
      rateMul: (loc.rate || 1) * (S.boost ? S.boost.mul : 1) * (S.up.takeout ? 1 : 1), boostTip: S.boost ? S.boost.tip : 0, boost: S.boost && S.boost.id,
      regulars: D.REGULARS.filter((g) => day >= g.from || (g.critic && criticNeed() > 0 && rankIdx() >= 2)).map((g) => Object.assign({}, g, { aff: (S.regulars[g.id] || {}).aff || 0, visits: (S.regulars[g.id] || {}).visits || 0, boost: !!(g.critic && criticNeed() > 0) })), locIdx: S.loc || 0,
      adPatienceLeft: adsLeft('patience'),
    });
  }
  function soloConfig(mode, dish) {
    const d = D.DISH[dish];
    return Object.assign(baseCfg(), {
      mode, day: Math.max(1, S.day), dish, menu: [dish],
      nWoks: d.station === 'wok' ? 1 : 0, fryer: d.station === 'fryer', nFry: d.station === 'fryer' ? 1 : 0, nSteam: d.station === 'steamer' ? 1 : 0, nStew: d.station === 'stew' ? 1 : 0,
      winMul: mode === 'lesson' ? 1.2 : 1, priceMul: 1, helper: false, hints: S.hints,
    });
  }

  // ---------- 開店（先上新菜教學） ----------
  let curCfg = null, pendingStart = false;
  function startDay(skipLessons) {
    if (!window.NMPlay || !NMPlay.ready) { toast('素材載入中…'); pendingStart = true; return; }
    Sfx.unlock(); closeModal(); ensureDaily();
    const pend = pendingLessons();
    if (pend.length && !skipLessons) {
      const d = D.DISH[pend[0]];
      return modal({ title: '新菜教學', body: `${dishIcon(d, 'big')}<p>你學了新菜<b>「${d.name}」</b>！<br>開店前先跟阿公練一次，學會了才會出現在菜單上。</p>`, buttons: [
        { text: '開始教學', cls: 'gold', id: 'btn-lesson', fn: () => startLesson(d.id, () => startDay()) },
        { text: '先不學，直接開店', cls: 'ghost', fn: () => startDay(true) },
      ] });
    }
    curCfg = dayConfig();
    show('play');
    NMPlay.start(curCfg, {
      onEnd: endDay, onPause: pauseMenu,
      onMute: (on) => { S.sound = on; save(); },
      onHint: () => save(), onAdPatience: adPatience,
    });
  }
  function startLesson(id, then) {
    if (!window.NMPlay || !NMPlay.ready) { toast('素材載入中…'); return; }
    closeModal(); show('play');
    const d = D.DISH[id];
    NMPlay.start(soloConfig('lesson', id), {
      onLessonDone: () => {
        S.learned[id] = 1; save(); checkAch(); Sfx.win();
        NMPlay.stop();
        modal({ title: '學會了！', body: `${dishIcon(d, 'big')}<p><b>${d.name}</b> 加入菜單，客人開始會點了。<br><span class="dim">隨時可以到「練習廚房」再練。</span></p>`, buttons: [{ text: '好！', cls: 'gold', fn: () => (then ? then() : renderHome()) }] });
      },
      onExit: () => { NMPlay.stop(); renderHome(); },
      onMute: (on) => { S.sound = on; save(); },
    });
  }
  function practiceMenu(fromGame) {
    const list = D.DISHES.filter((d) => !d.beer && S.learned[d.id] && hasStation(d.station));
    if (fromGame) NMPlay.pause();
    const items = list.map((d) => `<button class="d" data-practice="${d.id}">${dishIcon(d)}<b>${d.name}</b><span>${D.STATIONS[d.station].name}</span></button>`).join('');
    modal({ title: '練習廚房', body: `<p class="dim">沒有時間壓力、不扣錢，選一道菜練到完美為止。</p><div class="dish-grid">${items}</div>`,
      buttons: [{ text: fromGame ? '回到練習' : '關閉', cls: 'ghost', fn: () => fromGame && NMPlay.resume() }] });
  }
  function startPractice(id) {
    closeModal(); show('play');
    NMPlay.start(soloConfig('practice', id), {
      onExit: () => { NMPlay.stop(); renderHome(); },
      onPracticeMenu: () => practiceMenu(true),
      onMute: (on) => { S.sound = on; save(); },
    });
  }
  function pauseMenu() {
    NMPlay.pause();
    modal({ title: '暫停', body: '<p>休息一下～</p>', buttons: [
      { text: '繼續營業', cls: 'gold', fn: () => NMPlay.resume() },
      { text: S.sound ? '關閉音效' : '開啟音效', cls: 'ghost', fn: () => { S.sound = !S.sound; Sfx.setOn(S.sound); save(); NMPlay.resume(); } },
      { text: '放棄今天（收入不計）', cls: 'ghost', fn: () => { NMPlay.stop(); renderHome(); } },
    ] });
  }
  async function adPatience() {
    if (!adsLeft('patience')) return;
    NMPlay.pause();
    const ok = premium() ? true : await Monet.showRewarded('patience_refill');
    NMPlay.resume();
    const sc = NMPlay.scene();
    if (ok && sc) { S.daily.ads.patience++; save(); sc.cfg.adPatienceLeft = adsLeft('patience'); sc.refillPatience(); sc.adBtn.setVisible(false); }
  }

  // ---------- 結算 ----------
  let lastRes = null;
  function endDay(r) {
    // 沒有過關／失敗：每天一定結束、一定前進；評價決定小費與獎勵
    const cfg = curCfg, earned = Math.max(0, r.earned), rt = r.rating, G = rt.grade;
    const ri0 = rankIdx();
    const tipRate = G.tip + ((cfg.tipMul || 1) - 1) + (cfg.boostTip || 0);
    const tip = Math.round((earned * tipRate) / 10) * 10;
    const waste = r.waste || rt.waste || 0, wasteN = r.wasteN || rt.wasteN || 0, wasteScore = r.wasteScore || rt.wasteScore || 0;
    const takeout = cfg.takeout ? Math.round((earned * 0.08) / 10) * 10 : 0;
    S.coins += takeout; S.boost = null; // 行銷活動只有一天
    const xpGain = r.xp + G.xp;
    S.coins += earned + tip; S.xp += xpGain;
    const st = S.stats;
    ['served', 'perfect', 'burnt', 'beer', 'wokhei', 'season', 'clean', 'fried', 'group6', 'inOrder', 'pets'].forEach((k) => (st[k] = (st[k] || 0) + (r[k] || 0)));
    st.earned += earned; st.maxCombo = Math.max(st.maxCombo, r.maxCombo); st.days++;
    if (G.g === 'S') st.gradeS = (st.gradeS || 0) + 1;
    if (!r.lost) st.calmDays = (st.calmDays || 0) + 1;
    prog('serve', r.served); prog('perfect', r.perfect); progMax('earn', earned); prog('wokhei', r.wokhei); prog('beer', r.beer); prog('clean', r.clean); prog('order', r.inOrder || 0);
    if (G.g === 'S' || G.g === 'A') prog('grade', 1);
    S.stars[cfg.day] = Math.max(S.stars[cfg.day] || 0, G.stars);
    // 熟練度（食譜書星星）與常客簿
    Object.entries(r.dishStats || {}).forEach(([k, v]) => { const o = (S.dishStats[k] = S.dishStats[k] || { n: 0, perfect: 0 }); o.n += v.n; o.perfect += v.perfect; });
    const regNews = [];
    (r.regVisits || []).forEach((v) => {
      const o = (S.regulars[v.id] = S.regulars[v.id] || { visits: 0, aff: 0 }), g = D.REGULARS.find((x) => x.id === v.id); if (!g) return;
      const a0 = o.aff || 0; o.visits++;
      if (v.good) o.aff = Math.min(10, a0 + 1 + (v.chOk ? D.REG_CHALLENGE.reward.aff : 0));
      if (v.ch) { o.chTry = (o.chTry || 0) + 1; if (v.chOk) o.chOk = (o.chOk || 0) + 1; }
      if (v.friends) o.friends = (o.friends || 0) + 1;
      if (v.critic && v.good) o.critOk = (o.critOk || 0) + 1;
      D.REG_CHAPTER_AT.forEach((at, ci) => { if (g.story && a0 < at && o.aff >= at) regNews.push(`解鎖「${g.name}」故事第 ${ci + 1} 章`); });
      if (v.friends && o.friends === 3) { S.coins += 2000; regNews.push(`${g.name}已經帶朋友來 3 次了！獎勵 $2,000`); }
    });
    if (cfg.day === S.day) S.day++;
    const ri1 = rankIdx();
    const newDishes = D.DISHES.filter((d) => d.rank > ri0 && d.rank <= ri1 && !d.premium).map((d) => d.name);
    const newUps = Object.values(D.UPGRADES).filter((u) => [0, 1, 2, 3, 4].some((lv) => lv < u.max && u.rank(lv) > ri0 && u.rank(lv) <= ri1)).map((u) => u.name);
    const newLocs = D.LOCS.filter((l) => l.rank > ri0 && l.rank <= ri1).map((l) => l.name);
    save(); checkAch();
    G.stars >= 2 ? Sfx.win() : Sfx.coin();
    const regLine = (r.regVisits || []).length ? `<div class="rsec"><div class="rsec-h">常客來訪</div>${r.regVisits.map((v) => { const g = D.REGULARS.find((x) => x.id === v.id); if (!g) return ''; const o = S.regulars[g.id] || {};
      return `<div class="regv"><img src="assets/c_${g.char}_walk.webp" alt=""><div><b>${g.name}</b>${v.friends ? '<em>帶朋友來</em>' : ''}<small>來過 ${o.visits || 1} 次 · 好感 ${Array.from({ length: 10 }, (_, i) => uico(i < (o.aff || 0) ? 'ui_heart' : 'ui_heart_off', 'heart')).join('')}</small>${v.ch ? `<small class="${v.chOk ? 'ok' : 'ng'}">挑戰「${D.REG_CHALLENGE[v.ch].name}」${v.chOk ? '成功！' : '失敗'}</small>` : ''}${v.critic ? `<small class="${v.good ? 'ok' : 'ng'}">${v.good ? '評論家給了好評 ' : '評論家搖搖頭…（要沒送錯、一半以上完美火候）'}</small>` : ''}</div></div>`; }).join('')}${regNews.map((t) => `<div class="unlock small">${t}</div>`).join('')}</div>` : '';
    renderResult({ cfg, earned, tip, takeout, r, rt, xpGain, rankUp: ri1 > ri0 ? D.RANKS[ri1] : null, newDishes, newUps, newLocs, doubled: false, regLine });
  }
  const adBonus = (e) => Math.round((e * D.ADS.double) / 10) * 10;
  // 舊存檔的結果沒有 tips 時，現場算一次
  const resultTips = (rt) => (rt.tips && rt.tips.length ? rt.tips : ['做得很好！明天試試更多菜色、更多鍋']).slice(0, 3);
  // 每道菜的失誤明細（燒焦／火候不完美／送錯桌／倒掉）
  const mistTable = (m) => {
    const rows = Object.keys(m || {}).filter((k) => D.DISH[k]).map((k) => ({ k, o: m[k], n: (m[k].burnt || 0) + (m[k].wrong || 0) + (m[k].meh || 0) + (m[k].waste || 0) })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 8);
    if (!rows.length) return '<div class="rsec"><div class="rsec-h">失誤明細</div><div class="dim">今天零失誤，太強了！</div></div>';
    const cell = (v) => `<td class="${v ? 'bad' : ''}">${v || '–'}</td>`;
    return `<div class="rsec"><div class="rsec-h">失誤明細</div><table class="mist"><tr><th>菜色</th><th>燒焦</th><th>不完美</th><th>送錯</th><th>倒掉</th></tr>${rows.map((x) => `<tr><td class="dn">${uico(D.dishImg(D.DISH[x.k]), 'dish')} ${D.DISH[x.k].name}</td>${cell(x.o.burnt)}${cell(x.o.meh)}${cell(x.o.wrong)}${cell(x.o.waste)}</tr>`).join('')}</table></div>`;
  };
  function renderResult(x) {
    lastRes = x;
    const r = x.r, rt = x.rt, G = rt.grade, P = rt.part;
    const canDouble = !x.doubled && x.earned > 0 && adsLeft('double') > 0;
    const bar = (name, v, note) => `<div class="rrow"><span>${name}</span><div class="bar"><i style="width:${Math.round(v * 100)}%"></i></div><small>${note}</small></div>`;
    $('#scr-result').innerHTML = `<div class="panel result"><div class="rbody">
      <div class="sign brush">${x.cfg.day === 1 ? '開張大吉！' : '今天打烊囉'}</div>
      <div class="couplet">${x.cfg.day === 1 ? '歡迎光臨・生意興隆' : '銘謝惠顧・明天請早'}</div><div class="dim">第 ${x.cfg.day} 天 · ${x.cfg.loc.name}</div>
      <div class="grade g${G.g}">${G.g}</div><div class="score-line">評分 ${rt.score}</div><div class="grade-txt">${G.text}</div>
      <div class="stars">${[0, 1, 2].map((i) => uico(i < G.stars ? 'ui_star' : 'ui_star_off', 'star')).join('')}</div>
      <div class="big-money">${coin}$${fmt(x.earned)} <small>營業額</small></div>
      <div class="dim">評價＋加成小費：<b>+$${fmt(x.tip)}</b>${x.takeout ? ` · 外帶 +$${fmt(x.takeout)}` : ''} · XP +${x.xpGain}</div>
      ${(rt.wasteN || r.wasteN) ? `<div class="waste-line">食材損耗 ${rt.wasteN || r.wasteN} 次 −$${fmt(rt.waste || r.waste || 0)}（評分 −${rt.wasteScore || r.wasteScore || 0}）</div>` : ''}
      ${rt.wrongN ? `<div class="waste-line">送錯菜 ${rt.wrongN} 次（評分 −${rt.wrongScore}）</div>` : ''}
      <div class="tips">${resultTips(rt).map((t) => `<div class="tip">${uico('spatula')} ${t}</div>`).join('')}</div>
      <div class="rsec"><div class="rsec-h">今日小費</div><div class="tipsum">${coin}<b>$${fmt((x.tip || 0) + (r.tipIn || 0))}</b><small>評價小費 $${fmt(x.tip || 0)}${r.tipIn ? ` ＋ 鑊氣／好菜小費 $${fmt(r.tipIn)}` : ''}</small></div></div>
      ${(rt.comments || []).length ? `<div class="rsec"><div class="rsec-h">客人留言</div>${rt.comments.map((c) => `<div class="cmt ${c.good ? 'good' : 'bad'}"><img class="cface" src="assets/${c.good ? 'c_uncle_h' : 'c_lady_w'}.webp" alt="">「${c.t}」</div>`).join('')}</div>` : ''}
      ${mistTable(r.mist)}
      <div class="rating">
        ${bar('出菜', P.service, `${r.served}/${r.ordered} 道`)}
        ${bar('等待', P.wait, `平均 ${rt.avgWait} 秒`)}
        ${bar('客人心情', P.calm, r.lost ? `氣走 ${r.lost} 組` : '沒人生氣')}
        ${bar('整潔', P.clean, rt.avgDirty ? `收桌平均 ${rt.avgDirty} 秒` : '很乾淨')}
        ${bar('鑊氣', P.wokhei, `${r.wokhei} 次`)}
        ${bar('火候', P.noburn, r.burnt ? `燒焦 ${r.burnt}` : '沒燒焦')}
      </div>
      <div class="dim">照順序出菜 ${r.inOrder || 0} 道 · 完美 ${r.perfect} · 最高連擊 x${r.maxCombo}</div>
      ${x.regLine || ''}
      ${x.rankUp ? `<div class="unlock">升級成「${x.rankUp.name}」！${x.newDishes.length ? `<br>可以買新食譜：${x.newDishes.join('、')}` : ''}${x.newUps.length ? `<br>新升級：${x.newUps.join('、')}` : ''}${x.newLocs.length ? `<br>可以搬到：${x.newLocs.join('、')}` : ''}</div>` : ''}
      </div><div class="rfoot rfoot2">
        <button class="sbtn primary" data-act="next">${uico('wok')}開下一天</button>
        ${canDouble ? `<button class="sbtn ad" data-act="double">${uico('tv')}${premium() ? '尊榮加碼' : '看廣告'} 營業額 +50%<b>+$${fmt(adBonus(x.earned))}</b></button>` : ''}
        <div class="srow"><button class="sbtn" data-act="share">${uico('ui_share')}分享成就卡</button><button class="sbtn" data-act="shop">${uico('stove')}升級</button><button class="sbtn" data-act="home">${uico('chef')}回首頁</button></div>
      </div></div>`;
    show('result');
  }


  // ---------- 分享成就卡（1080x1350，IG／LINE 用） ----------
  const QUOTES = {
    S: ['今天的鑊氣，整條街都聞得到！', '神之火候，客人吃到流淚', '熱炒之神降臨本攤'],
    A: ['客人一桌接一桌，啤酒一瓶接一瓶', '火候漂亮，明天繼續拚！', '老闆，再來一盤！'],
    B: ['穩穩做，生意會越來越好', '今天也有好好照顧客人', '鍋子熱了，手感來了'],
    C: ['明天再努力，夢想不打烊', '慢慢來，比較快', '失敗是成功的鍋底'],
    D: ['今天比較忙…明天一定更好！', '先把火關小，喘口氣', '每個大廚都從燒焦開始'],
  };
  // v5：圖片快取＋先解碼（不在主執行緒上卡住）；分享卡改用 toBlob＋objectURL（不再同步產生 dataURL）
  const imgCache = new Map();
  const loadImg = (src) => {
    if (imgCache.has(src)) return imgCache.get(src);
    const pr = new Promise((res) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(i)); i.onerror = () => res(null); i.src = src; });
    imgCache.set(src, pr); return pr;
  };
  const yieldUI = () => new Promise((r) => setTimeout(r, 0));
  let lastCardUrl = null;
  async function makeShareCard(x) {
    const r = x.r, G = x.rt.grade, Wc = 1080, Hc = 1350;
    const cv = document.createElement('canvas'); cv.width = Wc; cv.height = Hc; const c = cv.getContext('2d');
    try { await document.fonts.load('80px NMBrush'); } catch (e) {}
    const BR = '"NMBrush", "PingFang TC", "Noto Sans TC", serif', SA = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    const pal = { S: ['#7a1020', '#f5c242'], A: ['#7c2d12', '#fb923c'], B: ['#1e3a5f', '#60a5fa'], C: ['#3f3f46', '#a1a1aa'], D: ['#292524', '#78716c'] }[G.g] || ['#3a1606', '#ffd166'];
    // 背景：店面圖（依店面等級）＋依評價換色
    const bg = await loadImg(`assets/${x.cfg.loc.bg || 'bg_stall'}.webp`);
    if (bg) { const s = Hc * 0.62 / bg.height; c.drawImage(bg, (Wc - bg.width * s) / 2, 0, bg.width * s, bg.height * s); }
    let gr = c.createLinearGradient(0, 0, 0, Hc); gr.addColorStop(0, 'rgba(0,0,0,0.15)'); gr.addColorStop(0.42, pal[0] + 'ee'); gr.addColorStop(1, pal[0]); c.fillStyle = gr; c.fillRect(0, 0, Wc, Hc);
    // 光芒（S／A）
    if (G.g === 'S' || G.g === 'A') { c.save(); c.translate(Wc / 2, 430); for (let i = 0; i < 24; i++) { c.rotate(Math.PI / 12); c.fillStyle = 'rgba(255,220,120,0.07)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-40, -900); c.lineTo(40, -900); c.fill(); } c.restore(); }
    // 外框
    c.strokeStyle = pal[1]; c.lineWidth = 14; c.strokeRect(28, 28, Wc - 56, Hc - 56); c.lineWidth = 3; c.strokeRect(50, 50, Wc - 100, Hc - 100);
    const txt = (t, x0, y0, size, color, font, align = 'center', stroke) => { c.font = `${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; if (stroke) { c.lineWidth = size / 7; c.strokeStyle = stroke; c.strokeText(t, x0, y0); } c.fillStyle = color; c.fillText(t, x0, y0); };
    txt('台式熱炒王', Wc / 2, 120, 96, '#fff3d6', BR, 'center', '#3a1606');
    txt(`${x.cfg.loc.name} · 第 ${x.cfg.day} 天`, Wc / 2, 210, 46, '#ffe8b0', SA, 'center', '#3a1606');
    // 大印章
    c.save(); c.translate(Wc / 2, 430); c.rotate(-0.12);
    c.fillStyle = 'rgba(193,18,31,0.92)'; c.beginPath(); c.arc(0, 0, 150, 0, Math.PI * 2); c.fill(); c.lineWidth = 12; c.strokeStyle = '#fff3d6'; c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 128, 0, Math.PI * 2); c.stroke();
    txt(G.g, 0, 10, 220, '#fff3d6', BR); c.restore();
    const starOn = await loadImg('assets/ui_star.webp'), starOff = await loadImg('assets/ui_star_off.webp');
    if (starOn) { const sw = 88; for (let i = 0; i < 3; i++) { const im = i < G.stars ? starOn : starOff; if (im) c.drawImage(im, Wc / 2 - 1.5 * (sw + 8) + i * (sw + 8), 625 - sw / 2, sw, sw); } } 
    txt(`評分 ${x.rt.score}`, Wc / 2, 690, 64, '#fff3d6', BR, 'center', '#3a1606');
    txt(G.text, Wc / 2, 745, 40, '#ffffff', BR, 'center', '#3a1606');
    const tip0 = resultTips(x.rt)[0]; if (tip0) txt(`明天的小目標：${tip0}`, Wc / 2, 787, tip0.length > 22 ? 24 : 28, '#ffe8b0', SA);
    await yieldUI();
    // 數字
    const stat = (label, val, cx, cy) => { txt(val, cx, cy, 64, '#ffd166', SA, 'center', '#3a1606'); txt(label, cx, cy + 56, 32, '#fff3d6', SA); };
    const sy = 860;
    stat('營業額', `$${fmt(x.earned)}`, 270, sy); stat('鑊氣', `${r.wokhei} 次`, 540, sy); stat('完美出菜', `${r.perfect} 道`, 810, sy);
    // 今日招牌菜
    const ds = Object.entries(r.dishStats || {}).sort((a, b) => b[1].n - a[1].n)[0];
    if (ds && D.DISH[ds[0]]) {
      const d = D.DISH[ds[0]], im = await loadImg(`assets/${D.dishImg(d)}.webp`);
      c.fillStyle = 'rgba(255,243,214,0.94)'; const bx = 110, by = 940, bw = Wc - 220, bh = 210; c.beginPath(); c.roundRect ? c.roundRect(bx, by, bw, bh, 26) : c.rect(bx, by, bw, bh); c.fill();
      if (im) { const s = Math.min(240 / im.width, 180 / im.height); c.drawImage(im, bx + 20, by + bh / 2 - (im.height * s) / 2, im.width * s, im.height * s); }
      txt('今日招牌', bx + 300, by + 60, 40, '#c1121f', BR, 'left');
      txt(d.name, bx + 300, by + 125, 64, '#3a1606', BR, 'left');
      txt(`賣出 ${ds[1].n} 道 · 完美 ${ds[1].perfect}`, bx + 300, by + 180, 32, '#7c4a1e', SA, 'left');
    }
    const regs = (r.regVisits || []).map((v) => (D.REGULARS.find((g) => g.id === v.id) || {}).name).filter(Boolean);
    if (regs.length) txt(`常客來訪：${regs.join('、')}`, Wc / 2, 1190, 36, '#fff3d6', SA);
    const qs = QUOTES[G.g] || QUOTES.B; txt(`「${qs[(x.cfg.day + x.earned) % qs.length]}」`, Wc / 2, 1255, 46, '#ffe8b0', BR, 'center', '#3a1606');
    await yieldUI();
    return new Promise((res) => cv.toBlob((b) => { if (lastCardUrl) URL.revokeObjectURL(lastCardUrl); lastCardUrl = b ? URL.createObjectURL(b) : ''; res({ blob: b, url: lastCardUrl }); }, 'image/png'));
  }
  let shareBusy = false;
  async function shareCard() {
    if (!lastRes) return;
    if (shareBusy) return; shareBusy = true;
    toast('製作分享卡…');
    let blob, url; try { ({ blob, url } = await makeShareCard(lastRes)); } finally { shareBusy = false; }
    if (!blob) { toast('分享卡製作失敗，再試一次'); return; }
    const name = `台式熱炒王_第${lastRes.cfg.day}天.png`;
    try {
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: '台式熱炒王', text: `我在台式熱炒王第 ${lastRes.cfg.day} 天拿到 ${lastRes.rt.grade.g} 評價！` }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    // 不支援分享：顯示圖片＋下載
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    modal({ title: '分享卡', body: `<div class="sharewrap"><img src="${url}" alt="分享卡" style="width:100%;border-radius:10px"></div><p class="dim">已下載圖片；也可以長按圖片儲存，再分享到 IG／LINE。</p>`, buttons: [{ text: '關閉' }] });
  }
  window.NMShare = { makeShareCard, shareCard };

  // ---------- 升級商店 ----------
  let shopTab = 'kitchen';
  const TABS = [...D.SHOP_TABS, ['recipes', '食譜書'], ['regulars', '常客圖鑑'], ['iap', '加值']];
  const UP_CATS = D.SHOP_TABS.map((t) => t[0]).filter((c) => c !== 'market');
  // 商店卡片的小圖：冰箱顯示「下一階」長什麼樣（滿級顯示目前的）；炸鍋／蒸籠／燉鍋顯示設備圖
  function upThumb(id, lv, maxed) {
    if (id === 'fridge') { const k = maxed ? lv : Math.min(D.FRIDGE_IMG.length - 1, lv + 1); return `<img class="thumb fr fr${k}" src="assets/${D.FRIDGE_IMG[k]}.webp" alt="${D.FRIDGE[k].name}">`; }
    const img = { fryer: 'fryer', steamer: 'steamer', stew: 'stewpot' }[id];
    return img ? `<img class="thumb" src="assets/${img}.webp" alt="">` : '';
  }
  function upgradeCard(id) {
    const u = D.UPGRADES[id], lv = S.up[id];
    let max = u.max;
    if (id === 'woks') max = Math.min(u.max, 4 - 1 - (S.iap.starter ? 1 : 0) - (S.iap.deluxe ? 1 : 0));
    const maxed = lv >= max;
    const pips = '●'.repeat(lv) + '○'.repeat(Math.max(0, u.max - lv));
    const th = upThumb(id, lv, maxed);
    if (maxed) return `<div class="card"><div class="item">${th}<div class="grow"><h4>${u.name} <span class="lv">${pips}</span></h4><div class="dim">已滿級</div></div><span class="done">✓</span></div></div>`;
    const c = u.cost(lv), rk = u.rank(lv), lockR = rk > rankIdx(), capMsg = u.capReq ? u.capReq(lv, S) : '', lockN = (u.needs && !S.up[u.needs]) || !!capMsg;
    const disc = Math.round((c * (1 - D.ADS.discountPct)) / 50) * 50;
    const adOk = u.ad && adsLeft('discount') > 0 && !lockR && !lockN;
    return `<div class="card ${lockR || lockN ? 'lock' : ''}" data-up="${id}"><div class="item">${th}<div class="grow">
      <h4>${u.name} <span class="lv">${pips}</span></h4><div class="dim">${u.desc(lv)}</div>
      ${lockR ? `<div class="req">需要階級「${D.RANKS[rk].name}」</div>` : lockN ? `<div class="req">${capMsg || `需要先買「${D.UPGRADES[u.needs].name}」`}</div>` : ''}</div>
      <div class="buy-col"><button class="btn gold small" data-buy="${id}" ${lockR || lockN || S.coins < c ? 'disabled' : ''}>${coin}${fmt(c)}</button>
      ${adOk ? `<button class="btn green small" data-buyad="${id}" ${S.coins < disc ? 'disabled' : ''}>${premium() ? '尊榮價' : '看廣告'} ${coin}${fmt(disc)}</button>` : ''}</div></div></div>`;
  }
  function renderShop(tab) {
    if (tab) shopTab = tab;
    let body = '';
    if (shopTab === 'market') {
      body += `<div class="dim" style="margin:4px 2px 10px">行銷活動只對「下一天營業」有效：客人變多、小費變多，也會比較忙！</div>`;
      body += D.MARKETING.map((m) => { const lockR = m.rank > rankIdx(), on = S.boost && S.boost.id === m.id, disc = Math.round((m.cost * (1 - D.ADS.discountPct)) / 50) * 50, adOk = m.ad && adsLeft('discount') > 0 && !lockR && !S.boost;
        return `<div class="card ${lockR ? 'lock' : ''}"><div class="item"><div class="grow"><h4>${m.name}</h4><div class="dim">${m.desc}</div>${lockR ? `<div class="req">需要階級「${D.RANKS[m.rank].name}」</div>` : ''}</div>
        <div class="buy-col">${on ? '<span class="done">明天生效</span>' : `<button class="btn gold small" data-mkt="${m.id}" ${lockR || S.boost || S.coins < m.cost ? 'disabled' : ''}>${coin}${fmt(m.cost)}</button>${adOk ? `<button class="btn green small" data-mktad="${m.id}" ${S.coins < disc ? 'disabled' : ''}>${premium() ? '尊榮價' : '看廣告'} ${coin}${fmt(disc)}</button>` : ''}`}</div></div></div>`; }).join('');
    } else if (UP_CATS.includes(shopTab)) {
      body += Object.keys(D.UPGRADES).filter((k) => D.UPGRADES[k].cat === shopTab && !D.UPGRADES[k].hidden).map(upgradeCard).join('');
      if (shopTab === 'helper') body += `<div class="dim" style="margin:4px 2px 10px">幫手很強但很貴；手炒的菜永遠拿最高分和鍋氣小費。</div>`;
      if (shopTab === 'dining') body += `<div class="dim" style="margin:4px 2px 10px">桌椅越大，一桌坐越多人、點越多菜（一桌一張點菜單）。</div>`;
      body += `<div class="dim center">看廣告打 75 折：今日剩 ${adsLeft('discount')} 次</div>`;
    } else if (shopTab === 'recipes') {
      const groups = [['wok', '炒鍋料理'], ['fryer', '炸鍋料理'], ['steamer', '蒸籠料理'], ['stew', '燉鍋料理']];
      body += groups.map(([st, title]) => `<div class="sec">${title}${st !== 'wok' && !S.up[st] ? `（需要${D.STATIONS[st].name}）` : ''}</div>` + D.DISHES.filter((d) => (d.station || 'wok') === st && !d.beer && !d.drink).map(recipeCard).join('')).join('');
      if (D.DISH.beer) body += `<div class="sec">飲料</div>` + recipeCard(D.DISH.beer);
    } else if (shopTab === 'regulars') {
      const metN = D.REGULARS.filter((g) => (S.regulars[g.id] || {}).visits).length;
      body += `<div class="dex-h">常客圖鑑 <b>${metN}/${D.REGULARS.length}</b><small>服務得好 +1 好感、完成特別點單再 +1。好感 3／6／9 解鎖故事；每 2 點好感 +3% 小費（最多 +15%）；好感 6 以上會帶朋友來。</small></div>`;
      body += D.REGULARS.map((g) => {
        const o = S.regulars[g.id] || { visits: 0, aff: 0 }, met = o.visits > 0, fav = D.DISH[g.fav];
        const hearts = Array.from({ length: 10 }, (_, i) => uico(i < o.aff ? 'ui_heart' : 'ui_heart_off', 'heart')).join('');
        const chap = (g.story || []).map((t, ci) => o.aff >= D.REG_CHAPTER_AT[ci] ? `<div class="chap"><b>第${ci + 1}章</b>${t}</div>` : `<div class="chap lock"><b>第${ci + 1}章</b>好感 ${D.REG_CHAPTER_AT[ci]} 解鎖</div>`).join('');
        const chs = (g.ch || []).map((c) => D.REG_CHALLENGE[c].name).join('、');
        return `<div class="card dex ${met ? '' : 'lock'}"><div class="item"><img class="thumb char" src="assets/c_${g.char}_walk.webp" alt="${met ? g.name : ''}" onerror="${imgOnErr}"><div class="grow"><h4>${met ? g.name : '？？？'}${g.critic ? ' <span class="tag">評論家</span>' : ''}${D.CHAR_INFO[g.char] && D.CHAR_INFO[g.char].minor ? ' <span class="tag">未成年・不點酒</span>' : ''}</h4>
          <div class="dim">${met ? `${g.persona || ''}<br>來過 ${o.visits} 次 · 最愛：${fav ? dishIcon(fav, 'fav') + fav.name : '—'} · 小費 +${Math.round(D.regularBonus(o.aff) * 100)}%${o.friends ? ` · 帶朋友 ${o.friends} 次` : ''}${chs ? `<br>特別點單：${chs}（完成 ${o.chOk || 0} 次）` : ''}${g.critic ? `<br>好評 ${o.critOk || 0} 次（搬大店面要用）` : ''}` : `第 ${g.from} 天後可能會出現`}</div>
          <div class="stamps">${hearts}</div>${met ? `<div class="dim">「${g.lines[Math.min(g.lines.length - 1, Math.floor(o.aff / 4))]}」</div>${chap}` : ''}</div></div></div>`;
      }).join('');
    } else {
      body += `<div class="card"><div class="item"><div class="grow"><h4>免費金幣</h4><div class="dim">看一支廣告 +$${D.ADS.coinsAmt}（今日剩 ${adsLeft('coins')} 次）</div></div><button class="btn green small" data-act="adcoins" ${adsLeft('coins') ? '' : 'disabled'}>${premium() ? '領取' : '看廣告'}</button></div></div>`;
      body += Object.entries(D.PRODUCTS).map(([id, p]) => {
        const own = p.once && ((id.startsWith('decor_') && S.iap.decor.includes(id.slice(6))) || S.iap[id]);
        return `<div class="card ${id === 'deluxe' ? 'hot' : ''}"><div class="item"><div class="grow"><h4>${p.name}</h4><div class="dim">${p.desc}</div></div>${own ? '<span class="done">已擁有</span>' : `<button class="btn gold small" data-iap="${id}">${p.price}</button>`}</div></div>`;
      }).join('');
      body += `<div class="sec">店面主題</div><div class="card">${D.THEMES.map((t) => `<button class="btn small ${S.theme === t.id ? 'gold' : 'ghost'}" data-settheme="${t.id}" ${hasTheme(t.id) ? '' : 'disabled'}>${t.name}</button>`).join(' ')}</div>`;
      body += `<button class="btn ghost wide" data-act="restore">恢復購買</button><p class="dim center">所有內購都不影響公平：不買也能玩到全部內容，只是慢一點。</p>`;
    }
    $('#scr-shop').innerHTML = header('升級商店') + `<div class="tabs">${TABS.map(([k, n]) => `<button data-tab="${k}" class="${shopTab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="scroll">${body}</div>`;
    show('shop');
  }
  function signatureDish() { let best = null, n = 4; Object.entries(S.dishStats || {}).forEach(([k, v]) => { const dd = D.DISH[k]; if (dd && !dd.drink && !dd.beer && v.n > n) { n = v.n; best = k; } }); return best; }
  function recipeCard(d) {
    const s = dishState(d);
    const right = s === 'menu' ? `<button class="btn small ghost" data-practice="${d.id}">練習</button>`
      : s === 'lesson' ? `<button class="btn small green" data-lesson="${d.id}">上教學</button>`
      : s === 'buy' ? `<button class="btn small gold" data-recipe="${d.id}" ${S.coins < d.cost ? 'disabled' : ''}>${coin}${fmt(d.cost)}</button>`
      : s === 'rank' ? `<span class="req">${D.RANKS[d.rank].name}${d.premium ? '<br>或海港名菜包' : ''}</span>`
      : s === 'loc' ? `<span class="req">需要店面「${D.LOCS[D.DISH_LOC[d.id]].name}」</span>`
      : `<span class="req">需要炸鍋</span>`;
    const ms = S.dishStats[d.id] || { n: 0, perfect: 0 }, stars = d.beer ? 0 : ms.perfect >= 10 ? 3 : ms.n >= 10 ? 2 : ms.n >= 1 ? 1 : 0;
    const steps = d.drink && d.id !== 'beer' ? '冰箱拿出 → 上桌' : d.beer ? '啤酒箱 → 開瓶 → 上桌' : d.station === 'steamer' || d.station === 'stew' ? `${D.ING[d.ing].name} → 放進${D.STATIONS[d.station].name}${d.season ? ' → ' + D.SEASON[d.season].name : ''} → ${d.station === 'steamer' ? '蒸' : '燉'}到綠色 → 裝盤` : d.station === 'fryer' ? `${D.ING[d.ing].name} → 下鍋炸 → 甩油${d.season ? ' → ' + D.SEASON[d.season].name : ''}` : `（+沙拉油）→ ${D.ING[d.ing].name}${d.add ? ' → ' + D.ING[d.add].name : ''}${d.season ? ' → ' + D.SEASON[d.season].name : ''} → 翻炒`;
    // v5.3.1：最常做（至少 5 盤）的那道菜掛「本店招牌」
    const sig = signatureDish() === d.id ? ' <span class="tag sigtag">本店招牌</span>' : '';
    return `<div class="card ${s === 'rank' || s === 'station' || s === 'loc' ? 'lock' : ''}${sig ? ' hot' : ''}"><div class="item">${dishIcon(d)}<div class="grow"><h4>${d.name}${sig}${d.beer ? '' : ` <span class="mstar">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>`}</h4><div class="dim">售價 $${d.price}${s === 'menu' ? ' · 已上菜單' : s === 'lesson' ? ' · 待教學' : ''}</div><div class="steps">${steps}</div>${d.beer ? '' : `<div class="dim">做過 ${ms.n} 道 · 完美 ${ms.perfect}</div>`}</div>${right}</div></div>`;
  }
  function buyUpgrade(id, discounted) {
    const u = D.UPGRADES[id], lv = S.up[id];
    let c = u.cost(lv); if (discounted) c = Math.round((c * (1 - D.ADS.discountPct)) / 50) * 50;
    if (S.coins < c || u.rank(lv) > rankIdx()) return false;
    S.coins -= c; S.up[id]++;
    const FIRST = { fryer: 'f_shrimp_pepsalt', steamer: 's_clam', stew: 'st_clam_garlic' };
    if (FIRST[id]) S.owned[FIRST[id]] = 1;
    save(); Sfx.coin(); toast(`${u.name} ${S.up[id] > 1 ? '升級' : '購買'}成功！`);
    if (id === 'steamer' && lv === 0) modal({ title: '新設備：蒸籠！', body: `<img class="thumb big" src="assets/steamer.webp" alt=""><p>把食材拖進蒸籠 → 自動開始蒸（不用翻）→ 進度到綠色時點一下裝盤。<br>先來學第一道「清蒸蛤蜊」！</p>`, buttons: [{ text: '開始教學', cls: 'gold', fn: () => startLesson('s_clam', () => renderShop()) }, { text: '晚點再學', cls: 'ghost', fn: () => renderShop() }] });
    if (id === 'stew' && lv === 0) modal({ title: '新設備：燉鍋！', body: `<img class="thumb big" src="assets/stewpot.webp" alt=""><p>把食材拖進燉鍋 → 慢慢燉（時間比較長，可以先去炒別的）→ 燉到綠色時點一下裝盤。<br>先來學第一道「蒜頭蛤蜊湯」！</p>`, buttons: [{ text: '開始教學', cls: 'gold', fn: () => startLesson('st_clam_garlic', () => renderShop()) }, { text: '晚點再學', cls: 'ghost', fn: () => renderShop() }] });
    if (id === 'fryer' && lv === 0) modal({ title: '新設備：炸鍋！', body: `<img class="thumb big" src="assets/fryer.webp" alt=""><p>放籃下鍋 → 看油溫 → 金黃時起鍋 → 甩油 → 撒胡椒鹽。<br>先來學第一道炸物「鹹酥溪蝦」！</p>`, buttons: [{ text: '開始教學', cls: 'gold', fn: () => startLesson('f_shrimp_pepsalt', () => renderShop()) }, { text: '晚點再學', cls: 'ghost', fn: () => renderShop() }] });
    return true;
  }
  function grant(id, silent) {
    const p = D.PRODUCTS[id];
    if (p.coins) S.coins += p.coins;
    if (id.startsWith('decor_')) { const t = id.slice(6); if (!S.iap.decor.includes(t)) S.iap.decor.push(t); S.theme = t; applyTheme(); }
    else if (p.once) S.iap[id] = true;
    if (id === 'starter') S.coins += 3000;
    if (id === 'pack_fry') { S.up.fryer = Math.max(1, S.up.fryer); D.DISHES.filter((d) => d.station === 'fryer').forEach((d) => (S.owned[d.id] = 1)); }
    if (id === 'pack_harbor') D.DISHES.filter((d) => d.premium).forEach((d) => (S.owned[d.id] = 1));
    save();
    if (!silent && (id === 'pack_fry' || id === 'pack_harbor')) toast('新食譜已加入！開店前會先教你怎麼煮', 2400);
  }

  // ---------- 場地 / 任務 / 菜單 / 說明 ----------
  function renderLoc() {
    const body = D.LOCS.map((l, i) => {
      const own = S.locs.includes(i), cur = S.loc === i, lockC = !own && criticOk() < (D.CRITIC_GATE[i] || 0), lockR = l.rank > rankIdx() || lockC;
      return `<div class="card ${lockR && !own ? 'lock' : ''}"><div class="locpic" style="background-image:url(assets/${l.bg}.webp)${l.tint !== 0xffffff ? ';filter:sepia(.25) saturate(1.2)' : ''}"></div><div class="item"><div class="grow"><h4>${l.name}</h4><div class="dim">${l.desc}<br>售價 x${l.price} · 客人 x${l.rate} · 目標 x${l.tm}</div>${l.rank > rankIdx() && !own ? `<div class="req">需要階級「${D.RANKS[l.rank].name}」</div>` : ''}${!own && D.CRITIC_GATE[i] ? `<div class="req ${lockC ? '' : 'ok'}">美食評論家好評 ${Math.min(criticOk(), D.CRITIC_GATE[i])}/${D.CRITIC_GATE[i]} 次${lockC ? '（她會來店裡試吃：別送錯、火候抓完美）' : ' ✓'}</div>` : ''}</div>
        ${cur ? '<span class="done">營業中</span>' : own ? `<button class="btn small" data-locgo="${i}">搬過去</button>` : `<button class="btn gold small" data-locbuy="${i}" ${lockR || S.coins < l.cost ? 'disabled' : ''}>${coin}${fmt(l.cost)}</button>`}</div></div>`;
    }).join('');
    $('#scr-loc').innerHTML = header('店面') + `<div class="scroll">${body}</div>`;
    show('loc');
  }
  function renderMissions() {
    ensureDaily();
    const ms = S.daily.missions.map((m, i) => {
      const M = D.MISSIONS.find((x) => x.key === m.key), p = Math.min(m.target, S.daily.prog[m.key] || 0), done = p >= m.target, got = S.daily.claimed[i];
      return `<div class="card"><div class="item"><div class="grow"><h4>${M.text(m.target)}</h4><div class="bar"><i style="width:${(p / m.target) * 100}%"></i></div><div class="dim">${fmt(p)} / ${fmt(m.target)} · 獎勵 $${m.coins} + ${m.xp} XP</div></div>
        ${got ? '<span class="done">已領</span>' : `<button class="btn small ${done ? 'gold' : ''}" data-claim="${i}" ${done ? '' : 'disabled'}>領取</button>`}</div></div>`;
    }).join('');
    const ach = D.ACH.map((a) => `<div class="card ${S.ach[a.id] ? '' : 'lock'}"><div class="item"><div class="grow"><h4>${S.ach[a.id] ? '✓ ' : ''}${a.name}</h4><div class="dim">${a.desc} · $${fmt(a.coins)}</div></div></div></div>`).join('');
    $('#scr-missions').innerHTML = header('任務') + `<div class="scroll"><div class="sec">今日任務</div>${ms}<div class="sec">成就（${Object.keys(S.ach).length}/${D.ACH.length}）· 總星數 ${totalStars()}</div>${ach}</div>`;
    show('missions');
  }
  function showHelp() {
    modal({ title: '怎麼玩', body: `<ol class="help">
      <li>客人從右邊走進來，有空桌就入座，沒位子就在<b>候位區</b>排隊。</li>
      <li>把食材從水族箱 / 竹籃<b>拖進炒鍋</b>，<b>點鍋子翻炒</b>（太久沒翻會黏鍋燒焦）。</li>
      <li>熟度條到<b>綠色</b>＝完美。<b>大火連翻 3 次</b>炒出「鑊氣」，多賺 25%！</li>
      <li>把菜<b>拖到盤子</b>，再把盤子<b>拖到點菜那一桌</b>。一桌一張點菜單，點的菜都上齊客人才開吃。</li>
      <li>客人吃完會留下髒桌子：<b>點桌子</b>收乾淨才有下一組客人。地上打翻的湯汁也要點掉。</li>
      <li>啤酒：從啤酒箱拖到出餐口 → 開瓶器拖到瓶蓋 → 拖給客人。</li>
      <li>炸鍋：食材拖進炸籃 → 點炸鍋下鍋 → 金黃時再點起鍋 → 連點甩油 3 下 → 撒胡椒鹽 → 裝盤。</li>
      <li>新菜要先上教學；隨時可以到<b>練習廚房</b>慢慢練。</li></ol>
      <p class="dim">標題書法字：Yuji Boku（SIL OFL 1.1）。</p>`, buttons: [{ text: '知道了', cls: 'gold' }] });
  }
  function settings() {
    modal({ title: '設定', body: '', buttons: [
      { text: S.sound ? '音效：開' : '音效：關', cls: 'ghost', fn: () => { S.sound = !S.sound; Sfx.setOn(S.sound); save(); settings(); } },
      { text: '玩法說明', cls: 'ghost', fn: showHelp },
      { text: '重新顯示新手提示', cls: 'ghost', fn: () => { S.hints = {}; save(); toast('下一場會再顯示提示'); } },
      { text: '清除存檔', cls: 'ghost', fn: () => modal({ title: '確定清除？', body: '<p>進度、金錢、升級都會消失。</p>', buttons: [{ text: '取消', cls: 'ghost' }, { text: '清除', fn: () => { localStorage.removeItem(KEY); load(); renderHome(); } }] }) },
      { text: '關閉', cls: 'gold' },
    ] });
  }

  // ---------- 事件 ----------
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act],[data-mkt],[data-mktad],[data-buy],[data-buyad],[data-iap],[data-settheme],[data-tab],[data-locgo],[data-locbuy],[data-claim],[data-recipe],[data-lesson],[data-practice]');
    if (!b || b.disabled) return;
    Sfx.unlock(); Sfx.click();
    const ds = b.dataset;
    if (ds.act) return act(ds.act);
    if (ds.tab) return renderShop(ds.tab);
    if (ds.mkt || ds.mktad) {
      const id = ds.mkt || ds.mktad, m = D.MARKETING.find((x) => x.id === id);
      const go = (price) => { if (S.coins < price || S.boost) return; S.coins -= price; S.boost = { id, mul: m.mul, tip: m.tip || 0 }; save(); Sfx.coin && Sfx.coin(); toast(`${m.name}：明天生效！`); renderShop(); };
      if (ds.mkt) go(m.cost);
      else (premium() ? Promise.resolve(true) : Monet.showRewarded('marketing_discount')).then((ok) => { if (ok) { S.daily.ads.discount++; go(Math.round((m.cost * (1 - D.ADS.discountPct)) / 50) * 50); } });
      return;
    }
    if (ds.buy) { buyUpgrade(ds.buy, false); renderShop(); return; }
    if (ds.buyad) {
      if (!adsLeft('discount')) return;
      const ok = premium() ? true : await Monet.showRewarded('upgrade_discount');
      if (ok) { S.daily.ads.discount++; buyUpgrade(ds.buyad, true); }
      renderShop();
      return;
    }
    if (ds.recipe) { const d = D.DISH[ds.recipe]; if (dishState(d) === 'buy' && S.coins >= d.cost) { S.coins -= d.cost; S.owned[d.id] = 1; save(); Sfx.coin(); modal({ title: '買到新食譜！', body: `${dishIcon(d, 'big')}<p><b>${d.name}</b><br>要先上一次教學才會出現在菜單。</p>`, buttons: [{ text: '現在就學', cls: 'gold', fn: () => startLesson(d.id, () => renderShop('recipes')) }, { text: '開店前再學', cls: 'ghost', fn: () => renderShop('recipes') }] }); renderShop('recipes'); } return; }
    if (ds.lesson) return startLesson(ds.lesson, () => renderShop('recipes'));
    if (ds.practice) return startPractice(ds.practice);
    if (ds.iap) { const ok = await Monet.purchase(ds.iap); if (ok) { grant(ds.iap); Sfx.win(); toast('購買成功！謝謝支持'); renderShop(); } return; }
    if (ds.settheme) { S.theme = ds.settheme; save(); applyTheme(); return renderShop(); }
    if (ds.locgo !== undefined) { S.loc = +ds.locgo; save(); return renderLoc(); }
    if (ds.locbuy !== undefined) { const l = D.LOCS[+ds.locbuy]; if (criticOk() < (D.CRITIC_GATE[+ds.locbuy] || 0)) { toast(`需要美食評論家羅老師的好評 ${D.CRITIC_GATE[+ds.locbuy]} 次（目前 ${criticOk()} 次）`, 2400); return; } if (S.coins >= l.cost && l.rank <= rankIdx()) { S.coins -= l.cost; S.locs.push(+ds.locbuy); S.loc = +ds.locbuy; save(); checkAch(); Sfx.win(); toast(`開張：${l.name}`); renderLoc(); } return; }
    if (ds.claim !== undefined) { const i = +ds.claim, m = S.daily.missions[i]; if ((S.daily.prog[m.key] || 0) >= m.target && !S.daily.claimed[i]) { S.daily.claimed[i] = true; S.coins += m.coins; S.xp += m.xp; save(); Sfx.coin(); toast(`+$${fmt(m.coins)} · +${m.xp} XP`); checkAch(); renderMissions(); } }
  });
  async function act(a) {
    switch (a) {
      case 'share': return shareCard();
      case 'play': case 'next': return startDay();
      case 'home': NMPlay.stop(); closeModal(); return renderHome();
      case 'shop': return renderShop();
      case 'recipes': return renderShop('recipes');
      case 'practice': return practiceMenu(false);
      case 'loc': return renderLoc();
      case 'missions': return renderMissions();
      case 'help': return showHelp();
      case 'settings': return settings();
      case 'restore': { const ids = await Monet.restore(); ids.forEach((id) => grant(id, true)); toast(ids.length ? '已恢復購買' : '沒有可恢復的項目'); return renderShop(); }
      case 'adcoins': if (!adsLeft('coins')) return; if (premium() || (await Monet.showRewarded('bonus_coins'))) { S.daily.ads.coins++; S.coins += D.ADS.coinsAmt; save(); Sfx.coin(); toast(`+$${D.ADS.coinsAmt}`); } return renderShop();
      case 'double': if (!lastRes || lastRes.doubled || lastRes.earned <= 0 || !adsLeft('double')) return; if (premium() || (await Monet.showRewarded('double_earnings'))) { S.daily.ads.double++; lastRes.doubled = true; S.coins += adBonus(lastRes.earned); save(); Sfx.coin(); toast(`營業額 +50%：+$${fmt(adBonus(lastRes.earned))}`); renderResult(lastRes); } return;
    }
  }
  document.addEventListener('visibilitychange', () => { const sc = window.NMPlay && NMPlay.scene && NMPlay.scene(); if (document.hidden && document.body.classList.contains('playing') && sc && sc.st && !sc.st.over && !sc.paused && sc.mode === 'day') pauseMenu(); });

  // ---------- 啟動 ----------
  function bootPlay() {
    if (!window.NMPlay || NMPlay.game) return;
    NMPlay.onProgress = (p) => { const b = $('#loadbar i'); if (b) b.style.width = Math.round(p * 100) + '%'; };
    NMPlay.onReady = () => { const bar = $('#loadbar'); if (bar) bar.classList.add('done'); const bs = $('#btn-start'); if (bs) { bs.disabled = false; bs.classList.remove('loading'); } if (pendingStart) { pendingStart = false; startDay(); } };
    NMPlay.boot('stage');
  }
  load(); applyTheme();
  Monet.init();
  renderHome();
  if (window.NMPlay) bootPlay();
  window.NMGame = { get S() { return S; }, lastResult: () => lastRes, save, startDay, renderHome, startLesson, startPractice, renderShop, dishState, menuDishes, dayConfig, bootPlay };
})();
