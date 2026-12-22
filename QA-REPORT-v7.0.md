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

### 項目 3：辦桌真實拖放 E2E 與玩法交互（2026-12-16）
- **新增 `tests/banquet_e2e.js`**（類型 E，full 層級）：從首頁按「店務手冊 → 辦桌 → 接席」，每道菜都用滑鼠拖放／點擊做：取食材、下鍋、調味、翻炒、起鍋甩油、裝盤、拖到該桌；沒有乾淨餐具就點洗碗槽、桌子髒了就點桌子收拾。不呼叫 serve、不改耐心、不跳時間（等待時用遊戲內加速，客人計時同步加速）。
  |宴席|結果|出菜|最高耐心消耗|入帳檢查|
  |---|---|---|---|---|
  |廟埕平安宴|3/3 桌完席，賞金 600|9 道照順序|14%|金幣增加＝營業額＋賞金＋小費，完全相符|
  |囍宴・花好月圓|4/4 桌完席，賞金 1,800|16 道照順序；洗碗 6 次、收桌 5 次|23%|相符|
  |尾牙・海味滿堂|5/5 桌完席，賞金 4,500|25 道照順序；蒸籠／燉鍋先下鍋 11 次|40%|相符|
  每種宴席獎章 +1、天數 +1、重新讀檔後天數／獎章／金幣一致；接著開一般營業正常；頁面錯誤 0。
- **難度觀察（給擁有者）**：尾牙如果一次只做一道（不先下蒸籠、燉鍋），只能完成 2/5 桌、賞金 0（失敗沒有誤發獎金、獎章不變，符合規則）。要同時顧多個料理台才能完席，對新手偏難；是否調整列入決策清單。囍宴第 4 道開始一定要洗碗、收桌，否則「沒有乾淨餐具」。
- **新增 `tests/interactions.js`**（類型 S，full 層級）：隨機 400 組存檔（天數、店面、設備、學會的菜、常客好感、主打菜、行銷、邀約、辦桌、派駐、裝潢），其中 243 組可開店（辦桌 43、邀約 60、派駐 67），檢查菜單沒有「沒設備／沒學會」的菜、邀約菜在菜單、派駐員工不在本店、裝潢是本店的、未成年常客不點啤酒；再真的開店 24 次看客人點單。
- **找到並修正的問題**：辦桌日仍保留當天規劃的「主打菜」（不在宴席菜單裡）。影響小（只影響點單權重），但設定不一致。修正：`www/js/operations.js` 辦桌時清空主打菜（`9fbbf13`）。修正後 interactions 0 問題。
- 裝潢只扣一次、寫入失敗回退、派駐、召回、分店收入、舊存檔升級：沿用 `expansion`、`operations`、`v534_migrate`（皆通過）。

### 項目 4：料理台邊界情況（2026-12-16）
新增 `tests/counter_edges.js`（類型 E，真實滑鼠拖放，full 層級），連跑兩次 **9/9 通過、頁面錯誤 0**：
1. 兩個炒鍋同時下鍋。
2. 切到炸鍋分頁再切回，兩鍋的菜還在且繼續加熱。
3. 燒焦的菜拖到盤子上不會裝盤。
4. 燒焦的菜拖到垃圾桶會倒掉、鍋子恢復空的。
5. 調味錯（客人點炒蛤蜊，做成辣炒蛤蜊）端過去，客人不收、不計出菜、不收錢。
6. 出菜盤全滿時再裝盤會被拒絕，菜留在鍋裡不會消失。
7. 點未解鎖的燉鍋分頁不會切過去。
8. 炸物：沒買「自動裝盤」時點一下不會上盤（要拖）；買了才會點一下自動上盤（符合擁有者規則；自動裝盤只作用在炸鍋）。
9. 新手教學「炒空心菜」用真實操作走完，跳出「學會了！」。
其他邊界沿用既有測試：重複收工只收一次、最後一桌收款（expansion）、自動員工不跳順序（expansion）、拖曳取消與多指（drag_stuck、plate_drop）、器皿（vessel_qa、vessel_e2e）、客家大鍋炒 60／15／8 FPS（hakka_modes）、洗碗與清潔阿姨（v6auntie_wash）。
**沒有發現新 bug。** 觀察：調味錯的菜會佔住一個出菜盤，要玩家自己拖去垃圾桶；這是現有設計，沒有改。

