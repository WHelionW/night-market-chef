// 金幣包核銷帳本（tools/redeem/ledger.js）參考實作測試。只用記憶體替身，不連線、不扣款、不代表已有正式核銷服務。
const assert = require('node:assert/strict');
const { createLedger, memoryStore } = require('../tools/redeem/ledger');
const products = { 'tw.nightmarket.chef.coins_s': 2500, 'tw.nightmarket.chef.coins_m': 8500 };
const S = 'tw.nightmarket.chef.coins_s', M = 'tw.nightmarket.chef.coins_m';
let n = 0;
const ok = (c, m) => { n++; assert(c, m); };
(async () => {
  // 供應商查驗替身：只有登記過的交易才算已付款
  const paid = new Map();
  let calls = 0, down = false;
  const verify = async ({ appUserID, sku, transaction }) => {
    calls++;
    if (down) throw Error('provider down');
    const p = paid.get(transaction);
    return p ? { ok: true, sku: p.sku, appUserID: p.user, refunded: !!p.refunded } : { ok: false };
  };
  const store = memoryStore(), L = createLedger({ store, verify, products });
  const req = (transaction, over = {}) => ({ appUserID: 'user-1', installId: 'install-a', sku: S, transaction, ...over });
  const bal = async u => { const a = await L.account(u); return [a.purchased, a.claimed, a.clawback].join('/'); };

  // 1. 未付款或查不到的交易一律拒絕，不入帳
  ok((await L.redeem(req('tx-unknown'))).status === 'rejected' && await bal('user-1') === '0/0/0', '未付款交易被拒');
  // 2. 正常核銷，重複呼叫（重複回呼、中斷後重試）結果相同，餘額只加一次
  paid.set('tx-1', { sku: S, user: 'user-1' });
  const first = await L.redeem(req('tx-1'));
  ok(first.status === 'granted' && first.coins === 2500 && first.sku === S && first.transaction === 'tx-1', '首次核銷');
  for (let i = 0; i < 3; i++) ok((await L.redeem(req('tx-1'))).status === 'granted', '同裝置重試仍回 granted');
  ok(await bal('user-1') === '2500/2500/0', '餘額只增加一次，實際 ' + await bal('user-1'));
  // 3. 同時送出 20 個相同請求：只入帳一次
  paid.set('tx-2', { sku: M, user: 'user-1' });
  const burst = await Promise.all(Array.from({ length: 20 }, () => L.redeem(req('tx-2', { sku: M }))));
  ok(burst.every(r => r.status === 'granted' && r.coins === 8500) && await bal('user-1') === '11000/11000/0', '並行請求只入帳一次，實際 ' + await bal('user-1'));
  // 4. 商品、玩家與交易必須一致
  ok((await L.redeem(req('tx-1', { sku: M }))).status === 'rejected', '同一筆交易換成較貴的商品：拒絕');
  ok((await L.redeem(req('tx-1', { appUserID: 'user-2' }))).status === 'rejected', '別人的交易：拒絕');
  paid.set('tx-3', { sku: S, user: 'user-2' });
  ok((await L.redeem(req('tx-3'))).status === 'rejected' && await bal('user-2') === '0/0/0', '供應商回報的買家不同：拒絕且不入帳');
  ok((await L.redeem(req('tx-x', { sku: 'tw.nightmarket.chef.starter' }))).status === 'rejected', '非金幣包商品：拒絕');
  // 5. 另一台裝置不可重領
  const other = await L.redeem(req('tx-1', { installId: 'install-b' }));
  ok(other.status === 'claimed_elsewhere' && other.coins === 0 && await bal('user-1') === '11000/11000/0', '跨裝置重領被擋');
  // 6. 付款通知先到（付款後 App 關閉）：先入帳為待領，App 重開後可補領一次
  ok((await L.ingest({ type: 'purchase', appUserID: 'user-3', sku: S, transaction: 'tx-4' })).status === 'recorded', '付款通知入帳');
  ok((await L.ingest({ type: 'purchase', appUserID: 'user-3', sku: S, transaction: 'tx-4' })).status === 'duplicate', '重複通知不重複入帳');
  ok(JSON.stringify(await L.pending({ appUserID: 'user-3' })) === JSON.stringify([{ sku: S, transaction: 'tx-4' }]), '列出待領交易');
  const before = calls;
  ok((await L.redeem(req('tx-4', { appUserID: 'user-3' }))).status === 'granted' && calls === before, '已由通知入帳的交易不必再查驗');
  ok((await L.pending({ appUserID: 'user-3' })).length === 0 && await bal('user-3') === '2500/2500/0', '補領後不再待領');
  // 7. 退款：未領的直接作廢；已領的記入欠額，不可再領
  await L.ingest({ type: 'purchase', appUserID: 'user-4', sku: S, transaction: 'tx-5' });
  ok((await L.ingest({ type: 'refund', appUserID: 'user-4', sku: S, transaction: 'tx-5' })).status === 'recorded', '退款入帳');
  ok((await L.redeem(req('tx-5', { appUserID: 'user-4' }))).status === 'refunded' && await bal('user-4') === '0/0/0', '退款後不可核銷');
  ok((await L.ingest({ type: 'refund', appUserID: 'user-1', sku: S, transaction: 'tx-1' })).status === 'recorded', '已領交易退款');
  ok(await bal('user-1') === '8500/8500/2500', '已領金幣記入欠額，實際 ' + await bal('user-1'));
  ok((await L.ingest({ type: 'refund', appUserID: 'user-1', sku: S, transaction: 'tx-1' })).status === 'duplicate' && await bal('user-1') === '8500/8500/2500', '重複退款通知不重複扣');
  ok((await L.redeem(req('tx-1'))).status === 'refunded', '退款後重試得到 refunded');
  ok((await L.ingest({ type: 'refund', appUserID: 'user-5', sku: S, transaction: 'tx-6' })).status === 'recorded', '退款通知先於購買到達');
  paid.set('tx-6', { sku: S, user: 'user-5' });
  ok((await L.redeem(req('tx-6', { appUserID: 'user-5' }))).status === 'refunded' && await bal('user-5') === '0/0/0', '先退款後核銷：不入帳');
  paid.set('tx-7', { sku: S, user: 'user-6', refunded: true });
  ok((await L.redeem(req('tx-7', { appUserID: 'user-6' }))).status === 'refunded' && await bal('user-6') === '0/0/0', '供應商回報已退款：不入帳');
  // 8. 供應商暫時無法查驗：拒絕並標示可重試，不入帳；恢復後同一請求成功
  paid.set('tx-8', { sku: S, user: 'user-7' });
  down = true;
  const unavailable = await L.redeem(req('tx-8', { appUserID: 'user-7' }));
  ok(unavailable.status === 'rejected' && unavailable.retry === true && await bal('user-7') === '0/0/0', '查驗中斷不入帳');
  down = false;
  ok((await L.redeem(req('tx-8', { appUserID: 'user-7' }))).status === 'granted' && await bal('user-7') === '2500/2500/0', '恢復後重試成功');
  // 9. 異常輸入
  for (const bad of [null, {}, req(''), req('x'.repeat(201)), req('a\nb'), req('tx', { installId: 7 }), req('tx', { appUserID: '' }), req('tx', { sku: '__proto__' }), req('__proto__')])
    ok((await L.redeem(bad)).status === 'rejected', '應拒絕 ' + JSON.stringify(bad));
  ok((await L.ingest({ type: 'grant', appUserID: 'u', sku: S, transaction: 't' })).status === 'rejected', '未知事件');
  ok((await L.ingest({ type: 'purchase', appUserID: 'user-9', sku: S, transaction: 'tx-1' })).status === 'rejected', '通知的買家與既有交易不符');
  ok({}.polluted === undefined && Object.keys(Object.prototype).length === 0, '沒有污染原型');
  // 10. 儲存層丟出例外時整筆回復
  const flaky = memoryStore(), realTransact = flaky.transact;
  const L2 = createLedger({ store: flaky, verify, products });
  paid.set('tx-9', { sku: S, user: 'user-8' });
  let boom = true;
  flaky.transact = fn => realTransact(tx => fn({ ...tx, putAccount: row => { if (boom) throw Error('disk full'); tx.putAccount(row); } }));
  await assert.rejects(L2.redeem(req('tx-9', { appUserID: 'user-8' })));
  n++;
  ok(flaky.dump().purchases.length === 0 && flaky.dump().log.length === 0, '失敗的交易沒有留下半筆資料');
  boom = false;
  ok((await L2.redeem(req('tx-9', { appUserID: 'user-8' }))).status === 'granted' && (await L2.account('user-8')).claimed === 2500, '重試後完整入帳');
  // 稽核紀錄只增不改
  ok(store.dump().log.filter(e => e.type === 'claim' && e.transaction === 'tx-2').length === 1, '每筆交易只有一筆核銷紀錄');
  console.log(`redeem ledger reference OK（${n} 項）`);
})().catch(e => { console.error(e); process.exitCode = 1; });
