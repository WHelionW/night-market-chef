# v7.0 RC 來源與覆蓋

2026-12-14 建立候選版。GitHub 顯示 13 件開啟的 PR，沒有獨立 Issue。Pages 首頁與 SW 分別回傳 634 與 nmchef-v6-3-4。下表以取得的 Git 物件計算，左右數字為該 head 相對指定分支的落後／領先數。討論欄依序為 review、行內討論串、PR API 留言數。#28 的兩則討論皆已解決。其餘無未解決討論串。未執行的檢查不計為通過。

|PR|head → base|來源 SHA|對 main 共同祖先與落後／領先|對 base 共同祖先與落後／領先|討論|head Actions|
|---|---|---|---|---|---|---|
|6|cursor/auntie-wash-dishes-590a → main|a4f08c9453e938137a8a16badf5dc19b6f259650|62d9dfa3e98db491449af277dca8c520d010d2da 47/1|62d9dfa3e98db491449af277dca8c520d010d2da 47/1|0/0/0|無 PR 執行|
|11|cursor/harbor-bg-redraw-e705 → main|b074b4f91de2a799bffa3d24ed71a229df1aa688|8c588b8b89ba966939c1920dd989285e375f90aa 7/4|8c588b8b89ba966939c1920dd989285e375f90aa 7/4|0/0/0|無 PR 執行|
|13|cursor/economy-rebalance-cecf → main|0d9213bda5b7d820504e4cdc0c4d0773c332b478|8c588b8b89ba966939c1920dd989285e375f90aa 7/3|8c588b8b89ba966939c1920dd989285e375f90aa 7/3|0/0/0|無 PR 執行|
|14|cursor/full-testing-handoff2-e001 → main|fd851aeec555577de3fbe9eb596e05ee3f545c8d|7eec1c012eccfc2d1c67300202831856234ea9d4 30/1|7eec1c012eccfc2d1c67300202831856234ea9d4 30/1|0/0/0|無 PR 執行|
|22|stability-v64 → main|bf92c33d7d75c03b55c3424534a08321522b4fbb|0f5cc045e131be61feb9ed57037f4e308e781a78 0/2|0f5cc045e131be61feb9ed57037f4e308e781a78 0/2|0/0/0|無 PR 執行|
|23|review-notes-20261211 → main|6df0b108c4714d00a49475db6e36f5fabdb3661c|0f5cc045e131be61feb9ed57037f4e308e781a78 0/3|0f5cc045e131be61feb9ed57037f4e308e781a78 0/3|0/0/0|無 PR 執行|
|24|integration/v634 → main|a8bb5c6bc946bcaa6cc1e871460f72877f4d6046|0f5cc045e131be61feb9ed57037f4e308e781a78 0/5|0f5cc045e131be61feb9ed57037f4e308e781a78 0/5|0/0/1|無 PR 執行|
|25|roadmap/v636 → integration/v634|6a7cbf1595bf80bbd6eb6dd4944635038fc7d15e|0f5cc045e131be61feb9ed57037f4e308e781a78 0/7|a8bb5c6bc946bcaa6cc1e871460f72877f4d6046 0/2|0/0/1|48940726509 success|
|26|roadmap/v640 → roadmap/v636|0c2ea9367042f30749d72def46606d83897af3d1|0f5cc045e131be61feb9ed57037f4e308e781a78 0/8|6a7cbf1595bf80bbd6eb6dd4944635038fc7d15e 0/1|0/0/1|48941080312 success|
|27|roadmap/v650 → roadmap/v640|daa05b499c7e2a0dff0ef6e70dc2399bb93120cd|0f5cc045e131be61feb9ed57037f4e308e781a78 0/9|0c2ea9367042f30749d72def46606d83897af3d1 0/1|0/0/1|48941455209 success|
|28|roadmap/v660 → roadmap/v650|e991eb4cc4e7391a135345932e10d20521d3fa07|0f5cc045e131be61feb9ed57037f4e308e781a78 0/11|daa05b499c7e2a0dff0ef6e70dc2399bb93120cd 0/2|1/2/4|49061092837 success|
|29|roadmap/v700 → roadmap/v660|5a03ccd444252209cb215de979808e4b74836f05|0f5cc045e131be61feb9ed57037f4e308e781a78 0/13|39468b9a4c246b347519f6d15ce78d10785f08e1 1/3|0/0/1|49061240922 success|
|30|roadmap/native-builds → roadmap/v700|85cd3ec2e98bce086751e3433cbc5e6cfffc9db9|0f5cc045e131be61feb9ed57037f4e308e781a78 0/14|5a03ccd444252209cb215de979808e4b74836f05 0/1|0/0/1|49061307697 success, 49061307747 success|

