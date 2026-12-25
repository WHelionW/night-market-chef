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
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  // v5.3.x 有些存檔的日期沒補零（2024-12-7）；v6 的 todayKey 有補零，不正規化會被當成「還沒簽」而重複發獎勵
  const canonDate = (s) => {
    if (!s || typeof s !== 'string') return s || '';
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    return m ? m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]) : s;
  };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const coin = '<img class="ic" src="assets/coin.webp" alt="">';
  const uico = (n, cls) => `<img class="uico ${cls || ''}" src="assets/${n}.webp" alt="">`;

  // ---------- 存檔 ----------
  // 格式、驗證、遷移與語意修復在 save-core.js（NM.saves），權益帳本在 entitlements.js（NM.ent）。這裡只負責讀寫與畫面。
  let S;
  const SV = D.saves, ENT = D.ent;
  const KEY_BAK = KEY + '_bak', KEY_BAD = KEY + '_corrupt', KEY_PRE = KEY + '_preimport';
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const numOk = (n, min) => typeof n === 'number' && isFinite(n) && n >= min;
  const defSave = SV.defaults, saveValid = SV.valid, parseSave = SV.parse, fromFuture = SV.future;
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  // 損毀的存檔原文另外留一份（_corrupt／_corrupt_bak），新的損毀不會蓋掉舊的（舊的移到 _corrupt_prev），供手動救援
  function stash(k, raw) {
    if (raw == null) return true;
    const cur = lsGet(k);
    if (cur === raw) return true;
    if (cur && !lsSet(k + '_prev', cur)) return false;
    return lsSet(k, raw);
  }
  // 讀檔發現存檔壞掉、又沒有備份可還原時，遊戲會先用全新存檔開始；在玩家真的玩出新進度之前不寫入，
  // 這樣首頁自動呼叫的 save()（ensureDaily 等）不會把還沒救援的損毀存檔／備份蓋成空白存檔
  let holdFresh = false, holdFp = '';
  const freshFp = () => JSON.stringify(S, (k, v) => (k === 'daily' ? undefined : v));
  let readBlocked = false, blockWhy = '';   // blockWhy：future（存檔較新）、read（讀不到）、preserve（無法保留損毀原文）
  function load() {
    let note = '';
    holdFresh = false;
    readBlocked = false; blockWhy = '';
    let raw, bak;
    try {
      raw = localStorage.getItem(KEY);
      bak = localStorage.getItem(KEY_BAK);
    } catch (e) { readBlocked = true; blockWhy = 'read'; note = '無法讀取存檔，請檢查儲存空間後重新載入。'; }
    let obj = parseSave(raw);
    if (fromFuture(raw) || (!obj && fromFuture(bak))) {
      readBlocked = true; blockWhy = 'future';
      note = '存檔版本較新，請先更新遊戲。目前暫停寫入。';
    } else if (!obj && (raw != null || bak != null)) {
      const bo = parseSave(bak);
      if (!stash(KEY_BAD, raw) || (!bo && !stash(KEY_BAD + '_bak', bak))) { readBlocked = true; blockWhy = 'preserve'; }
      if (bo) {
        obj = bo;
        if (!readBlocked && !lsSet(KEY, bak)) { readBlocked = true; blockWhy = 'preserve'; }
        note = '已自動還原上一份備份';
      } else { note = '存檔毀損且沒有可用備份，已暫時重新開始'; holdFresh = true; }
      if (readBlocked) note += '。儲存失敗，請先匯出進度';
    }
    const opened = SV.open(obj, Date.now());
    S = opened.save;
    window.__nmSaveRepairs = opened.notes;
    if (note) { try { toast(note, 4200); } catch (e) {} window.__nmSaveNote = note; }
    // 舊的「啤酒冰箱／自動開瓶器／飲料菜單」併入新的冰箱分階
    if (S.up) {
      if (S.up.beertower && (S.up.fridge || 0) < 3) S.up.fridge = 3;
      // v5：收銀員併入外場幫手；舊的外場工讀生（會送菜）＝新外場 1 級
      if (S.up.cashier > 0 && !S._cashMig) { S._cashMig = 1; S.up.waiter = Math.max(S.up.waiter || 0, 1); }
      if (S.up.fridge === 1 && !S.up.beertower && !S._fridgeMigrated) { /* 舊冰箱只有 1 級＝現在的單門 */ S._fridgeMigrated = 1; }
    }
    if (S.login) S.login.last = canonDate(S.login.last);
    if (S.daily) {
      S.daily.date = canonDate(S.daily.date);
      // v5 ads：{ double, coins, discount, patience } → v6 要有 env／reward，不然紅包次數從 undefined 起跳
      const ads = S.daily.ads || (S.daily.ads = {});
      if (ads.env == null) ads.env = 0;
      if (ads.reward == null) ads.reward = 0;
    }
    if (holdFresh) holdFp = freshFp();
  }
  function fridgeCfg() {
    const F = D.fridgeOf(S.up);
    // 若玩家以前買過飲料菜單，已解鎖的飲料保留
    const fromMenu = D.DRINKS.filter((d) => d.lv <= (S.up.drinks || 0)).map((d) => d.id);
    const fromFridge = D.DRINKS.filter((d) => d.lv <= F.drinks).map((d) => d.id);
    const drinks = Array.from(new Set(fromMenu.concat(fromFridge)));
    return { F, drinks, beerSlots: F.slots, beertower: F.autoOpen || S.up.beertower > 0, cold: F.cold, autoBeer: F.autoServe, drinkStock: F.stock, restock: F.restock, fridgeName: F.name, fridgeLv: S.up.fridge || 0, chilled: (S.up.fridge || 0) >= 1 };
  }
  // 存檔：先寫主存檔，成功後才把「上一份有效存檔」轉成備份；寫入失敗（容量滿／無痕模式）不再默默吞掉，會提示玩家（30 秒內最多一次）
  let saveFailAt = 0;
  function saveFailed(e) {
    window.__nmSaveFail = (window.__nmSaveFail || 0) + 1;
    NMMetrics.count('saveFail');
    const t = Date.now();
    if (t - saveFailAt < 30000) return;
    saveFailAt = t;
    try { toast(NMStorage.blocked || readBlocked ? '⚠ 存檔已暫停寫入，進度不會保留。請到「設定→存檔救援」處理。' : '⚠ 存檔失敗！進度可能不會保留。請到「設定→存檔備份」匯出存檔。', 5200); } catch (x) {}
  }
  // 最近一次 save() 的結果。primary：ok／failed（寫入失敗）／blocked（暫停寫入）／invalid（資料不合格，未寫）／held（空白存檔暫不覆寫）
  // backup：ok／failed／same（內容沒變）／skipped。原生快照的狀態另由 NMStorage.state() 回報，見 saveState()。
  let saveInfo = { primary: 'none', backup: 'skipped', at: 0 }, discardRaw = false;
  const saveState = () => ({ ...saveInfo, ...NMStorage.state(), blocked: NMStorage.blocked || readBlocked, why: readBlocked ? blockWhy : NMStorage.state().reason });
  function save() {
    const fail = (primary, e) => { saveInfo = { primary, backup: 'skipped', at: Date.now() }; saveFailed(e); return false; };
    if (NMStorage.blocked || readBlocked) return fail('blocked');
    if (!saveValid(S)) return fail('invalid');
    let json;
    try { json = JSON.stringify(S); } catch (e) { return fail('invalid', e); }
    if (json.length > SV.MAX_CHARS) return fail('invalid');
    if (holdFresh) {   // 還是剛開的空白存檔：先不寫，免得蓋掉損毀的原檔
      if (freshFp() === holdFp) { saveInfo = { primary: 'held', backup: 'skipped', at: Date.now() }; return false; }
      holdFresh = false;
    }
    let prev = null;
    try { prev = localStorage.getItem(KEY); } catch (e) { return fail('failed', e); }
    // 主存檔是毀損原文時先另存。另存不了就不覆寫，除非玩家已在存檔救援匯出原文並明確同意放棄（discardRaw）。
    if (prev != null && !parseSave(prev) && !stash(KEY_BAD, prev) && !discardRaw) return fail('failed');
    try { localStorage.setItem(KEY, json); } catch (e) { return fail('failed', e); }
    discardRaw = false;
    let backup = 'same';
    if (prev !== json && parseSave(prev)) {
      backup = lsSet(KEY_BAK, prev) ? 'ok' : 'failed';
      if (backup === 'failed') toast('已儲存進度，但無法更新備份，請檢查儲存空間。');
    }
    saveInfo = { primary: 'ok', backup, at: Date.now() };
    if (prev !== json) NMStorage.sync();
    return true;
  }
  // 匯出／匯入：'NMSAVE1.' + base64(UTF-8 JSON) + '.' + 檢查碼。交易識別碼、購買意圖與權益帳本不隨文字匯出。
  const hash32 = (str) => { let h = 5381; for (let i = 0; i < str.length; i++) h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); };
  function exportSave() {
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify({ ...S, transactions: [], ent: undefined }))));
    return 'NMSAVE1.' + b64 + '.' + hash32(b64);
  }
  // 回傳 { ok, save } 或 { ok:false, err }
  function decodeSave(text) {
    text = String(text || '').trim();
    if (!text) return { ok: false, err: '請先貼上存檔文字' };
    if (text.length > SV.MAX_CHARS * 2) return { ok: false, err: '存檔文字過大，請確認貼上的內容' };
    let json = text;
    if (/^NMSAVE1\./.test(text)) {
      const parts = text.replace(/\s+/g, '').split('.');
      if (parts.length !== 3 || hash32(parts[1]) !== parts[2]) return { ok: false, err: '存檔文字不完整或被改過（檢查碼不符），請重新複製' };
      try { json = decodeURIComponent(escape(atob(parts[1]))); } catch (e) { return { ok: false, err: '存檔文字無法解碼' }; }
    } else if (text[0] !== '{') return { ok: false, err: '這看起來不是台式熱炒王的存檔' };
    if (json.length > SV.MAX_CHARS) return { ok: false, err: '存檔文字過大，請確認貼上的內容' };
    let o; try { o = JSON.parse(json); } catch (e) { return { ok: false, err: '存檔內容讀不懂' }; }
    if (numOk(o?.sv, 0) && o.sv > SV.SV) return { ok: false, err: '這份存檔來自較新的遊戲版本，請先更新遊戲' };
    if (!saveValid(o) || !numOk(o.coins, 0) || !numOk(o.day, 1) || !isObj(o.up)) return { ok: false, err: '存檔內容不正確（缺少金幣／天數／升級資料）' };
    return { ok: true, save: o };
  }
  function importSave(o) {   // 匯入前先把目前進度另存一份（KEY_PRE，不會被之後的自動備份蓋掉），萬一匯錯還救得回來
    const cur = (() => { try { return JSON.stringify(S); } catch (e) { return null; } })();
    if (!saveValid(o) || NMStorage.blocked || readBlocked || !cur || !lsSet(KEY_PRE, cur)) { saveFailed(); return false; }
    // 匯入只更新遊戲進度。付費權益、交易紀錄與權益帳本一律沿用本機，文字內的同名欄位不採信。
    const now = Date.now(), keep = JSON.parse(JSON.stringify({ iap: S.iap, ent: S.ent, transactions: S.transactions || [] }));
    // 外觀：原生版只認本機紀錄與商店。正式網頁版只帶入文字中標示為碎片兌換（免費取得）的外觀；
    // 測試網頁版維持舊行為（隨進度帶入）。測試版的模擬購買因此無法經由匯入進入正式版。
    const themes = Monet.isNative ? [] : Monet.mockPurchases ? (o.iap?.decor || [])
      : Object.entries(o.ent && typeof o.ent.earned === 'object' && o.ent.earned ? o.ent.earned : {}).filter(([, v]) => v === 'shards').map(([t]) => t);
    let next;
    try { next = SV.open(JSON.parse(JSON.stringify(o)), now).save; } catch (e) { saveFailed(e); return false; }
    Object.assign(next, keep);
    // 網頁測試版的外觀隨進度帶入（來源視為舊資料）。原生版只認本機紀錄與商店。
    themes.forEach(t => ENT.earn(next, t, 'legacy', now));
    if (Monet.isNative) next.themeTrial = null;
    SV.repair(next, now);
    if (!saveValid(next) || !lsSet(KEY, JSON.stringify(next))) { saveFailed(); return false; }
    load(); NMStorage.sync();
    return true;
  }

  const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayKey = () => dkey(new Date());
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dkey(d); };
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const rankIdx = (xp = S.xp) => { let r = 0; D.RANKS.forEach((x, i) => { if (xp >= x.xp) r = i; }); return r; };
  const hasStation = (st) => !st || st === 'wok' || S.up[st] > 0;
  const nWoks = () => Math.min(4, 1 + S.up.woks + (S.iap.starter ? 1 : 0) + (S.iap.deluxe ? 1 : 0));
  const hasTheme = (id) => id === 'lantern' || S.iap.decor.includes(id) || (S.themeTrial && S.themeTrial.id === id && S.themeTrial.day === S.day);
  const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
  const premium = () => S.iap.deluxe;
  // v6 料理狀態：menu（可上菜）/ lesson（解鎖了還沒教）/ locked（還沒解鎖：升階級、常客傳授、功夫菜考驗）/ station（缺設備）/ loc（缺店面）
  // 食譜不再用金幣買；海港名菜包＝提早解鎖名菜
  const mastLv = (id) => D.masteryLv(S.dishStats[id]);
  function unlockMet(d) {
    const u = d.unlock || { rank: d.rank || 0 }, r = rankIdx();
    if (d.premium && S.iap.pack_harbor) return true;
    if (u.reg) return ((S.regulars[u.reg] || {}).aff || 0) >= u.aff || r >= Math.min(5, (d.rank || 0) + 2);   // 常客傳授（或晚兩階自己學會）
    if (u.mast) return Object.entries(u.mast).every(([k, n]) => mastLv(k) >= n) && r >= (d.rank || 0);
    return r >= (u.rank || 0) && S.day >= (u.day || 0);
  }
  function lockWhy(d) {
    const u = d.unlock || {};
    if (d.quarter !== undefined) return D.SEASONS[d.quarter]+'限定';
    if (u.reg) return `${D.unlockText(d)}<br>或升到「${D.RANKS[Math.min(5, (d.rank || 0) + 2)].name}」`;
    if (u.mast) return D.unlockText(d) + (rankIdx() < (d.rank || 0) ? `<br>且階級「${D.RANKS[d.rank].name}」` : '');
    return D.unlockText(d) + (d.premium ? '<br>或海港名菜包' : '');
  }
  function dishState(d) {
    if (d.quarter !== undefined && (S.day < 2 || d.quarter !== D.seasonAt(S.day))) return 'locked';
    if (d.tap) return S.day >= ((d.unlock && d.unlock.day) || (D.DRAFT && D.DRAFT.unlockDay) || 4) ? 'menu' : 'locked';
    const own = S.owned[d.id] || unlockMet(d);
    if (own && D.DISH_LOC[d.id] && Math.max(...S.locs) < D.DISH_LOC[d.id] && !(d.premium && S.iap.pack_harbor)) return 'loc';
    if (own) return !hasStation(d.station) ? 'station' : S.learned[d.id] ? 'menu' : 'lesson';
    if (d.station && d.station !== 'wok' && !S.up[d.station]) return 'station';
    return 'locked';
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
      const pool = D.MISSIONS.filter(m => {
        if (m.key === 'wokhei') return todayMenu(S.day).some(k => D.DISH[k].station === 'wok');
        if (m.key === 'clean') return S.day >= 2 && !S.up.helper;
        if (m.key === 'beer') return S.day >= 2;
        return true;
      }), picks = [];
      while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      const tier = Math.min(2, Math.floor(rankIdx() / 2));
      S.daily = { date: t, prog: {}, claimed: {}, ads: { env: 0, reward: 0 }, missions: picks.map((m) => ({ key: m.key, target: m.targets[tier], coins: m.coins[tier], xp: m.xp[tier] })) };
    }
    // v6：每日登入獎勵改成「每日簽到」— 不再自動發，要到 升級商店 → 加值 自己點一次（一天只能領一次）
    save();
  }
  // 簽到狀態：今天簽了沒、這次簽到算連續第幾天、7 天一輪的第幾格
  function checkinState() {
    const t = todayKey(), done = S.login.last === t;
    const streak = done ? S.login.streak : (S.login.last === yesterdayKey() ? S.login.streak + 1 : 1);
    const amt = D.LOGIN_REWARDS[(streak - 1) % 7] * (premium() ? 2 : 1);
    return { done, streak, pos: (streak - 1) % 7, amt };
  }
  function claimCheckin() {
    const c = checkinState(); if (c.done) return false;
    S.login.streak = c.streak; S.login.last = todayKey(); S.login.lastAmt = c.amt;
    S.coins += c.amt; save(); Sfx.coin(); toast(`簽到成功！連續第 ${c.streak} 天　+$${fmt(c.amt)}`);
    return true;
  }
  function checkinHtml() {
    const c = checkinState(), x2 = premium();
    const cells = D.LOGIN_REWARDS.map((v, i) => {
      const got = i < c.pos || (c.done && i === c.pos), today = i === c.pos;
      return `<div class="ck ${got ? 'got' : ''} ${today ? 'today' : ''}"><small>第 ${i + 1} 天</small><b>$${fmt(v * (x2 ? 2 : 1))}</b>${got ? '<i>已簽</i>' : ''}</div>`;
    }).join('');
    return `<div class="sec">每日簽到</div><div class="card checkin"><div class="ckrow">${cells}</div>
      <div class="dim center">連續簽到 7 天一輪，越後面越多${x2 ? '（尊榮版 2 倍）' : ''}；斷一天就從第 1 天重來。</div>
      ${c.done ? `<button class="btn wide" disabled>今天已簽到（連續 ${c.streak} 天）・明天再來</button>` : `<button class="btn gold wide" data-act="checkin">簽到領 $${fmt(c.amt)}（連續第 ${c.streak} 天）</button>`}</div>`;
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
    m.innerHTML = `<div class="modal-box"><h3>${o.title || ''}</h3><div class="mclip"><div class="mbody">${o.body || ''}</div></div><div class="modal-btns"></div></div>`;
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
    const dishIcon = (d, cls = '') => {
      const fry = { fryer: '炸', steamer: '蒸', stew: '燉', cold: '涼' }[d.station];
      const seasons = D.dishParts(d).seasons.slice(0, 2).map((x, i) => `<img class="s${i ? ' s2' : ''}" src="assets/${x}.webp" alt="" onerror="${imgOnErr}">`).join('');
      const badge = fry && !/\bfav\b/.test(cls) ? `<i class="fry">${fry}</i>` : '';   // 常客圖鑑（fav）不標料理方式
      if (d.beer || d.drink || !D.vesselOf(d)) {
        return `<div class="dimg ${cls}"><img src="assets/${D.dishImg(d)}.webp" alt="${d.name || ''}" onerror="${imgOnErr}">${seasons}${badge}</div>`;
      }
      const kind = D.vesselOf(d);
      const v = D.vesselTex(kind, (S && S.up && S.up.porcelain) || 0);
      const fr = D.vesselFront(kind);
      const br = D.brothTex(d);
      const broth = br ? `<img class="broth" src="assets/${br}.webp" alt="">` : '';
      const front = fr ? `<img class="vsl-front" src="assets/${fr}.webp" alt="">` : '';
      return `<div class="dimg plated v-${kind} ${cls}"><img class="vsl" src="assets/${v}.webp" alt="">${broth}<img class="food" src="assets/${D.dishImg(d)}.webp" alt="${d.name || ''}" onerror="${imgOnErr}">${front}${seasons}${badge}</div>`;
    };

  // ---------- 首頁 ----------
  function renderHome() {
    ensureDaily(); applyTheme();
    $('#open-book').textContent='店務 · '+D.SEASONS[D.seasonAt(S.day)].slice(0,1);
    $('#plan-menu').textContent = D.MODES[S.difficulty || 'standard'].name + ' · ' + (featured().length ? '主打 ' + featured().length + ' 道' : '規劃菜單');
    const ri = rankIdx(), rk = D.RANKS[ri], nx = D.RANKS[ri + 1];
    const pct = nx ? ((S.xp - rk.xp) / (nx.xp - rk.xp)) * 100 : 100;
    const loc = D.LOCS[S.loc];
    const next = D.LOCS.find((_, i) => !S.locs.includes(i));
    const tasks = S.daily.missions.filter((m,i) => !S.daily.claimed[i]).length;
    const nextText = next ? `${next.name} · ${Math.min(100, Math.floor(S.coins * 100 / next.cost))}% 店款` : '全店面達成';
    // v6.0.1：天數＋店面做成撕頁日曆、金錢放旁邊，都收在階級那一格的右側（不再多一行）
    $('#home-info').innerHTML = `<div class="rank hm"><div class="rk-l"><div class="rk-t"><b>${rk.name}</b><small>${nx ? `再 ${fmt(nx.xp - S.xp)} XP 升「${nx.name}」` : '最高階級！'}</small></div><div class="bar"><i style="width:${pct}%"></i></div>
      <div class="rk-money">${coin}<span>${fmt(S.coins)}</span></div></div>
      <div class="cal" aria-label="第 ${S.day} 天，${loc.name}"><div class="cal-h">${loc.name}</div><div class="cal-d"><b>${S.day}</b><small>天</small></div></div></div>
      <div class="shop-sign"><button data-act="loc">${nextText}</button><button data-act="missions">${claimable() ? '任務可領獎' : tasks ? '任務剩 ' + tasks + ' 項' : '任務完成'}</button></div>
      ${eventOf(S.day) ? `<div class="evchip"><b class="ev1">今天是特殊日：${eventOf(S.day).name}</b><div class="ev2">${eventOf(S.day).fx}</div></div>` : ''}
`;
    { const bs = $('#badge-s'); if (bs) bs.classList.toggle('hidden', checkinState().done); }   // 升級鈕紅點＝今天還沒簽到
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
      stability: S.up.stability, fryTemp: S.up.fryTemp, autoPlate: (S.up.autoPlate || 0) > 0, cookMul: 1 + 0.08 * S.up.stove,
      fan: S.up.fan, tea: S.up.tea, tv: S.up.tv > 0,
      patMul: 1 + D.CHAIR_FX.pat * (S.up.chairs || 0) + 0.12 * S.up.tea + (S.up.menuboard ? 0.08 : 0), patDrain: (1 - 0.1 * S.up.fan - 0.06 * S.up.fan2) * (S.up.tv ? 0.85 : 1) * (S.up.rice ? 0.9 : 1),
      rag: S.up.rag > 0 || S.iap.starter, helper: S.up.helper > 0,
      plates: D.plateSlots(S.up), porcelain: S.up.porcelain,
      dishwasher: S.up.dishwasher, rice: S.up.rice > 0, menuboard: S.up.menuboard > 0, cardpay: S.up.cardpay, takeout: S.up.takeout > 0,
      ...((() => { const f = fridgeCfg(); return { beerSlots: f.beerSlots, beertower: f.beertower, drinks: f.drinks, cold: f.cold, autoBeer: f.autoBeer, drinkStock: f.drinkStock, restock: f.restock, fridgeName: f.fridgeName, fridgeLv: f.fridgeLv, chilled: f.chilled }; })()), luckycat: S.up.luckycat, lantern: S.up.lantern, cashier: S.up.cashier, waiter: S.up.waiter > 0,
      cook2: S.up.cook2, automachine: S.up.automachine, autoDishes: (S.autoDishes || []).slice(0, S.up.automachine),
      helper: S.up.helper, waiter: S.up.waiter, nTables: Math.min(3 + (S.up.tableN || 0), D.TABLE_N_CAP[S.loc || 0] || 3), chairs: S.up.chairs || 0, helperTip: D.helperTip(S.up),
      tipMul: 1 + D.helperTip(S.up) + D.CHAIR_FX.tip * (S.up.chairs || 0) + 0.03 * S.up.porcelain + 0.03 * S.up.cardpay + 0.02 * S.up.luckycat + 0.02 * S.up.lantern,
      bg: loc.bg,
      decor: S.theme, decorTint: th && th.tint,
    };
  }
  const featured = () => (S.plan?.day === S.day ? S.plan.ids : []).filter(k => menuDishes().includes(k) && !D.DISH[k].beer);
  // 店務手冊在開店前使用。頁面上的物件都來自定義表，購買時再檢查餘額與持有狀態。
  function openBook(tab='feast') {
    const O=D.ops, x=S.ops, loc=D.LOCS[S.loc], quarter=D.seasonAt(S.day);
    const tabs={feast:'辦桌',room:'裝潢',story:'常客',season:'四季',staff:'分店'};
    const names=menu => menu.map(id=>D.DISH[id].name).join(' → ');
    const missing=menu => menu.filter(k=>!menuDishes().includes(k)).map(k=>D.DISH[k].name);
    const card=(title,body,footer='')=>`<section class="book-card"><h4>${title}</h4>${body}${footer}</section>`;
    const option=(value,name,on)=>`<option value="${value}" ${on ? 'selected' : ''}>${name}</option>`;
    let body='';
    if (tab === 'feast') {
      body='<p>接席取代今日一般營業。每桌限時，依菜單從左到右出餐。全桌上齊才有賞金。固定標準難度，另備宴席桌。</p>';
      body+=Object.entries(O.banquets).map(([id,b])=>{
        const need=missing(b.menu);
        const why=S.day < b.days ? '第 '+b.days+' 天開放' : S.boost ? '先完成行銷日' : need.length ? '需學會 '+need.join('、') : '';
        return card(b.name,`<small>${b.tables} 桌 · 每桌 ${b.limit} 秒 · 賞金 $${fmt(b.reward)}</small>
          <p>${b.text}</p><div class="course">${names(b.menu)}</div><div class="book-row"><span>完席 ${x.medals[id] || 0} 次</span>
          <button class="btn small" data-feast="${id}" ${why ? 'disabled' : ''}>接席開店</button></div>${why ? '<small>'+why+'</small>' : ''}`);
      }).join('');
    }
    if (tab === 'room') {
      const room=x.rooms[S.loc] || {};
      body=`<p>${loc.name} · 選好立即保存，下次開店生效。進階款每項 1,800 金幣，解鎖後全店通用。</p>`;
      body+=Object.entries(O.decor).map(([k,[title,...styles]])=>card(title,`<div class="book-styles">${styles.map((name,i)=>{
        const price=i===2 && !x.unlocks.includes(k+'2') ? 1800 : 0;
        return `<button data-room="${k}" data-style="${i}" aria-pressed="${(room[k]||0) === i}" ${S.coins<price ? 'disabled' : ''}>${name}${price ? '<small>$1,800</small>' : ''}</button>`;
      }).join('')}</div>`)).join('');
    }
    if (tab === 'story') {
      body='<p>兩位常客的好感各達 3，學會指定料理，即可約他們在一般營業時第一桌入座。上齊後收下紀念品。</p>';
      body+=Object.entries(O.stories).map(([id,t])=>{
        const stats=t.pair.map(k=>D.REGULARS.find(g=>g.id===k).name+' '+(S.regulars[k]?.aff || 0)+'/10').join(' · ');
        const ready=O.affinity(S,t) && !missing(t.menu).length;
        return card(t.name,`<small>${stats}</small><p>${t.intro}</p><div class="course">${names(t.menu)}</div>`,
          x.stories[id] ? `<p>${t.ending}</p><b>收藏 · ${t.keepsake}</b>` :
          `<button class="btn small" data-invite="${id}" ${ready ? '' : 'disabled'}>${x.invite===id ? '取消邀約' : ready ? '預約第一桌' : '尚未達成'}</button>`);
      }).join('');
    }
    if (tab === 'season') {
      body=`<p>第二天開始供應，每七個營業日換季。當季可學習、供應，學過後全年可練習。距離換季還有 ${7-(S.day-1)%7} 天。</p>`;
      body+=D.DISHES.filter(d=>d.quarter!==undefined).map(d=>{
        const current=d.quarter===quarter && S.day>=2, learned=!!S.learned[d.id], n=mastLv(d.id);
        return card(D.SEASONS[d.quarter] + (current?' · 當季':''),`<div class="book-row">${dishIcon(d)}<b>${d.name}<small>$${D.priceOf(d.id,masteryMap())} · ${n} 星</small></b>
          ${learned ? `<button data-practice="${d.id}" class="btn small">練習</button>` :
            current ? `<button data-lesson="${d.id}" class="btn small">學習</button>` : '<small>待換季</small>'}</div>`);
      }).join('');
      const stars=D.DISHES.filter(d=>mastLv(d.id)>=4);
      body+=card('招牌名菜 · '+stars.length+' 道',stars.map(d=>d.name).join('、') || '將料理練到四星即可收錄。');
    }
    if (tab === 'staff') {
      const chain=S.locs.includes(4);
      body=`<p>每人可選一項專精。${chain?'派駐其他店面就不在本店工作，打烊時按出餐與營收另計分店收入。':'搬進連鎖分店後，可派人到已擁有的其他店面。'}</p>`;
      body+=Object.entries(O.jobs).map(([k,[name,...skills]])=>card(name+' · '+(S.up[k] ? 'Lv.'+S.up[k] : '未聘用'),
        !S.up[k] ? '請先到升級商店聘用。' :
        `<label>專精<select data-job="${k}">${['一般',...skills].map((v,i)=>option(i,v,i===(x.jobs[k]||0))).join('')}</select></label>
        ${chain ? `<label>派駐<select data-post="${k}">${option('here','跟隨本店',x.branches[k]==null)}${S.locs.map(i=>option(i,D.LOCS[i].name,x.branches[k]===i)).join('')}</select></label>` : ''}`)).join('');
    }
    modal({title:'店務手冊 · $'+fmt(S.coins),body:`<div class="book"><nav>${Object.entries(tabs).map(([k,v])=>`<button data-book="${k}" aria-pressed="${k===tab}">${v}</button>`).join('')}</nav>${body}</div>`,buttons:[{text:'回首頁',fn:renderHome}]});
    const book=$('#modal .book');
    const before={ops:JSON.stringify(x), coins:S.coins};
    const refresh=()=>{
      const pos=$('#modal .mbody').scrollTop;
      if (!save()) {
        S.ops=JSON.parse(before.ops);
        S.coins=before.coins;
      }
      openBook(tab);
      $('#modal .mbody').scrollTop=pos;
    };
    book.onclick=e=>{
      const b=e.target.closest('button');
      if (!b || b.disabled) return;
      const {book:next,invite,feast,room,style}=b.dataset;
      if (Object.hasOwn(tabs,next)) return openBook(next);
      if (Object.hasOwn(O.banquets,feast)) return startDay(true,feast);
      if (Object.hasOwn(O.stories,invite)) {
        const t=O.stories[invite];
        if (x.stories[invite] || !O.affinity(S,t) || missing(t.menu).length) return;
        x.invite=x.invite===invite ? null : invite;
        refresh();
      }
      if (Object.hasOwn(O.decor,room) && ['0','1','2'].includes(style)) {
        if (style==='2' && !x.unlocks.includes(room+'2')) {
          if (S.coins < 1800) return;
          S.coins-=1800; x.unlocks.push(room+'2');
        }
        (x.rooms[S.loc] ||= {})[room]=Number(style);
        refresh();
      }
    };
    book.onchange=e=>{
      const {job,post}=e.target.dataset, v=e.target.value;
      if (S.up[job] && Object.hasOwn(O.jobs,job) && ['0','1','2'].includes(v)) x.jobs[job]=Number(v);
      if (S.up[post] && Object.hasOwn(O.jobs,post) && S.locs.includes(4)) {
        if (v==='here') delete x.branches[post];
        else if (S.locs.includes(Number(v))) x.branches[post]=Number(v);
      }
      refresh();
    };
  }
  // 菜單分類（2026-12-16 介面審查）：開店準備、練習廚房依料理台分組，功夫菜另列，菜一多也找得到
  function groupDishes(list) {
    const g = [];
    for (const st of Object.keys(D.STATIONS)) { const a = list.filter((d) => (d.station || 'wok') === st && !d.kungfu); if (a.length) g.push([D.STATIONS[st].name, a]); }
    const k = list.filter((d) => d.kungfu); if (k.length) g.push(['功夫菜', k]);
    const rest = list.filter((d) => !g.some(([, a]) => a.includes(d))); if (rest.length) g.push(['其他', rest]);
    return g;
  }
  const menuSec = (name, n) => `<div class="menu-sec">${name}<small>${n} 道</small></div>`;
  function planMenu() {
    const selected = new Set(featured()), mastery = masteryMap();
    const dishes = menuDishes().map(k => D.DISH[k]).filter(d => !d.beer);
    const mode = S.difficulty || 'standard';
    modal({ title: '開店準備', body: `
      <label>營業模式 <select id="difficulty">${Object.entries(D.MODES).map(([id,m]) => `<option value="${id}" ${id === mode ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label>
      <p class="dim" id="mode-help"></p>
      <b id="plan-total"></b><p class="dim">今日主打的點餐權重加倍，其餘自動搭配。留空就全自動。</p>
      ${groupDishes(dishes).map(([n, a]) => menuSec(n, a.length) + `<div class="plan-list">${a.map(d => `<button type="button" data-feature="${d.id}">${dishIcon(d)}<span>${d.name}<small>${D.priceOf(d.id, mastery)} · ${D.dishSteps(d)} 步</small></span></button>`).join('')}</div>`).join('')}`,
      buttons: [{text:'取消',cls:'ghost'}, {text:'套用菜單',cls:'gold',id:'apply-plan',fn:() => {
        S.plan = {day:S.day,ids:[...selected]}; S.difficulty = choice.value;
        save(); renderHome();
      }}] });
    const choice = $('#difficulty');
    const update = () => {
      const avg = selected.size && Math.round([...selected].reduce((n,k) => n + D.priceOf(k, mastery),0) / selected.size);
      $('#plan-total').textContent = `主打 ${selected.size}/3` + (avg ? ` · 平均菜價 $${avg}` : ' · 自動配菜');
      $('#mode-help').textContent = {standard:'標準耐心與火候',relaxed:'耐心增加 35%，完美區間加寬 25%',pro:'耐心與完美區間減少 18%，獲得 A 以上可解鎖成就'}[choice.value];
      $$('[data-feature]').forEach(b => {
        const active = selected.has(b.dataset.feature);
        b.setAttribute('aria-pressed', String(active));
        b.disabled = !active && selected.size === 3;
      });
    };
    choice.onchange = update;
    $$('[data-feature]').forEach(b => b.onclick = () => {
      const id = b.dataset.feature;
      if (selected.has(id)) selected.delete(id); else if (selected.size < 3) selected.add(id);
      update();
    });
    update();
  }
  function todayMenu(day) {
    const st = ['fryer', 'steamer', 'stew', 'cold'].filter((k) => S.up[k] > 0).length;
    return D.pickMenu(menuDishes(), day, S.menuAll ? null : { cap: D.menuCap({ woks: nWoks(), stations: st }), mastery: masteryMap(), newest: S.lastLearned, featured: featured() });
  }
  const eventOf = (day) => D.eventFor(day, (S.evRoll || {})[day] || 0);
  const masteryMap = () => Object.fromEntries(D.DISHES.map((d) => [d.id, mastLv(d.id)]));
  function dayConfig(banquetId) {
    const loc = D.LOCS[S.loc], day = S.day, ev = eventOf(day);
    const c = Object.assign(baseCfg(), {
      mode: 'day', day, dayLen: D.DAY_LEN,
      nWoks: nWoks(), fryer: S.up.fryer > 0, nFry: S.up.fryer, nSteam: S.up.steamer, nStew: S.up.stew, nCold: S.up.cold,
      winMul: D.curve.winMul(day),
      priceMul: loc.price * (1 + 0.05 * S.up.sign) * (premium() ? 1.1 : 1),
      menu: todayMenu(day).concat(fridgeCfg().drinks), hints: S.hints,
      rateMul: (loc.rate || 1) * (S.boost ? S.boost.mul : 1) * (S.up.takeout ? 1 : 1), boostTip: S.boost ? S.boost.tip : 0, boost: S.boost && S.boost.id,
      regulars: D.REGULARS.filter((g) => day >= g.from || (g.critic && criticNeed() > 0 && rankIdx() >= 2)).map((g) => Object.assign({}, g, { aff: (S.regulars[g.id] || {}).aff || 0, visits: (S.regulars[g.id] || {}).visits || 0, boost: !!(g.critic && criticNeed() > 0) })), locIdx: S.loc || 0,
      mastery: masteryMap(), event: ev, platesOn: day >= 3, draftTap: day >= (D.DRAFT.unlockDay || 4),
    });
    c.featured = featured();
    c.difficulty = S.difficulty || 'standard';
    const mode = D.MODES[c.difficulty];
    c.patMul *= mode.patience;
    c.winMul *= mode.window;
    if (ev) { if (ev.rateMul) c.rateMul *= ev.rateMul; if (ev.patMul) c.patMul *= ev.patMul; if (ev.forceCritic) c.regulars = c.regulars.concat(D.REGULARS.filter((g) => g.critic && !c.regulars.some((x) => x.id === g.id)).map((g) => Object.assign({}, g, { aff: (S.regulars[g.id] || {}).aff || 0, visits: (S.regulars[g.id] || {}).visits || 0 }))); }
    if (!D.ops.configure(S,c,menuDishes(),banquetId)) return null;
    return c;
  }
  function soloConfig(mode, dish) {
    const d = D.DISH[dish];
    return Object.assign(baseCfg(), {
      mode, day: Math.max(1, S.day), dish, menu: [dish],
      nWoks: d.station === 'wok' ? 1 : 0, fryer: d.station === 'fryer', nFry: d.station === 'fryer' ? 1 : 0, nSteam: d.station === 'steamer' ? 1 : 0, nStew: d.station === 'stew' ? 1 : 0, nCold: d.station === 'cold' ? 1 : 0,
      winMul: mode === 'lesson' ? 1.2 : 1, priceMul: 1, helper: false, hints: S.hints,
      draftTap: !!d.tap,
    });
  }

  // ---------- 開店（先上新菜教學） ----------
  let curCfg = null, pendingStart = null;
  function startDay(skipLessons,banquetId) {
    if (!window.NMPlay || !NMPlay.ready) { toast('素材載入中…'); pendingStart = {skipLessons,banquetId}; return; }
    Sfx.unlock(); closeModal(); ensureDaily();
    const pend = pendingLessons();
    if (pend.length && !skipLessons) {
      const d = D.DISH[pend[0]];
      return modal({ title: '新菜教學', body: `${dishIcon(d, 'big')}<p>你學了新菜<b>「${d.name}」</b>！<br>開店前先跟阿公練一次，學會了才會出現在菜單上。</p>`, buttons: [
        { text: '開始教學', cls: 'gold', id: 'btn-lesson', fn: () => startLesson(d.id, () => startDay(true)) },   // v6：一天只上一堂，其他的去食譜書上
        { text: '先不學，直接開店', cls: 'ghost', fn: () => startDay(true) },
      ] });
    }
    curCfg = dayConfig(banquetId);
    if (!curCfg) { toast('請先確認宴席菜單、營業天數與行銷活動'); return renderHome(); }
    S.inProgress = S.day; save();
    NMMetrics.count('startDay.'+S.day);
    show('play');
    NMPlay.start(curCfg, {
      onEnd: endDay, onPause: pauseMenu,
      onMute: (on) => { S.sound = on; save(); },
      onHint: () => save(),
    });
  }
  function startLesson(id, then) {
    if (!window.NMPlay || !NMPlay.ready) { toast('素材載入中…'); return; }
    closeModal(); show('play');
    const d = D.DISH[id];
    NMPlay.start(soloConfig('lesson', id), {
      onLessonDone: () => {
        S.learned[id] = 1; S.lastLearned = id; save(); checkAch(); Sfx.win();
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
    const items = groupDishes(list).map(([n, a]) => menuSec(n, a.length) + `<div class="dish-grid">${a.map((d) => `<button class="d" data-practice="${d.id}">${dishIcon(d)}<b>${d.name}</b><span>${D.STATIONS[d.station].name}</span></button>`).join('')}</div>`).join('');
    modal({ title: '練習廚房', body: `<p class="dim">沒有時間壓力、不扣錢，選一道菜練到完美為止。</p>${items}`,
      buttons: [{ text: fromGame ? '回到練習' : '關閉', cls: 'ghost', fn: () => fromGame && NMPlay.resume() }] });
  }
  function startPractice(id) {
    if (!window.NMPlay || !NMPlay.ready) return toast('素材載入中…');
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
      { text: '放棄今天（收入不計）', cls: 'ghost', fn: () => { S.inProgress = null; save(); NMPlay.stop(); renderHome(); } },
    ] });
  }
  // ---------- 結算 ----------
  let lastRes = null;
  function endDay(r) {
    // 沒有過關／失敗：每天一定結束、一定前進；評價決定小費與獎勵
    ensureDaily();
    if (!curCfg || curCfg.day !== S.day) return;
    const cfg = curCfg, earned = Math.max(0, r.earned), rt = r.rating, G = rt.grade;
    S.inProgress = null;
    NMMetrics.count('days');
    NMMetrics.count('seconds', Math.round(r.seconds || 0));
    NMMetrics.count('store.' + cfg.loc.id);
    NMMetrics.count('completeDay.' + cfg.day);
    for (const [key,errors] of Object.entries(r.mist || {})) {
      for (const [kind,n] of Object.entries(errors)) if (n) NMMetrics.count(kind+'.'+key,n);
    }
    const ri0 = rankIdx();
    const lock0 = new Set(D.DISHES.filter((d) => dishState(d) === 'locked' || dishState(d) === 'loc').map((d) => d.id));
    const mast0 = masteryMap();
    const tipRate = G.tip + ((cfg.tipMul || 1) - 1) + (cfg.boostTip || 0);
    const tip = Math.round((earned * tipRate) / 10) * 10;
    const waste = r.waste || rt.waste || 0, wasteN = r.wasteN || rt.wasteN || 0, wasteScore = r.wasteScore || rt.wasteScore || 0;
    const opsResult=D.ops.settle(S,cfg,r);
    const takeout = cfg.takeout ? Math.round((earned * 0.08) / 10) * 10 : 0;
    S.coins += takeout; S.boost = null; // 行銷活動只有一天
    const xpGain = r.xp + G.xp;
    S.coins += earned + tip; S.xp += xpGain;
    const st = S.stats;
    ['served', 'perfect', 'burnt', 'beer', 'wokhei', 'season', 'clean', 'fried', 'group6', 'inOrder', 'pets'].forEach((k) => (st[k] = (st[k] || 0) + (r[k] || 0)));
    st.earned += earned; st.maxCombo = Math.max(st.maxCombo, r.maxCombo); st.days++;
    if (cfg.difficulty === 'pro' && ['S','A'].includes(G.g)) st.proDays = (st.proDays || 0) + 1;
    if (G.g === 'S') st.gradeS = (st.gradeS || 0) + 1;
    if (!r.lost) st.calmDays = (st.calmDays || 0) + 1;
    prog('serve', r.served); prog('perfect', r.perfect); progMax('earn', earned); prog('wokhei', r.wokhei); prog('beer', r.beer); prog('clean', r.clean); prog('order', r.inOrder || 0);
    if (G.g === 'S' || G.g === 'A') prog('grade', 1);
    S.stars[cfg.day] = Math.max(S.stars[cfg.day] || 0, G.stars);
    // 熟練度（食譜書星星）與常客簿
    const mx = S.mastX2 ? 2 : 1; S.mastX2 = false;   // 廣告獎勵：熟練度加倍（一天）
    Object.entries(r.dishStats || {}).forEach(([k, v]) => { const o = (S.dishStats[k] = S.dishStats[k] || { n: 0, perfect: 0 }); o.n += v.n * mx; o.perfect += v.perfect * mx; });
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
    if (cfg.day === S.day) { S.day++; S.plan = null; }
    if (S.themeTrial && S.themeTrial.day < S.day) { if (!hasTheme(S.theme)) S.theme = 'lantern'; S.themeTrial = null; applyTheme(); }
    const ri1 = rankIdx();
    // v6：今天解鎖的新食譜（升階級／常客傳授／功夫菜考驗／開店天數）
    const unl = D.DISHES.filter((d) => lock0.has(d.id) && !['locked', 'loc'].includes(dishState(d)));
    const newDishes = unl.map((d) => { const u = d.unlock || {}; const g = u.reg && D.REGULARS.find((x) => x.id === u.reg); return d.name + (g && ((S.regulars[u.reg] || {}).aff || 0) >= u.aff ? `（${g.name}傳授）` : u.mast ? '（功夫菜）' : ''); });
    const mastUps = Object.keys(r.dishStats || {}).filter((k) => D.DISH[k] && mastLv(k) > (mast0[k] || 0)).map((k) => `${D.DISH[k].name} ${'★'.repeat(mastLv(k))}「${D.MASTERY.names[mastLv(k)]}」`);
    const newUps = Object.values(D.UPGRADES).filter((u) => [0, 1, 2, 3, 4].some((lv) => lv < u.max && u.rank(lv) > ri0 && u.rank(lv) <= ri1)).map((u) => u.name);
    const newLocs = D.LOCS.filter((l) => l.rank > ri0 && l.rank <= ri1).map((l) => l.name);
    save(); checkAch();
    G.stars >= 2 ? Sfx.win() : Sfx.coin();
    const regLine = (r.regVisits || []).length ? `<div class="rsec"><div class="rsec-h">常客來訪</div>${r.regVisits.map((v) => { const g = D.REGULARS.find((x) => x.id === v.id); if (!g) return ''; const o = S.regulars[g.id] || {};
      return `<div class="regv"><img src="assets/c_${g.char}_walk.webp" alt=""><div><b>${g.name}</b>${v.friends ? '<em>帶朋友來</em>' : ''}<small>來過 ${o.visits || 1} 次 · 好感 ${Array.from({ length: 10 }, (_, i) => uico(i < (o.aff || 0) ? 'ui_heart' : 'ui_heart_off', 'heart')).join('')}</small>${v.ch ? `<small class="${v.chOk ? 'ok' : 'ng'}">挑戰「${D.REG_CHALLENGE[v.ch].name}」${v.chOk ? '成功！' : '失敗'}</small>` : ''}${v.critic ? `<small class="${v.good ? 'ok' : 'ng'}">${v.good ? '評論家給了好評 ' : '評論家搖搖頭…（要沒送錯、一半以上完美火候）'}</small>` : ''}</div></div>`; }).join('')}${regNews.map((t) => `<div class="unlock small">${t}</div>`).join('')}</div>` : '';
    const envV = S.daily.ads.env || 0, envMoney = envV < D.ADS.envelope.moneyViews && earned > 0;
    const envPct = envMoney ? D.envelopePct(envV, Math.random()) : 0;
    const envAmt = envMoney ? Math.max(10, Math.min(D.ADS.envelope.cap, Math.round((earned * envPct) / 10) * 10)) : 0;   // 先算好：顯示多少就給多少
    renderResult({ cfg, opsResult, earned, tip, takeout, r, rt, xpGain, rankUp: ri1 > ri0 ? D.RANKS[ri1] : null, newDishes, newUps, newLocs, mastUps, doubled: false, regLine, envAmt, envPct, envReward: envMoney || !r.served ? null : pickAdReward() });
  }
  // v6 廣告獎勵（非金錢）：隨機挑一個這時候有用的
  const rewardRegulars = () => D.REGULARS.filter(g => S.regulars[g.id]?.visits && (S.regulars[g.id].aff || 0) < 10);
  function rewardAvailable(id) {
    switch (id) {
      case 'preview': return true;
      case 'mastx2': return !S.mastX2;
      case 'affinity': return rewardRegulars().length > 0;
      case 'theme': return D.THEMES.some(t => !t.free && !hasTheme(t.id));
      case 'shards': return D.THEMES.some(t => !t.free && !S.iap.decor.includes(t.id));
      default: return false;
    }
  }
  function pickAdReward() {
    const pool = D.AD_REWARDS.filter(x => rewardAvailable(x.id));
    return pool[Math.floor(Math.random() * pool.length)]?.id || null;
  }
  // 獎勵廣告流程。同一時間只處理一則（也不與購買流程重疊）；廣告結束後重新確認條件才發放，發放只會執行一次。
  // fallback：玩家已看完廣告、但原本的獎勵在播放期間變得不適用（例如商店同步後已擁有全部裝潢）時的替代發放，回傳是否已處理。
  let rewardBusy = false;
  async function rewarded(slot, eligible, apply, fallback) {
    if (rewardBusy || iapBusy || !eligible()) return;
    const saveAtStart = S;
    let watched = false;
    rewardBusy = true;
    try {
      if (!premium()) {
        NMMetrics.count('adStart');
        let done = false;
        try { done = await Monet.showRewarded(slot); }
        catch { NMMetrics.count('adFail'); return toast('獎勵廣告未開放或載入失敗，請稍後再試'); }
        if (!done) { NMMetrics.count('adCancel'); return; }   // 取消或沒有有效獎勵：不發放
        NMMetrics.count('adDone'); watched = true;
      }
      if (S !== saveAtStart) return toast('目前無法領取，請確認進度');   // 播放期間換了存檔（匯入／重新載入）
      ensureDaily();
      if (!eligible()) { if (!(watched && fallback && fallback())) toast('目前無法領取，請確認進度'); return; }
      apply();
    } catch (e) { console.error(e); toast('領取獎勵時發生問題，請確認進度'); }
    finally { rewardBusy = false; }
  }
  // 原本的好禮不適用時，改送一個目前有用的
  function substituteReward() {
    const alt = pickAdReward(), R = D.AD_REWARDS.find(x => x.id === alt);
    if (!R) return false;
    giveAdReward(alt);
    toast(`原本的好禮已不適用，改送「${R.name}」`, 3200);
    return true;
  }
  function giveAdReward(id) {
    if (!rewardAvailable(id)) return false;
    S.daily.ads.reward = (S.daily.ads.reward || 0) + 1;
    if (id === 'mastx2') { S.mastX2 = true; toast('下一天的熟練度算兩倍！', 2200); }
    else if (id === 'affinity') { const met = rewardRegulars(); const g = met[Math.floor(Math.random() * met.length)]; if (g) { S.regulars[g.id].aff = (S.regulars[g.id].aff || 0) + 1; toast(`${g.name}好感 +1`, 2200); } }
    else if (id === 'theme') { const t = D.THEMES.find((x) => !hasTheme(x.id)); if (t) { S.themeTrial = { id: t.id, day: S.day }; S.theme = t.id; applyTheme(); toast(`今天試用「${t.name}」`, 2200); } }
    else if (id === 'shards') { S.shards = (S.shards || 0) + 3; const t = D.THEMES.find((x) => !x.free && !S.iap.decor.includes(x.id)); if (t && S.shards >= D.SHARDS_PER_THEME) { S.shards -= D.SHARDS_PER_THEME; ENT.earn(S, t.id, 'shards', Date.now()); S.theme = t.id; applyTheme(); toast(`集滿碎片！獲得「${t.name}」`, 2600); } else toast(`裝潢碎片 ${S.shards}/${D.SHARDS_PER_THEME}`, 2200); }
    else if (id === 'preview') { save(); return previewEvent(true); }
    save(); Sfx.coin && Sfx.coin();
  }
  function eventLine(ev) { return ev ? `<b class="ev1">${ev.name}</b><div class="ev2">${ev.fx || ev.desc}</div>` : '普通營業日'; }   // v6.0.1c：沒有 emoji，第 2 行只寫實際效果（D.EVENTS[].fx）
  function previewEvent(canReroll) {
    const day = S.day, ev = eventOf(day);
    modal({ title: `第 ${day} 天預告`, body: `<div class="evbox">${eventLine(ev)}</div>${D.eventFor(day, 0) === null && day < 6 ? '<p class="dim">特殊日從第 6 天開始，大約每 4 天一次。</p>' : ''}`,
      buttons: [canReroll && day >= 6 && day % 4 === 2 ? { text: '重抽一次', cls: 'gold', fn: () => { S.evRoll[day] = (S.evRoll[day] || 0) + 1; save(); previewEvent(false); } } : null, { text: '好', cls: 'ghost', fn: () => (document.body.classList.contains('on-result') ? null : renderShop()) }].filter(Boolean) });
  }
  // 舊存檔的結果沒有 tips 時，現場算一次
  const resultTips = (rt) => (rt.tips && rt.tips.length ? rt.tips : ['做得很好！明天試試更多菜色、更多鍋']).slice(0, 3);
  // 每道菜的失誤明細（燒焦／火候不完美／送錯桌／倒掉）
  const mistTable = (m) => {
    const rows = Object.keys(m || {}).filter((k) => D.DISH[k]).map((k) => ({ k, o: m[k], n: (m[k].burnt || 0) + (m[k].wrong || 0) + (m[k].meh || 0) + (m[k].waste || 0) })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 8);
    if (!rows.length) return '<div class="rsec"><div class="rsec-h">失誤明細</div><div class="dim">今天零失誤，太強了！</div></div>';
    const cell = (v) => `<td class="${v ? 'bad' : ''}">${v || '–'}</td>`;
    return `<div class="rsec"><div class="rsec-h">失誤明細</div><table class="mist"><tr><th>菜色</th><th>燒焦</th><th>不完美</th><th>送錯</th><th>倒掉</th></tr>${rows.map((x) => `<tr><td class="dn">${dishIcon(D.DISH[x.k], 'fav')} ${D.DISH[x.k].name}</td>${cell(x.o.burnt)}${cell(x.o.meh)}${cell(x.o.wrong)}${cell(x.o.waste)}</tr>`).join('')}</table></div>`;
  };
  function renderResult(x) {
    lastRes = x;
    const r = x.r, rt = x.rt, G = rt.grade, P = rt.part;
    const bar = (name, v, note) => `<div class="rrow"><span>${name}</span><div class="bar"><i style="width:${Math.round(v * 100)}%"></i></div><small>${note}</small></div>`;
    const priorities = [r.burnt && 'stability', r.noPlate && 'dishwasher', r.lost && 'fan', 'woks','plates','stove','helper'];
    const pick = priorities.find(id => id && upgradeInfo(id)?.canBuy);
    const total = x.earned + (x.opsResult?.bonus || 0) + x.tip + (x.takeout || 0) + (x.doubled ? x.envAmt || 0 : 0);
    const completion = r.ordered ? Math.round(r.served * 100 / r.ordered) : 0;
    $('#scr-result').innerHTML = `<div class="panel result"><div class="rclip"><div class="rbody">
      <div class="sign"><img src="assets/${x.cfg.day === 1 ? 'sign_open' : 'sign_close'}.webp?v=${D.ASSET_V}" alt="${x.cfg.day === 1 ? '開張大吉！' : '今日收工'}"></div>
      <div class="couplet">${x.cfg.day === 1 ? '歡迎光臨・生意興隆' : '銘謝惠顧・明天請早'}</div><div class="dim">第 ${x.cfg.day} 天 · ${x.cfg.loc.name}</div>
      ${x.cfg.event ? `<div class="evbox">${eventLine(x.cfg.event)}</div>` : ''}
      <div class="grade g${G.g}"><img src="assets/grade_${G.g}.webp?v=${D.ASSET_V}" alt="${G.g}"></div><div class="score-line">評分 ${rt.score}</div><div class="grade-txt">${G.text}</div>
      <div class="stars">${[0, 1, 2].map((i) => uico(i < G.stars ? 'ui_star' : 'ui_star_off', 'star')).join('')}</div>
      ${r.flow ? `<div class="dim flow">預排 ${r.flow.planned} 組 · 到店 ${r.flow.arrived} · 未進場 ${r.flow.pending}<br>上齊 ${r.flow.served} · 流失 ${r.flow.lost} · 未上齊 ${r.flow.unfinished}</div>` : ''}
      <div class="big-money">${coin}$${fmt(total)} <small>本日收入</small></div>
      ${(x.opsResult?.lines || []).map(line=>`<div class="dim ops-result">${line}</div>`).join('')}
      <div class="bill-grid">${[['上菜率',completion+'%'],['完美',r.perfect],['連擊','×'+r.maxCombo],['損耗',r.wasteN || 0]].map(([k,v]) => `<div>${k}<b>${v}</b></div>`).join('')}</div>
      ${pick ? `<button class="btn small suggestion" data-tab="${D.UPGRADES[pick].cat}">明日建議 · ${D.UPGRADES[pick].name} $${fmt(upgradeInfo(pick).c)}</button>` : '<div class="dim">明日建議 · 挑選拿手菜當主打</div>'}
      <details class="bill-details"><summary>完整營業紀錄 · 熟練升級 ${x.mastUps.length} 道</summary>
      <div class="dim">營業額 $${fmt(x.earned)}${x.doubled && x.envAmt ? ' · 紅包 +$'+fmt(x.envAmt) : ''}</div>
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
        ${bar('料理技術', P.technique, `${r.technique || 0} 次 · 鑊氣 ${r.wokhei}`)}
        ${bar('火候', P.noburn, r.burnt ? `燒焦 ${r.burnt}` : '沒燒焦')}
      </div>
      <div class="dim">照順序出菜 ${r.inOrder || 0} 道 · 完美 ${r.perfect} · 最高連擊 x${r.maxCombo}${r.toasts ? ` · 整桌乾杯 ${r.toasts} 次` : ''}${r.draftPerfect ? ` · 完美生啤 ${r.draftPerfect} 杯` : ''}${r.washed ? ` · 洗碗 ${r.washed} 個` : ''}</div>
      ${rt.sRule ? `<div class="dim">這家店的 S：零損耗、平均 ${rt.sRule.wait} 秒內上菜、連擊 ${rt.sRule.combo} 以上</div>` : ''}
      ${(x.mastUps || []).length ? `<div class="unlock small">熟練度升級：${x.mastUps.join('、')}<br><span class="dim">星星越多售價越高、客人越常點</span></div>` : ''}
      ${(x.newDishes || []).length && !x.rankUp ? `<div class="unlock">新食譜解鎖：${x.newDishes.join('、')}</div>` : ''}
      ${x.regLine || ''}
      ${x.rankUp ? `<div class="unlock">升級成「${x.rankUp.name}」！${x.newDishes.length ? `<br>新食譜解鎖：${x.newDishes.join('、')}` : ''}${x.newUps.length ? `<br>新升級：${x.newUps.join('、')}` : ''}${x.newLocs.length ? `<br>可以搬到：${x.newLocs.join('、')}` : ''}</div>` : ''}
      </details></div></div><div class="rfoot rfoot2">
        <button class="sbtn primary" data-act="next">${uico('wok')}開下一天</button>
        ${!x.doubled && x.envAmt ? `<button class="sbtn ad envelope" data-act="double">${uico('tv')}${premium() ? '尊榮紅包' : '看廣告拆紅包'} 營業額 +${Math.round(x.envPct * 100)}%<b>+$${fmt(x.envAmt)}</b></button>` : ''}
        ${!x.doubled && !x.envAmt && x.envReward ? `<button class="sbtn ad" data-act="double">${uico('tv')}${premium() ? '尊榮好禮' : '看廣告'}：${D.AD_REWARDS.find((q) => q.id === x.envReward).name}<b>${D.AD_REWARDS.find((q) => q.id === x.envReward).desc}</b></button>` : ''}
        <div class="srow"><button class="sbtn" data-act="share">${uico('ui_share')}分享成就卡</button><button class="sbtn" data-act="shop">${uico('stove')}升級</button><button class="sbtn" data-act="home">${uico('chef')}回首頁</button></div>
      </div></div>`;
    if (!premium() && !Monet.adsEnabled) $$('#scr-result [data-act=double]').forEach(b => b.remove());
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
  // v6 分享卡：台式熱炒招牌風（十六島標題圖＋LED 燈泡框＋白壓克力字條＋黃色價目牌＋菜單板）
  // 卡片字型：原版書法字＋系統字，缺的字一律由隨包的 Noto Sans TC 子集補（不會出現方塊）
  let cardFontsP = null;
  function cardFonts() {
    if (!cardFontsP) cardFontsP = Promise.all([['NMCardSans', 'card_sans']].map(([fam, f]) => {
      try { const ff = new FontFace(fam, `url(assets/fonts/${f}.woff2?v=${D.ASSET_V})`); document.fonts.add(ff); return ff.load().catch(() => null); } catch (e) { return null; }
    }));
    return cardFontsP;
  }
  async function makeShareCard(x) {
    const r = x.r, G = x.rt.grade, Wc = 1080, Hc = 1350;
    const cv = document.createElement('canvas'); cv.width = Wc; cv.height = Hc; const c = cv.getContext('2d');
    await cardFonts();
    // 字型同遊戲原版的內文字：系統字（蘋方）；手機沒有的字由隨包的 Noto Sans TC 子集補上
    // （書法子集只有 100 字，混在菜名裡會一個字書法、一個字黑體，所以卡片上全部用系統字，整齊）
    const SA = '"PingFang TC", "NMCardSans", sans-serif', SE = SA;
    const RED = '#c8141b', RED_D = '#6e0509', YEL = '#ffd400', CREAM = '#fffdf6', ALU = '#b0b6be';
    // 文字：用實際墨跡外框上下置中（不靠字型 ascent），太長自動縮
    const txt = (t, cx, cy, size, color, font, opt = {}) => {
      let s = size; c.font = `${s}px ${font}`;
      if (opt.maxW) while (c.measureText(t).width > opt.maxW && s > 12) { s -= 2; c.font = `${s}px ${font}`; }
      c.textAlign = opt.align || 'center'; c.textBaseline = 'alphabetic';
      const m = c.measureText(t), y = cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      if (opt.stroke) { c.lineJoin = 'round'; c.lineWidth = opt.sw || s / 6; c.strokeStyle = opt.stroke; c.strokeText(t, cx, y); }
      c.fillStyle = color; c.fillText(t, cx, y);
    };
    const rrect = (x0, y0, w, h, rad) => { c.beginPath(); c.roundRect ? c.roundRect(x0, y0, w, h, rad) : c.rect(x0, y0, w, h); };
    const alu = (x0, y0, w, h, rad, t) => { const g = c.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, '#eef1f4'); g.addColorStop(0.5, '#9aa1aa'); g.addColorStop(1, '#d4d9de'); c.fillStyle = g; rrect(x0 - t, y0 - t, w + 2 * t, h + 2 * t, rad + t); c.fill(); };
    // 背景：店面圖壓暗＋暖色夜光
    c.fillStyle = '#160a07'; c.fillRect(0, 0, Wc, Hc);
    const bg = await loadImg(`assets/${x.cfg.loc.bg || 'bg_stall'}.webp`);
    if (bg) { const s = Math.max(Wc / bg.width, Hc / bg.height); c.globalAlpha = 0.5; c.drawImage(bg, (Wc - bg.width * s) / 2, 0, bg.width * s, bg.height * s); c.globalAlpha = 1; }
    let gr = c.createRadialGradient(Wc / 2, 380, 60, Wc / 2, 600, 900); gr.addColorStop(0, 'rgba(255,90,40,0.18)'); gr.addColorStop(1, 'rgba(10,4,2,0.82)'); c.fillStyle = gr; c.fillRect(0, 0, Wc, Hc);
    // 外框：鋁框＋LED 燈泡
    c.lineWidth = 10; c.strokeStyle = ALU; rrect(22, 22, Wc - 44, Hc - 44, 22); c.stroke();
    c.lineWidth = 2; c.strokeStyle = '#5c636b'; rrect(16, 16, Wc - 32, Hc - 32, 26); c.stroke();
    const bulb = (bx, by, i) => { c.fillStyle = i % 2 ? 'rgba(255,176,40,0.35)' : 'rgba(255,246,214,0.35)'; c.beginPath(); c.arc(bx, by, 9, 0, 7); c.fill(); c.fillStyle = i % 2 ? '#ffba34' : '#fffae4'; c.beginPath(); c.arc(bx, by, 4.5, 0, 7); c.fill(); };
    let bi = 0; for (let bx = 52; bx <= Wc - 52; bx += 28) { bulb(bx, 42, bi); bulb(bx, Hc - 42, bi + 1); bi++; }
    for (let by = 70; by <= Hc - 70; by += 28) { bulb(42, by, bi); bulb(Wc - 42, by, bi + 1); bi++; }
    // 招牌標題圖
    const logo = await loadImg(`assets/logo.webp?v=${D.ASSET_V}`);
    if (logo) { const lw = 620, lh = (logo.height * lw) / logo.width; c.drawImage(logo, (Wc - lw) / 2, 62, lw, lh); }
    // 白壓克力字條：店面・第幾天
    const sy = 488; alu(240, sy, 600, 70, 8, 4); c.fillStyle = CREAM; rrect(240, sy, 600, 70, 8); c.fill();
    c.fillStyle = '#168c46'; rrect(252, sy + 10, 150, 50, 6); c.fill(); txt(`第 ${x.cfg.day} 天`, 327, sy + 35, 30, '#fff', SA, { maxW: 136 });
    txt(x.cfg.loc.name, 620, sy + 35, 38, RED, SA, { maxW: 400 });
    // 評價：紅色圓印章＋星星＋分數
    const gx = 330, gy = 700;
    c.save(); c.translate(gx, gy); c.rotate(-0.1);
    c.fillStyle = RED; c.beginPath(); c.arc(0, 0, 120, 0, 7); c.fill(); c.lineWidth = 10; c.strokeStyle = CREAM; c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 100, 0, 7); c.stroke();
    txt(G.g, 0, 0, 170, CREAM, SE); c.restore();
    const starOn = await loadImg('assets/ui_star.webp'), starOff = await loadImg('assets/ui_star_off.webp');
    if (starOn) { const sw = 64; for (let i = 0; i < 3; i++) { const im = i < G.stars ? starOn : starOff; if (im) c.drawImage(im, 520 + i * (sw + 10), 610, sw, sw); } }
    txt(`評分 ${x.rt.score}`, 520, 725, 66, '#fff', SA, { align: 'left', stroke: RED_D, sw: 10 });
    c.fillStyle = YEL; rrect(520, 772, 400, 58, 6); c.fill(); c.fillStyle = RED; c.fillRect(520, 772, 12, 58);
    txt(G.text, 726, 801, 34, RED, SA, { maxW: 370 });
    await yieldUI();
    // 三張黃色價目牌：營業額／鑊氣／完美出菜
    const tag = (label, val, cx) => {
      c.save(); c.translate(cx, 900); c.rotate(-0.025);
      alu(-140, -52, 280, 104, 8, 4); c.fillStyle = YEL; rrect(-140, -52, 280, 104, 8); c.fill();
      c.strokeStyle = RED; c.lineWidth = 3; rrect(-130, -42, 260, 84, 5); c.stroke();
      txt(val, 0, 0, 56, RED, SA, { maxW: 240 }); c.restore();
      txt(label, cx, 984, 30, CREAM, SA);
    };
    tag('營業額', `$${fmt(x.earned)}`, 230); tag('鑊氣', `${r.wokhei} 次`, 540); tag('完美出菜', `${r.perfect} 道`, 850);
    // 今日招牌：白壓克力菜單板＋手繪菜圖
    const ds = Object.entries(r.dishStats || {}).sort((a, b) => b[1].n - a[1].n)[0];
    const by = 1018, bh = 166, bx = 110, bw = Wc - 220;
    if (ds && D.DISH[ds[0]]) {
      const d = D.DISH[ds[0]], im = await loadImg(`assets/${D.dishImg(d)}.webp`);
      alu(bx, by, bw, bh, 10, 5); c.fillStyle = CREAM; rrect(bx, by, bw, bh, 10); c.fill();
      c.fillStyle = RED; c.fillRect(bx, by, 14, bh);
      if (im) {
        const box = 230, kind = D.vesselOf(d), vtex = kind ? await loadImg(`assets/${D.vesselTex(kind, (S.up && S.up.porcelain) || 0)}.webp`) : null;
        if (vtex) {
          const vs = Math.min(box / vtex.width, 150 / vtex.height);
          const vw = vtex.width * vs, vh = vtex.height * vs;
          const vx = bx + 34 + (box - vw) / 2, vy = by + (bh - vh) / 2;
          c.drawImage(vtex, vx, vy, vw, vh);
          if (kind && D.vesselFront(kind)) {
            const well = D.VESSEL_WELL[kind];
            c.save();
            if (well && well.rx) {
              c.beginPath();
              c.ellipse(vx + well.cx * vw, vy + well.cy * vh, well.rx * vw, well.ry * vh, 0, 0, Math.PI * 2);
              c.clip();
            }
            const brName = D.brothTex(d);
            if (brName) {
              const br = await loadImg(`assets/${brName}.webp`);
              if (br) c.drawImage(br, vx, vy, vw, vh);
            }
            const lay = D.vesselLayout(vw, vh, kind);
            const fs = Math.max(lay.foodW / im.width, lay.foodH / im.height) * (lay.foodFill || 1);
            c.drawImage(im, vx + lay.foodDx + (vw - im.width * fs) / 2, vy + lay.foodDy + (vh - im.height * fs) / 2, im.width * fs, im.height * fs);
            c.restore();
            const fr = await loadImg(`assets/${D.vesselFront(kind)}.webp`);
            if (fr) c.drawImage(fr, vx, vy, vw, vh);
          } else {
            const fs = Math.min(box / im.width, 150 / im.height) * (D.FOOD_INSET || 0.7);
            c.drawImage(im, bx + 34 + (box - im.width * fs) / 2, by + (bh - im.height * fs) / 2, im.width * fs, im.height * fs);
          }
        } else {
          const s = Math.min(box / im.width, 150 / im.height);
          c.drawImage(im, bx + 34 + (box - im.width * s) / 2, by + (bh - im.height * s) / 2, im.width * s, im.height * s);
        }
      }
      c.fillStyle = RED; rrect(bx + 290, by + 18, 150, 44, 6); c.fill(); txt('今日招牌', bx + 365, by + 40, 28, YEL, SA);
      txt(d.name, bx + 290, by + 100, 58, RED, SE, { align: 'left', maxW: bw - 310 });
      txt(`賣出 ${ds[1].n} 道 · 完美 ${ds[1].perfect}`, bx + 290, by + 145, 28, '#5a3a24', SA, { align: 'left' });
    }
    // 常客＋金句（紅燈箱字條）
    const regs = (r.regVisits || []).map((v) => (D.REGULARS.find((g) => g.id === v.id) || {}).name).filter(Boolean);
    const qs = QUOTES[G.g] || QUOTES.B, q = qs[(x.cfg.day + x.earned) % qs.length];
    const qy = regs.length ? 1226 : 1214;
    if (regs.length) txt(`常客來訪：${regs.join('、')}`, Wc / 2, 1210, 30, CREAM, SA, { maxW: 860 });
    c.fillStyle = RED; rrect(150, qy + 8, Wc - 300, 62, 8); c.fill(); c.strokeStyle = YEL; c.lineWidth = 2; rrect(158, qy + 16, Wc - 316, 46, 5); c.stroke();
    txt(`「${q}」`, Wc / 2, qy + 39, 36, YEL, SE, { maxW: Wc - 340 });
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
    const img = { fryer: 'fryer', steamer: 'steamer', stew: 'stewpot', cold: 'coldcase' }[id];
    return img ? `<img class="thumb" src="assets/${img}.webp" alt="">` : '';
  }
  function upgradeInfo(id) {
    if (!Object.hasOwn(D.UPGRADES, id)) return null;
    const u = D.UPGRADES[id], lv = S.up[id] || 0;
    if (u.hidden || !Number.isInteger(lv) || lv < 0) return null;
    if (lv >= u.max || (id === 'woks' && nWoks() >= 4)) return { u, lv, maxed: true };
    const c = u.cost(lv), rk = u.rank(lv), lockR = rk > rankIdx();
    const capMsg = u.capReq ? u.capReq(lv, S) : '';
    const lockN = !!((u.needs && !S.up[u.needs]) || capMsg);
    const disc = u.adPct ? Math.round((c * (1 - u.adPct)) / 50) * 50 : 0;
    const allowed = !lockR && !lockN && Number.isFinite(c) && c >= 0;
    const adOk = allowed && disc > 0;
    let desc = u.desc(lv);
    const slots = D.plateSlots(S.up);
    if (id === 'plates') desc = capMsg || `出菜盤 ${slots} → ${slots + 1} 個（最多 ${D.PLATE_SLOTS_MAX}）`;
    if (id === 'porcelain' && slots >= D.PLATE_SLOTS_MAX) desc = '出菜盤已滿，升級可增加 3% 小費';
    return { u, lv, c, rk, lockR, capMsg, lockN, disc, adOk, desc,
      canBuy: allowed && S.coins >= c, canDiscount: adOk && S.coins >= disc };
  }
  function upgradeCard(id) {
    const { u, lv, maxed, c, rk, lockR, capMsg, lockN, disc, adOk, desc, canBuy, canDiscount } = upgradeInfo(id);
    const pips = '●'.repeat(lv) + '○'.repeat(Math.max(0, u.max - lv));
    const th = upThumb(id, lv, maxed);
    if (maxed) return `<div data-status="max" class="card"><div class="item">${th}<div class="grow"><h4>${u.name} <span class="lv">${pips}</span></h4><div class="dim">已滿級</div></div><span class="done">✓</span></div></div>`;
    return `<div class="card ${lockR || lockN ? 'lock' : ''}" data-up="${id}" data-status="${lockR || lockN ? 'locked' : canBuy ? 'ready' : 'save'}"><div class="item">${th}<div class="grow">
      <h4>${u.name} <span class="lv">${pips}</span></h4><div class="dim">${desc}</div>
      ${lockR ? `<div class="req">需要階級「${D.RANKS[rk].name}」</div>` : lockN ? `<div class="req">${capMsg || `需要先買「${D.UPGRADES[u.needs].name}」`}</div>` : ''}</div>
      <div class="buy-col"><button class="btn gold small" data-buy="${id}" ${!canBuy ? 'disabled' : ''}>${coin}${fmt(c)}</button>
      ${adOk ? `<button class="btn green small" data-buyad="${id}" ${!canDiscount ? 'disabled' : ''}>${premium() ? '尊榮價' : '看廣告'} ${coin}${fmt(disc)}</button>` : ''}</div></div></div>`;
  }
  function shopFilters(recipes) {
    return `<div class="find-row">
      <input type="search" aria-label="搜尋名稱" placeholder="${recipes ? '搜尋菜名' : '搜尋升級'}" id="find-name">
      ${recipes ? '<select aria-label="料理台" id="find-station"><option value="">所有分類</option><option value="wok">熱炒</option><option value="fryer">炸物</option><option value="steamer">清蒸</option><option value="stew">燉湯</option><option value="cold">小菜</option><option value="drinks">飲料</option><option value="kungfu">功夫菜</option></select>' : ''}
      <select aria-label="篩選狀態" id="find-state"><option value="">全部</option>${recipes ?
        '<option value="lesson">待學習</option><option value="locked">未解鎖</option><option value="menu">已學會</option><option value="mastered">熟練三星以上</option>' :
        '<option value="ready">買得起</option><option value="locked">未解鎖</option><option value="save">存錢中</option><option value="max">滿級</option>'}</select>
    </div><div class="empty-find" hidden>沒有符合的項目，請試試其他條件。</div>`;
  }
  function bindFilters() {
    const row = $('#scr-shop .find-row');
    if (!row) return;
    const list = row.parentElement;
    const update = () => {
      const term = $('#find-name').value.trim(), state = $('#find-state').value, station = $('#find-station')?.value;
      let count = 0;
      for (const item of $$('.card[data-status]',list)) {
        const d = D.DISH[item.dataset.dish];
        const fits = !station || (station === 'kungfu' ? d.kungfu : (d.beer ? 'drinks' : d.station) === station);
        const match = !state || (state === 'mastered' ? mastLv(d.id) >= 3 : state === item.dataset.status);
        item.hidden = !fits || !match || !item.querySelector('h4').textContent.includes(term);
        if (!item.hidden) count++;
      }
      for (const title of $$('.sec',list)) {
        let next = title.nextElementSibling;
        while (next && next.hidden && !next.classList.contains('sec')) next = next.nextElementSibling;
        title.hidden = !next || !next.matches('.card[data-status]');
      }
      $('.empty-find',list).hidden = count > 0;
    };
    row.oninput = update; row.onchange = update;
  }
  function renderShop(tab) {
    if (tab) shopTab = tab;
    let body = '';
    if (shopTab === 'market') {
      body += `<div class="dim" style="margin:4px 2px 10px">行銷活動只對「下一天營業」有效：客人變多、小費變多，也會比較忙！</div>`;
      body += D.MARKETING.map((m) => { const lockR = m.rank > rankIdx(), on = S.boost && S.boost.id === m.id;
        return `<div class="card ${lockR ? 'lock' : ''}"><div class="item"><div class="grow"><h4>${m.name}</h4><div class="dim">${m.desc}</div>${lockR ? `<div class="req">需要階級「${D.RANKS[m.rank].name}」</div>` : ''}</div>
        <div class="buy-col">${on ? '<span class="done">明天生效</span>' : `<button class="btn gold small" data-mkt="${m.id}" ${lockR || S.boost || S.coins < m.cost ? 'disabled' : ''}>${coin}${fmt(m.cost)}</button>`}</div></div></div>`; }).join('');
    } else if (UP_CATS.includes(shopTab)) {
      body += shopFilters(false);
      body += Object.keys(D.UPGRADES).filter((k) => D.UPGRADES[k].cat === shopTab && !D.UPGRADES[k].hidden).map(upgradeCard).join('');
      if (shopTab === 'helper') body += `<div class="dim" style="margin:4px 2px 10px">幫手很強但很貴；手炒的菜永遠拿最高分和鍋氣小費。</div>`;
      if (shopTab === 'dining') body += `<div class="dim" style="margin:4px 2px 10px">桌椅越大，一桌坐越多人、點越多菜（一桌一張點菜單）。</div>`;
    } else if (shopTab === 'recipes') {
      body += shopFilters(true);
      const groups = [['wok', '炒鍋料理'], ['fryer', '炸鍋料理'], ['steamer', '蒸籠料理'], ['stew', '燉鍋料理'], ['cold', '涼拌小菜']];
      body += `<div class="dim" style="margin:4px 2px 10px">食譜不用買：升階級、常客傳授、把基本菜練熟就會解鎖。每天最多上 ${D.menuCap({ woks: nWoks(), stations: ['fryer', 'steamer', 'stew', 'cold'].filter((k) => S.up[k] > 0).length })} 道（最划算的優先，最新學的一定上）。同一道菜做越多、越完美，熟練度星星越多 → 售價越高、客人越常點。</div>`;
      body += groups.map(([st, title]) => `<div class="sec">${title}${st !== 'wok' && !S.up[st] ? `（需要${D.STATIONS[st].name}）` : ''}</div>` + D.DISHES.filter((d) => (d.station || 'wok') === st && !d.beer && !d.drink && !d.kungfu).map(recipeCard).join('')).join('');
      body += `<div class="sec">功夫菜（4～5 種料，最貴）</div>` + D.DISHES.filter((d) => d.kungfu).map(recipeCard).join('');
      if (D.DISH.beer) body += `<div class="sec">飲料</div>` + recipeCard(D.DISH.beer) + (D.DISH.d_draft ? recipeCard(D.DISH.d_draft) : '') + fridgeCfg().drinks.map((k) => recipeCard(D.DISH[k])).join('');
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
      body += checkinHtml();
      // v6：看廣告領的是好禮（不是金幣）、沒有每日上限
      body += `<div class="sec">看廣告領好禮</div>` + D.AD_REWARDS.map((R) => `<div class="card"><div class="item"><div class="grow"><h4>${R.name}</h4><div class="dim">${R.desc}${R.id === 'shards' ? `（目前 ${S.shards || 0}/${D.SHARDS_PER_THEME}）` : R.id === 'mastx2' && S.mastX2 ? '（已生效：下一天）' : ''}</div></div><button class="btn green small" data-adr="${R.id}" ${!rewardAvailable(R.id) ? 'disabled' : ''}>${premium() ? '領取' : '看廣告'}</button></div></div>`).join('');
      const gone = ENT.revoked(S);
      body += `<div class="sec">加值商品</div><p class="dim center" id="ent-status">${ENT_TEXT[entSync.state] || ''}${Monet.isNative && Monet.catalogState() === 'error' ? '。商店價格載入失敗，請稍後再試' : ''}</p>`;
      body += Object.entries(D.PRODUCTS).map(([id, p]) => {
        const own = p.once && ENT.owns(S, id), price = Monet.price(id), open = Monet.enabled(id);
        // 原生版只顯示商店回傳的當地價格。網頁測試版的價格是模擬文字，明確標示。
        const label = !Monet.isNative ? (Monet.mockPurchases ? '模擬 ' + p.price : '未開放') : price ? price.text : !p.once && !Monet.canRedeem() ? '未開放' : Monet.catalogState() === 'loading' ? '讀取價格…' : '未開放';
        return `<div class="card ${id === 'deluxe' ? 'hot' : ''}"><div class="item"><div class="grow"><h4>${p.name}</h4><div class="dim">${p.desc}${gone.includes(id) ? '<br><span class="req">商店回報已退款或撤銷</span>' : ''}</div></div>${own ? '<span class="done">已擁有</span>' : `<button class="btn gold small" data-iap="${id}" ${open ? '' : 'disabled'}>${label}</button>`}</div></div>`;
      }).join('');
      body += `<div class="sec">店面主題</div><div class="card themes">${D.THEMES.map((t) => `<button class="btn small ${S.theme === t.id ? 'gold' : 'ghost'}" data-settheme="${t.id}" ${hasTheme(t.id) ? '' : 'disabled'}>${t.name}</button>`).join('')}</div>`;
      body += `<button class="btn ghost wide" data-act="restore">恢復購買</button><p class="dim center">所有內購都不影響公平：不買也能玩到全部內容，只是慢一點。</p>`;
    }
    $('#scr-shop').innerHTML = header('升級商店') + `<div class="tabs">${TABS.map(([k, n]) => `<button data-tab="${k}" class="${shopTab === k ? 'on' : ''}">${n}${k === 'iap' && !checkinState().done ? '<span class="dot"></span>' : ''}</button>`).join('')}</div><div class="sclip"><div class="scroll">${body}</div></div>`;
    bindFilters();
    if (!premium() && !Monet.adsEnabled) {
      $$('#scr-shop [data-buyad], #scr-shop [data-adr], #scr-shop [data-mktad]').forEach(b => {
        b.disabled = true; b.textContent = '廣告未開放';
      });
    }
    show('shop');
    $('#scr-shop .tabs .on')?.scrollIntoView({block:'nearest', inline:'nearest'});
  }
  function signatureDish() { let best = null, n = 4; Object.entries(S.dishStats || {}).forEach(([k, v]) => { const dd = D.DISH[k]; if (dd && !dd.drink && !dd.beer && v.n > n) { n = v.n; best = k; } }); return best; }
  function recipeCard(d) {
    const s = dishState(d);
    const right = s === 'menu' ? `<button class="btn small ghost" data-practice="${d.id}">練習</button>`
      : s === 'lesson' ? `<button class="btn small green" data-lesson="${d.id}">上教學</button>`
      : s === 'locked' ? `<span class="req">${lockWhy(d)}</span>`
      : s === 'loc' ? `<span class="req">需要店面「${D.LOCS[D.DISH_LOC[d.id]].name}」</span>`
      : `<span class="req">需要${(D.STATIONS[d.station] || { name: '設備' }).name}</span>`;
    const ms = S.dishStats[d.id] || { n: 0, perfect: 0 }, lv = d.beer ? 0 : D.masteryLv(ms), nx = D.masteryNext(ms);
    const P = D.dishParts(d);
    const from = D.isChilled(S.up) ? '冰箱拿出' : '箱子拿出';
    const steps = d.tap ? '按住拉霸 → 看中間杯子倒到綠線 → 放開 → 上桌' : d.drink && d.id !== 'beer' ? `${from} → 上桌` : d.beer ? `${from} → 開瓶 → 上桌` : d.station === 'cold' ? `冷藏櫃拿出${D.ING[d.ing].name}${P.seasons.map((x) => ' → 淋' + D.SEASON[x].name).join('')} → 裝盤` : d.station === 'steamer' || d.station === 'stew' ? `${D.ING[d.ing].name} → 放進${D.STATIONS[d.station].name}${P.seasons.map((x) => ' → ' + D.SEASON[x].name).join('')} → ${d.station === 'steamer' ? '蒸' : '燉'}到綠色 → 裝盤` : d.station === 'fryer' ? `${D.ING[d.ing].name} → 下鍋炸 → 甩油${P.seasons.map((x) => ' → ' + D.SEASON[x].name).join('')}` : `（+沙拉油）→ ${D.ING[d.ing].name}${P.adds.map((x) => ' → ' + D.ING[x].name).join('')}${P.seasons.map((x) => ' → ' + D.SEASON[x].name).join('')} → 翻炒`;
    // v5.3.1：最常做（至少 5 盤）的那道菜掛「本店招牌」
    const sig = signatureDish() === d.id ? ' <span class="tag sigtag">本店招牌</span>' : '';
    const kf = d.kungfu ? ' <span class="tag kftag">功夫菜</span>' : '';
    const price = d.beer ? D.drinkPrice(d.id, D.isChilled(S.up), { [d.id]: lv }) : D.priceOf(d.id, { [d.id]: lv });
    const mline = d.beer ? '' : `<div class="dim">熟練度「${D.MASTERY.names[lv]}」· 做過 ${ms.n} 道 · 完美 ${ms.perfect}${nx ? ` · 再 ${nx} 點升星` : ' · 滿星！'}</div>`;
    const shown = d.beer ? D.drinkName(d.id, D.isChilled(S.up)) : d.name;
    return `<div data-dish="${d.id}" data-status="${['station','loc'].includes(s) ? 'locked' : s}" class="card ${s === 'locked' || s === 'station' || s === 'loc' ? 'lock' : ''}${sig ? ' hot' : ''}"><div class="item">${dishIcon(d)}<div class="grow"><h4>${shown}${sig}${kf}${d.beer ? '' : ` <span class="mstar">${'★'.repeat(lv)}${'☆'.repeat(5 - lv)}</span>`}</h4><div class="dim">售價 $${price}${lv ? `（基本 $${d.price}，熟練 +${Math.round(lv * D.MASTERY.priceStep * 100)}%）` : ''} · ${D.dishSteps(d)} 步${s === 'menu' ? (todayMenu(S.day).includes(d.id) ? ' · 今日供應' : ' · 今天休息') : s === 'lesson' ? ' · 待教學' : ''}</div><div class="steps">${steps}</div>${mline}</div>${right}</div></div>`;
  }
  function buyUpgrade(id, discounted) {
    const info = upgradeInfo(id);
    if (!info || !(discounted ? info.canDiscount : info.canBuy)) return false;
    const { u, lv } = info, c = discounted ? info.disc : info.c;
    S.coins -= c; S.up[id] = lv + 1; NMMetrics.count('upgrade.'+id);
    const FIRST = { fryer: 'f_shrimp_pepsalt', steamer: 's_clam', stew: 'st_clam_garlic', cold: 'c_cucumber_sesame' };
    if (FIRST[id]) S.owned[FIRST[id]] = 1;
    save(); Sfx.coin(); toast(`${u.name} ${S.up[id] > 1 ? '升級' : '購買'}成功！`);
    if (id === 'steamer' && lv === 0) modal({ title: '新設備：蒸籠！', body: `<img class="thumb big" src="assets/steamer.webp" alt=""><p>把食材拖進蒸籠 → 自動開始蒸（不用翻）→ 進度到綠色時點一下裝盤。<br>先來學第一道「清蒸蛤蜊」！</p>`, buttons: [{ text: '開始教學', cls: 'gold', fn: () => startLesson('s_clam', () => renderShop()) }, { text: '晚點再學', cls: 'ghost', fn: () => renderShop() }] });
    if (id === 'stew' && lv === 0) modal({ title: '新設備：燉鍋！', body: `<img class="thumb big" src="assets/stewpot.webp" alt=""><p>把食材拖進燉鍋 → 慢慢燉（時間比較長，可以先去炒別的）→ 燉到綠色時點一下裝盤。<br>先來學第一道「蒜頭蛤蜊湯」！</p>`, buttons: [{ text: '開始教學', cls: 'gold', fn: () => startLesson('st_clam_garlic', () => renderShop()) }, { text: '晚點再學', cls: 'ghost', fn: () => renderShop() }] });
    if (id === 'fryer' && lv === 0) modal({ title: '新設備：炸鍋！', body: `<img class="thumb big" src="assets/fryer.webp" alt=""><p>放籃下鍋 → 看油溫 → 金黃時起鍋 → 甩油 → 撒胡椒鹽。<br>先來學第一道炸物「鹹酥溪蝦」！</p>`, buttons: [{ text: '開始教學', cls: 'gold', fn: () => startLesson('f_shrimp_pepsalt', () => renderShop()) }, { text: '晚點再學', cls: 'ghost', fn: () => renderShop() }] });
    if (id === 'cold' && lv === 0) modal({ title: '新設備：涼拌台！', body: `<img class="thumb big" src="assets/coldcase.webp" alt=""><p>從冷藏櫃拿出備好的小菜 → 淋醬或撒配料 → 點一下裝盤。不用開火，出餐最快。<br>先來學第一道「涼拌小黃瓜」！</p>`, buttons: [{ text: '開始教學', cls: 'gold', fn: () => startLesson('c_cucumber_sesame', () => renderShop()) }, { text: '晚點再學', cls: 'ghost', fn: () => renderShop() }] });
    return true;
  }
  // 購買發放。一次性商品（p.once：新手禮包／尊榮版／各種包／裝潢）重複呼叫不會再發金幣或福利；
  // 消耗品（金幣包）每次購買都發。restore＝恢復購買：只把擁有權補回來（不發金幣、不切換外觀）。
  // 擁有權與一次性贈品分開記在權益帳本（NM.ent）：撤銷後重買、恢復購買、付款後中斷再補發，贈品都只發一次。
  // 回傳 true＝這次才開始擁有；false＝早就擁有（沒有重複發放）。
  const packDishes = id => D.DISHES.filter(d => (id === 'pack_fry' ? d.station === 'fryer' : id === 'pack_harbor' ? d.premium : false));
  function grant(id, silent, restore, src, at) {
    const p = D.PRODUCTS[id];
    if (!Object.hasOwn(D.PRODUCTS, id) || (restore && !p.once)) return false;
    const how = src || (Monet.isNative ? 'store' : 'mock');
    // 模擬交易只在網頁測試版有效：正式網頁版與原生 App 不會因模擬結果發放任何東西（含金幣包）。
    if (how === 'mock' && !Monet.mockPurchases) return false;
    if (!p.once) { S.coins += p.coins; save(); return true; }
    const r = ENT.grant(S, id, how, !!restore, at || Date.now());
    if (r.bonus) {
      if (p.coins) S.coins += p.coins;
      if (id === 'starter') S.coins += 3000;
    }
    if (r.fresh) {
      const t = ENT.themeOf(id);
      if (t && !restore) { S.theme = t; applyTheme(); }
      if (id === 'pack_fry') S.up.fryer = Math.max(1, S.up.fryer);
      // 記下這個包實際新給的食譜。日後若被撤銷，只收回這些且玩家尚未自行解鎖的。
      const gave = packDishes(id).filter(d => !S.owned[d.id]).map(d => d.id);
      gave.forEach(k => (S.owned[k] = 1));
      if (gave.length) S.ent.paid[id].gave = gave;
    }
    save();
    if (r.fresh && !silent && (id === 'pack_fry' || id === 'pack_harbor')) toast('新食譜已加入！開店前會先教你怎麼煮', 2400);
    return r.fresh;
  }
  // 商店權益同步。只有商店「已驗證」的回應會改動帳本；離線、未驗證、未設定一律沿用本機紀錄。
  // 退款或撤銷：停用該項持續性權益與付費外觀，收回禮包給的未解鎖食譜。已入帳的金幣、設備、熟練度與一般進度不動。
  let entSync = { state: Monet.isNative ? 'pending' : Monet.mockPurchases ? 'web' : 'webprod', at: 0 };
  function applyEntitlements(snap) {
    const now = Date.now(), r = ENT.reconcile(S, snap, now);
    entSync = { state: r.state, at: now };
    if (r.state !== 'verified') return r;
    for (const id of r.completed) {   // 上次付款後來不及入帳：補發一次性贈品
      const p = D.PRODUCTS[id];
      if (p.coins) S.coins += p.coins;
      if (id === 'starter') S.coins += 3000;
    }
    for (const id of [...r.granted, ...r.completed]) {
      if (id === 'pack_fry') S.up.fryer = Math.max(1, S.up.fryer);
      const gave = packDishes(id).filter(d => !S.owned[d.id]).map(d => d.id);
      gave.forEach(k => (S.owned[k] = 1));
      if (gave.length) S.ent.paid[id].gave = [...new Set([...(S.ent.paid[id].gave || []), ...gave])];
    }
    for (const id of r.revoked) {
      for (const k of S.ent.paid[id].gave || []) if (D.DISH[k] && !unlockMet(D.DISH[k]) && !(id === 'pack_fry' && k === 'f_shrimp_pepsalt')) delete S.owned[k];
      delete S.ent.paid[id].gave;
    }
    if (!hasTheme(S.theme)) S.theme = 'lantern';
    const changed = r.granted.length + r.completed.length + r.revoked.length;
    if (r.revoked.length) NMMetrics.count('entRevoked', r.revoked.length);
    if (r.completed.length) NMMetrics.count('purchaseRecovered', r.completed.length);
    if (changed) {
      save(); applyTheme();
      const names = ids => ids.map(id => D.PRODUCTS[id].name.replace(/（.*）/, '')).join('、');
      if (r.revoked.length) toast(`商店回報「${names(r.revoked)}」已退款或撤銷，相關權益已停用。遊戲進度不受影響。`, 5200);
      else if (r.completed.length) toast(`已補發上次未完成的購買：${names(r.completed)}`, 4200);
      if ($('#scr-shop.active')) renderShop();
    }
    return r;
  }
  // 金幣包（消耗品）入帳：同一筆交易識別碼只入帳一次，寫入成功後才回覆核銷端可以結案。
  function creditConsumable(id, transaction, ack) {
    const p = D.PRODUCTS[id];
    if (!p || p.once || !p.coins || typeof transaction !== 'string' || !transaction) return false;
    const paid = (S.transactions ||= []);
    if (!paid.includes(transaction)) { paid.push(transaction); S.coins += p.coins; }
    if (!save()) return false;
    ack && ack();
    return true;
  }
  const ENT_TEXT = { web: '測試用途，非正式交易：不會扣款，商品僅供試玩', webprod: '網頁版暫不開放購買，已擁有的商品照常使用', unconfigured: '商店尚未開放', pending: '正在向商店確認購買紀錄…',
    verified: '已向商店確認購買紀錄', unverified: '暫時無法驗證，沿用這台裝置的購買紀錄', offline: '目前離線，沿用這台裝置的購買紀錄' };

  // ---------- 場地 / 任務 / 菜單 / 說明 ----------
  function renderLoc() {
    const body = D.LOCS.map((l, i) => {
      const own = S.locs.includes(i), cur = S.loc === i, lockC = !own && criticOk() < (D.CRITIC_GATE[i] || 0), lockR = l.rank > rankIdx() || lockC;
      return `<div class="card ${lockR && !own ? 'lock' : ''}"><div class="locpic" style="background-image:url(assets/${l.bg}.webp)${l.tint !== 0xffffff ? ';filter:sepia(.25) saturate(1.2)' : ''}"></div><div class="item"><div class="grow"><h4>${l.name}</h4><div class="dim">${l.desc}<br>售價 x${l.price} · 客人 x${l.rate} · 目標 x${l.tm}</div>${l.rank > rankIdx() && !own ? `<div class="req">需要階級「${D.RANKS[l.rank].name}」</div>` : ''}${!own && D.CRITIC_GATE[i] ? `<div class="req ${lockC ? '' : 'ok'}">美食評論家好評 ${Math.min(criticOk(), D.CRITIC_GATE[i])}/${D.CRITIC_GATE[i]} 次${lockC ? '（她會來店裡試吃：別送錯、火候抓完美）' : ' ✓'}</div>` : ''}</div>
        ${cur ? '<span class="done">營業中</span>' : own ? `<button class="btn small" data-locgo="${i}">搬過去</button>` : `<button class="btn gold small" data-locbuy="${i}" ${lockR || S.coins < l.cost ? 'disabled' : ''}>${coin}${fmt(l.cost)}</button>`}</div></div>`;
    }).join('');
    $('#scr-loc').innerHTML = header('店面') + `<div class="sclip"><div class="scroll">${body}</div></div>`;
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
    $('#scr-missions').innerHTML = header('任務') + `<div class="sclip"><div class="scroll"><div class="sec">今日任務</div>${ms}<div class="sec">成就（${Object.keys(S.ach).length}/${D.ACH.length}）· 總星數 ${totalStars()}</div>${ach}</div></div>`;
    show('missions');
  }
  function showHelp() {
    modal({ title: '怎麼玩', body: `<ol class="help">
      <li>客人從右邊走進來，有空桌就入座，沒位子就在<b>候位區</b>排隊。</li>
      <li>把食材從水族箱 / 竹籃<b>拖進炒鍋</b>，<b>點鍋子翻炒</b>（太久沒翻會黏鍋燒焦）。</li>
      <li>熟度條到<b>綠色</b>＝完美。<b>大火連翻 3 次</b>炒出「鑊氣」，多賺 25%！</li>
      <li>把菜<b>拖到盤子</b>，再把盤子<b>拖到點菜那一桌</b>。一桌一張點菜單，點的菜都上齊客人才開吃。</li>
      <li>客人吃完會留下髒桌子：<b>點桌子</b>收乾淨才有下一組客人。地上打翻的湯汁也要點掉。</li>
      <li>瓶裝啤酒：從箱子或冰箱拖到出餐口 → 開瓶器拖到瓶蓋 → 拖給客人。沒買冰箱是常溫（比較便宜），有冰箱是冰鎮。瓶裝不能拿去充生啤酒訂單。</li>
      <li>生啤酒（第 4 天起）：客人點「生啤酒」時，按住左上拉霸，看中間出餐位的杯子倒到綠色泡沫線再放開，把杯子拖給客人。完美泡沫有小費；倒太少會扣。瓶裝啤酒不能代替。出餐位跟開瓶共用，滿了要先端走。</li>
      <li>汽水：從汽水箱或冰箱直接拖到客人桌上。</li>
      <li>炸鍋：食材拖進炸籃 → 點炸鍋下鍋 → 金黃時再點起鍋 → 連點甩油 3 下 → 撒胡椒鹽 → 裝盤。</li>
      <li>新菜要先上教學；隨時可以到<b>練習廚房</b>慢慢練。</li></ol>
      <p class="dim">標題書法字：Yuji Boku（SIL OFL 1.1）。</p>`, buttons: [{ text: '知道了', cls: 'gold' }] });
  }
  // ---------- 存檔備份：匯出／匯入 ----------
  function copyText(text, ta) {
    const done = () => toast('已複製存檔文字');
    const fallback = () => { try { ta.focus(); ta.select(); ta.setSelectionRange(0, text.length); document.execCommand('copy') ? done() : toast('請長按文字框手動複製'); } catch (e) { toast('請長按文字框手動複製'); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  function saveBackupMenu() {
    modal({ title: '存檔備份', body: '<p class="dim center">把進度存成一段文字，換手機或重灌時貼回來就能接關。</p>', buttons: [
      { text: '匯出存檔', cls: 'gold', fn: () => exportDialog() },
      { text: saveState().blocked ? '存檔救援（目前暫停寫入）' : '存檔狀態與救援', cls: 'ghost', fn: rescueMenu },
      { text: '匯入存檔', cls: 'ghost', fn: importDialog },
      { text: '返回', cls: 'ghost', fn: settings },
    ] });
  }
  function exportDialog(back) {
    const text = exportSave();
    modal({ title: '匯出存檔', body: `<p class="dim center">請複製下面這段文字，存在安全的地方（記事本、雲端筆記都可以）。</p><textarea id="save-text" class="save-text" readonly rows="6"></textarea>`, buttons: [
      { id: 'btn-copy-save', text: '複製文字', cls: 'gold', keep: true, fn: () => copyText(text, $('#save-text')) },
      { id: 'btn-dl-save', text: '下載成檔案', cls: 'ghost', keep: true, fn: () => {
        try {
          const a = document.createElement('a'), d = new Date();
          a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
          a.download = `nmchef-save-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.txt`;
          document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        } catch (e) { toast('這裡無法下載，請改用複製文字'); }
      } },
      { text: '返回', cls: 'ghost', fn: typeof back === 'function' ? back : saveBackupMenu },
    ] });
    const ta = $('#save-text'); if (ta) { ta.value = text; ta.onfocus = () => ta.select(); }
  }
  function importDialog() {
    modal({ title: '匯入存檔', body: `<p class="dim center">貼上之前匯出的存檔文字。匯入會<b>覆蓋目前的進度</b>。</p><textarea id="save-text" class="save-text" rows="6" placeholder="NMSAVE1.…" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea><div id="save-err" class="save-err"></div>`, buttons: [
      { id: 'btn-do-import', text: '匯入', cls: 'gold', keep: true, fn: () => {
        const r = decodeSave($('#save-text').value);
        if (!r.ok) { $('#save-err').textContent = r.err; return; }
        const o = r.save, ri = (() => { let k = 0; D.RANKS.forEach((x, i) => { if ((o.xp || 0) >= x.xp) k = i; }); return k; })();
        modal({ title: '確定匯入？', body: `<p>這份存檔：第 <b>${fmt(o.day)}</b> 天，階級「${D.RANKS[ri].name}」<br>金幣 <b>${fmt(o.coins)}</b></p><p>目前的進度會被取代。</p>`, buttons: [
          { text: '取消', cls: 'ghost', fn: importDialog },
          { id: 'btn-confirm-import', text: '確定匯入', cls: 'gold', fn: () => { if (importSave(o)) { applyTheme(); renderHome(); toast('存檔已匯入'); } else toast('匯入失敗：無法寫入儲存空間', 3000); } },
        ] });
      } },
      { text: '返回', cls: 'ghost', fn: saveBackupMenu },
    ] });
  }
  // ---------- 存檔救援：寫入被暫停時，先讓玩家把資料帶走，再由玩家決定是否改用畫面上的進度繼續 ----------
  const BLOCK_TEXT = {
    future: '這台裝置上的存檔來自較新的遊戲版本。請先更新遊戲；更新前不會寫入，以免蓋掉新版進度。',
    read: '目前讀不到這台裝置的儲存空間。',
    preserve: '存檔毀損，而且無法在裝置上保留毀損的原文（儲存空間可能已滿）。',
    invalid: '裝置備援的存檔快照內容不正確，為了不覆蓋它，目前暫停寫入。',
    unreadable: '讀不到裝置備援的存檔快照，為了不覆蓋它，目前暫停寫入。',
    unavailable: '這台裝置的備援儲存無法使用。',
  };
  let rawSeen = false;
  function rawSaveText() {
    const local = {};
    for (const k of [KEY, KEY_BAK, KEY_PRE, KEY_BAD, KEY_BAD + '_bak', KEY_BAD + '_prev', KEY_BAD + '_bak_prev']) { const v = lsGet(k); if (v != null) local[k] = v; }
    return JSON.stringify({ app: 'nmchef', sv: SV.SV, at: new Date().toISOString(), state: saveState(), local, native: NMStorage.rescueText() });
  }
  function rescueMenu() {
    const st = saveState();
    if (!st.blocked) return modal({ title: '存檔救援', body: `<p class="center">存檔狀態正常，不需要救援。</p><p class="dim center">主存檔：${st.primary === 'ok' ? '已寫入' : st.primary === 'none' ? '本次尚未寫入' : '未寫入'}${Monet.isNative ? '　裝置備援：' + ({ ok: '已寫入', pending: '寫入中', failed: '寫入失敗，重試中' }[st.native] || '—') : ''}</p>`, buttons: [{ text: '返回', cls: 'ghost', fn: settings }] });
    const canContinue = st.why !== 'future';
    NMMetrics.count('rescueOpen.' + (st.why || 'unknown'));
    modal({ title: '存檔救援', body: `<p>${BLOCK_TEXT[st.why] || BLOCK_TEXT.invalid}</p><p class="dim">目前畫面上的進度只存在記憶體，關閉遊戲就會消失。建議先匯出，再決定下一步。原始資料不會被刪除。</p>`, buttons: [
      { text: '匯出畫面上的進度', cls: 'gold', fn: () => exportDialog(rescueMenu) },
      { text: '匯出原始資料（交給客服）', cls: 'ghost', fn: () => {
        rawSeen = true;
        modal({ title: '原始資料', body: '<p class="dim center">這是裝置上未經修改的存檔原文，請完整複製保存。</p><textarea id="save-text" class="save-text" readonly rows="6"></textarea>', buttons: [
          { text: '複製文字', cls: 'gold', keep: true, fn: () => copyText(rawSaveText(), $('#save-text')) }, { text: '返回', cls: 'ghost', fn: rescueMenu }] });
        const ta = $('#save-text'); if (ta) { ta.value = rawSaveText(); ta.onfocus = () => ta.select(); }
      } },
      { text: '重新讀取存檔', cls: 'ghost', fn: () => location.reload() },
      ...(canContinue ? [{ text: '改用畫面上的進度繼續', cls: 'ghost', fn: () => modal({ title: '確定繼續？', body: '<p>會先把裝置上的原始資料另存一份，再用畫面上的進度恢復存檔。</p><p class="dim">另存失敗時不會覆寫任何資料。</p>', buttons: [{ text: '取消', cls: 'ghost', fn: rescueMenu }, { text: '確定', cls: 'gold', fn: rescueContinue }] }) }] : []),
      { text: '返回', cls: 'ghost', fn: settings },
    ] });
  }
  async function rescueContinue(force) {
    // 本機：再試一次保留損毀原文。保留不了時，只有玩家看過原始資料並再次確認才放行。
    let was = '';
    if (readBlocked) {
      let raw, bak, kept = false;
      try { raw = localStorage.getItem(KEY); bak = localStorage.getItem(KEY_BAK); kept = (parseSave(raw) || stash(KEY_BAD, raw)) && (parseSave(bak) || stash(KEY_BAD + '_bak', bak)); } catch (e) {}
      if (!kept && !(force && rawSeen)) {
        return modal({ title: '無法另存原始資料', body: '<p>裝置上沒有空間保留原始資料。</p><p class="dim">請先用「匯出原始資料」把內容複製到別處，再回來選擇放棄裝置上的原文。</p>', buttons: [
          { text: '回存檔救援', cls: 'gold', fn: rescueMenu },
          ...(rawSeen ? [{ text: '我已匯出，放棄裝置上的原文', cls: 'ghost', fn: () => rescueContinue(true) }] : [])] });
      }
      was = blockWhy; readBlocked = false; blockWhy = ''; holdFresh = false; discardRaw = !kept;
    }
    if (NMStorage.blocked && !await NMStorage.release()) { toast('裝置備援仍無法寫入，沒有變更任何資料', 3200); return rescueMenu(); }
    if (save()) { await NMStorage.flush(); toast('已恢復存檔，之後會正常儲存', 3200); renderHome(); }
    else {   // 還是寫不進去：回到暫停狀態，不讓之後的自動存檔在玩家不知情時覆寫
      discardRaw = false;
      if (was) { readBlocked = true; blockWhy = was; }
      toast('仍然無法寫入，請先匯出進度', 3200); rescueMenu();
    }
  }
  function privacyMenu() {
    const enabled = !!NMMetrics.read();
    modal({title:'本機統計與隱私', body:'<p>自願記錄每局時間、進度、料理失誤、升級、回訪及交易完成次數。資料只留在這台裝置，關閉即刪除。原生商店及廣告另依服務設定運作。</p><pre id="local-report"></pre>',
      buttons:[{text:enabled ? '關閉並刪除統計' : '同意開啟統計',fn:() => {
        if (!NMMetrics.enable(!enabled)) return toast('儲存失敗');
        privacyMenu();
      }}, ...(Monet.isNative ? [{text:'廣告隱私選項',fn:async () => { try { await Monet.privacy(); } catch { toast('目前無可用選項'); } }}] : []),{text:'返回',fn:settings}]});
    $('#local-report').textContent=NMMetrics.report();
  }
  function settings() {
    modal({ title: '設定', body: '', buttons: [
      ...(saveState().blocked ? [{ text: '存檔救援（目前暫停寫入）', cls: 'gold', fn: rescueMenu }] : []),
      { text: '本機統計與隱私', cls:'ghost', fn: privacyMenu },
      { text: S.sound ? '音效：開' : '音效：關', cls: 'ghost', fn: () => { S.sound = !S.sound; Sfx.setOn(S.sound); save(); settings(); } },
      { text: '玩法說明', cls: 'ghost', fn: showHelp },
      { text: '重新顯示新手提示', cls: 'ghost', fn: () => { S.hints = {}; save(); toast('下一場會再顯示提示'); } },
      { text: '存檔備份（匯出／匯入）', cls: 'ghost', fn: saveBackupMenu },
      { text: '清除存檔', cls: 'ghost', fn: () => modal({ title: '確定清除？', body: '<p>進度、金錢、升級都會消失。</p>', buttons: [{ text: '取消', cls: 'ghost' }, { text: '清除', fn: () => { if (NMStorage.blocked) return saveFailed(); try { localStorage.removeItem(KEY); localStorage.removeItem(KEY_BAK); localStorage.removeItem(KEY_BAD); localStorage.removeItem(KEY_PRE); ['_bak', '_prev', '_bak_prev'].forEach((x) => localStorage.removeItem(KEY_BAD + x)); } catch (e) { return saveFailed(e); } load(); renderHome(); NMStorage.sync(); } }] }) },
      { text: '關閉', cls: 'gold' },
    ] });
  }

  // ---------- 事件 ----------
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act],[data-mkt],[data-mktad],[data-buy],[data-buyad],[data-iap],[data-settheme],[data-tab],[data-locgo],[data-locbuy],[data-claim],[data-recipe],[data-lesson],[data-practice],[data-adr]');
    if (!b || b.disabled) return;
    Sfx.unlock(); Sfx.click();
    const ds = b.dataset;
    if (ds.act) return act(ds.act);
    if (ds.tab) return renderShop(ds.tab);
    if (ds.mkt || ds.mktad) {
      const id = ds.mkt || ds.mktad, m = D.MARKETING.find((x) => x.id === id);
      if (!m) return;
      const go = (price) => { if (S.coins < price || S.boost) return; S.coins -= price; S.boost = { id, mul: m.mul, tip: m.tip || 0 }; save(); Sfx.coin && Sfx.coin(); toast(`${m.name}：明天生效！`); renderShop(); };
      if (ds.mkt) go(m.cost);
      return;
    }
    if (ds.buy) { buyUpgrade(ds.buy, false); renderShop(); return; }
    if (ds.buyad) {
      const lv = S.up[ds.buyad];
      return rewarded('upgrade_discount', () => S.up[ds.buyad] === lv && upgradeInfo(ds.buyad)?.canDiscount, () => {
        buyUpgrade(ds.buyad, true); renderShop();
      });
    }
    if (ds.adr) return rewarded('reward_' + ds.adr, () => rewardAvailable(ds.adr), () => {
      giveAdReward(ds.adr);
      if (ds.adr !== 'preview') renderShop();
    }, () => { const done = substituteReward(); if (done && $('#scr-shop.active')) renderShop(); return done; });
    // v6：食譜不再用金幣買
    if (ds.lesson) return startLesson(ds.lesson, () => renderShop('recipes'));
    if (ds.practice) return startPractice(ds.practice);
    if (ds.iap) {
      const id = ds.iap, product = D.PRODUCTS[id];
      if (!product || (product.once && ENT.owns(S, id))) return;
      if (iapBusy || rewardBusy) return;   // 購買處理中：同一筆購買不會因重複點擊／重複回呼而發兩次；也不與獎勵廣告流程重疊
      iapBusy = true;
      try {
        if (!Monet.enabled(id)) return toast('目前無法交易，請先確認商店狀態');
        // 付款前先把購買意圖寫進存檔。付款後若程式中斷或寫入失敗，下次向商店同步時據此補發一次性贈品。
        if (product.once) ENT.intent(S, id, Date.now());
        if (!save() && Monet.isNative) { ENT.cancel(S, id); return toast('目前無法交易，請先確認存檔空間'); }
        NMMetrics.count('purchaseStart');
        let ok;
        try { ok = await Monet.purchase(id); }
        catch (e) {
          // 付款前就失敗或取消：撤回購買意圖。付款後才失敗（驗證未過、核銷未完成）：保留意圖與交易日誌，之後自動補發。
          if (!e?.paid) { ENT.cancel(S, id); save(); NMMetrics.count('purchaseFail'); return toast('購買未完成，沒有扣款紀錄可處理'); }
          NMMetrics.count('purchasePending');
          return toast('付款已送出，但尚未通過驗證。確認後會自動補發，請不要重複購買。', 6000);
        }
        if (!ok) { ENT.cancel(S, id); save(); NMMetrics.count('purchaseCancel'); return; }
        if (product.once) {
          // 商店交易識別碼留在存檔供客服對帳（不隨文字匯出）。是否擁有以權益帳本為準，不靠這份清單。
          if (typeof ok.transaction === 'string' && ok.transaction && !(S.transactions ||= []).includes(ok.transaction)) S.transactions.push(ok.transaction);
          grant(id, false, false, ok.src, ok.at);
        }
        else if (ok.transaction) {
          if ((S.transactions || []).includes(ok.transaction)) { ok.ack && ok.ack(); return toast('這筆交易已處理'); }
          creditConsumable(id, ok.transaction, ok.ack);
        } else grant(id);
        NMMetrics.count('purchaseDone');
        const saved = saveInfo.primary === 'ok', native = await NMStorage.flush(true);
        if (!saved) toast('付款成功，但這台裝置目前無法存檔。請到「設定→存檔備份」匯出進度；重新開啟遊戲後會向商店確認並自動恢復。', 7000);
        else if (!native.ok) { Sfx.win(); toast('購買成功！裝置備援尚未寫入，會自動重試。', 4200); }
        else { Sfx.win(); toast('購買成功！謝謝支持'); }
        renderShop();
      } finally { iapBusy = false; }
      return;
    }
    if (ds.settheme && hasTheme(ds.settheme)) { S.theme = ds.settheme; save(); applyTheme(); return renderShop(); }
    if (ds.locgo !== undefined) { if (!S.locs.includes(+ds.locgo)) return; S.loc = +ds.locgo; save(); return renderLoc(); }
    if (ds.locbuy !== undefined) { const l = D.LOCS[+ds.locbuy]; if (!l || S.locs.includes(+ds.locbuy)) return; if (criticOk() < (D.CRITIC_GATE[+ds.locbuy] || 0)) { toast(`需要美食評論家羅老師的好評 ${D.CRITIC_GATE[+ds.locbuy]} 次（目前 ${criticOk()} 次）`, 2400); return; } if (S.coins >= l.cost && l.rank <= rankIdx()) { S.coins -= l.cost; S.locs.push(+ds.locbuy); S.loc = +ds.locbuy; save(); checkAch(); Sfx.win(); toast(`開張：${l.name}`); renderLoc(); } return; }
    if (ds.claim !== undefined && S.daily.date !== todayKey()) return renderMissions();
    if (ds.claim !== undefined) { const i = +ds.claim, m = S.daily.missions[i]; if (m && (S.daily.prog[m.key] || 0) >= m.target && !S.daily.claimed[i]) { S.daily.claimed[i] = true; S.coins += m.coins; S.xp += m.xp; save(); Sfx.coin(); toast(`+$${fmt(m.coins)} · +${m.xp} XP`); checkAch(); renderMissions(); } }
  });
  let iapBusy = false;
  async function act(a) {
    switch (a) {
      case 'book': return openBook();
      case 'plan': return planMenu();
      case 'share': return shareCard();
      case 'play': case 'next': return startDay();
      case 'home': NMPlay.stop(); closeModal(); return renderHome();
      case 'shop': return renderShop();
      case 'checkin': if (claimCheckin()) renderShop(); return;
      case 'recipes': return renderShop('recipes');
      case 'practice': return practiceMenu(false);
      case 'loc': return renderLoc();
      case 'missions': return renderMissions();
      case 'help': return showHelp();
      case 'settings': return settings();
      case 'restore': {
        if (iapBusy) return;
        iapBusy = true;
        try {
          NMMetrics.count('restoreStart');
          const res = await Monet.restore(), snap = Array.isArray(res) ? { state: 'web', active: res } : res;
          let n = 0;
          if (snap.state === 'verified') { const r = applyEntitlements(snap); n = r.granted.length + r.completed.length; if (!n && !r.revoked.length) n = snap.active.length; }
          else for (const id of snap.active || []) { grant(id, true, true); n++; }
          const saved = save() || saveInfo.primary === 'ok', native = await NMStorage.flush(true);
          toast(!n ? '沒有可恢復的項目' : !saved ? '已恢復購買，但這台裝置目前無法存檔，請先匯出進度' : !native.ok ? '已恢復購買。裝置備援尚未寫入，會自動重試' : '已恢復購買', 3200);
        } catch { toast('未能驗證購買紀錄，請稍後重試'); } finally { iapBusy = false; }
        return renderShop();
      }
      case 'double': {   // v6 打烊紅包：顯示的金額＝入帳金額；同一天看越多次越少，之後改送非金錢好禮
        const x = lastRes; if (!x || x.doubled) return;
        const eligible = () => x === lastRes && !x.doubled && (x.envAmt > 0 || rewardAvailable(x.envReward));
        return rewarded(x.envAmt ? 'end_envelope' : 'end_reward', eligible, () => {
          x.doubled = true;
          if (x.envAmt) {
            S.daily.ads.env++; S.coins += x.envAmt;
            const saved = save(); Sfx.coin();
            toast(saved ? `紅包 +$${fmt(x.envAmt)}` : `紅包 +$${fmt(x.envAmt)} 已入帳，但目前無法存檔，請先匯出進度`, saved ? 1800 : 5200);
          } else giveAdReward(x.envReward);
          renderResult(x);
        }, () => { if (x !== lastRes || x.doubled || x.envAmt) return false; const done = substituteReward(); if (done) { x.doubled = true; renderResult(x); } return done; });
      }
    }
  }
  document.addEventListener('visibilitychange', () => { const sc = window.NMPlay && NMPlay.scene && NMPlay.scene(); if (document.hidden && document.body.classList.contains('playing') && sc && sc.st && !sc.st.over && !sc.paused && sc.mode === 'day') pauseMenu(); });
  // 橫拿手機：畫面會蓋上「請把手機轉成直向」（style.css 的 #rotate-hint，條件要一致）。營業中就先暫停，轉回直向後停在暫停選單，由玩家按繼續。
  const landscapeMq = window.matchMedia ? window.matchMedia('(orientation: landscape) and (max-height: 500px) and (pointer: coarse)') : null;
  const onLandscape = () => { const sc = window.NMPlay && NMPlay.scene && NMPlay.scene(); if (landscapeMq.matches && document.body.classList.contains('playing') && sc && sc.st && !sc.st.over && !sc.paused && sc.mode === 'day') pauseMenu(); };
  if (landscapeMq) { if (landscapeMq.addEventListener) landscapeMq.addEventListener('change', onLandscape); else if (landscapeMq.addListener) landscapeMq.addListener(onLandscape); }

  // ---------- 啟動 ----------
  function bootPlay() {
    if (!window.NMPlay || NMPlay.game) return;
    NMPlay.onProgress = (p) => { const b = $('#loadbar i'); if (b) b.style.width = Math.round(p * 100) + '%'; };
    NMPlay.onReady = () => { const bar = $('#loadbar'); if (bar) bar.classList.add('done'); const bs = $('#btn-start'); if (bs) { bs.disabled = false; bs.classList.remove('loading'); } if (pendingStart) { const req = pendingStart; pendingStart = null; startDay(req.skipLessons, req.banquetId); } };
    NMPlay.boot('stage');
  }
  window.addEventListener('nm-storage-error',saveFailed);
  NMStorage.restore(parseSave, fromFuture, stash);
  load(); applyTheme();
  const storeSync = Monet.init({ onEntitlements: applyEntitlements, onConsumable: (c) => creditConsumable(c.id, c.transaction, c.ack) });
  window.addEventListener('nm-store-catalog', () => { if ($('#scr-shop.active')) renderShop(); });
  NMMetrics.count('launch');
  if (S.inProgress === S.day) toast('上次營業中斷，保留開店前進度，請重新開店。',4500);
  renderHome();
  if (window.NMPlay) bootPlay();
  window.NMGame = { showPlay: () => show('play'), get S() { return S; }, load, grant, applyEntitlements, saveState, storeSync, exportSave, decodeSave, importSave, saveBackupMenu, rescueMenu, settings, lastResult: () => lastRes, save, startDay, renderHome, startLesson, startPractice, renderShop, dishState, menuDishes, dayConfig, bootPlay };
})();
