// 權益帳本（www/js/entitlements.js）純邏輯測試：來源區分、一次性贈品、退款撤銷、離線沿用、付款後中斷補發。
const assert = require('node:assert/strict');
global.window = {};
require('../www/js/data');
require('../www/js/operations');
require('../www/js/entitlements');
require('../www/js/save-core');
const D = window.NM, E = D.ent, SV = D.saves;
const T0 = 1_800_000_000_000, MIN = 60000;
const fresh = () => SV.open(null, T0).save;
const snap = (active, at = T0 + 10 * MIN) => ({ state: 'verified', at, active });
let n = 0;
const ok = (c, m) => { n++; assert(c, m); };

// 1. 首次購買：生效、發一次贈品；重複呼叫與恢復購買都不再發
{
  const s = fresh();
  ok(E.valid(s.ent) && !E.owns(s, 'starter'), '新存檔沒有權益');
  let r = E.grant(s, 'starter', 'store', false, T0);
  ok(r.fresh && r.bonus && s.iap.starter === true && s.ent.paid.starter.src === 'store', '首次購買');
  r = E.grant(s, 'starter', 'store', false, T0 + 1);
  ok(!r.fresh && !r.bonus, '重複回呼不重發');
  r = E.grant(s, 'starter', 'store', true, T0 + 2);
  ok(!r.fresh && !r.bonus, '恢復購買不重發');
  ok(E.valid(s.ent) && SV.valid(s), '帳本與存檔仍有效');
}
// 2. 新裝置恢復：只補擁有權，不發贈品，之後也不會因再次同步而發
{
  const s = fresh();
  let r = E.reconcile(s, snap(['starter', 'decor_neon']), T0);
  ok(r.state === 'verified' && r.granted.join() === 'starter,decor_neon' && !r.completed.length, '恢復兩項');
  ok(s.iap.starter && s.iap.decor.includes('neon') && s.ent.bonus.starter === 1, '擁有權生效且贈品視為已處理');
  r = E.reconcile(s, snap(['starter', 'decor_neon'], T0 + 20 * MIN), T0 + 1);
  ok(!r.granted.length && !r.completed.length && !r.revoked.length, '再次同步沒有變化');
}
// 3. 付款後中斷：付款前的購買意圖還在，商店確認後補發一次贈品，只發一次
{
  const s = fresh();
  ok(E.intent(s, 'starter', T0) && s.ent.pending.id === 'starter', '寫入購買意圖');
  let r = E.reconcile(s, snap(['starter']), T0 + MIN);
  ok(r.completed.join() === 'starter' && !r.granted.length && s.ent.pending === null, '補發並清除意圖');
  r = E.reconcile(s, snap(['starter'], T0 + 30 * MIN), T0 + 2 * MIN);
  ok(!r.completed.length && !r.granted.length, '不重複補發');
  const t = fresh();
  E.intent(t, 'deluxe', T0); E.cancel(t, 'deluxe');
  ok(t.ent.pending === null, '取消後撤回意圖');
  E.intent(t, 'deluxe', T0);
  E.reconcile(t, snap([], T0 + 3 * 86400000), T0 + 3 * 86400000);
  ok(t.ent.pending?.id === 'deluxe', '商店尚未入帳時保留意圖');
  E.reconcile(t, snap([], T0 + 8 * 86400000), T0 + 8 * 86400000);
  ok(t.ent.pending === null && !t.iap.deluxe, '七天後仍無紀錄才清除意圖，且沒有憑空給權益');
}
// 4. 離線、未驗證、未設定：一律不變更
{
  const s = fresh();
  E.grant(s, 'deluxe', 'store', false, T0);
  const before = JSON.stringify(s);
  for (const state of ['offline', 'unverified', 'unconfigured', 'web', undefined]) {
    const r = E.reconcile(s, { state, active: [] , at: T0 + 99 * MIN }, T0);
    ok(!r.revoked.length && s.iap.deluxe === true, '不可因 ' + state + ' 撤銷');
  }
  E.reconcile(s, { state: 'verified' }, T0);
  E.reconcile(s, null, T0);
  ok(JSON.stringify(s) === before, '缺少內容的回應不變更帳本');
}
// 5. 退款撤銷：只撤銷來源為商店的紀錄；回應必須比紀錄新；可再次生效且不重發贈品
{
  const s = fresh();
  E.grant(s, 'deluxe', 'store', false, T0);
  let r = E.reconcile(s, snap([], T0 + MIN), T0 + MIN);
  ok(!r.revoked.length && s.iap.deluxe, '回應時間未超過緩衝，不撤銷');
  r = E.reconcile(s, { state: 'verified', active: [] }, T0 + 5 * MIN);
  ok(!r.revoked.length && s.iap.deluxe, '回應沒有時間，不撤銷');
  r = E.reconcile(s, snap([], T0 + 3 * MIN), T0 + 3 * MIN);
  ok(r.revoked.join() === 'deluxe' && s.iap.deluxe === false && s.ent.paid.deluxe.state === 'revoked', '已驗證且不再有效：撤銷');
  ok(E.revoked(s).join() === 'deluxe' && !E.owns(s, 'deluxe'), '列為已撤銷');
  r = E.reconcile(s, snap(['deluxe'], T0 + 9 * MIN), T0 + 9 * MIN);
  ok(r.granted.join() === 'deluxe' && !r.completed.length && s.iap.deluxe, '商店恢復後重新生效，不重發贈品');
  const again = E.grant(s, 'deluxe', 'store', false, T0 + 10 * MIN);
  ok(!again.bonus, '撤銷後重買也不重發一次性贈品');
}
// 6. 舊資料與來源不明的項目：保留，不被商店結果撤銷
{
  const s = SV.open({ v: 3, coins: 10, day: 5, up: {}, iap: { starter: true, deluxe: true, pack_fry: false, pack_harbor: false, decor: ['neon'] } }, T0).save;
  ok(s.sv === SV.SV && s.ent.paid.starter.src === 'legacy' && s.ent.paid.deluxe.src === 'legacy' && s.ent.earned.neon === 'legacy', '舊存檔轉成 legacy');
  ok(s.ent.bonus.starter === 1, '舊存檔已領過的贈品不重發');
  const r = E.reconcile(s, snap([], T0 + 99 * MIN), T0 + 99 * MIN);
  ok(!r.revoked.length && s.iap.starter && s.iap.deluxe && s.iap.decor.join() === 'neon', '商店沒有紀錄也不撤銷舊資料');
  const g = E.grant(s, 'starter', 'store', false, T0 + 100 * MIN);
  ok(!g.fresh && !g.bonus && s.ent.paid.starter.src === 'store', '商店確認後升級為商店來源，不重發');
}
// 7. 外觀：碎片兌換與付費分開。退款只收回付費來源，遊戲內取得的保留
{
  const s = fresh();
  ok(E.earn(s, 'neon', 'shards', T0) && !E.earn(s, 'neon', 'shards', T0), '碎片兌換一次');
  E.grant(s, 'decor_neon', 'store', false, T0);
  E.grant(s, 'decor_retro', 'store', false, T0);
  ok(s.iap.decor.join() === 'neon,retro', '兩款外觀');
  const r = E.reconcile(s, snap([], T0 + 5 * MIN), T0 + 5 * MIN);
  ok(r.revoked.sort().join() === 'decor_neon,decor_retro', '兩筆付費外觀被撤銷');
  ok(s.iap.decor.join() === 'neon', '碎片換到的霓虹保留，只有付費的古早紅白被收回');
  ok(!E.earn(s, 'lantern') && !E.earn(s, 'nope') && !E.earn(s, 'retro', 'gift'), '拒絕免費主題、未知主題與未知來源');
}
// 8. 模擬購買（網頁測試版）不受商店結果影響
{
  const s = fresh();
  E.grant(s, 'pack_harbor', 'mock', false, T0);
  const r = E.reconcile(s, snap([], T0 + 99 * MIN), T0 + 99 * MIN);
  ok(!r.revoked.length && s.iap.pack_harbor, 'mock 來源不撤銷');
}
// 9. 無效輸入與竄改
{
  const s = fresh();
  ok(!E.grant(s, 'coins_s', 'store', false, T0).fresh && !E.intent(s, 'coins_s', T0), '消耗品不進帳本');
  ok(!E.grant(s, '__proto__', 'store').fresh && !E.grant(s, 'starter', 'hacker').fresh && !E.grant(s, 'nope', 'store').fresh, '未知商品或來源');
  const r = E.reconcile(s, snap(['coins_l', 'nope', '__proto__', 7, null]), T0);
  ok(!r.granted.length && JSON.stringify(s.iap) === JSON.stringify(fresh().iap), '商店回應中的未知項目被忽略');
  for (const bad of [null, [], { v: 2 }, { ...E.make(), paid: { starter: { src: 'x', state: 'active', at: 1 } } }, { ...E.make(), paid: { coins_s: { src: 'store', state: 'active', at: 1 } } },
    { ...E.make(), bonus: { starter: 2 } }, { ...E.make(), earned: { lantern: 'shards' } }, { ...E.make(), pending: { id: 'x', at: 1 } }, { ...E.make(), checked: -1 },
    { ...E.make(), paid: { pack_fry: { src: 'store', state: 'active', at: 1, gave: ['nope'] } } }]) ok(!E.valid(bad), '應拒絕 ' + JSON.stringify(bad));
  s.ent = { v: 1, paid: 'x' };
  s.iap.deluxe = true;
  E.settle(s, T0);
  ok(E.valid(s.ent) && s.ent.paid.deluxe.src === 'legacy' && s.iap.deluxe === true, '帳本損毀時重建，既有旗標保留為舊資料');
  s.iap = { starter: 'yes', decor: 'neon' };
  E.settle(s, T0);
  ok(Array.isArray(s.iap.decor) && s.iap.decor.length === 0 && typeof s.iap.starter === 'boolean', '旗標型別被正規化');
}
// 10. 重算具冪等性
{
  const s = fresh();
  E.grant(s, 'pack_fry', 'store', false, T0); E.earn(s, 'retro', 'shards', T0);
  const a = JSON.stringify(E.settle(s, T0 + 1));
  ok(a === JSON.stringify(E.settle(s, T0 + 2)) && a === JSON.stringify(E.settle(JSON.parse(a), T0 + 3)), 'settle 可重複執行');
}
console.log(`entitlement ledger OK（${n} 項）`);
