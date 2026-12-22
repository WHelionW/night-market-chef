# 金幣包核銷服務：契約、資料設計與整合步驟

狀態：**尚未部署，金幣包在原生版保持關閉。** 這個目錄只有參考實作與測試替身，沒有連線、沒有金鑰、沒有扣款。建置正式服務需要擁有者提供主機、資料庫、RevenueCat 私鑰與 webhook 設定，屬於外部阻擋項目。

## 為什麼前端不能自己發幣

金幣包是消耗品，商店不會替它保留「已擁有」狀態。只靠本機紀錄會有下列漏洞：清除資料後重領、換裝置重領、竄改本機餘額、偽造回呼、退款後金幣仍在。因此入帳必須由一個玩家碰不到的帳本決定，前端只在帳本回覆「已核銷」後才加金幣。

## 前端契約（第 1 版）

`www/js/store-config.js` 的平台設定同時滿足下列三項才會開放金幣包，否則購買按鈕在付款前就停用：

```js
{ coinPacks: true, redeem: { version: 1, redeem: async (req) => res } }
```

`redeem` 必須把請求送到自己的後端（HTTPS），不可在前端放任何私鑰。舊版「回傳 true 的函式」不再被接受。

請求：

|欄位|說明|
|---|---|
|`appUserID`|RevenueCat 的 App User ID，購買前由 SDK 取得|
|`installId`|這次安裝的隨機識別碼（UUID，存在本機，移除 App 後會重新產生）|
|`sku`|商店商品識別碼，例如 `tw.nightmarket.chef.coins_s`|
|`transaction`|商店交易識別碼|

回覆 `{status, sku, transaction}`，前端只在 `status === 'granted'` 且 `sku`、`transaction` 與請求完全相同時入帳：

|status|意義|前端行為|
|---|---|---|
|`granted`|這筆交易由這次安裝核銷（第一次或重試）|入帳一次，寫入存檔成功後才把交易從待辦日誌移除|
|`claimed_elsewhere`|已由另一次安裝核銷|不入帳，保留在日誌供客服查詢|
|`refunded`|已退款|不入帳|
|`rejected`|查不到、品項或買家不符、格式錯誤。`retry: true` 表示供應商暫時無法查驗|不入帳，下次啟動重試|

前端流程（`www/js/monetization.js` 的 `nativePurchase`、`redeemOnce` 與 `www/js/meta.js` 的 `creditConsumable`）：

1. 付款前確認契約存在、商店有回傳在地價格、取得 `appUserID`。
2. 付款成功後，先把 `{id, sku, tx, user}` 寫入本機日誌 `nmchef_tx_journal`，再呼叫 `redeem`。
3. 回覆 `granted` 後檢查存檔的 `transactions` 是否已有這筆交易，沒有才加金幣並記錄交易，存檔寫入成功後才從日誌移除。
4. 任何一步中斷（關閉 App、斷線、存檔失敗），下次啟動、回到前景或恢復連線時用同一筆交易重試。伺服器對同一次安裝回覆相同結果，所以重試不會多發。

## 伺服器端規則

`ledger.js` 是可直接搬到後端的純邏輯，`createLedger({store, verify, products})`：

- `products`：SKU 對金幣數的對照表。金幣數量以伺服器為準，不採用前端傳來的數字。
- `verify({appUserID, sku, transaction})`：向供應商查驗這筆交易確實存在、屬於這個玩家、品項相同、未退款（RevenueCat REST API 的訂閱者資料中的非訂閱購買紀錄）。回傳 `{ok, sku, appUserID, refunded}`。查驗失敗或逾時一律不入帳。
- `store.transact(fn)`：資料庫交易。`fn` 內的讀寫必須一起成功或一起回復，並以交易識別碼的唯一鍵或列鎖防止並行重複入帳。
- `redeem(req)`：用戶端核銷，冪等。
- `ingest(event)`：供應商 webhook。**呼叫前必須先驗證 webhook 的授權標頭**。付款通知讓「付款後 App 被關閉」的交易先入帳成待領；退款通知把交易標成 `refunded`，已領的金幣記入 `clawback`。
- `pending({appUserID})`：列出已付款但尚未核銷的交易，供換裝置或重裝後補領。
- `account(appUserID)`：`purchased`（已付款金幣）、`claimed`（已核銷）、`clawback`（退款時已領走的金幣）。

退款政策預設值：未領的交易直接作廢；已領的只記錄欠額，不自動扣玩家金幣（玩家的單機餘額不在伺服器上）。是否在下次核銷時抵扣、或限制後續購買，屬於產品決策。

`node tests/redeem_ledger.js` 以記憶體替身驗證：未付款拒絕、重複呼叫、20 個並行請求、品項與買家不符、跨裝置、webhook 先到、退款先後順序、供應商中斷、異常輸入、儲存層中途失敗整筆回復。

## 資料表設計（參考）

以 PostgreSQL 為例，其他關聯式資料庫等價即可。

```sql
create table purchase (
  transaction_id text primary key,            -- 商店交易識別碼，唯一
  sku            text not null,
  app_user_id    text not null,
  coins          integer not null check (coins > 0),
  status         text not null check (status in ('paid','refunded')),
  install_id     text,                        -- 核銷的安裝識別碼，null 表示尚未核銷
  source         text not null check (source in ('client','webhook')),
  created_at     timestamptz not null default now(),
  claimed_at     timestamptz,
  refunded_at    timestamptz
);
create index purchase_user on purchase (app_user_id) where install_id is null and status = 'paid';

create table account (
  app_user_id text primary key,
  purchased   bigint not null default 0 check (purchased >= 0),
  claimed     bigint not null default 0 check (claimed >= 0),
  clawback    bigint not null default 0 check (clawback >= 0)
);

create table ledger_event (                    -- 只增不改的稽核紀錄
  id             bigserial primary key,
  at             timestamptz not null default now(),
  type           text not null,                -- purchase / claim / refund / rejected
  transaction_id text,
  detail         jsonb not null
);
```

核銷在單一資料庫交易內執行 `select … for update`（或 `insert … on conflict do nothing` 後再鎖列），避免兩個請求同時通過檢查。

## 上線前必須完成（擁有者）

1. 選定後端主機與資料庫（會產生費用，需擁有者核准）。
2. 在後端的密鑰管理設定 RevenueCat 私鑰與 webhook 授權值。**不可寫入前端、GitHub 或測試紀錄。**
3. 實作 HTTPS 端點：`POST /redeem`、`POST /webhooks/revenuecat`、`GET /pending`，套用速率限制與請求大小上限，記錄拒絕原因。
4. 在 RevenueCat 與商店沙盒跑：正常購買、付款後強制關閉、斷線重試、重複回呼、換裝置、退款（核銷前與核銷後）。
5. 決定退款後的處理政策與客服流程。
6. 以上通過後才把 `coinPacks` 設為 `true` 並提供 `redeem`。在此之前不得開放金幣包。
