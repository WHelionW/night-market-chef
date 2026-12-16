# v7.0 RC 工程紀錄（RELEASE-v7.0-RC）

給接手的工程師／Agent。玩家看的版本說明在 [RELEASE-NOTES-v7.0.md](RELEASE-NOTES-v7.0.md)，現況與待辦在 [HANDOFF.md](HANDOFF.md)。

## 1. 基本資料

|項目|值|
|---|---|
|發行 PR|[#31](https://github.com/WHelionW/night-market-chef/pull/31)（草稿，`release/v7.0-rc` → `main`）|
|起點|`707fa2b`（#30 head `85cd3ec` ＋整合提交）|
|main|`0f5cc04`（v6.3.4，正式站 SW `nmchef-v6-3-4`、`?v=634`）|
|版號|`package.json` 7.0.0；SW `nmchef-v7-0-0`；資源 `?v=700`、`NM.ASSET_V='700'`；Android／iOS 顯示版 7.0.0，建置流水號留到簽章時指定|
|存檔|`sv` 1 → 2，見 [SAVE-MIGRATION-v7.0.md](SAVE-MIGRATION-v7.0.md)；v6.3.4 可讀回 v7.0 存檔，見 [ROLLBACK-v7.0.md](ROLLBACK-v7.0.md)|
|docs/beta|凍結，與 main 完全相同，RC 不得改動|

## 2. 提交清單（`git log 0f5cc04..release/v7.0-rc`，由舊到新）

|提交|內容|
|---|---|
|`7c15f27`|移植 #14：舊存檔日期修正、模擬收據、跨瀏覽器回歸|
|`00ce67a`|重做 #6：雙計時洗碗、共用器皿測試|
|`4743c13`|重算 #13 現價與提案價差異|
|`51518fd`|營業日測試、生啤／瓶裝區分、海產餐廳畫面檢查|
|`a8bb5c6`|只採用 #11 海產餐廳背景，快取 635（#24 head）|
|`56e4174`、`6a7cbf1`|v6.3.6 穩定性與 PR 回歸檢查（#25）|
|`0c2ea93`|v6.4 客流、店價、主打菜、難度、技術評分（#26）|
|`daa05b4`|v6.5 介面（#27）|
|`39468b9`|v6.6 原生商店、獎勵廣告、備份、本機統計（#28 主體）|
|`bf4f107`、`f63d415`、`5a03ccd`|v7.0 辦桌、裝潢、常客、四季、派駐；裝置驗證與快照救援（#29）|
|`85cd3ec`|Android 偵錯版、iOS 模擬器建置（#30）|
|`707fa2b`|RC 整合矩陣|
|`c8d1e3a`|金幣包核銷帳本參考實作（未部署）|
|`0d609a7`|權益帳本、商店同步、存檔驗證與救援|
|`e69ab86`|廣告競態、救援覆寫、價格快取修正與測試|
|`460d5ed`|再驗證矩陣、原生／測試說明、版本說明草稿|
|`2383535`|經濟重新模擬檢討|
|`faffc56` 起|2026-12-16 剩餘工程（見 HANDOFF 第 1 節與下方第 5 節）|

## 3. 文件索引

|文件|內容|
|---|---|
|[PR-INTEGRATION-MATRIX.md](PR-INTEGRATION-MATRIX.md)|舊 PR 覆蓋與取捨|
|[SECURITY-REVIEW-v7.0.md](SECURITY-REVIEW-v7.0.md)|交易與權益安全審查|
|[SAVE-MIGRATION-v7.0.md](SAVE-MIGRATION-v7.0.md)|存檔格式與遷移|
|[ROLLBACK-v7.0.md](ROLLBACK-v7.0.md)|回滾與向前修正|
|[ECONOMY-v7.0-REVIEW.md](ECONOMY-v7.0-REVIEW.md)|經濟模擬檢討（未套用任何調整）|
|[QA-REPORT-v7.0.md](QA-REPORT-v7.0.md)|測試紀錄與結果|
|[ACCEPTANCE.md](ACCEPTANCE.md)、[NATIVE.md](NATIVE.md)、[tests/README.md](tests/README.md)|驗收項目、原生、測試指令|

## 4. 合併與部署步驟（**需擁有者授權後才做**）

1. 確認 #31 最新 head 的 CI（test.yml、native.yml）通過，並在本機跑 `npm run test:quick`、`CANVAS=1 DSF=1 npm run test:ci`、`CANVAS=1 DSF=1 npm test`。
2. 將 #31 轉為 Ready，合併到 main（建議 merge commit，保留歷史）。
3. GitHub Pages 由 main 的 `docs/` 發佈。等 Pages 狀態 built 後，開正式網址確認 `sw.js` 的 VER 是 `nmchef-v7-0-0`、首頁載入、舊存檔可讀、開一天店能結算。
4. 有問題依 [ROLLBACK-v7.0.md](ROLLBACK-v7.0.md) 處理。
5. 正式驗收後才處理舊 PR（見 PR-INTEGRATION-MATRIX「舊 PR 的處理」）。
6. 原生 App：`npx cap sync` 後以簽章建置上傳（需擁有者帳號與憑證）。

## 5. 2026-12-16 之後的變更

逐項紀錄見 HANDOFF.md 第 1 節（每項附 commit）與 QA-REPORT-v7.0.md。

- 待擁有者決定清單：DECISIONS-v7.0.md