### 項目 5：常客圖鑑料理圖（2026-12-16，`9e5f64b`）
- 問題：常客圖鑑「最愛」的小菜圖只有 32px，但九層塔、蒜、辣椒等配料圖仍是 26px，幾乎和菜一樣大；左上還有「炸／蒸／燉／涼」紅色標記。
- 修改：`www/css/style.css` 讓 `.dimg.fav` 的配料縮成 12px（和食譜書 72px 菜圖配 26px 配料同比例）；`www/js/meta.js` 的 `dishIcon` 在 fav 圖不畫料理方式標記（食譜書、練習廚房等其他地方不變）。同步 docs。
- 驗證：WebKit 390×664 開 15 位常客，配料寬度 12px、料理方式標記 0 個、頁面錯誤 0；截圖 `/workspace/night-market-chef-shots/v7/regulars_*.png`。quick 10/10、ui650 通過。

### 項目 6：菜盤底紫邊、客人頭部比例（2026-12-16，`2c67aab`）
**紫邊（已修）**
- 原因：去背時殘留的紫紅色（洋紅底色）半透明描邊，深色背景上最明顯，尤其在出菜盤 `plate.webp` 的底緣。
- 掃描方法：61 張菜圖＋12 張器皿圖，計算「離透明區 4px 內、R 與 B 都明顯高於 G」的邊緣像素比例。超過 2% 的有：出菜盤 43%、砂鍋 33%、碗 10%、炒飯 20%、炒空心菜 13%、鹹酥蚵仔、蒜頭蛤蜊湯、蒼蠅頭、蛤蜊、蚵仔、絲瓜、椒鹽花枝等；龍蝦是本身的紅色，不動。
- 修改：新增 `tools/defringe_magenta.py`，只把邊緣的紫紅像素換成最近的正常顏色，透明度不變、內部顏色不動。處理 `plate`、`vessel_bowl`、`vessel_claypot(_front)`、`claypot`、`stewpot(_lid)` 與 `rice_ok`、`veg_ok`、`oyster_fried`、`chive_ok`、`loofah_ok`、`cuttle_fried`、`dish_st_clam_garlic`、`clam_ok`、`oyster_ok`；炒飯與兩道炸物用 `PINK=1`（暖色菜的粉紅邊），炸物另加 `BAND=14` 清掉底下的紫色陰影。同步 docs。前後對照截圖在 `/workspace/night-market-chef-shots/v7/` 以外的暫存檔，未進 repo。
- 驗證：vessel_qa、rim_pixels、vessel_e2e、plate_drop、static_check、version_sync 通過。
**客人頭部比例（部分 blocked）**
- 量測：19 位客人／幫手的走路圖身高都已統一（381–394px，畫布 300×480），但頭的大小目測差異明顯：`rstudent`、`rschoolgirl`、`lady`、`tourist`、`worker` 頭偏小；`rtaxi`、`uncle`、`rrider` 頭偏大（檔名 `c_<名>_walk.webp`）。
- 沒有自動修改的原因：每位角色有 5～6 張不同姿勢（走、坐、吃、開心、生氣…），共 81 張；自動偵測頭部（膚色、頸部最窄處）誤差太大（帽子、安全帽、深膚色、手臂都會誤判），硬縮放頭部會在身體上留下舊頭的殘影或接縫，對美術品質風險高於收益。
- 建議：需要擁有者決定美術方向後重畫（或用 GenerateImage 依統一頭身比重出 81 張），列入決策清單。

### 項目 7：各尺寸、各畫面介面審查與菜單分類（2026-12-16，`8d2a3e9`）
- 範圍：項目 2 的 14 組尺寸 × 21 個畫面截圖逐張看過，另外看「開店準備（規劃菜單）」「練習廚房」在 WebKit 390×664 與 Chromium 320×568。
- 自動檢查（`tests/viewports.js`）：沒有橫向捲動、按鈕跑出畫面、按鈕小於 32px、按鈕字被切；修改後 320×568、390×664（兩種引擎）重跑通過。
- **找到並改善**：開店準備一次列出 50 道菜、練習廚房 53 道，沒有分類，菜一多很難找。改成依料理台分組（炒鍋、炸鍋、蒸籠、燉鍋、涼拌台、功夫菜），每組標道數；按鈕、主打選取、套用菜單行為不變（`www/js/meta.js` `groupDishes`、`www/css/style.css` `.menu-sec`）。食譜書原本就有分組，不動。
- 資訊架構（計畫第 16 節）：目前首頁主入口是「開店！」，次要為規劃菜單、店務手冊（辦桌／裝潢／常客／四季／分店），下排升級、食譜、練習廚房、店面、任務、設定；升級商店 9 個分頁（含食譜書、常客圖鑑、加值）。這和計畫的「開店營業／店面經營／收藏與任務／次要功能」大致對應，開店仍是主要入口，沒有再搬動，以免增加新手負擔。
- 觀察但沒有改（記錄給之後）：結算頁剛解鎖成就時，提示條會暫時蓋住標題約 2.4 秒（自動消失）；練習廚房卡片已分組，左上角「炸／蒸」小標記和下方料理台名稱有點重複（擁有者只要求常客圖鑑拿掉，所以保留）。
- 回歸：ui650、planner、expansion、static_check、version_sync 通過。

