/* 夜市熱炒王 v3 — 存檔、進度、選單（首頁/升級商店/食譜/練習/場地/任務/結算） */
(function () {
  'use strict';
  const D = window.NM;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const KEY = 'nmchef_save_v3';
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const coin = '<img class="ic" src="assets/coin.webp" alt="">';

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
  function load() { try { S = merge(defSave(), JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { S = defSave(); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayKey = () => dkey(new Date());
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dkey(d); };
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const rankIdx = (xp = S.xp) => { let r = 0; D.RANKS.forEach((x, i) => { if (xp >= x.xp) r = i; }); return r; };
  const hasStation = (st) => !st || st === 'wok' || (st === 'fryer' && S.up.fryer > 0);
  const nWoks = () => Math.min(4, 1 + S.up.woks + (S.iap.starter ? 1 : 0) + (S.iap.deluxe ? 1 : 0));
  const hasTheme = (id) => id === 'lantern' || S.iap.decor.includes(id);
  const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
  const adsLeft = (k) => Math.max(0, D.ADS[k] - (S.daily.ads[k] || 0));
  const premium = () => S.iap.deluxe;
  // 料理狀態：menu（可上菜）/ lesson（買了還沒教）/ buy（可以買）/ rank（階級不夠）/ station（缺設備）
  function dishState(d) {
    if (S.owned[d.id]) return !hasStation(d.station) ? 'station' : S.learned[d.id] ? 'menu' : 'lesson';
    if (d.station === 'fryer' && !S.up.fryer) return 'station';
    if (d.premium && S.iap.pack_harbor) return 'buy';
    if (d.rank > rankIdx()) return 'rank';
    return 'buy';
  }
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
  function show(name) { $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'scr-' + name)); document.body.classList.toggle('playing', name === 'play'); document.body.classList.toggle('on-result', name === 'result'); }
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
  const dishIcon = (d, cls = '') => `<div class="dimg ${cls}"><img src="assets/${D.dishImg(d)}.webp" alt="">${d.season ? `<img class="s" src="assets/${d.season}.webp" alt="">` : ''}${d.station === 'fryer' ? '<i class="fry">炸</i>' : ''}</div>`;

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
      loc, tableLv: S.up.tables, plates: 2 + S.up.plates, beerSlots: 1 + S.up.fridge,
      stability: S.up.stability, fryTemp: S.up.fryTemp, cookMul: 1 + 0.08 * S.up.stove,
      fan: S.up.fan, tea: S.up.tea, tv: S.up.tv > 0,
      patMul: 1 + 0.12 * S.up.tea, patDrain: (1 - 0.1 * S.up.fan) * (S.up.tv ? 0.85 : 1),
      rag: S.up.rag > 0 || S.iap.starter, helper: S.up.helper > 0,
      decor: S.theme, decorTint: th && th.tint,
    };
  }
  function dayConfig() {
    const loc = D.LOCS[S.loc], day = S.day;
    return Object.assign(baseCfg(), {
      mode: 'day', day, dayLen: D.DAY_LEN,
      nWoks: nWoks(), fryer: S.up.fryer > 0,
      winMul: D.curve.winMul(day),
      priceMul: loc.price * (1 + 0.05 * S.up.sign) * (premium() ? 1.1 : 1),
      menu: D.pickMenu(menuDishes(), day), hints: S.hints,
      regulars: D.REGULARS.filter((g) => day >= g.from).map((g) => Object.assign({}, g, { aff: (S.regulars[g.id] || {}).aff || 0, visits: (S.regulars[g.id] || {}).visits || 0 })),
      adPatienceLeft: adsLeft('patience'),
    });
  }
  function soloConfig(mode, dish) {
    const d = D.DISH[dish];
    return Object.assign(baseCfg(), {
      mode, day: Math.max(1, S.day), dish, menu: [dish],
      nWoks: d.station === 'wok' ? 1 : 0, fryer: d.station === 'fryer',
      winMul: mode === 'lesson' ? 1.2 : 1, priceMul: 1, helper: false, hints: S.hints,
    });
  }

  // ---------- 開店（先上新菜教學） ----------
  let curCfg = null, pendingStart = false;
  function startDay(skipLessons) {
    if (!NMPlay.ready) { toast('素材載入中…'); pendingStart = true; return; }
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
    if (!NMPlay.ready) { toast('素材載入中…'); return; }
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
    const tip = Math.round((earned * G.tip) / 10) * 10;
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
    (r.regVisits || []).forEach((v) => { const o = (S.regulars[v.id] = S.regulars[v.id] || { visits: 0, aff: 0 }); o.visits++; if (v.good) o.aff = Math.min(10, o.aff + 1); });
    if (cfg.day === S.day) S.day++;
    const ri1 = rankIdx();
    const newDishes = D.DISHES.filter((d) => d.rank > ri0 && d.rank <= ri1 && !d.premium).map((d) => d.name);
    const newUps = Object.values(D.UPGRADES).filter((u) => [0, 1, 2, 3, 4].some((lv) => lv < u.max && u.rank(lv) > ri0 && u.rank(lv) <= ri1)).map((u) => u.name);
    const newLocs = D.LOCS.filter((l) => l.rank > ri0 && l.rank <= ri1).map((l) => l.name);
    save(); checkAch();
    G.stars >= 2 ? Sfx.win() : Sfx.coin();
    const regLine = (r.regVisits || []).length ? `<div class="dim">常客來訪：${r.regVisits.map((v) => { const g = D.REGULARS.find((x) => x.id === v.id); return g ? g.name + (v.good ? '（好感+1）' : '') : ''; }).join('、')}</div>` : '';
    renderResult({ cfg, earned, tip, r, rt, xpGain, rankUp: ri1 > ri0 ? D.RANKS[ri1] : null, newDishes, newUps, newLocs, doubled: false, regLine });
  }
  const adBonus = (e) => Math.round((e * D.ADS.double) / 10) * 10;
  function renderResult(x) {
    lastRes = x;
    const r = x.r, rt = x.rt, G = rt.grade, P = rt.part;
    const canDouble = !x.doubled && x.earned > 0 && adsLeft('double') > 0;
    const bar = (name, v, note) => `<div class="rrow"><span>${name}</span><div class="bar"><i style="width:${Math.round(v * 100)}%"></i></div><small>${note}</small></div>`;
    $('#scr-result').innerHTML = `<div class="panel result"><div class="rbody">
      <div class="sign brush">${x.cfg.day === 1 ? '開張大吉！' : '今天打烊囉'}</div>
      <div class="dim">第 ${x.cfg.day} 天 · ${x.cfg.loc.name}</div>
      <div class="grade g${G.g}">${G.g}</div><div class="grade-txt">${G.text}（${rt.score} 分）</div>
      <div class="stars">${[0, 1, 2].map((i) => `<span class="st ${i < G.stars ? 'on' : ''}" style="animation-delay:${i * 0.22}s">★</span>`).join('')}</div>
      <div class="big-money">${coin}$${fmt(x.earned)} <small>營業額</small></div>
      <div class="dim">評價小費 +${Math.round(G.tip * 100)}%：<b>+$${fmt(x.tip)}</b> · XP +${x.xpGain}</div>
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
      </div><div class="col-btns rfoot">
        ${canDouble ? `<button class="btn green big" data-act="double">${premium() ? '尊榮：營業額' : '看廣告 營業額'} +50%（+$${fmt(adBonus(x.earned))}）</button>` : ''}
        <button class="btn gold big" data-act="next">開下一天</button>
        <div class="row2"><button class="btn" data-act="shop">升級</button><button class="btn ghost" data-act="home">回首頁</button></div>
      </div></div>`;
    show('result');
  }

  // ---------- 升級商店 ----------
  let shopTab = 'kitchen';
  const TABS = [['kitchen', '設備'], ['dining', '外場'], ['clean', '清潔'], ['recipes', '食譜書'], ['regulars', '常客簿'], ['iap', '加值']];
  function upgradeCard(id) {
    const u = D.UPGRADES[id], lv = S.up[id];
    let max = u.max;
    if (id === 'woks') max = Math.min(u.max, 4 - 1 - (S.iap.starter ? 1 : 0) - (S.iap.deluxe ? 1 : 0));
    const maxed = lv >= max;
    const pips = '●'.repeat(lv) + '○'.repeat(Math.max(0, u.max - lv));
    if (maxed) return `<div class="card"><div class="item"><div class="grow"><h4>${u.name} <span class="lv">${pips}</span></h4><div class="dim">已滿級</div></div><span class="done">✓</span></div></div>`;
    const c = u.cost(lv), rk = u.rank(lv), lockR = rk > rankIdx(), lockN = u.needs && !S.up[u.needs];
    const disc = Math.round((c * (1 - D.ADS.discountPct)) / 50) * 50;
    const adOk = u.ad && adsLeft('discount') > 0 && !lockR && !lockN;
    return `<div class="card ${lockR || lockN ? 'lock' : ''}" data-up="${id}"><div class="item"><div class="grow">
      <h4>${u.name} <span class="lv">${pips}</span></h4><div class="dim">${u.desc(lv)}</div>
      ${lockR ? `<div class="req">需要階級「${D.RANKS[rk].name}」</div>` : lockN ? `<div class="req">需要先買「${D.UPGRADES[u.needs].name}」</div>` : ''}</div>
      <div class="buy-col"><button class="btn gold small" data-buy="${id}" ${lockR || lockN || S.coins < c ? 'disabled' : ''}>${coin}${fmt(c)}</button>
      ${adOk ? `<button class="btn green small" data-buyad="${id}" ${S.coins < disc ? 'disabled' : ''}>${premium() ? '尊榮價' : '看廣告'} ${coin}${fmt(disc)}</button>` : ''}</div></div></div>`;
  }
  function renderShop(tab) {
    if (tab) shopTab = tab;
    let body = '';
    if (['kitchen', 'dining', 'clean'].includes(shopTab)) {
      body += Object.keys(D.UPGRADES).filter((k) => D.UPGRADES[k].cat === shopTab).map(upgradeCard).join('');
      if (shopTab === 'kitchen') body += `<div class="sec">更多設備（開發中）</div>` + Object.entries(D.STATIONS).filter(([, s]) => s.roadmap).map(([k, s]) => `<div class="card lock"><div class="item"><img class="thumb" src="assets/${k}.webp" alt=""><div class="grow"><h4>${s.name} <span class="tag">開發中</span></h4><div class="dim">${s.desc}</div></div></div></div>`).join('');
      if (shopTab === 'dining') body += `<div class="dim" style="margin:4px 2px 10px">桌椅越大，一桌坐越多人、點越多菜（一桌一張點菜單）。</div>`;
      body += `<div class="dim center">看廣告打 75 折：今日剩 ${adsLeft('discount')} 次</div>`;
    } else if (shopTab === 'recipes') {
      const groups = [['wok', '炒鍋料理'], ['fryer', '炸鍋料理']];
      body += groups.map(([st, title]) => `<div class="sec">${title}${st === 'fryer' && !S.up.fryer ? '（需要炸鍋）' : ''}</div>` + D.DISHES.filter((d) => d.station === st).map(recipeCard).join('')).join('');
    } else if (shopTab === 'regulars') {
      body += `<div class="dim" style="margin:4px 2px 10px">常客會在之後的日子再回來，記得他們最愛的菜！服務得好會加好感：每 2 點好感 +3% 小費（最多 +15%）。</div>`;
      body += D.REGULARS.map((g) => {
        const o = S.regulars[g.id] || { visits: 0, aff: 0 }, met = o.visits > 0, fav = D.DISH[g.fav];
        const stamps = Array.from({ length: 10 }, (_, i) => `<i class="stamp ${i < o.aff ? 'on' : ''}">★</i>`).join('');
        return `<div class="card ${met ? '' : 'lock'}"><div class="item"><img class="thumb char" src="assets/c_${g.char}_walk.webp" alt=""><div class="grow"><h4>${met ? g.name : '？？？'}</h4>
          <div class="dim">${met ? `來過 ${o.visits} 次 · 最愛：${fav ? fav.name : '—'} · 小費 +${Math.round(D.regularBonus(o.aff) * 100)}%` : `第 ${g.from} 天後可能會出現`}</div>
          <div class="stamps">${stamps}</div>${met ? `<div class="dim">「${g.lines[Math.min(g.lines.length - 1, Math.floor(o.aff / 4))]}」</div>` : ''}</div></div></div>`;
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
  function recipeCard(d) {
    const s = dishState(d);
    const right = s === 'menu' ? `<button class="btn small ghost" data-practice="${d.id}">練習</button>`
      : s === 'lesson' ? `<button class="btn small green" data-lesson="${d.id}">上教學</button>`
      : s === 'buy' ? `<button class="btn small gold" data-recipe="${d.id}" ${S.coins < d.cost ? 'disabled' : ''}>${coin}${fmt(d.cost)}</button>`
      : s === 'rank' ? `<span class="req">${D.RANKS[d.rank].name}${d.premium ? '<br>或海港名菜包' : ''}</span>`
      : `<span class="req">需要炸鍋</span>`;
    const ms = S.dishStats[d.id] || { n: 0, perfect: 0 }, stars = d.beer ? 0 : ms.perfect >= 10 ? 3 : ms.n >= 10 ? 2 : ms.n >= 1 ? 1 : 0;
    const steps = d.beer ? '啤酒箱 → 開瓶 → 上桌' : d.station === 'fryer' ? `${D.ING[d.ing].name} → 下鍋炸 → 甩油${d.season ? ' → ' + D.SEASON[d.season].name : ''}` : `（+沙拉油）→ ${D.ING[d.ing].name}${d.season ? ' → ' + D.SEASON[d.season].name : ''} → 翻炒`;
    return `<div class="card ${s === 'rank' || s === 'station' ? 'lock' : ''}"><div class="item">${dishIcon(d)}<div class="grow"><h4>${d.name}${d.beer ? '' : ` <span class="mstar">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>`}</h4><div class="dim">售價 $${d.price}${s === 'menu' ? ' · 已上菜單' : s === 'lesson' ? ' · 待教學' : ''}</div><div class="steps">${steps}</div>${d.beer ? '' : `<div class="dim">做過 ${ms.n} 道 · 完美 ${ms.perfect}</div>`}</div>${right}</div></div>`;
  }
  function buyUpgrade(id, discounted) {
    const u = D.UPGRADES[id], lv = S.up[id];
    let c = u.cost(lv); if (discounted) c = Math.round((c * (1 - D.ADS.discountPct)) / 50) * 50;
    if (S.coins < c || u.rank(lv) > rankIdx()) return false;
    S.coins -= c; S.up[id]++;
    if (id === 'fryer') S.owned.f_shrimp_pepsalt = 1;
    save(); Sfx.coin(); toast(`${u.name} ${S.up[id] > 1 ? '升級' : '購買'}成功！`);
    if (id === 'fryer') modal({ title: '新設備：炸鍋！', body: `<img class="thumb big" src="assets/fryer.webp" alt=""><p>放籃下鍋 → 看油溫 → 金黃時起鍋 → 甩油 → 撒胡椒鹽。<br>先來學第一道炸物「鹹酥溪蝦」！</p>`, buttons: [{ text: '開始教學', cls: 'gold', fn: () => startLesson('f_shrimp_pepsalt', () => renderShop()) }, { text: '晚點再學', cls: 'ghost', fn: () => renderShop() }] });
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
      const own = S.locs.includes(i), cur = S.loc === i, lockR = l.rank > rankIdx();
      return `<div class="card ${lockR && !own ? 'lock' : ''}"><div class="locpic lp${i}"></div><div class="item"><div class="grow"><h4>${l.name}</h4><div class="dim">${l.desc}<br>售價 x${l.price} · 客人 x${l.rate} · 目標 x${l.tm}</div>${lockR && !own ? `<div class="req">需要階級「${D.RANKS[l.rank].name}」</div>` : ''}</div>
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
    const b = e.target.closest('[data-act],[data-buy],[data-buyad],[data-iap],[data-settheme],[data-tab],[data-locgo],[data-locbuy],[data-claim],[data-recipe],[data-lesson],[data-practice]');
    if (!b || b.disabled) return;
    Sfx.unlock(); Sfx.click();
    const ds = b.dataset;
    if (ds.act) return act(ds.act);
    if (ds.tab) return renderShop(ds.tab);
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
    if (ds.locbuy !== undefined) { const l = D.LOCS[+ds.locbuy]; if (S.coins >= l.cost && l.rank <= rankIdx()) { S.coins -= l.cost; S.locs.push(+ds.locbuy); S.loc = +ds.locbuy; save(); checkAch(); Sfx.win(); toast(`開張：${l.name}`); renderLoc(); } return; }
    if (ds.claim !== undefined) { const i = +ds.claim, m = S.daily.missions[i]; if ((S.daily.prog[m.key] || 0) >= m.target && !S.daily.claimed[i]) { S.daily.claimed[i] = true; S.coins += m.coins; S.xp += m.xp; save(); Sfx.coin(); toast(`+$${fmt(m.coins)} · +${m.xp} XP`); checkAch(); renderMissions(); } }
  });
  async function act(a) {
    switch (a) {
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
  document.addEventListener('visibilitychange', () => { const sc = NMPlay.scene(); if (document.hidden && document.body.classList.contains('playing') && sc && sc.st && !sc.st.over && !sc.paused && sc.mode === 'day') pauseMenu(); });

  // ---------- 啟動 ----------
  load(); applyTheme();
  NMPlay.onProgress = (p) => { const b = $('#loadbar i'); if (b) b.style.width = Math.round(p * 100) + '%'; };
  NMPlay.onReady = () => { $('#loadbar').classList.add('done'); const bs = $('#btn-start'); bs.disabled = false; bs.classList.remove('loading'); if (pendingStart) { pendingStart = false; startDay(); } };
  NMPlay.boot('stage');
  Monet.init();
  renderHome();
  window.NMGame = { get S() { return S; }, save, startDay, renderHome, startLesson, startPractice, renderShop, dishState, menuDishes, dayConfig };
})();
