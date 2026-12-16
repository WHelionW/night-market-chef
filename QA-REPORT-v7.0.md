# v7.0 RC 測試報告（QA-REPORT-v7.0）

狀態分類依計畫第 37 節：「已實作且通過測試」「已實作，尚待完整驗收」「部分完成」「已發現問題，尚未修正」「需要產品決策」「需要外部服務」「需要實體裝置」「需要帳號或簽章」「不採用」。**模擬裝置與實體手機分開記錄；本報告所有瀏覽器結果都是桌面模擬，沒有任何實機結果。**

## 1. 測試環境

|項目|值|
|---|---|
|機器|Linux 容器（無 GPU、無實體手機）|
|Node|v24.22.3；npm ci（playwright-core 1.62.1）|
|瀏覽器|Google Chrome（/usr/bin/google-chrome，headless）；WebKit 見第 3 節|
|旗標|`CANVAS=1 DSF=1`（Canvas 繪製、裝置像素比 1；軟體 WebGL 太慢）|
|分支|`release/v7.0-rc`|

## 2. 回歸套件結果

測試類型：**E** 真實拖放操作；**A** 加速營業；**S** 直接呼叫場景方法；**L** 純邏輯／經濟模擬。

|日期|提交|指令|結果|頁面錯誤|耗時|
|---|---|---|---|---|---|
|12-16（盤點）|`2383535`|`npm run test:quick`|10/10|—|—|
|12-16（盤點）|`2383535`|`CANVAS=1 DSF=1 npm run test:ci`|27/27|0|—|
|12-16|`faffc56`|`CANVAS=1 DSF=1 npm test`（full）|**33/33**（含 e2e_dishes 61/61 真實拖放、plate_drop 13/13、kungfu 6/6、rim_pixels 9/9）|0|17 分 22 秒|

> 舊文件寫「32/32」，是因為當時沒把 `operations` 算進去；套件實際有 33 項，全部通過。

## 3. 之後各項的紀錄

（依 HANDOFF 第 1 節順序追加，每項寫：問題、原因、修改、檔案、提交、測試、限制。）

### 項目 2：長程、多尺寸、WebKit（2026-12-16）
- **WebKit**：本機原本沒有。用 `npx playwright-core install webkit` ＋ `sudo npx playwright-core install-deps webkit` 裝好（WebKit 26.5，Linux 版）。限制：這是 Playwright 的 Linux WebKit，不是 iPhone 上的 Safari，觸控、安全區、動態網址列、記憶體行為都可能不同。
- **跨引擎回歸**（`node tests/run_handoff2.js`，CANVAS=1）：WebKit iphone-844、WebKit iphone-664、Chromium android-800 各跑 v534_migrate、premium_iap、v6auntie_wash、full_soak（10 天），**12/12 通過、failed 0**。類型 A＋S。
- **LONG_RUN**（`LONG_RUN=1 CANVAS=1 DSF=1 ONLY=expansion node tests/run_suite.js ci`）：通過（第 31–42 天，囍宴、尾牙、逾時、場景物件、重複收款）。類型 A＋S。
- **60 天 full_soak**（Chromium android-800，SPEED=8，`DAYS=60`）：60/60 天都進到結算、沒有卡住、沒有錯誤；JS heap 6.5 → 7.0 MB（+0.3 MB 成長），耗時 27.7 分鐘。類型 A（機器人自動出菜，不是真實拖放）。120 天沒有用真實營業跑（約需 1 小時以上），改由下一行的純邏輯模擬涵蓋。
- **經濟長程純邏輯模擬**（`node tools/economy_scenarios.js --long --check`）：120／240／365 天、50 組種子，和基準逐欄相同。類型 L。
- **多尺寸畫面檢查**（新增 `tests/viewports.js`，取代沒有被引用、寫死舊埠號的 v2 舊腳本）：Chromium 320×568、360×640、360×800、375×667、390×664、390×844、414×896、430×932、768×1024、1024×768、1280×800，WebKit 390×664、390×844、768×1024，共 **14 組 × 21 個畫面**（首頁新／中期存檔、升級商店 9 分頁、店務手冊 5 分頁、任務、店面、設定、營業、結算）。檢查橫向捲動、按鈕超出左右、首頁按鈕超出下方且不能捲、按鈕小於 32px、按鈕文字被切、遊戲畫布超出畫面、頁面錯誤：**全部通過**。截圖在 `/workspace/night-market-chef-shots/v7/viewports/`（不進 repo）。
- 沒做：橫直向即時切換、實機 iOS Safari／Android Chrome／Capacitor WebView（需要實體裝置）。
