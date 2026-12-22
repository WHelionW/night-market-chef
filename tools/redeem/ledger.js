// 金幣包（消耗品）核銷帳本：伺服器端參考實作，尚未部署。前端契約見 www/js/monetization.js 的 redeemer()，說明見同目錄 README.md。
// 純邏輯，不含網路與金鑰。儲存層與「向金流供應商查驗」都由外部注入：
//   store.transact(fn)                      在單一交易內執行 fn(tx)，fn 丟出例外時全部回復。正式環境對應資料庫交易（序列化隔離或列鎖）
//   tx.getPurchase(id) / putPurchase(row)   以交易識別碼為主鍵的購買紀錄
//   tx.getAccount(user) / putAccount(row)   以玩家身分為主鍵的累計帳
//   tx.log(event)                           只增不改的稽核紀錄
//   verify({appUserID, sku, transaction})   向供應商（例如 RevenueCat REST API）查驗，回傳 {ok, sku, appUserID, refunded}
// 狀態：granted（本次或先前已由同一裝置核銷，可重試）、claimed_elsewhere（已由另一裝置核銷）、refunded、rejected。
'use strict';
const text = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max && !/[\u0000-\u001f]/.test(v);

function createLedger({ store, verify, products }) {
  if (!store || typeof store.transact !== 'function' || typeof verify !== 'function' || !products) throw Error('ledger needs store, verify and products');
  const coinsOf = sku => (Object.hasOwn(products, sku) && Number.isSafeInteger(products[sku]) && products[sku] > 0 ? products[sku] : 0);
  const reply = (status, row, extra) => ({ status, sku: row?.sku, transaction: row?.transaction, coins: status === 'granted' ? row.coins : 0, ...extra });

  // 用戶端核銷。同一筆交易重複呼叫（重複回呼、付款後關閉 App 再重試）結果相同，餘額只增加一次。
  async function redeem(req) {
    const { appUserID, installId, sku, transaction } = req || {};
    if (!text(appUserID, 200) || !text(installId, 64) || !text(sku, 120) || !text(transaction, 200) || !coinsOf(sku)) return { status: 'rejected', reason: 'bad_request' };
    const seen = await store.transact(tx => tx.getPurchase(transaction));
    // 尚未入帳的交易先向供應商查驗。查驗在資料庫交易之外，結果只當作入帳的前提，不當作入帳本身。
    let proof = null;
    if (!seen) {
      try { proof = await verify({ appUserID, sku, transaction }); } catch { return { status: 'rejected', reason: 'verify_unavailable', retry: true }; }
      if (!proof || proof.ok !== true || proof.sku !== sku || proof.appUserID !== appUserID) return { status: 'rejected', reason: 'not_verified' };
    }
    return store.transact(tx => {
      let row = tx.getPurchase(transaction);
      if (!row) {
        if (!proof) return { status: 'rejected', reason: 'not_verified' };
        row = { transaction, sku, appUserID, coins: coinsOf(sku), status: proof.refunded ? 'refunded' : 'paid', installId: null, source: 'client' };
        tx.putPurchase(row);
        if (row.status === 'paid') credit(tx, appUserID, row.coins, 0);
        tx.log({ type: 'purchase', transaction, sku, appUserID, status: row.status });
      }
      if (row.appUserID !== appUserID || row.sku !== sku) return { status: 'rejected', reason: 'mismatch' };
      if (row.status === 'refunded') return reply('refunded', row);
      if (row.installId && row.installId !== installId) return reply('claimed_elsewhere', row);
      if (!row.installId) {
        row.installId = installId;
        tx.putPurchase(row);
        credit(tx, appUserID, 0, row.coins);
        tx.log({ type: 'claim', transaction, installId });
      }
      return reply('granted', row);
    });
  }
  // 供應商伺服器通知（webhook）。呼叫前必須先驗證通知的簽章或授權標頭，這裡只處理已驗證的事件。
  // 付款通知讓「付款後還沒回到 App 就關閉」的交易先入帳；退款通知把交易標為 refunded 並調整累計。
  async function ingest(event) {
    const { type, appUserID, sku, transaction } = event || {};
    if (!['purchase', 'refund'].includes(type) || !text(appUserID, 200) || !text(sku, 120) || !text(transaction, 200) || !coinsOf(sku)) return { status: 'rejected', reason: 'bad_event' };
    return store.transact(tx => {
      let row = tx.getPurchase(transaction);
      if (row && (row.appUserID !== appUserID || row.sku !== sku)) return { status: 'rejected', reason: 'mismatch' };
      if (type === 'purchase') {
        if (row) return { status: 'duplicate' };
        row = { transaction, sku, appUserID, coins: coinsOf(sku), status: 'paid', installId: null, source: 'webhook' };
        tx.putPurchase(row);
        credit(tx, appUserID, row.coins, 0);
        tx.log({ type: 'purchase', transaction, sku, appUserID, status: 'paid' });
        return { status: 'recorded' };
      }
      if (row?.status === 'refunded') return { status: 'duplicate' };
      if (!row) {   // 退款通知先到：留下紀錄，之後的核銷會得到 refunded
        tx.putPurchase({ transaction, sku, appUserID, coins: coinsOf(sku), status: 'refunded', installId: null, source: 'webhook' });
      } else {
        // 已核銷的金幣不從玩家存檔扣回，只記入欠額供客服與風控判斷
        credit(tx, appUserID, -row.coins, row.installId ? -row.coins : 0, row.installId ? row.coins : 0);
        row.status = 'refunded';
        tx.putPurchase(row);
      }
      tx.log({ type: 'refund', transaction, sku, appUserID });
      return { status: 'recorded' };
    });
  }
  // 已付款但還沒有任何裝置核銷的交易，供 App 啟動時補領
  const pending = ({ appUserID } = {}) => (text(appUserID, 200)
    ? store.transact(tx => tx.listPurchases(appUserID).filter(r => r.status === 'paid' && !r.installId).map(r => ({ sku: r.sku, transaction: r.transaction })))
    : Promise.resolve([]));
  const account = appUserID => store.transact(tx => ({ ...(tx.getAccount(appUserID) || { appUserID, purchased: 0, claimed: 0, clawback: 0 }) }));
  function credit(tx, appUserID, purchased, claimed, clawback = 0) {
    const a = tx.getAccount(appUserID) || { appUserID, purchased: 0, claimed: 0, clawback: 0 };
    a.purchased += purchased; a.claimed += claimed; a.clawback += clawback;
    if (![a.purchased, a.claimed, a.clawback].every(Number.isSafeInteger) || a.purchased < 0 || a.claimed < 0) throw Error('account out of range');
    tx.putAccount(a);
  }
  return { redeem, ingest, pending, account };
}

// 測試替身：記憶體儲存，以佇列模擬資料庫的序列化交易，fn 丟出例外時回復。不可用於正式環境。
function memoryStore() {
  let data = { purchases: new Map(), accounts: new Map(), log: [] }, chain = Promise.resolve();
  return {
    transact(fn) {
      const run = chain.then(() => {
        const draft = structuredClone(data);
        const out = fn({
          getPurchase: id => draft.purchases.get(id) || null,
          putPurchase: row => { draft.purchases.set(row.transaction, row); },
          listPurchases: user => [...draft.purchases.values()].filter(r => r.appUserID === user),
          getAccount: user => draft.accounts.get(user) || null,
          putAccount: row => { draft.accounts.set(row.appUserID, row); },
          log: e => { draft.log.push(e); },
        });
        data = draft;
        return structuredClone(out);
      });
      chain = run.catch(() => {});
      return run;
    },
    dump: () => ({ purchases: [...data.purchases.values()], accounts: [...data.accounts.values()], log: structuredClone(data.log) }),
  };
}
module.exports = { createLedger, memoryStore };