## 功能比對

來源為各 PR 與其共同祖先的差異。RC 以 #30 的完整樹起步，以下提交均指其可追溯的實作。表格內的「移植」不代表 GitHub 已合併，所有舊 PR 均保留至正式部署後驗收。測試執行狀態見 QA-REPORT-v7.0.md。

|PR|覆蓋狀態、位置與取捨|主要證據與測試|
|---|---|---|
|6|等效重作，00ce67a 的 p9.js 使用共用餐具，不沿用舊盤子模型與生成檔|v6auntie_wash、vessel_e2e|
|11|部分移植，a8bb5c6 的 bg_harbor.webp 與原 PR 位元一致。舊版圖仍可由 Git 取回，不發佈額外備用圖與舊快取|harbor_layout|
|13|部分移植，4743c13、0c2ea93、daa05b4 分別重算經濟、設備與首頁，56e4174 放寬功夫菜。保留原提價比較組，不採舊價、搬店補貼與未核准影片上限及其測試|economy、planner、kungfu_window、ui650|
|14|等效移植，7c15f27、51518fd 的 meta.js、monetization.js 與 tests/lib。保留較新生啤、考核與存檔格式|full_soak、premium_iap、v534_migrate|
|22|分檔核對 73 個異動檔。56e4174、6a7cbf1 保留救援、禮包防重、離線、版本及測試入口。RC 補上舊測試 chrome_path 引用。採用實際 .github 工作流程，捨棄 tools/ci 範本、過時版號及舊鎖檔|save_safety、sw_offline、static_check、version_sync|
|23|完整移植 HANDOFF.md 增補與 notes/REVIEW-2026-12-11.md 原文。歷史評估及勾選狀態依日期解讀|以 git diff 驗證原文|
|24|完整承接 a8bb5c6 整合樹，保留新器皿與美術|tray_audit、vessel_qa|
|25|完整承接 6a7cbf1，meta.js、sw.js 與回歸工具|guards、asset_retry、sw_failure|
|26|完整承接 0c2ea93，data.js 客流、評分與 tools/economy_sim.js|balance、economy、planner|
|27|完整承接 daa05b4，首頁、店鋪與結算 UI，跨台火候|ui650、harbor_layout|
|28|39468b9 加上 5a03ccd 與 f63d415 等效涵蓋 e991eb4。逐檔比對 monetization.js、native660.js、sw_offline.js 一致，meta.js 保有版本保護、裝置驗證與快照救援|native660、sw_offline|
|29|完整承接 5a03ccd，operations.js、料理表、p1 至 p9 與結算|expansion、operations、e2e_dishes|
|30|完整承接 85cd3ec，原生打包流程及封裝檢查|native.yml、native_bundle.py|

## 2026-12-14 再驗證（v7.0 RC 整合工作）

以本機取得的 Git 物件重新核對，不沿用上表的文字結論。`release/v7.0-rc` 起點為 `707fa2b`（#30 的 head `85cd3ec` 加一個整合提交）。`main` 仍為 `0f5cc04`（v6.3.4），正式站快取版 634。

### 祖先關係與內容比對

「祖先」表示該 PR 的 head 提交本身就在 RC 歷史裡（`git merge-base --is-ancestor`）。「非祖先」表示 RC 沒有包含該提交，功能是否涵蓋要看內容。