### 項目 8：效能量測（2026-12-16）
新增 `tools/perf_probe.js`（只量數字，不在回歸套件內）。環境：Linux 容器、headless Chrome、Canvas 繪製（`CANVAS=1`，沒有 GPU）、390×664、本機 python 靜態伺服器（**沒有 gzip**，所以下載量比 GitHub Pages 實際大）。

|項目|桌機無節流|手機模擬（CPU 慢 4 倍＋4G）|
|---|---|---|
|HTML 載入|55 ms|713 ms|
|「開店！」可以按|0.38 秒|4.8 秒|
|所有啟動素材與背景載完|1.3 秒|13.6 秒|
|請求數／下載量（未壓縮）|548 個／8.45 MB|同左|

|營業中（機器人出菜、2 炒鍋＋炸蒸燉）|結果|
|---|---|
|FPS（無節流）|平均 60、95% 的幀 ≤16.7 ms|
|FPS（CPU 慢 4 倍）|平均 26.7、95% ≤50 ms、最慢 150 ms|
|營業中 JS heap／DOM 節點／事件監聽器／場景物件|10.5 MB／579／873／246|
|同一分頁連開 15 天（每天強制 GC 後）|heap 9.3 → 10.3 → 10.0 MB（第 10 天後持平）；DOM 節點 803 → 786；監聽器 889 → 872|
|60 天 full_soak（項目 2）|heap 6.5 → 7.0 MB|

結論：沒有發現記憶體洩漏跡象（heap、節點、監聽器都持平，不只看場景物件數）；素材已是 webp 且最大單檔 115 KB，沒有明顯可修的大檔；非營業畫面會讓遊戲迴圈休眠。**沒有修改程式。**
限制與建議：CPU 慢 4 倍時 Canvas 模式約 27 FPS，真手機會用 WebGL（GPU），這裡無法量；需要實機（iPhone Safari、低階 Android）用 Safari／Chrome 開發者工具量 FPS 與耗電。可考慮把還沒擁有的店面背景（約 0.4 MB）改成需要時才載入，以縮短弱網路首載；這會動到預先快取清單，風險中等，留給之後評估。

### 項目 9：本機重建原生 App（2026-12-16）
- 安裝：OpenJDK 21（apt）、Android command-line tools、platform-tools、platforms;android-36、build-tools;36.0.0（放在 `/workspace/android-sdk`，接受了 Android SDK 授權條款，這是建置工具的標準步驟）。
- `npx cap sync`（android＋ios）成功；`cd android && ANDROID_HOME=/workspace/android-sdk ./gradlew --no-daemon :app:assembleDebug` **BUILD SUCCESSFUL**（1 分 31 秒），產出 `app-debug.apk` 27 MB（未簽章偵錯版，複本在 `/workspace/night-market-chef-shots/v7/`，不進 repo）。
- `python3 tests/native_bundle.py app-debug.apk`：**Verified 322 packaged files**（封裝內容與 www 一致、版本、隱私聲明、沒有測試或敏感檔）。
- **blocked**：iOS 需要 macOS＋Xcode，這台是 Linux（GitHub Actions 的 native.yml 會在 macOS 建 iOS 模擬器版，之前在 `2383535` 通過）。Android 模擬器需要 KVM，本機沒有 /dev/kvm，所以 APK 沒有實際安裝執行。簽章發行版需要擁有者的簽章金鑰與商店帳號。

## 最終完整回歸（2026-12-16，b74c137）

`CANVAS=1 DSF=1 node tests/run_suite.js full`：36/36 通過（含新增的 viewports、interactions、counter_edges、banquet_e2e），結束碼 0。紀錄：/workspace/nmc-logs/final_full.log（本機）。
