/* 夜市熱炒王 — 主遊戲邏輯（純 JS，無外部相依） */
(function () {
  'use strict';
  const D = window.NM;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const KEY = 'nmchef_save_v1';
  const DAY_LEN = 90;
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  // =============== 存檔 ===============
  let S;
  const defSave = () => ({
    v: 1, coins: 0, xp: 0, day: 1, stars: {},
    up: { woks: 0, stove: 0, patience: 0, sign: 0 },
    iap: { premium: false, recipes: false, wokPlus: false, turbo: false, themes: [] },
    loc: 0, locs: [0], theme: 'lantern', sound: true, tutorial: false,
    login: { last: '', streak: 0 },
    daily: { date: '', missions: [], prog: {}, claimed: {}, adCoins: 0, adPat: 0 },
    ach: {},
    stats: { served: 0, perfect: 0, earned: 0, burnt: 0, combo: 0, cleanDay: false },
  });
  function merge(def, src) {
    if (!src || typeof src !== 'object') return def;
    for (const k in def) {
      if (!(k in src)) continue;
      const d = def[k];
      if (d && typeof d === 'object' && !Array.isArray(d)) {
        def[k] = Object.keys(d).length ? merge(d, src[k]) : (src[k] && typeof src[k] === 'object' ? src[k] : d);
      } else def[k] = src[k];
    }
    return def;
  }
  function load() {
    try { S = merge(defSave(), JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { S = defSave(); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 儲存空間滿了就忽略 */ } }

  // =============== 日期 / 每日重置 ===============
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayKey = () => dkey(new Date());
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dkey(d); };
  function rng(seed) { // mulberry32
    return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  let loginPending = false;
  function ensureDaily() {
    const t = todayKey();
    if (S.login.last !== t) { loginPending = true; }
    if (S.daily.date !== t) {
      const r = rng(parseInt(t.replace(/-/g, ''), 10));
      const hasCombo = D.DISHES.some((d) => d.combo && dishUnlocked(d));
      const pool = D.MISSIONS.filter((m) => !m.needCombo || hasCombo);
      const picks = [];
      while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      const tier = Math.min(2, Math.floor(rankIdx() / 2));
      S.daily = {
        date: t, adCoins: 0, adPat: 0, prog: {}, claimed: {},
        missions: picks.map((m) => ({ key: m.key, target: m.targets[tier], coins: m.coins[tier], xp: m.xp[tier] })),
      };
      save();
    }
  }
  function claimLogin() {
    const t = todayKey();
    if (S.login.last === t) return 0;
    S.login.streak = S.login.last === yesterdayKey() ? S.login.streak + 1 : 1;
    S.login.last = t;
    const amt = D.LOGIN_REWARDS[(S.login.streak - 1) % 7];
    S.coins += amt; loginPending = false; save(); checkAch();
    return amt;
  }
  function prog(key, n) { S.daily.prog[key] = (S.daily.prog[key] || 0) + n; }

  // =============== 階級 / 解鎖 ===============
  function rankIdx(xp = S.xp) { let r = 0; D.RANKS.forEach((x, i) => { if (xp >= x.xp) r = i; }); return r; }
  const dishUnlocked = (d) => S.iap.recipes || d.rank <= rankIdx();
  const unlockedDishes = () => D.DISHES.filter(dishUnlocked);
  const ingUnlocked = (id) => S.iap.recipes || D.ING[id].rank <= rankIdx();
  const hasTheme = (id) => id === 'lantern' || S.iap.premium || S.iap.themes.includes(id);
  const maxWoks = () => Math.min(6, 3 + S.up.woks + (S.iap.wokPlus || S.iap.premium ? 1 : 0));

  function makeCfg() {
    const loc = D.LOCS[S.loc], day = S.day;
    const base = 110 + 38 * (day - 1);
    return {
      loc, day,
      nWoks: maxWoks(),
      cookMul: Math.max(0.45, 1 - 0.08 * S.up.stove - (S.iap.turbo ? 0.12 : 0)),
      patMul: 1 + 0.1 * S.up.patience,
      priceMul: loc.price * (1 + 0.06 * S.up.sign) * (S.iap.premium ? 1.1 : 1),
      seats: loc.seats,
      target: Math.max(40, Math.round((base * loc.tm) / 5) * 5),
    };
  }

  // =============== UI 工具 ===============
  const game = $('#game');
  function show(name) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'scr-' + name));
    if (name !== 'play') R = R && R.over ? null : R;
  }
  let toastT;
  function toast(msg, ms = 1500) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
  }
  function modal(o) {
    const m = $('#modal');
    m.classList.remove('hidden');
    m.innerHTML = `<div class="modal-box"><h3>${o.title || ''}</h3>${o.body || ''}<div class="modal-btns"></div></div>`;
    const box = $('.modal-btns', m);
    (o.buttons || [{ text: '好', cls: '' }]).forEach((b) => {
      const el = document.createElement('button');
      el.className = 'btn ' + (b.cls || ''); el.innerHTML = b.text;
      el.onclick = () => { Sfx.click(); if (b.keep !== true) closeModal(); if (b.fn) b.fn(); };
      box.appendChild(el);
    });
  }
  function closeModal() { const m = $('#modal'); m.classList.add('hidden'); m.innerHTML = ''; }
  function floatText(txt, cls, el) {
    const fx = $('#fx'), gr = game.getBoundingClientRect(), r = el.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'float ' + (cls || ''); f.textContent = txt;
    f.style.left = r.left - gr.left + r.width / 2 + 'px'; f.style.top = r.top - gr.top + 10 + 'px';
    fx.appendChild(f); setTimeout(() => f.remove(), 1000);
  }
  const starsStr = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);
  const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);

  // =============== 成就 ===============
  function checkAch() {
    const r = rankIdx();
    D.ACH.forEach((a) => {
      if (!S.ach[a.id] && a.test(S, r)) {
        S.ach[a.id] = true; S.coins += a.coins;
        toast(`🏆 成就解鎖：${a.name}  +${a.coins} 金幣`, 2200);
      }
    });
    save();
  }
  const claimable = () => (S.daily.missions || []).some((m, i) => (S.daily.prog[m.key] || 0) >= m.target && !S.daily.claimed[i]);

  // =============== 首頁 ===============
  function header(title, back) {
    return `<div class="topbar"><button class="btn ghost small" data-act="${back || 'home'}">◀ 返回</button><h2>${title}</h2><div class="coins">🪙 ${fmt(S.coins)}</div></div>`;
  }
  function applyTheme() { game.className = 'theme-' + S.theme; game.dataset.loc = S.loc; Sfx.on = S.sound; }
  function renderHome() {
    ensureDaily(); applyTheme();
    const ri = rankIdx(), rk = D.RANKS[ri], nx = D.RANKS[ri + 1];
    const pct = nx ? ((S.xp - rk.xp) / (nx.xp - rk.xp)) * 100 : 100;
    const nextUnlock = nx ? D.DISHES.filter((d) => d.rank === ri + 1).map((d) => d.name).concat(D.LOCS.filter((l) => l.rank === ri + 1).map((l) => '場地「' + l.name + '」')).join('、') : '';
    const cfg = makeCfg();
    const el = $('#scr-home');
    el.innerHTML = `
      <div class="lanterns">🏮🏮🏮</div>
      <div class="logo">夜市熱炒王</div>
      <div class="sub">一口鍋、一把火，炒出夜市傳奇！</div>
      <div class="card rank-card">
        <div class="row"><div class="big">${rk.icon}</div><div class="grow">
          <div><b>${rk.name}</b> <span class="dim">XP ${fmt(S.xp)}${nx ? ' / ' + fmt(nx.xp) : '（最高階）'}</span></div>
          <div class="bar" style="margin:5px 0"><i style="width:${pct}%"></i></div>
          <div class="dim">${nx ? '升「' + nx.name + '」解鎖：' + (nextUnlock || '新榮耀') : '你已是傳說級大廚！'}</div></div></div>
        <div class="row" style="margin-top:8px;justify-content:space-between"><span>📍 ${cfg.loc.icon} ${cfg.loc.name}</span><span>第 <b>${S.day}</b> 天 · 目標 💰${fmt(cfg.target)}</span></div>
        <div class="row" style="justify-content:space-between"><span class="coins">🪙 ${fmt(S.coins)}</span><span>⭐ ${totalStars()}</span></div>
      </div>
      <div class="home-btns">
        <button class="btn gold play" data-act="play">▶ 開始營業</button>
        <button class="btn" data-act="shop">🛒 升級商店</button>
        <button class="btn" data-act="loc">🏪 店面場地</button>
        <button class="btn" data-act="missions">📋 任務成就${claimable() ? '<span class="badge">!</span>' : ''}</button>
        <button class="btn" data-act="recipes">📖 食譜</button>
        <button class="btn ghost" data-act="tutorial">❓ 玩法教學</button>
        <button class="btn ghost" data-act="sound">${S.sound ? '🔊 音效開' : '🔇 音效關'}</button>
        <button class="btn ghost" data-act="reset">🗑️ 清除存檔</button>
      </div>
      <p class="dim" style="margin-top:12px">原創遊戲 · 夜市熱炒王 v1.0</p>`;
    show('home');
    if (loginPending) setTimeout(showLogin, 250);
  }
  function showLogin() {
    if (!loginPending) return;
    const next = S.login.last === yesterdayKey() ? S.login.streak + 1 : 1;
    const idx = (next - 1) % 7;
    const days = D.LOGIN_REWARDS.map((v, i) => `<div class="${i === idx ? 'cur' : i < idx ? 'past' : ''}">第${i + 1}天<br>🪙${v}</div>`).join('');
    modal({
      title: '🎁 每日登入獎勵', body: `<p>連續登入第 <b>${next}</b> 天！</p><div class="login-days">${days}</div>`,
      buttons: [{ text: '領取', cls: 'gold', fn: () => { const a = claimLogin(); Sfx.coin(); toast(`+${a} 金幣`); renderHome(); } }],
    });
  }
  function showRecipes() {
    const items = D.DISHES.map((d) => `<div class="d ${dishUnlocked(d) ? '' : 'lock'}">${d.emoji} <b>${d.name}</b><br><span class="dim">${dishUnlocked(d) ? '💰' + d.price + ' ・ ' + d.cook + '秒' : '🔒 ' + D.RANKS[d.rank].name + '解鎖'}</span></div>`).join('');
    modal({ title: '📖 食譜', body: `<p class="dim">套餐組合菜：把兩種食材丟進同一口鍋！</p><div class="dish-grid">${items}</div>`, buttons: [{ text: '關閉' }] });
  }
  const TUT = [
    ['👥', '客人上門！', '每位客人頭上有「訂單」和「耐心條」（綠→黃→紅）。耐心用完，客人就會氣走！'],
    ['🦐', '下鍋炒！', '把食材「拖進」爐子（手機也可以先點食材、再點爐子）。每種食材熟的速度不同！套餐菜要把兩樣食材放同一口鍋。'],
    ['🟩', '看熟度', '鍋子下方的條：灰＝生、黃＝半熟、綠＝完美（多賺20%）。拖過頭就會變紅燒焦！'],
    ['🍽️', '上菜', '熟了就「點鍋子」自動送給點這道菜的客人，或把鍋子拖到指定客人面前。'],
    ['🗑️', '燒焦要倒掉', '燒焦的鍋子會閃紅光，必須拖到垃圾桶倒掉才能再用。'],
    ['🏆', '賺錢過關', `每天 ${DAY_LEN} 秒，達到目標營業額就過關！拿星星、經驗值升階級，解鎖新料理與新店面！`],
  ];
  function showTutorial(i = 0, then) {
    const t = TUT[i], last = i === TUT.length - 1;
    modal({
      title: t[1], body: `<div class="tut-emoji">${t[0]}</div><p>${t[2]}</p><div class="dots">${TUT.map((_, k) => (k === i ? '●' : '○')).join('')}</div>`,
      buttons: [
        { text: '略過', cls: 'ghost', fn: () => { S.tutorial = true; save(); then && then(); } },
        { text: last ? '開始！' : '下一步', cls: 'gold', keep: true, fn: () => { if (last) { closeModal(); S.tutorial = true; save(); then && then(); } else showTutorial(i + 1, then); } },
      ],
    });
  }

  // =============== 商店 ===============
  let shopTab = 'up';
  function renderShop() {
    applyTheme();
    const el = $('#scr-shop');
    let body = '';
    if (shopTab === 'up') {
      body = Object.entries(D.UPGRADES).map(([k, u]) => {
        const lv = S.up[k], max = lv >= u.max, cost = max ? 0 : u.cost(lv);
        const extra = k === 'woks' && (S.iap.wokPlus || S.iap.premium) ? ' (+1 加購)' : '';
        return `<div class="card item"><div class="ico">${u.icon}</div><div class="grow"><h4>${u.name}${extra}</h4>
          <div class="lv">${'■'.repeat(lv)}${'□'.repeat(u.max - lv)}</div><div class="dim">${max ? '已滿級！' : u.desc(lv)}</div></div>
          <button class="btn small ${max ? 'ghost' : 'gold'}" data-buy="${k}" ${max || S.coins < cost ? 'disabled' : ''}>${max ? 'MAX' : '🪙' + fmt(cost)}</button></div>`;
      }).join('');
      const lim = 5, left = lim - S.daily.adCoins;
      body += `<div class="card item"><div class="ico">📺</div><div class="grow"><h4>看廣告領 100 金幣</h4>
        <div class="dim">${S.iap.premium ? '尊榮版：免看廣告直接領' : '自願觀看，不看也沒關係'}（今日剩 ${left} 次）</div></div>
        <button class="btn small green" data-act="adcoins" ${left <= 0 ? 'disabled' : ''}>${S.iap.premium ? '直接領' : '看廣告'}</button></div>`;
    } else {
      const P = D.PRODUCTS;
      const owned = (id) => id === 'deluxe' ? S.iap.premium : id === 'recipes' ? S.iap.recipes : id === 'wok_plus' ? S.iap.wokPlus || S.iap.premium : id === 'stove_turbo' ? S.iap.turbo : id.startsWith('theme_') ? S.iap.themes.includes(id) || S.iap.premium : false;
      body = Object.entries(P).map(([id, p]) => `<div class="card item"><div class="ico">${p.icon}</div><div class="grow"><h4>${p.name}</h4><div class="dim">${p.desc}</div></div>
        <button class="btn small ${owned(id) ? 'ghost' : 'gold'}" data-iap="${id}" ${owned(id) ? 'disabled' : ''}>${owned(id) ? '已擁有' : p.price}</button></div>`).join('');
      body += `<div class="sec">🎨 外觀主題</div><div class="card">` + D.THEMES.map((t) => `<div class="row" style="margin:6px 0"><span style="font-size:24px">${t.icon}</span><span class="grow">${t.name}</span>
        <button class="btn small ${S.theme === t.id ? 'green' : 'ghost'}" data-theme="${t.id}" ${hasTheme(t.id) ? '' : 'disabled'}>${S.theme === t.id ? '使用中' : hasTheme(t.id) ? '套用' : '🔒'}</button></div>`).join('') + `</div>`;
      body += `<button class="btn ghost small" data-act="restore" style="width:100%">🔄 恢復購買</button>
        <p class="dim">（目前為測試模式：購買不會真的扣款。正式版串接 Apple / Google 付款。）</p>`;
    }
    el.innerHTML = header('🛒 商店') + `<div class="tabs"><button class="${shopTab === 'up' ? 'on' : ''}" data-tab="up">金幣升級</button><button class="${shopTab === 'iap' ? 'on' : ''}" data-tab="iap">💎 付費加值</button></div><div class="scroll">${body}</div>`;
    show('shop');
  }
  async function rewardGate(placement) { // 尊榮版直接免看廣告
    if (S.iap.premium) return true;
    return await Monet.showRewarded(placement);
  }
  function grant(id, restore) {
    const p = D.PRODUCTS[id];
    if (p.consumable) S.coins += p.coins;
    else if (id === 'deluxe') { S.iap.premium = true; if (!restore) S.coins += 2000; }
    else if (id === 'recipes') S.iap.recipes = true;
    else if (id === 'wok_plus') S.iap.wokPlus = true;
    else if (id === 'stove_turbo') S.iap.turbo = true;
    else if (id.startsWith('theme_')) { const t = id.replace('theme_', ''); if (!S.iap.themes.includes(t)) S.iap.themes.push(t); }
    save(); checkAch();
  }

  // =============== 場地 ===============
  function renderLoc() {
    applyTheme();
    const ri = rankIdx();
    const cards = D.LOCS.map((l, i) => {
      const own = S.locs.includes(i), cur = S.loc === i, rankOk = ri >= l.rank;
      let btn;
      if (cur) btn = '<button class="btn small green" disabled>營業中</button>';
      else if (own) btn = `<button class="btn small gold" data-locgo="${i}">前往</button>`;
      else if (!rankOk) btn = `<button class="btn small ghost" disabled>🔒 ${D.RANKS[l.rank].name}</button>`;
      else btn = `<button class="btn small gold" data-locbuy="${i}" ${S.coins < l.cost ? 'disabled' : ''}>🪙${fmt(l.cost)}</button>`;
      return `<div class="card ${own || rankOk ? '' : 'lock'}"><div class="locpreview lp${i}">${l.decor}</div>
        <div class="row"><div class="grow"><h4 style="margin:0">${l.icon} ${l.name}</h4><div class="dim">${l.desc}</div>
        <div class="dim">座位 ${l.seats} ・ 售價 ×${l.price} ・ 客流 ×${l.rate} ・ 目標 ×${l.tm}</div></div>${btn}</div></div>`;
    }).join('');
    $('#scr-loc').innerHTML = header('🏪 店面場地') + `<div class="scroll">${cards}</div>`;
    show('loc');
  }

  // =============== 任務 / 成就 ===============
  function renderMissions() {
    ensureDaily(); applyTheme();
    const ms = S.daily.missions.map((m, i) => {
      const def = D.MISSIONS.find((x) => x.key === m.key), p = Math.min(m.target, S.daily.prog[m.key] || 0), done = p >= m.target, cl = S.daily.claimed[i];
      return `<div class="card item"><div class="grow"><h4>${def.text(m.target)}</h4><div class="bar" style="margin:6px 0"><i style="width:${(p / m.target) * 100}%"></i></div>
        <div class="dim">${p} / ${m.target} ・ 獎勵 🪙${m.coins} + XP${m.xp}</div></div>
        <button class="btn small ${done && !cl ? 'gold' : 'ghost'}" data-claim="${i}" ${done && !cl ? '' : 'disabled'}>${cl ? '已領' : done ? '領取' : '進行中'}</button></div>`;
    }).join('');
    const ach = D.ACH.map((a) => `<div class="card item ${S.ach[a.id] ? '' : 'lock'}"><div class="ico">${S.ach[a.id] ? '🏆' : '🔒'}</div><div class="grow"><h4>${a.name}</h4><div class="dim">${a.desc}</div></div><span class="dim">🪙${a.coins}</span></div>`).join('');
    $('#scr-missions').innerHTML = header('📋 任務與成就') + `<div class="scroll">
      <div class="card"><b>🔥 連續登入 ${S.login.streak} 天</b> <span class="dim">・ 累積 ⭐ ${totalStars()}</span></div>
      <div class="sec">今日任務（每天更新）</div>${ms}<div class="sec">成就</div>${ach}</div>`;
    show('missions');
  }

  // =============== 遊戲核心 ===============
  let R = null;
  let timeScale = 1;
  const FACES = ['👨', '👩', '👴', '👵', '🧑', '👧', '👦', '🧔', '👱‍♀️', '👲'];
  let seatEls = [], wokEls = [];

  function startRun() {
    ensureDaily(); applyTheme();
    const cfg = makeCfg();
    R = {
      cfg, time: 0, earned: 0, served: 0, perfect: 0, combo: 0, burnt: 0, lost: 0, xp: 0,
      customers: new Array(cfg.seats).fill(null),
      woks: Array.from({ length: cfg.nWoks }, () => ({ ings: [], dish: null, t: 0, state: 'empty' })),
      spawn: 0.6, sel: null, over: false, paused: false, tipT: 0, tipI: 0,
    };
    $('#custs').style.gridTemplateColumns = `repeat(${cfg.seats},1fr)`;
    $('#custs').innerHTML = ''; seatEls = [];
    for (let i = 0; i < cfg.seats; i++) {
      const s = document.createElement('div'); s.dataset.drop = 'cust:' + i; s.className = 'seat empty';
      $('#custs').appendChild(s); seatEls.push(s); renderSeat(i);
    }
    $('#woks').innerHTML = ''; wokEls = [];
    for (let i = 0; i < cfg.nWoks; i++) {
      const w = document.createElement('div'); w.className = 'wok'; w.dataset.src = 'wok:' + i; w.dataset.drop = 'wok:' + i;
      w.innerHTML = '<div class="pan"><span class="food empty">放入食材</span><span class="fire">🔥</span></div><div class="wbar"><i></i></div><div class="wlbl"></div>';
      $('#woks').appendChild(w); wokEls.push(w);
    }
    $('#decor').textContent = cfg.loc.decor;
    $('#shelf').innerHTML = Object.keys(D.ING).filter(ingUnlocked).map((id) => {
      const i = D.ING[id], d = D.DISH[id];
      return `<div class="ing" data-src="ing:${id}"><span class="e">${i.e}</span><small>${i.name} ${(d.cook * cfg.cookMul).toFixed(0)}s</small></div>`;
    }).join('');
    $('#hud-day').textContent = `第${cfg.day}天 · ${cfg.loc.name}`;
    $('#btn-ad-pat').classList.add('hidden');
    show('play'); updateHud(); updateAdBtn();
    setTip(D.TIPS[0]);
    if (!S.tutorial) { R.paused = true; showTutorial(0, () => { if (R) R.paused = false; }); }
  }

  function renderSeat(i) {
    const el = seatEls[i], c = R.customers[i];
    if (!c) { el.className = 'seat empty'; el.innerHTML = '🪑'; el._pat = null; return; }
    el.className = 'seat';
    el.innerHTML = `<div class="face">${c.face}<b class="mood">😊</b></div><div class="pat"><i></i></div><div class="tks">${c.order.map((id, k) => {
      const d = D.DISH[id]; return `<div class="tk ${c.got[k] ? 'done' : ''}"><span>${d.emoji}</span><small>${d.name}</small></div>`;
    }).join('')}</div>`;
    el._pat = $('.pat i', el); el._mood = $('.mood', el);
  }

  function spawnCustomer() {
    const free = R.customers.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
    if (!free.length) return false;
    const dishes = unlockedDishes();
    const day = R.cfg.day;
    const n = Math.random() < Math.min(0.45, Math.max(0, (day - 2) * 0.07)) ? 2 : 1;
    const order = [];
    for (let k = 0; k < n; k++) order.push(dishes[Math.floor(Math.random() * dishes.length)].id);
    const pat = Math.round((24 + (n - 1) * 5) * R.cfg.patMul * (1 - 0.01 * Math.min(day, 20)) * (0.9 + Math.random() * 0.2));
    const slot = free[Math.floor(Math.random() * free.length)];
    R.customers[slot] = { face: FACES[Math.floor(Math.random() * FACES.length)], order, got: order.map(() => false), pat, patMax: pat };
    renderSeat(slot);
    return true;
  }

  // ----- 熟度 -----
  const wokC = (w) => w.dish.cook * R.cfg.cookMul;
  const wokWin = (w) => 2.2 + wokC(w) * 0.15;
  const wokBurn = (w) => wokC(w) + wokWin(w);
  function stageOf(w) {
    if (w.state === 'empty') return 'empty';
    if (w.state === 'burnt') return 'burnt';
    const c = wokC(w);
    if (w.t < c * 0.6) return 'raw';
    if (w.t < c) return 'almost';
    return 'perfect';
  }

  // ----- 動作 -----
  function selectClear() { R.sel = null; }
  function place(ingId, wi) {
    const w = R.woks[wi], el = wokEls[wi];
    if (w.state === 'burnt') { toast('先把燒焦的鍋子倒掉！🗑️'); $('#trash').classList.add('alert'); Sfx.bad(); return; }
    if (w.state === 'empty') {
      w.ings = [ingId]; w.dish = D.DISH[ingId]; w.t = 0; w.state = 'cook'; Sfx.place();
      setWokBar(wi);
    } else {
      if (w.ings.includes(ingId)) { toast('這鍋已經有了'); shakeEl(el); return; }
      const combo = w.ings.length === 1 ? D.findDish([...w.ings, ingId]) : null;
      if (!combo || !dishUnlocked(combo)) { toast(w.ings.length === 1 ? '這兩樣不能一起炒' : '這鍋滿了'); shakeEl(el); Sfx.bad(); return; }
      if (w.t > w.dish.cook * R.cfg.cookMul * 0.4) { toast('太晚了！要在剛下鍋時加入'); shakeEl(el); Sfx.bad(); return; }
      w.ings.push(ingId); w.dish = combo; Sfx.place(); setWokBar(wi);
      floatText('套餐！', 'good', el);
    }
    selectClear(); refreshSel();
  }
  function setWokBar(wi) {
    const w = R.woks[wi], B = wokBurn(w), c = wokC(w);
    const p1 = ((c * 0.6) / B) * 100, p2 = (c / B) * 100;
    $('.wbar', wokEls[wi]).style.background = `linear-gradient(90deg,#8a8a8a 0 ${p1}%,#f5c518 ${p1}% ${p2}%,#34d399 ${p2}% 100%)`;
  }
  const shakeEl = (el) => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };

  function serve(wi, ci) {
    const w = R.woks[wi], el = wokEls[wi];
    if (!w || w.state !== 'cook') return;
    const stage = stageOf(w);
    if (stage === 'raw') { toast('還沒熟喔！🔥'); shakeEl(el); Sfx.bad(); return; }
    let cust, idx = -1;
    const want = (c) => (c ? c.order.findIndex((d, k) => d === w.dish.id && !c.got[k]) : -1);
    if (ci == null) {
      let best = 1e9;
      R.customers.forEach((c, i) => { if (want(c) >= 0 && c.pat / c.patMax < best) { best = c.pat / c.patMax; ci = i; } });
    }
    cust = R.customers[ci]; idx = want(cust);
    if (ci == null || idx < 0) { toast(ci == null ? '沒有客人點這道菜' : '這位客人沒點這道'); shakeEl(el); Sfx.bad(); return; }
    const perfect = stage === 'perfect';
    const fast = cust.pat / cust.patMax > 0.6;
    let val = w.dish.price * R.cfg.priceMul * (perfect ? 1.2 : 0.6) * (fast ? 1.1 : 1);
    val = Math.round(val);
    cust.got[idx] = true;
    R.earned += val; R.served++; if (perfect) R.perfect++; if (w.dish.combo) R.combo++;
    R.xp += perfect ? 3 : 2;
    S.coins += val; S.stats.served++; S.stats.earned += val; if (perfect) S.stats.perfect++; if (w.dish.combo) S.stats.combo++;
    prog('serve', 1); prog('earn', val); if (perfect) prog('perfect', 1); if (w.dish.combo) prog('combo', 1);
    floatText(`+${val}${perfect ? ' 完美!' : ''}${fast ? ' ⚡' : ''}`, 'good', seatEls[ci]);
    perfect ? Sfx.perfect() : Sfx.coin();
    Object.assign(w, { ings: [], dish: null, t: 0, state: 'empty' });
    selectClear(); refreshSel();
    if (cust.got.every(Boolean)) {
      floatText('😋', 'good', seatEls[ci]);
      R.customers[ci] = null; renderSeat(ci);
    } else renderSeat(ci);
    checkAch();
  }
  function dump(wi) {
    const w = R.woks[wi]; if (!w || w.state === 'empty') return;
    Object.assign(w, { ings: [], dish: null, t: 0, state: 'empty' });
    Sfx.trash(); floatText('🗑️', '', wokEls[wi]); selectClear(); refreshSel();
    if (!R.woks.some((x) => x.state === 'burnt')) $('#trash').classList.remove('alert');
  }
  function refreshSel() {
    $$('.ing').forEach((e) => e.classList.toggle('sel', !!R.sel && R.sel.type === 'ing' && e.dataset.src === 'ing:' + R.sel.id));
    wokEls.forEach((e, i) => e.classList.toggle('sel', !!R.sel && R.sel.type === 'wok' && R.sel.idx === i));
  }

  // ----- 每幀更新 -----
  function tick(dt) {
    R.time += dt;
    // 客人越來越多：間隔隨天數與當天時間縮短
    R.spawn -= dt;
    if (R.spawn <= 0) {
      const base = Math.max(1.8, (5.6 - 0.16 * (R.cfg.day - 1)) / R.cfg.loc.rate);
      const ramp = 1 - 0.4 * (R.time / DAY_LEN);
      if (spawnCustomer()) R.spawn = base * ramp * (0.7 + Math.random() * 0.6);
      else R.spawn = 0.5;
    }
    R.customers.forEach((c, i) => {
      if (!c) return;
      c.pat -= dt;
      if (c.pat <= 0) {
        R.lost++; floatText('😤 氣走了', 'bad', seatEls[i]); Sfx.leave();
        R.customers[i] = null; renderSeat(i);
      }
    });
    R.woks.forEach((w, i) => {
      if (w.state !== 'cook') return;
      w.t += dt;
      if (w.t >= wokBurn(w)) {
        w.state = 'burnt'; R.burnt++; S.stats.burnt++; Sfx.burn(); $('#trash').classList.add('alert');
        floatText('燒焦了!', 'bad', wokEls[i]);
      }
    });
    updateView();
    if (R.time >= DAY_LEN) endRun();
  }
  function updateView() {
    const left = Math.max(0, Math.ceil(DAY_LEN - R.time));
    const tm = $('#hud-time'); tm.textContent = '⏱ ' + left; tm.classList.toggle('low', left <= 10);
    updateHud();
    R.customers.forEach((c, i) => {
      const el = seatEls[i]; if (!c || !el._pat) return;
      const r = Math.max(0, c.pat / c.patMax);
      el._pat.style.width = r * 100 + '%'; el._pat.className = r > 0.5 ? '' : r > 0.25 ? 'mid' : 'low';
      el._mood.textContent = r > 0.5 ? '😊' : r > 0.25 ? '😐' : '😠';
      el.classList.toggle('angry', r <= 0.2);
    });
    const wanted = new Set(); // 提示：鍋子裡熟的菜有人要
    R.woks.forEach((w, i) => {
      const el = wokEls[i], st = stageOf(w);
      el.className = 'wok ' + ['sel', 'over', 'shake'].filter((k) => el.classList.contains(k)).join(' ') + ' ' + (st === 'empty' ? '' : st === 'burnt' ? 'burnt' : 'cooking ' + (st === 'perfect' ? 'perfect' : st === 'almost' ? 'almost' : ''));
      const food = $('.food', el), lbl = $('.wlbl', el), mk = $('.wbar i', el);
      if (st === 'empty') { food.className = 'food empty'; food.textContent = '放入食材'; lbl.textContent = ''; mk.style.left = '0'; }
      else {
        food.className = 'food'; food.textContent = st === 'burnt' ? '💨' : w.ings.map((x) => D.ING[x].e).join('');
        mk.style.left = Math.min(100, (w.t / wokBurn(w)) * 100) + '%';
        lbl.textContent = st === 'raw' ? '生' : st === 'almost' ? '半熟' : st === 'perfect' ? '完美！上菜' : '燒焦！倒掉';
        if (st === 'perfect' || st === 'almost') wanted.add(w.dish.id);
      }
    });
    $$('.tk').forEach((t) => t.classList.remove('want'));
    R.customers.forEach((c, i) => { if (!c) return; $$('.tk', seatEls[i]).forEach((t, k) => t.classList.toggle('want', !c.got[k] && wanted.has(c.order[k]))); });
    R.tipT -= 1 / 60;
    const anyBurnt = R.woks.some((w) => w.state === 'burnt');
    if (R.tipT <= 0 || anyBurnt !== !!R._lastBurnState) {
      R._lastBurnState = anyBurnt;
      R.tipT = 8; R.tipI++;
      setTip(R._lastBurnState ? '⚠️ 有鍋子燒焦了！拖到 🗑️ 倒掉！' : D.TIPS[R.tipI % D.TIPS.length]);
    }
  }
  function updateHud() {
    const t = R.cfg.target, e = R.earned;
    $('#goal-txt').textContent = `💰 ${fmt(e)} / ${fmt(t)}  ${starsStr(starCount(e, t))}`;
    // 進度條以 1.8 倍目標為滿
    const max = t * 1.8;
    $('#goal-fill').style.width = Math.min(100, (e / max) * 100) + '%';
    const ms = $$('.goal-bar .m'); [1, 1.4, 1.8].forEach((x, i) => { ms[i].style.left = Math.min(99.5, (x * t / max) * 100) + '%'; ms[i].classList.toggle('on', e >= x * t); });
  }
  const starCount = (e, t) => (e >= t * 1.8 ? 3 : e >= t * 1.4 ? 2 : e >= t ? 1 : 0);
  function setTip(s) { $('#tip').textContent = s; }
  function adLimit() { return S.iap.premium ? 3 : 1; }
  function updateAdBtn() { $('#btn-ad-pat').classList.toggle('hidden', !(R && S.daily.adPat < adLimit())); }

  // ----- 結算 -----
  function endRun() {
    if (R.over) return; R.over = true;
    const cfg = R.cfg, pass = R.earned >= cfg.target, stars = pass ? starCount(R.earned, cfg.target) : 0;
    const ri0 = rankIdx();
    const bonusCoins = pass ? 10 + 20 * stars : 0;
    const xpGain = R.xp + (pass ? 20 + 10 * stars : 5);
    S.coins += bonusCoins; S.xp += xpGain;
    if (pass) { prog('pass', 1); S.stars[cfg.day] = Math.max(S.stars[cfg.day] || 0, stars); if (cfg.day === S.day) S.day++; }
    S.stats.cleanDay = S.stats.cleanDay || (R.burnt === 0 && R.served >= 10);
    const ri1 = rankIdx();
    const newDishes = D.DISHES.filter((d) => d.rank > ri0 && d.rank <= ri1).map((d) => d.name);
    const newLocs = D.LOCS.filter((l) => l.rank > ri0 && l.rank <= ri1).map((l) => l.name);
    save(); checkAch();
    pass ? Sfx.win() : Sfx.lose();
    renderResult({ cfg, pass, stars, earned: R.earned, served: R.served, perfect: R.perfect, burnt: R.burnt, lost: R.lost, bonusCoins, xpGain, rankUp: ri1 > ri0 ? D.RANKS[ri1] : null, newDishes, newLocs, doubled: false });
  }
  let lastRes = null;
  function renderResult(r) {
    lastRes = r; applyTheme();
    const el = $('#scr-result');
    el.innerHTML = `<div class="scroll" style="text-align:center">
      <h2 style="margin:10px 0 0;font-size:28px">${r.pass ? '🎉 營業成功！' : '😢 目標未達成'}</h2>
      <div class="dim">第 ${r.cfg.day} 天 · ${r.cfg.loc.name}</div>
      <div class="stars">${[0, 1, 2].map((i) => `<span class="star-anim" style="animation-delay:${i * 0.25}s">${i < r.stars ? '⭐' : '☆'}</span>`).join('')}</div>
      <div class="card"><div style="font-size:24px;font-weight:900;color:var(--accent)">💰 ${fmt(r.earned)} <span class="dim">/ 目標 ${fmt(r.cfg.target)}</span></div>
        <div class="stat-grid"><div>🍽️ 供應 ${r.served}</div><div>✨ 完美 ${r.perfect}</div><div>🔥 燒焦 ${r.burnt}</div><div>😤 氣走 ${r.lost}</div>
        <div>🪙 過關獎勵 +${r.bonusCoins}</div><div>📈 經驗 +${r.xpGain}</div></div></div>
      ${r.rankUp ? `<div class="card" style="border:2px solid var(--accent)">🎖️ 升階為 <b>${r.rankUp.icon} ${r.rankUp.name}</b>！${r.newDishes.length ? '<br>新料理：' + r.newDishes.join('、') : ''}${r.newLocs.length ? '<br>可開新場地：' + r.newLocs.join('、') : ''}</div>` : ''}
      ${r.pass ? '' : '<p class="dim">💡 去商店升級爐火或耐心，再挑戰一次吧！</p>'}
      <div class="modal-btns" style="flex-direction:column;align-items:stretch">
        ${r.earned > 0 ? `<button class="btn green" data-act="double" ${r.doubled ? 'disabled' : ''}>${r.doubled ? '已領取雙倍' : (S.iap.premium ? '✨ 雙倍收入（尊榮免廣告）+' : '📺 自願看廣告：收入加倍 +') + fmt(r.earned)}</button>` : ''}
        <button class="btn gold" data-act="play">${r.pass ? '▶ 下一天' : '🔁 再試一次'}</button>
        <button class="btn" data-act="shop">🛒 升級商店</button>
        <button class="btn ghost" data-act="home">🏠 回首頁</button></div></div>`;
    show('result');
  }

  // =============== 輸入：拖曳 + 點擊 ===============
  let drag = null;
  function playActive() { return R && !R.over && !R.paused && $('#scr-play').classList.contains('active'); }
  document.addEventListener('pointerdown', (e) => {
    if (!playActive()) return;
    const src = e.target.closest('[data-src]');
    if (!src) return;
    const [type, id] = src.dataset.src.split(':');
    drag = { type, id, el: src, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, over: null };
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 10) return;
      if (drag.type === 'wok' && R.woks[+drag.id].state === 'empty') { drag = null; return; }
      drag.moved = true;
      const g = document.createElement('div'); g.className = 'ghost-drag';
      g.textContent = drag.type === 'ing' ? D.ING[drag.id].e : (R.woks[+drag.id].state === 'burnt' ? '💨' : R.woks[+drag.id].ings.map((x) => D.ING[x].e).join(''));
      document.body.appendChild(g); drag.ghost = g;
    }
    drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
    const t = dropAt(e.clientX, e.clientY);
    if (drag.over !== t) { drag.over && drag.over.classList.remove('over'); drag.over = t; t && t.classList.add('over'); }
    e.preventDefault();
  }, { passive: false });
  function dropAt(x, y) {
    const els = document.elementsFromPoint(x, y);
    for (const el of els) {
      const d = el.closest && el.closest('[data-drop]'); if (!d) continue;
      const [t] = d.dataset.drop.split(':');
      if (drag.type === 'ing' && t === 'wok') return d;
      if (drag.type === 'wok' && (t === 'cust' || t === 'trash')) return d;
    }
    return null;
  }
  function endDrag(e, cancel) {
    if (!drag) return; const d = drag; drag = null;
    d.ghost && d.ghost.remove(); d.over && d.over.classList.remove('over');
    if (!R || R.over || cancel) return;
    if (d.moved) {
      const t = d.over; if (!t) return;
      const [kind, idx] = t.dataset.drop.split(':');
      if (d.type === 'ing' && kind === 'wok') place(d.id, +idx);
      else if (d.type === 'wok' && kind === 'cust') serve(+d.id, +idx);
      else if (d.type === 'wok' && kind === 'trash') dump(+d.id);
    } else tap(d);
  }
  document.addEventListener('pointerup', (e) => endDrag(e));
  document.addEventListener('pointercancel', (e) => endDrag(e, true));
  function tap(d) {
    Sfx.click();
    if (d.type === 'ing') {
      R.sel = R.sel && R.sel.type === 'ing' && R.sel.id === d.id ? null : { type: 'ing', id: d.id };
      refreshSel();
    } else if (d.type === 'wok') {
      const wi = +d.id, w = R.woks[wi];
      if (R.sel && R.sel.type === 'ing') return place(R.sel.id, wi);
      if (w.state === 'empty') return;
      if (w.state === 'burnt') { R.sel = { type: 'wok', idx: wi }; refreshSel(); toast('燒焦了！拖到 🗑️ 或點垃圾桶'); return; }
      serve(wi, null);
    }
  }
  // 點擊客人 / 垃圾桶（搭配已選的鍋子）
  document.addEventListener('click', (e) => {
    if (!playActive()) return;
    const dr = e.target.closest('[data-drop]'); if (!dr) return;
    const [kind, idx] = dr.dataset.drop.split(':');
    if (kind === 'cust' && R.sel && R.sel.type === 'wok') serve(R.sel.idx, +idx);
    else if (kind === 'trash') {
      if (R.sel && R.sel.type === 'wok') dump(R.sel.idx);
      else { const bi = R.woks.findIndex((w) => w.state === 'burnt'); if (bi >= 0) dump(bi); else toast('把鍋子拖到這裡倒掉'); }
    }
  });

  // =============== 按鈕事件 ===============
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act],[data-buy],[data-iap],[data-theme],[data-tab],[data-locgo],[data-locbuy],[data-claim]');
    if (!b) return;
    Sfx.click();
    const ds = b.dataset;
    if (ds.act) return act(ds.act);
    if (ds.tab) { shopTab = ds.tab; return renderShop(); }
    if (ds.buy) {
      const u = D.UPGRADES[ds.buy], lv = S.up[ds.buy], c = u.cost(lv);
      if (lv < u.max && S.coins >= c) { S.coins -= c; S.up[ds.buy]++; save(); Sfx.coin(); toast(`${u.icon} ${u.name} 升級！`); renderShop(); }
      return;
    }
    if (ds.iap) {
      const ok = await Monet.purchase(ds.iap);
      if (ok) { grant(ds.iap); Sfx.win(); toast('購買成功！謝謝支持 ❤️'); renderShop(); }
      return;
    }
    if (ds.theme) { S.theme = ds.theme; save(); applyTheme(); return renderShop(); }
    if (ds.locgo !== undefined) { S.loc = +ds.locgo; save(); return renderLoc(); }
    if (ds.locbuy !== undefined) {
      const l = D.LOCS[+ds.locbuy];
      if (S.coins >= l.cost) { S.coins -= l.cost; S.locs.push(+ds.locbuy); S.loc = +ds.locbuy; save(); checkAch(); Sfx.win(); toast(`🎉 開張：${l.name}`); renderLoc(); }
      return;
    }
    if (ds.claim !== undefined) {
      const i = +ds.claim, m = S.daily.missions[i];
      if ((S.daily.prog[m.key] || 0) >= m.target && !S.daily.claimed[i]) { S.daily.claimed[i] = true; S.coins += m.coins; S.xp += m.xp; save(); Sfx.coin(); toast(`+${m.coins} 金幣 · +${m.xp} XP`); checkAch(); renderMissions(); }
    }
  });
  async function act(a) {
    switch (a) {
      case 'home': return renderHome();
      case 'play': if (!S.tutorial) { return startRun(); } return startRun();
      case 'shop': return renderShop();
      case 'loc': return renderLoc();
      case 'missions': return renderMissions();
      case 'recipes': return showRecipes();
      case 'tutorial': return showTutorial(0);
      case 'sound': S.sound = !S.sound; Sfx.on = S.sound; save(); return renderHome();
      case 'reset': return modal({ title: '清除存檔？', body: '<p>所有進度、金幣、升級都會消失（內購紀錄會在恢復購買後找回）。</p>', buttons: [{ text: '取消', cls: 'ghost' }, { text: '確定清除', fn: () => { localStorage.removeItem(KEY); load(); ensureDaily(); renderHome(); } }] });
      case 'restore': { const ids = await Monet.restore(); ids.forEach((id) => grant(id, true)); toast(ids.length ? '已恢復購買' : '沒有可恢復的項目'); return renderShop(); }
      case 'adcoins': {
        if (S.daily.adCoins >= 5) return;
        if (await rewardGate('bonus_coins')) { S.daily.adCoins++; S.coins += 100; save(); Sfx.coin(); toast('+100 金幣'); }
        return renderShop();
      }
      case 'double': {
        if (!lastRes || lastRes.doubled || lastRes.earned <= 0) return;
        if (await rewardGate('double_earnings')) { lastRes.doubled = true; S.coins += lastRes.earned; save(); Sfx.coin(); toast(`雙倍收入！+${fmt(lastRes.earned)}`); renderResult(lastRes); }
        return;
      }
    }
  }
  $('#btn-pause').onclick = () => {
    if (!playActive()) return; R.paused = true;
    modal({ title: '⏸ 暫停', body: '<p>休息一下～</p>', buttons: [
      { text: '▶ 繼續', cls: 'gold', fn: () => { R.paused = false; } },
      { text: '🔊/🔇 音效', cls: 'ghost', keep: true, fn: () => { S.sound = !S.sound; Sfx.on = S.sound; save(); toast(S.sound ? '音效開' : '音效關'); } },
      { text: '🏠 放棄今天', cls: 'ghost', fn: () => { R.over = true; R = null; renderHome(); } }] });
  };
  $('#btn-ad-pat').onclick = async () => {
    if (!playActive() || S.daily.adPat >= adLimit()) return;
    R.paused = true;
    const ok = await rewardGate('patience_refill'); // 自願觀看：客人耐心全部回滿（revive）
    if (R) {
      R.paused = false;
      if (ok) { S.daily.adPat++; R.customers.forEach((c) => c && (c.pat = c.patMax)); save(); toast('🍵 所有客人耐心回滿！'); Sfx.perfect(); }
      updateAdBtn();
    }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden && playActive()) { R.paused = true; modal({ title: '⏸ 已暫停', body: '', buttons: [{ text: '▶ 繼續', cls: 'gold', fn: () => { R.paused = false; } }] }); } });
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // =============== 主迴圈 ===============
  let last = performance.now();
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (ts - last) / 1000); last = ts;
    if (R && !R.over && !R.paused && $('#scr-play').classList.contains('active')) tick(dt * timeScale);
  }

  // =============== 啟動 ===============
  load(); ensureDaily();
  Monet.init();
  renderHome();
  requestAnimationFrame(frame);

  // 供自動測試使用的除錯介面（不影響遊戲）
  window.NMGame = {
    get S() { return S; }, get R() { return R; },
    advance(sec) { let n = Math.round(sec / 0.1); while (n-- > 0 && R && !R.over) tick(0.1); },
    setScale(x) { timeScale = x; },
    save: () => S,
  };
})();