|PR|head|與 RC 的關係|內容核對（本次實際執行）|分類|
|---|---|---|---|---|
|24|`a8bb5c6`|祖先|—|已納入 RC 歷史|
|25|`6a7cbf1`|祖先|—|已納入 RC 歷史|
|26|`0c2ea93`|祖先|—|已納入 RC 歷史|
|27|`daa05b4`|祖先|—|已納入 RC 歷史|
|29|`5a03ccd`|祖先|—|已納入 RC 歷史|
|30|`85cd3ec`|祖先|—|已納入 RC 歷史|
|28|`e991eb4`|非祖先，領先 1 個提交|該提交改動的 7 個檔案中，`monetization.js`、`native660.js`、`sw_offline.js`、`NATIVE.md`（含 docs 複本）與 RC 歷史上的 `5a03ccd` 逐檔相同；`meta.js` 的兩行新增內容都存在於 `5a03ccd`|已被取代（內容等效存在於 #29）|
|23|`6df0b10`|非祖先|`notes/REVIEW-2026-12-11.md` 與 RC 相同（`git diff` 無差異）|已被取代（原文已移植）|
|11|`b074b4f`|非祖先|`www/assets/bg_harbor.webp` 的 blob 與 RC 相同（`fe99f35`）|已被取代（圖檔已移植，舊版快取號不採用）|
|6|`a4f08c9`|非祖先，領先 1 個提交|未逐行比對。RC 以共用餐具模型重作，`v6auntie_wash` 在 RC 通過|已被取代（等效重作）|
|14|`fd851ae`|非祖先，領先 1 個提交|未逐行比對。`full_soak`、`premium_iap`、`v534_migrate` 存在於 RC，後兩者在 RC 的 ci 套件通過|已被取代（測試已移植）|
|22|`bf92c33`|非祖先，領先 2 個提交|未逐行比對。存檔備份、失敗提示、匯出匯入、購買防重在 RC 以新架構實作並由 `save_safety`、`storage_rescue` 驗證|已被取代（功能重作並加強）|
|13|`0d9213b`|非祖先，領先 3 個提交（含兩個合併提交）|未逐行比對。店面重算與功夫菜區間已在 RC；**該 PR 的廣告上限變更與舊售價不採用**（未經核准的政策變更）|部分採用，其餘不採用|

沒有任何 PR 以 GitHub 的「合併」操作併入 RC。#24 至 #30 是堆疊分支，其提交已在 RC 歷史內；其餘是以內容移植或重作涵蓋。

### RC 在 `707fa2b` 之後的提交

|提交|內容|
|---|---|
|`c8d1e3a`|金幣包核銷帳本參考實作與測試替身（未部署）|
|`0d609a7`|權益帳本、商店同步、存檔驗證與救援、在地價格、原生寫入結果回報|
|`e69ab86`|獎勵廣告競態、救援覆寫缺陷、價格快取；新增 `store_sync`、`storage_rescue`、`ad_race` 測試；安全、遷移、回滾文件|

之後的提交以 `git log 707fa2b..release/v7.0-rc` 為準，最終清單見 `RELEASE-v7.0-RC.md`。

### 舊 PR 的處理

**目前全部保持開啟，沒有關閉任何一件。** 建議順序：

1. 擁有者授權後合併 #31 → 確認 Pages 部署與線上驗收 → 在 `HANDOFF.md` 記錄。
2. 之後再關閉舊 PR，並在每一件留言說明：#24–#27、#29、#30「提交已隨 #31 進入 main」；#6、#11、#14、#22、#23、#28「內容已由 #31 涵蓋（列出對應檔案）」；#13「部分採用，廣告上限與售價變更未採用」。
3. 各 PR 的分支在關閉後保留，不刪除。

## 2026-12-16 #6、#14、#22 逐檔比對（補完）

先前標「未逐行比對」的三件已補做逐檔比對，完整表格見 [notes/PR-6-14-22-FILE-COMPARE.md](notes/PR-6-14-22-FILE-COMPARE.md)。結論：#6、#14、#22 的功能都已在 RC 以等效或更新的實作存在，沒有發現需要再移植的內容；差異只在舊版本號、舊測試路徑與被新架構取代的寫法。三件 PR 仍保持開啟。
