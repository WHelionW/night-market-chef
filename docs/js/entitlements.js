/* 付費權益帳本。純資料邏輯，不碰畫面與儲存，可在 Node 直接測試（tests/entitlements.js）。
 * S.iap 是遊戲讀取的「目前生效結果」。S.ent 記錄每一項的來源與狀態：
 *   paid    真實或模擬購買的永久商品：{src:'store'|'mock'|'legacy', state:'active'|'revoked', at}
 *   bonus   一次性贈品（新手禮包金幣等）已發放的紀錄，撤銷後重買、恢復購買都不再發
 *   earned  遊戲內取得的外觀（碎片兌換），或舊存檔中來源不明的外觀。永不因退款撤銷
 *   pending 付款前先寫入的購買意圖，付款後程式中斷時靠它補發贈品
 *   checked 最近一次取得商店已驗證權益的時間
 * 只有來源為 store 的紀錄會被已驗證的商店結果撤銷。舊資料與離線狀態一律沿用。 */
(function (D) {
  'use strict';
  const PAID = ['starter', 'deluxe', 'pack_fry', 'pack_harbor'];
  const SRC = ['store', 'mock', 'legacy'], STATE = ['active', 'revoked'], EARN = ['shards', 'legacy'];
  const GRACE = 120000;       // 商店回應必須比本機紀錄新至少兩分鐘才可撤銷，避免購買後讀到舊快取
  const PENDING_TTL = 7 * 86400000;
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const time = x => Number.isSafeInteger(x) && x >= 0;
  const once = id => typeof id === 'string' && Object.hasOwn(D.PRODUCTS, id) && D.PRODUCTS[id].once === true;
  const themeOf = id => (typeof id === 'string' && id.startsWith('decor_') ? id.slice(6) : '');
  const theme = t => typeof t === 'string' && D.THEMES.some(x => x.id === t && !x.free);
  const make = () => ({ v: 1, paid: {}, bonus: {}, earned: {}, pending: null, checked: 0 });
  // gave＝這個禮包實際新給的食譜，撤銷時只收回這些
  const record = r => obj(r) && SRC.includes(r.src) && STATE.includes(r.state) && time(r.at) &&
    (r.gave === undefined || (Array.isArray(r.gave) && r.gave.length <= 200 && r.gave.every(k => typeof k === 'string' && Object.hasOwn(D.DISH, k))));
  function valid(x) {
    return obj(x) && x.v === 1 && obj(x.paid) && obj(x.bonus) && obj(x.earned) && time(x.checked) &&
      Object.entries(x.paid).every(([id, r]) => once(id) && record(r)) &&
      Object.entries(x.bonus).every(([id, v]) => once(id) && v === 1) &&
      Object.entries(x.earned).every(([t, v]) => theme(t) && EARN.includes(v)) &&
      (x.pending === null || (obj(x.pending) && once(x.pending.id) && time(x.pending.at)));
  }
  // policy.mock＝是否承認來源為 mock 的紀錄。原生 App 設為 false：mock 紀錄保留在帳本（不刪），但不生效。
  const policy = { mock: true };
  const active = (e, id) => e.paid[id]?.state === 'active' && (policy.mock || e.paid[id].src !== 'mock');
  // 依帳本重算 S.iap。帳本缺漏但 S.iap 已有的項目視為舊資料保留，不當成非法取得。
  function settle(s, now = 0) {
    if (!obj(s.iap)) s.iap = {};
    if (!valid(s.ent)) s.ent = make();
    const e = s.ent, had = Array.isArray(s.iap.decor) ? s.iap.decor.filter(theme) : [];
    for (const id of PAID) {
      if (!e.paid[id] && s.iap[id]) e.paid[id] = { src: 'legacy', state: 'active', at: now };
      s.iap[id] = active(e, id);
      if (s.iap[id]) e.bonus[id] = 1;
    }
    for (const t of had) if (!e.earned[t] && !e.paid['decor_' + t]) e.earned[t] = 'legacy';
    s.iap.decor = D.THEMES.filter(t => !t.free && (e.earned[t.id] || active(e, 'decor_' + t.id))).map(t => t.id);
    return s;
  }
  const owns = (s, id) => (themeOf(id) ? s.iap.decor.includes(themeOf(id)) : s.iap[id] === true);
  // 記下購買或恢復。回傳 {fresh, bonus}：fresh＝這次才生效；bonus＝這次要發一次性贈品。
  function grant(s, id, src, restore, now = 0) {
    if (!once(id) || !SRC.includes(src) || (src === 'mock' && !policy.mock)) return { fresh: false, bonus: false };
    const e = settle(s, now).ent, fresh = !owns(s, id), prev = e.paid[id];
    if (!prev || prev.state !== 'active' || (src === 'store' && prev.src !== 'store')) e.paid[id] = { src, state: 'active', at: now };
    const bonus = !restore && !e.bonus[id];
    if (!restore) e.bonus[id] = 1;
    if (e.pending?.id === id) e.pending = null;
    settle(s, now);
    return { fresh, bonus };
  }
  function earn(s, t, how = 'shards', now = 0) {
    if (!theme(t) || !EARN.includes(how)) return false;
    const e = settle(s, now).ent;
    if (e.earned[t]) return false;
    e.earned[t] = how;
    settle(s, now);
    return true;
  }
  function intent(s, id, now = 0) {
    if (!once(id)) return false;
    settle(s, now).ent.pending = { id, at: now };
    return true;
  }
  function cancel(s, id) {
    if (valid(s.ent) && s.ent.pending?.id === id) s.ent.pending = null;
  }
  // 套用商店回報。snap＝{state:'verified'|'unverified'|'offline'|'unconfigured', at, active:[商品 id]}
  // 只有 verified 會變更帳本。回傳 {state, granted, completed, revoked}。
  function reconcile(s, snap, now = 0) {
    const out = { state: snap?.state || 'offline', granted: [], completed: [], revoked: [] };
    const e = settle(s, now).ent;
    if (out.state !== 'verified' || !Array.isArray(snap.active)) return out;
    // 紀錄時間優先採用商店回應時間，撤銷時兩邊才是同一個時鐘。
    const live = snap.active.filter(once), at = time(snap.at) ? snap.at : 0;
    for (const id of live) {
      const pend = e.pending?.id === id && !e.bonus[id];
      const r = grant(s, id, 'store', !pend, at || now);
      if (r.bonus) out.completed.push(id);
      else if (r.fresh) out.granted.push(id);
    }
    for (const [id, r] of Object.entries(e.paid)) {
      if (r.src !== 'store' || r.state !== 'active' || live.includes(id) || !(at >= r.at + GRACE)) continue;
      r.state = 'revoked'; r.at = at;
      out.revoked.push(id);
    }
    if (e.pending && !live.includes(e.pending.id) && at >= e.pending.at + PENDING_TTL) e.pending = null;
    e.checked = now;
    settle(s, now);
    return out;
  }
  const revoked = s => (valid(s.ent) ? Object.keys(s.ent.paid).filter(id => s.ent.paid[id].state === 'revoked') : []);
  D.ent = { PAID, GRACE, policy, make, valid, settle, owns, grant, earn, intent, cancel, reconcile, revoked, themeOf };
})(window.NM);
