# v7.0 存檔格式、遷移與權益帳本

適用範圍：`release/v7.0-rc`。程式位置：`www/js/save-core.js`（`NM.saves`）、`www/js/entitlements.js`（`NM.ent`）、`www/js/meta.js` 的 `load()`、`save()`、`importSave()`，原生備援在 `www/js/monetization.js` 的 `NMStorage`。

## 儲存位置

|鍵|內容|
|---|---|
|`nmchef_save_v3`|主存檔（JSON）|
|`nmchef_save_v3_bak`|上一份有效存檔。主存檔寫入成功後才輪替|
|`nmchef_save_v3_preimport`|匯入前的進度|
|`nmchef_save_v3_corrupt`、`_corrupt_bak`（及 `_prev`）|讀不懂的原文。只保留，不刪除|
|`nmchef_save_v3_rev`|本機版次，用來和原生快照比新舊|
|Preferences `nmchef_save_v3`|原生備援快照 `{rev, data:[上列前五個鍵的原文]}`|
|Preferences `nmchef_save_v3_rescue`（及 `_prev`）|玩家在存檔救援選擇繼續前，另存的原生快照原文|
|`nmchef_tx_journal`、`nmchef_install_id`|金幣包待核銷交易與安裝識別碼（金幣包未開放前不會產生內容）|

## 格式版本

|`sv`|出現版本|內容|
|---|---|---|
|無|v6.3.5 以前（含目前正式站 v6.3.4）|沒有版本欄位|
|1|v6.3.6 至 v6.6（未曾正式部署）|欄位相同，補上版本號|
|2|v7.0|新增 `ent`（權益帳本）與 `prefs`（動態、特效、震動偏好）|

讀到 `sv` 大於程式認得的版本時，視為「較新版本」：不載入、不覆寫，並在存檔救援說明原因。

## 開啟流程

`NM.saves.open(物件, 現在時間)` 依序執行，結果一律是合格的存檔：

1. **解析** `parse()`：長度超過 1,048,576 字元或結構不合格的文字視為毀損（保留原文，改用備份）。
2. **補預設值** `merge()`：缺少的欄位用預設值補齊，未知欄位保留。
3. **遷移** `migrate()`：依 `MIGRATIONS[n]` 逐版升級。已發行的步驟不可修改，只能新增。
   - 0 → 1：只補版本號。
   - 1 → 2：依 `S.iap` 建立權益帳本，既有付費旗標與裝潢一律記為 `legacy`。
4. **語意修復** `repair()`：把互相矛盾或超出範圍的值改成合理值，並回傳修了哪些欄位（`window.__nmSaveRepairs`，只在本機）。可重複執行，結果相同。

`save()` 寫入前會再檢查一次，資料不合格時不寫入並回報 `invalid`。

## 結構驗證（不合格即視為毀損）

`day`、`coins` 必須是安全整數；`up` 必須是物件且等級在各設備上限內；`loc`、`locs` 必須是存在的店面；`difficulty`、`boost`、`plan` 必須是已知的值；`transactions` 必須是字串陣列；`iap` 的付費旗標只接受布林或 0/1、`decor` 只接受字串；`ops` 須通過 `NM.ops.valid`；`prefs`、`hints`、`regulars`、`dishStats` 等必須是物件。

## 語意修復規則

|欄位|規則|
|---|---|
|`locs`、`loc`|去重複、排序、一定含路邊攤；營業中的店必須是已擁有的店|
|`xp`、`shards`|非負整數，碎片上限 1000|
|`owned`、`learned`|只保留存在的料理，值統一為 1|
|`stars`|0 到 5 的整數|
|`stats`、`dishStats`|非負整數；完美次數不超過製作次數；做過的料理視為已學會|
|`regulars`|好感 0 到 10、來訪次數為非負整數|
|`daily`|任務必須與 `D.MISSIONS` 當前階級的目標與獎勵一致，否則整組重抽（保留廣告計數）；進度、領取狀態、廣告計數為非負整數|
|`login`、`boost`、`plan`、`autoDishes`、`evRoll`、`inProgress`|型別與範圍檢查，不合格者重設|
|`transactions`|非空、200 字元內、去重複，最多保留最近 500 筆|
|`ops`|派遣中的員工不可重複、分店與解鎖狀態一致|
|`prefs`|`motion` 為 `auto`／`on`／`off`、`fx` 為 `full`／`low`、`haptics` 為布林|
|`iap`|由權益帳本重算（見下節）|
|`theme`、`themeTrial`|套用中的裝潢必須已擁有或正在當天試用，否則改回紅燈籠|

修復只處理一般進度。付費權益不會因為修復而被移除。

## 權益帳本 `S.ent`

```
{ v:1,
  paid:   { 商品: { src:'store'|'mock'|'legacy', state:'active'|'revoked', at:時間, gave?:[這個包實際新給的食譜] } },
  bonus:  { 商品: 1 },            // 一次性贈品（例如新手禮包的 $3,000）是否已發過
  earned: { 裝潢: 'shards'|'legacy' },   // 用碎片換來或舊存檔帶來的裝潢，與付費裝潢分開
  pending:{ id, at } | null,     // 付款前寫入的購買意圖，用於付款後中斷時補發
  checked: 上次向商店確認的時間 }
```

`S.iap` 改為「由帳本算出的結果」，遊戲其他地方仍讀 `S.iap`，行為不變。

|情況|處理|
|---|---|
|舊存檔的付費旗標、裝潢|來源不明，記為 `legacy`，不會被商店結果撤銷，贈品視為已發過|
|網頁測試版的模擬購買|記為 `mock`，不會被撤銷|
|原生版購買、恢復購買、商店同步得知|記為 `store`|
|商店回報離線、未通過驗證、尚未設定|不改動任何紀錄|
|商店已驗證的回應中沒有某項 `store` 權益|該回應時間晚於購買時間 120 秒以上才標記為 `revoked`（避免商店資料延遲造成誤判）|
|撤銷後|停用持續性權益與付費裝潢；收回該包給的、玩家尚未自行解鎖的食譜。已發金幣、炸鍋與第一道炸物、熟練度與一般進度不收回|
|撤銷後重新購買|權益恢復，一次性贈品不重發|
|付款後程式中斷|下次同步時商店確認擁有，依 `pending` 補發一次並清除意圖；超過 7 天且商店確認未擁有則清除意圖|

## 匯出與匯入

匯出文字不含交易識別碼與權益帳本。匯入時：

- 檢查碼、大小、版本、結構任一不合格即拒絕，現有進度不動。
- 匯入前的進度另存到 `_preimport`。
- 付費權益、交易紀錄、權益帳本一律沿用本機，文字內的同名欄位不採信。
- 原生版不接受文字帶入的裝潢；網頁測試版的裝潢隨進度帶入並記為 `legacy`。

## 版本升降

實測方式與結果見 `ROLLBACK-v7.0.md`。重點：v6.3.4 沒有版本檢查，會把 v7.0 存檔當成一般存檔讀入並保留不認得的欄位；v6.3.6 至 v6.6 的程式（未曾正式部署）會把 `sv 2` 視為較新版本而暫停寫入。

## 測試

`tests/save_core.js`（109 項）、`tests/entitlements.js`（52 項）為純邏輯；`tests/save_safety.js`、`tests/storage_rescue.js`、`tests/store_sync.js`、`tests/v534_migrate.js`、`tests/guards.js` 在 Chromium 執行。實機儲存空間不足、系統清除資料、背景終止仍需實機驗收。
