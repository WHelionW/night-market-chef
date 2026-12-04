/* 夜市熱炒王 v2 — 存檔、進度、選單（首頁/商店/場地/任務/結算） */
(function () {
  'use strict';
  const D = window.NM;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const KEY = 'nmchef_save_v2';
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const coin = '<img class="ic" src="assets/coin.webp" alt="">';

  // ---------- 存檔 ----------
  let S;
  const defSave = () => ({
    v: 2, coins: 0, xp: 0, day: 1, stars: {},
    up: { woks: 0, stove: 0, patience: 0, sign: 0 },
    iap: { premium: false, recipes: false, wokPlus: false, turbo: false, themes: [] },
    loc: 0, locs: [0], theme: 'lantern', sound: true,
    hints: {}, login: { last: '', streak: 0 },
    daily: { date: '', missions: [], prog: {}, claimed: {}, adCoins: 0, adPat: 0 },
    ach: {},
    stats: { served: 0, perfect: 0, earned: 0, burnt: 0, beer: 0, roach: 0, wokhei: 0, maxCombo: 0, season: 0 },
  });
  function merge(def, src) {
    if (!src || typeof src !== 'object') return def;
    for (const k in def) {
      if (!(k in src)) continue;
      const d = def[k];
      if (d && typeof d === 'object' && !Array.isArray(d)) def[k] = Object.keys(d).length ? merge(d, src[k]) : (src[k] && typeof src[k] === 'object' ? src[k] : d);
      else def[k] = src[k];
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
  const dishOk = (d) => S.iap.recipes || d.rank <= rankIdx();
  const ingOk = (k) => S.iap.recipes || D.ING[k].rank <= rankIdx();
  const seasonOk = (s) => S.iap.recipes || D.SEASON[s].rank <= rankIdx();
  const hasTheme = (id) => id === 'lantern' || S.iap.premium || S.iap.themes.includes(id);
  const maxWoks = () => Math.min(4, 2 + S.up.woks + (S.iap.wokPlus || S.iap.premium ? 1 : 0));
  const adLimit = () => (S.iap.premium ? 3 : 1);
  const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);

  function ensureDaily() {
    const t = todayKey();
    if (S.daily.date !== t) {
      const r = rng(parseInt(t.replace(/-/g, ''), 10));
      const hasSeason = Object.keys(D.SEASON).some(seasonOk);
      const pool = D.MISSIONS.filter((m) => !m.needSeason || hasSeason);
      const picks = [];
      while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      const tier = Math.min(2, Math.floor(rankIdx() / 2));
      S.daily = { date: t, adCoins: 0, adPat: 0, prog: {}, claimed: {}, missions: picks.map((m) => ({ key: m.key, target: m.targets[tier], coins: m.coins[tier], xp: m.xp[tier] })) };
    }
    // 每日登入獎勵：自動領取，不擋畫面
    if (S.login.last !== t) {
      S.login.streak = S.login.last === yesterdayKey() ? S.login.streak + 1 : 1;
      S.login.last = t;
      const amt = D.LOGIN_REWARDS[(S.login.streak - 1) % 7];
      S.coins += amt;
      setTimeout(() => toast(`每日登入第 ${S.login.streak} 天　+$${fmt(amt)}`, 2600), 600);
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
  function show(name) { $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'scr-' + name)); document.body.classList.toggle('playing', name === 'play'); }
  let toastT;
  function toast(msg, ms = 1600) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
  function modal(o) {
    const m = $('#modal'); m.classList.remove('hidden');
    m.innerHTML = `<div class="modal-box"><h3>${o.title || ''}</h3>${o.body || ''}<div class="modal-btns"></div></div>`;
    const box = $('.modal-btns', m);
    (o.buttons || [{ text: '好' }]).forEach((b) => {
      const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.innerHTML = b.text;
      el.onclick = () => { Sfx.click(); if (!b.keep) closeModal(); b.fn && b.fn(); };
      box.appendChild(el);
    });
  }
  function closeModal() { const m = $('#modal'); m.classList.add('hidden'); m.innerHTML = ''; }
  const header = (title) => `<div class="topbar"><button class="btn ghost small" data-act="home">返回</button><h2>${title}</h2><div class="coins">${coin}${fmt(S.coins)}</div></div>`;
  function applyTheme() { document.body.dataset.theme = S.theme; Sfx.setOn(S.sound); }

  // ---------- 首頁（快速開始） ----------
  function renderHome() {
    ensureDaily(); applyTheme();
    const ri = rankIdx(), rk = D.RANKS[ri], nx = D.RANKS[ri + 1];
    const pct = nx ? ((S.xp - rk.xp) / (nx.xp - rk.xp)) * 100 : 100;
    const loc = D.LOCS[S.loc];
    $('#home-info').innerHTML = `<div class="rank"><b>${rk.name}</b><div class="bar"><i style="width:${pct}%"></i></div><small>${nx ? `再 ${nx.xp - S.xp} XP 升「${nx.name}」` : '最高階級！'}</small></div>
      <div class="meta"><span>第 <b>${S.day}</b> 天 · ${loc.name}</span><span>${coin}${fmt(S.coins)}</span></div>`;
    $('#badge-m').classList.toggle('hidden', !claimable());
    show('title');
  }

  // ---------- 開店 ----------
  function dayConfig() {
    const loc = D.LOCS[S.loc], day = S.day;
    return {
      day, loc,
      dayLen: day === 1 ? 60 : day <= 3 ? 75 : 90,
      target: Math.round(((450 + 220 * (day - 1)) * loc.tm) / 50) * 50,
      nWoks: maxWoks(),
      cookMul: 1 + 0.07 * S.up.stove + (S.iap.turbo ? 0.12 : 0),
      patMul: 1 + 0.1 * S.up.patience,
      priceMul: loc.price * (1 + 0.06 * S.up.sign) * (S.iap.premium ? 1.1 : 1),
      ingOk, seasonOk, dishOk,
      hints: S.hints,
      adPatienceLeft: Math.max(0, adLimit() - S.daily.adPat),
    };
  }
  let curCfg = null;
  function startDay() {
    if (!NMPlay.ready) { toast('素材載入中…'); pendingStart = true; return; }
    Sfx.unlock(); closeModal();
    ensureDaily();
    curCfg = dayConfig();
    show('play');
    NMPlay.start(curCfg, {
      onEnd: endDay,
      onPause: pauseMenu,
      onMute: (on) => { S.sound = on; save(); },
      onHint: () => save(),
      onAdPatience: adPatience,
    });
  }
  let pendingStart = false;
  function pauseMenu() {
    NMPlay.pause();
    modal({ title: '暫停', body: '<p>休息一下～</p>', buttons: [
      { text: '繼續營業', cls: 'gold', fn: () => NMPlay.resume() },
      { text: S.sound ? '關閉音效' : '開啟音效', cls: 'ghost', fn: () => { S.sound = !S.sound; Sfx.setOn(S.sound); save(); NMPlay.resume(); } },
      { text: '放棄今天（收入不計）', cls: 'ghost', fn: () => { NMPlay.stop(); renderHome(); } },
    ] });
  }
  async function adPatience() {
    if (S.daily.adPat >= adLimit()) return;
    NMPlay.pause();
    const ok = S.iap.premium ? true : await Monet.showRewarded('patience_refill');
    NMPlay.resume();
    const sc = NMPlay.scene();
    if (ok && sc) { S.daily.adPat++; save(); sc.cfg.adPatienceLeft = Math.max(0, adLimit() - S.daily.adPat); sc.refillPatience(); sc.adBtn.setVisible(false); }
  }

  // ---------- 結算 ----------
  let lastRes = null;
  function endDay(r) {
    const cfg = curCfg, earned = Math.max(0, r.earned), pass = r.earned >= cfg.target;
    const stars = pass ? (r.earned >= cfg.target * 1.8 ? 3 : r.earned >= cfg.target * 1.4 ? 2 : 1) : 0;
    const ri0 = rankIdx();
    const bonus = pass ? 100 * stars : 0;
    const xpGain = r.xp + (pass ? 20 + 10 * stars : 5);
    S.coins += earned + bonus; S.xp += xpGain;
    const st = S.stats;
    st.served += r.served; st.perfect += r.perfect; st.earned += earned; st.burnt += r.burnt; st.beer += r.beer; st.roach += r.roach; st.wokhei += r.wokhei; st.season += r.season; st.maxCombo = Math.max(st.maxCombo, r.maxCombo);
    prog('serve', r.served); prog('perfect', r.perfect); progMax('earn', earned); prog('toss', r.tosses); prog('beer', r.beer); prog('season', r.season);
    if (pass) { prog('pass', 1); S.stars[cfg.day] = Math.max(S.stars[cfg.day] || 0, stars); if (cfg.day === S.day) S.day++; }
    const ri1 = rankIdx();
    const newDishes = D.DISHES.filter((d) => d.rank > ri0 && d.rank <= ri1).map((d) => d.name);
    const newLocs = D.LOCS.filter((l) => l.rank > ri0 && l.rank <= ri1).map((l) => l.name);
    save(); checkAch();
    pass ? Sfx.win() : Sfx.lose();
    renderResult({ cfg, pass, stars, earned, target: cfg.target, r, bonus, xpGain, rankUp: ri1 > ri0 ? D.RANKS[ri1] : null, newDishes, newLocs, doubled: false });
  }
  function renderResult(x) {
    lastRes = x;
    const r = x.r;
    $('#scr-result').innerHTML = `<div class="panel result">
      <div class="sign">${x.pass ? '營業成功！' : '目標沒達成'}</div>
      <div class="dim">第 ${x.cfg.day} 天 · ${x.cfg.loc.name}</div>
      <div class="stars">${[0, 1, 2].map((i) => `<span class="st ${i < x.stars ? 'on' : ''}" style="animation-delay:${i * 0.22}s">★</span>`).join('')}</div>
      <div class="big-money">${coin}$${fmt(x.earned)} <small>/ 目標 $${fmt(x.target)}</small></div>
      <div class="stat-grid"><div>出菜 ${r.served}</div><div>完美 ${r.perfect}</div><div>啤酒 ${r.beer}</div><div>最高連擊 x${r.maxCombo}</div>
        <div>燒焦 ${r.burnt}</div><div>氣走 ${r.lost}</div><div>翻鍋 ${r.tosses} 次</div><div>小強 ${r.roach}</div>
        <div>過關獎金 +$${fmt(x.bonus)}</div><div>經驗 +${x.xpGain}</div></div>
      ${x.rankUp ? `<div class="unlock">升階為「${x.rankUp.name}」！${x.newDishes.length ? '<br>新菜色：' + x.newDishes.join('、') : ''}${x.newLocs.length ? '<br>可開新店：' + x.newLocs.join('、') : ''}</div>` : ''}
      ${x.pass ? '' : '<p class="dim">提示：一直翻鍋、同時開兩口鍋、先做耐心快沒的客人！</p>'}
      <div class="col-btns">
        <button class="btn gold big" data-act="play">${x.pass ? '下一天 ▶' : '再挑戰一次'}</button>
        ${x.earned > 0 ? `<button class="btn green" data-act="double" ${x.doubled ? 'disabled' : ''}>${x.doubled ? '已領取雙倍' : (S.iap.premium ? '尊榮免廣告：收入加倍 +$' : '自願看廣告：收入加倍 +$') + fmt(x.earned)}</button>` : ''}
        <div class="row2"><button class="btn" data-act="shop">升級商店</button><button class="btn ghost" data-act="home">回首頁</button></div>
      </div></div>`;
    show('result');
  }

  // ---------- 商店 ----------
  let shopTab = 'up';
  function renderShop() {
    applyTheme();
    let body = '';
    if (shopTab === 'up') {
      body = Object.entries(D.UPGRADES).map(([k, u]) => {
        const lv = S.up[k], max = lv >= u.max, cost = max ? 0 : u.cost(lv);
        return `<div class="card item"><div class="grow"><h4>${u.name}</h4><div class="lv">${'■'.repeat(lv)}${'□'.repeat(u.max - lv)}</div><div class="dim">${max ? '已滿級' : u.desc(lv)}</div></div>
          <button class="btn small ${max ? 'ghost' : 'gold'}" data-buy="${k}" ${max || S.coins < cost ? 'disabled' : ''}>${max ? 'MAX' : '$' + fmt(cost)}</button></div>`;
      }).join('');
      const left = 5 - S.daily.adCoins;
      body += `<div class="card item"><div class="grow"><h4>看廣告領 $1,000</h4><div class="dim">${S.iap.premium ? '尊榮版：免看廣告直接領' : '自願觀看，不看也沒關係'}（今日剩 ${left} 次）</div></div>
        <button class="btn small green" data-act="adcoins" ${left <= 0 ? 'disabled' : ''}>${S.iap.premium ? '直接領' : '看廣告'}</button></div>`;
    } else {
      const owned = (id) => id === 'deluxe' ? S.iap.premium : id === 'recipes' ? S.iap.recipes : id === 'wok_plus' ? S.iap.wokPlus || S.iap.premium : id === 'stove_turbo' ? S.iap.turbo : id.startsWith('theme_') ? S.iap.themes.includes(id.slice(6)) || S.iap.premium : false;
      body = Object.entries(D.PRODUCTS).map(([id, p]) => `<div class="card item"><div class="grow"><h4>${p.name}</h4><div class="dim">${p.desc}</div></div>
        <button class="btn small ${owned(id) ? 'ghost' : 'gold'}" data-iap="${id}" ${owned(id) ? 'disabled' : ''}>${owned(id) ? '已擁有' : p.price}</button></div>`).join('');
      body += `<div class="sec">選單主題</div><div class="card">` + D.THEMES.map((t) => `<div class="row"><span class="grow">${t.name}</span><button class="btn small ${S.theme === t.id ? 'green' : 'ghost'}" data-settheme="${t.id}" ${hasTheme(t.id) ? '' : 'disabled'}>${S.theme === t.id ? '使用中' : hasTheme(t.id) ? '套用' : '未擁有'}</button></div>`).join('') + `</div>
        <button class="btn ghost small wide" data-act="restore">恢復購買</button><p class="dim">（測試模式：購買不會真的扣款）</p>`;
    }
    $('#scr-shop').innerHTML = header('升級商店') + `<div class="tabs"><button class="${shopTab === 'up' ? 'on' : ''}" data-tab="up">升級</button><button class="${shopTab === 'iap' ? 'on' : ''}" data-tab="iap">付費加值</button></div><div class="scroll">${body}</div>`;
    show('shop');
  }
  function grant(id, restore) {
    const p = D.PRODUCTS[id];
    if (p.consumable) S.coins += p.coins;
    else if (id === 'deluxe') { S.iap.premium = true; if (!restore) S.coins += 20000; }
    else if (id === 'recipes') S.iap.recipes = true;
    else if (id === 'wok_plus') S.iap.wokPlus = true;
    else if (id === 'stove_turbo') S.iap.turbo = true;
    else if (id.startsWith('theme_')) { const t = id.slice(6); if (!S.iap.themes.includes(t)) S.iap.themes.push(t); }
    save(); checkAch();
  }

  // ---------- 場地 ----------
  function renderLoc() {
    const ri = rankIdx();
    const cards = D.LOCS.map((l, i) => {
      const own = S.locs.includes(i), cur = S.loc === i, rankOk = ri >= l.rank;
      let btn;
      if (cur) btn = '<button class="btn small green" disabled>營業中</button>';
      else if (own) btn = `<button class="btn small gold" data-locgo="${i}">前往</button>`;
      else if (!rankOk) btn = `<button class="btn small ghost" disabled>需「${D.RANKS[l.rank].name}」</button>`;
      else btn = `<button class="btn small gold" data-locbuy="${i}" ${S.coins < l.cost ? 'disabled' : ''}>$${fmt(l.cost)}</button>`;
      return `<div class="card loc ${own || rankOk ? '' : 'lock'}"><div class="locpic lp${i}"></div><div class="row"><div class="grow"><h4>${l.name}</h4><div class="dim">${l.desc}</div>
        <div class="dim">${l.tables} 張桌 · 售價 ×${l.price} · 客流 ×${l.rate}</div></div>${btn}</div></div>`;
    }).join('');
    $('#scr-loc').innerHTML = header('店面場地') + `<div class="scroll">${cards}</div>`;
    show('loc');
  }

  // ---------- 任務 / 成就 / 食譜 ----------
  function renderMissions() {
    ensureDaily();
    const ms = S.daily.missions.map((m, i) => {
      const def = D.MISSIONS.find((x) => x.key === m.key), p = Math.min(m.target, S.daily.prog[m.key] || 0), done = p >= m.target, cl = S.daily.claimed[i];
      return `<div class="card item"><div class="grow"><h4>${def.text(m.target)}</h4><div class="bar"><i style="width:${(p / m.target) * 100}%"></i></div><div class="dim">${fmt(p)} / ${fmt(m.target)} · 獎勵 $${fmt(m.coins)} + ${m.xp} XP</div></div>
        <button class="btn small ${done && !cl ? 'gold' : 'ghost'}" data-claim="${i}" ${done && !cl ? '' : 'disabled'}>${cl ? '已領' : done ? '領取' : '進行中'}</button></div>`;
    }).join('');
    const ach = D.ACH.map((a) => `<div class="card item ${S.ach[a.id] ? '' : 'lock'}"><div class="grow"><h4>${S.ach[a.id] ? '★ ' : ''}${a.name}</h4><div class="dim">${a.desc}</div></div><span class="dim">$${fmt(a.coins)}</span></div>`).join('');
    $('#scr-missions').innerHTML = header('任務與成就') + `<div class="scroll"><div class="card">連續登入 <b>${S.login.streak}</b> 天 · 累積 ★ ${totalStars()}</div>
      <div class="sec">今日任務（每天更新）</div>${ms}<div class="sec">成就</div>${ach}</div>`;
    show('missions');
  }
  function showRecipes() {
    const items = D.DISHES.map((d) => {
      const ok = dishOk(d);
      const pic = d.beer ? 'beer_open' : `${d.ing}_ok`;
      return `<div class="d ${ok ? '' : 'lock'}"><img src="assets/${pic}.webp" alt="">${d.season ? `<img class="s" src="assets/${d.season}.webp" alt="">` : ''}<b>${d.name}</b><span>${ok ? '$' + d.price : '需「' + D.RANKS[d.rank].name + '」'}</span></div>`;
    }).join('');
    modal({ title: '菜單', body: `<p class="dim">有調味的菜：海鮮下鍋後，把調味料拖進鍋裡。</p><div class="dish-grid">${items}</div>`, buttons: [{ text: '關閉' }] });
  }
  function showHelp() {
    modal({ title: '怎麼玩', body: `<ol class="help">
      <li>把海鮮從水族箱 / 竹籃<b>拖進炒鍋</b>。</li>
      <li><b>一直點鍋子翻炒</b>！太久沒翻會黏鍋、冒黑煙、燒得更快。</li>
      <li>看食物<b>變色</b>（蝦變橘、蛤蜊打開）＋熟度條到綠色＝完美。</li>
      <li>把鍋裡的菜<b>拖到盤子</b>，再把盤子<b>拖到點菜的那一桌</b>。</li>
      <li>啤酒：從啤酒箱拖到出餐口 → 拿開瓶器拖到瓶蓋 → 拖給客人。</li>
      <li>燒焦了就拖到垃圾桶。大火熟得快、翻 3 次以上有「鑊氣」加價！</li>
      <li>看到小強就點牠！</li></ol>`, buttons: [{ text: '知道了', cls: 'gold' }] });
  }
  function settings() {
    modal({ title: '設定', body: '', buttons: [
      { text: S.sound ? '音效：開' : '音效：關', cls: 'ghost', fn: () => { S.sound = !S.sound; Sfx.setOn(S.sound); save(); settings(); } },
      { text: '重新顯示新手提示', cls: 'ghost', fn: () => { S.hints = {}; save(); toast('下一場會再顯示提示'); } },
      { text: '清除存檔', cls: 'ghost', fn: () => modal({ title: '確定清除？', body: '<p>進度、金錢、升級都會消失。</p>', buttons: [{ text: '取消', cls: 'ghost' }, { text: '清除', fn: () => { localStorage.removeItem(KEY); load(); renderHome(); } }] }) },
      { text: '關閉', cls: 'gold' },
    ] });
  }

  // ---------- 事件 ----------
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act],[data-buy],[data-iap],[data-settheme],[data-tab],[data-locgo],[data-locbuy],[data-claim]');
    if (!b) return;
    Sfx.unlock(); Sfx.click();
    const ds = b.dataset;
    if (ds.act) return act(ds.act);
    if (ds.tab) { shopTab = ds.tab; return renderShop(); }
    if (ds.buy) { const u = D.UPGRADES[ds.buy], lv = S.up[ds.buy], c = u.cost(lv); if (lv < u.max && S.coins >= c) { S.coins -= c; S.up[ds.buy]++; save(); Sfx.coin(); toast(`${u.name} 升級！`); renderShop(); } return; }
    if (ds.iap) { const ok = await Monet.purchase(ds.iap); if (ok) { grant(ds.iap); Sfx.win(); toast('購買成功！謝謝支持'); renderShop(); } return; }
    if (ds.settheme) { S.theme = ds.settheme; save(); applyTheme(); return renderShop(); }
    if (ds.locgo !== undefined) { S.loc = +ds.locgo; save(); return renderLoc(); }
    if (ds.locbuy !== undefined) { const l = D.LOCS[+ds.locbuy]; if (S.coins >= l.cost) { S.coins -= l.cost; S.locs.push(+ds.locbuy); S.loc = +ds.locbuy; save(); checkAch(); Sfx.win(); toast(`開張：${l.name}`); renderLoc(); } return; }
    if (ds.claim !== undefined) { const i = +ds.claim, m = S.daily.missions[i]; if ((S.daily.prog[m.key] || 0) >= m.target && !S.daily.claimed[i]) { S.daily.claimed[i] = true; S.coins += m.coins; S.xp += m.xp; save(); Sfx.coin(); toast(`+$${fmt(m.coins)} · +${m.xp} XP`); checkAch(); renderMissions(); } }
  });
  async function act(a) {
    switch (a) {
      case 'play': return startDay();
      case 'home': NMPlay.stop(); return renderHome();
      case 'shop': return renderShop();
      case 'loc': return renderLoc();
      case 'missions': return renderMissions();
      case 'recipes': return showRecipes();
      case 'help': return showHelp();
      case 'settings': return settings();
      case 'restore': { const ids = await Monet.restore(); ids.forEach((id) => grant(id, true)); toast(ids.length ? '已恢復購買' : '沒有可恢復的項目'); return renderShop(); }
      case 'adcoins': if (S.daily.adCoins >= 5) return; if (S.iap.premium || (await Monet.showRewarded('bonus_coins'))) { S.daily.adCoins++; S.coins += 1000; save(); Sfx.coin(); toast('+$1,000'); } return renderShop();
      case 'double': if (!lastRes || lastRes.doubled || lastRes.earned <= 0) return; if (S.iap.premium || (await Monet.showRewarded('double_earnings'))) { lastRes.doubled = true; S.coins += lastRes.earned; save(); Sfx.coin(); toast(`收入加倍 +$${fmt(lastRes.earned)}`); renderResult(lastRes); } return;
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && document.body.classList.contains('playing') && NMPlay.scene() && !NMPlay.scene().st.over && !NMPlay.scene().paused) pauseMenu(); });

  // ---------- 啟動 ----------
  load(); applyTheme();
  NMPlay.onProgress = (p) => { const b = $('#loadbar i'); if (b) b.style.width = Math.round(p * 100) + '%'; };
  NMPlay.onReady = () => { $('#loadbar').classList.add('done'); $('#btn-start').disabled = false; $('#btn-start').textContent = '開店！'; if (pendingStart) { pendingStart = false; startDay(); } };
  NMPlay.boot('stage');
  Monet.init();
  renderHome();
  window.NMGame = { get S() { return S; }, save, startDay, renderHome };
})();
