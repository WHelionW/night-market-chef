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
