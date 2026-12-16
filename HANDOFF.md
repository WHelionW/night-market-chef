# 台式熱炒王 交接清單（HANDOFF）

更新時間：2026-12-16（台北時間）。**這一節是最新現況，下方「舊紀錄」停在 2026-12-11，只供參考，不再更新。**

## 0. 目前狀態（v7.0 RC）

- **正式版**：https://whelionw.github.io/night-market-chef/ 仍是 **v6.3.4**（`main` `0f5cc04`，SW `nmchef-v6-3-4`、`?v=634`）。
- **統一發行 PR**：[#31](https://github.com/WHelionW/night-market-chef/pull/31)（草稿）`release/v7.0-rc` → `main`，版本 7.0.0（SW `nmchef-v7-0-0`、`?v=700`）。盤點時 head `2383535`，領先 main 20 個提交、可合併，CI（regression、android、ios）通過。
- **不要**合併 #31、不要改 main 的 `docs/`（正式版）、不要動 `docs/beta`（凍結），需擁有者授權。
- **舊 PR 的去向**（全部保持開啟，正式部署驗收後才處理）：
  |PR|內容|去向|
  |---|---|---|
  |#6|清潔阿姨洗碗|已被 #31 取代（#24 以共用餐具重做，v6auntie_wash 驗證）|
  |#11|海產餐廳背景|已被 #31 取代（bg_harbor.webp 位元相同）|
  |#13|經濟重算、進度卡、廣告上限|部分採用：店價重算採用；舊售價、搬店補貼、未核准的廣告上限不採用|
  |#14|soak、v5.3.4 存檔升級、模擬 IAP|已被 #31 取代（測試已移植）|
  |#22|v6.4 穩定性|已被 #31 取代（以新架構重做）|
  |#23|外部審查報告|已被 #31 取代（notes/REVIEW-2026-12-11.md 原文相同）|
  |#24–#30|v6.3.5 → v7.0 疊加 PR 與原生建置|都在 #31 的提交歷史中|
- 詳細對照見 `PR-INTEGRATION-MATRIX.md`；盤點時本機回歸 quick 10/10、ci 27/27、full 32/32 全過。

## 1. v7.0 剩餘工程待辦（2026-12-16 建立，完成一項劃掉一項）

> 規則：完成後改成 `- [x] ~~項目~~（commit、日期）`。被環境擋住的寫 `（blocked：原因）`，繼續下一項。每一項都要：修真的 bug、回歸測試維持 32/32 且無頁面錯誤、推上 #31。截圖放 `/workspace/night-market-chef-shots/v7/`（不進 repo）。

- [x] ~~1. 補上其他文件引用但不存在的 `QA-REPORT-v7.0.md`、`RELEASE-v7.0-RC.md`~~（86b337b，2026-12-16）
- [x] ~~2. 長程測試（LONG_RUN、full_soak）、多尺寸檢查（360×640、390×664、390×844、430×932、平板、桌機）與 WebKit 測試；盡量安裝 Playwright WebKit，記錄限制~~（b9ba09a、9fbbf13，2026-12-16；實機與 120 天真實營業未做，見 QA-REPORT）
- [x] ~~3. 三種辦桌宴席用真實拖放完整打完，並檢查常客、季節、裝潢、派駐系統之間的交互~~（9fbbf13、512482c，2026-12-16）
- [x] ~~4. 料理台邊界情況檢查~~（83ff705，2026-12-16）
- [x] ~~5. 常客圖鑑：縮小料理圖上畫太大的配料（九層塔、蒜、辣椒等），拿掉料理方式標記（炸／蒸／燉／涼等）（擁有者 t121 要求）~~（9e5f64b，2026-12-16）
- [x] ~~6. 修菜盤底的紫邊、客人頭部比例（舊 HANDOFF 未完成項）~~（2c67aab，2026-12-16；紫邊已修；頭部比例 blocked：81 張多姿勢圖需重畫，自動縮放會留接縫，需擁有者決定美術方向）
- [x] ~~7. 各尺寸、各畫面的介面審查，包含菜單分類~~（8d2a3e9，2026-12-16）
- [x] ~~8. 效能量測（載入時間、營業中 FPS、長時間記憶體），修明顯問題~~（5519ac6，2026-12-16；實機 GPU FPS 與耗電 blocked：需要實體手機）
- [x] ~~9. 本機重建原生 App（npx cap sync、Android／iOS 建置，做到環境允許為止）~~（a0cb2c9，2026-12-16；iOS blocked：需要 macOS＋Xcode；APK 實機／模擬器安裝 blocked：沒有裝置與 KVM；簽章 blocked：需要擁有者金鑰）
- [x] ~~10. 完成舊 PR #6、#14、#22 與 #31 的逐檔比對~~（a4be3ad，2026-12-16）
- [x] ~~11. 整理擁有者決策清單~~（見 DECISIONS-v7.0.md，2026-12-16）
- [x] ~~12. 客人身形比例統一＋新增客人類型（擁有者 12/16 決定）~~（2026-12-16，v7.0.1／?v=701）：不重畫舊客人，改用 `NM.CHAR_HF` 整體等比例縮放（運將 0.88、林伯 grandpa 0.9、阿嬤 granny／rama 0.9、小雯 lady 0.92、阿伯 0.92、外送員 0.95、國中生 0.86；其他成人 1、未成年預設 0.9）；新增小學生、里長伯、健身教練、竹科工程師（各走／坐／吃 3 張）；運將補走路圖（常客圖鑑改成走路姿勢）；新測試 `tests/v7_lineup.js`。頭身比（遊客、大學生等頭偏小）未改，等擁有者看過對照圖再決定

## v7.0 試玩網址（2026-12-16，擁有者同意 pt123u）
- 試玩網址：**https://whelionw.github.io/night-market-chef-v7-preview/**（iPhone Safari 390×664 可直接開）
- 內容：`release/v7.0-rc` 的 b74c137 的 docs/（不含 beta），只多兩處試玩版專用修改：index.html 開頭加一段把 localStorage 鍵加上前綴 `nmchef_v7preview__` 的程式；sw.js 的快取名改成 `v7preview-nmchef-v7-0-0`，且只清自己的快取。
- 放在**另一個 repo** `WHelionW/night-market-chef-v7-preview`（commit 24558c0，Pages 來源 main 根目錄）。沒有在 main 加資料夾，因為正式版的 service worker 範圍涵蓋整個 /night-market-chef/，只會跳過 /beta/，放子資料夾會被正式版快取插手。
- 正式版 https://whelionw.github.io/night-market-chef/ 仍是 v6.3.4（main 0f5cc04），docs/beta 沒動，PR #31 未合併。
- 移除方式：`gh repo delete WHelionW/night-market-chef-v7-preview`（或在該 repo 設定關閉 Pages）。試玩存檔留在瀏覽器的 `nmchef_v7preview__*` 鍵，不影響正式版。

## 2. 擁有者待決事項維持現況（未決定前不改）
退款不追回已發金幣；保留舊版購買紀錄；網頁版模擬購買維持現狀；金幣包關閉；不套用任何未核准的經濟調整；不改廣告上限、真實價格與付費權益。

---

# 舊紀錄（2026-12-11 以前，保留原文）


更新時間：2026-12-11（台北時間；待完成清單見下方第一節）
正式版：https://whelionw.github.io/night-market-chef/  **v6.0.11**（`main`，SW `nmchef-v6-0-11`、`?v=611`、`NM.ASSET_V='611'`，commit `7eec1c0`）
v6 已合併進 `main`（`80aa0ed` v6.0.0 起）並上線，不是 WIP 分支；正式版不是 v5.3.4。
`/beta/`：凍結在 v=6b3，不再更新（使用者決定）。

**版本號慣例：** 每個改遊戲／素材的 PR 都要一起 bump 三個：`www/sw.js` 的 `VER`、所有 `?v=`、`NM.ASSET_V`。依序合併時這三處幾乎一定衝突，留較新的那組再往上加一。這份清單只改文件，**不 bump**。

---

## ✅ 目前待完成清單（2026-12-11 更新，完成一項就劃掉）

> 規則：完成＝PR 已合併進 `main`（或使用者已決定）。完成後把該行改成 `- [x] ~~…~~` 並註明 PR／日期。
> 目前 `main`＝v634（#21 合併後）。下方 HANDOFF 舊內容停在 v6.0.11，僅供參考。

**A. 當時「接下來先做哪一塊」的四個選項**
- [ ] v6.4 穩定性（存檔備份／失敗提示、禮包防重複、離線快取、`npm test`）：PR #22（v635）已完成、測試通過，**等合併**
- [ ] 客家大鍋炒（kf_hakka）測試偶發失敗：找原因修掉，連跑三次 57/57，併在報告修正 PR（v636），**進行中**
- [ ] 菜盤底的紫邊：清掉幾道菜盤底的紫色毛邊，**未開始**（排在常客圖鑑 PR 之後，避免改到同一批菜圖）
- [ ] 整體經濟計畫：2026-12-11 依兩份報告重新規劃，改成 **14 個決定**，見經濟計畫頁面；**等使用者決定**（決定後才動 PR #13、店面價格、廣告上限）

**B. ChatGPT 兩份報告（明細見 `notes/REVIEW-2026-12-11.md`，PR #23）**
- [ ] 報告紀錄 PR #23：**等合併**
- [ ] 報告修正 PR（v636，疊在 #22 上）：03 載入失敗重試畫面、04 `buyUpgrade` 補齊驗證、05 出菜盤到上限不能再買、08 沒對象的廣告獎勵不能看也不計次、09 預快取失敗不啟用新 SW、其餘「未查證」項逐一查證，**進行中**
- [ ] 報告中「待決定」項（玩法、美術方向、變現優先序、路線圖 v6.5 介面／v6.6 商業化／v7.0 大型玩法）：**等使用者決定**

**C. 2026-12-11 新交辦**
- [ ] 客人頭部大小、身高、比例統一（v637 新 PR），**進行中**（v7.0 RC 第 12 項已處理身高／整體大小，見上方）
- [ ] 常客圖鑑的料理配料比例改成跟食譜圖一樣（v638 新 PR），**進行中**

**D. 還開著的舊 PR**
- [ ] #11 海產餐廳背景 bg_harbor：要重新 bump 版本才能合併，等使用者確認美術
- [ ] #13 經濟重算／下一間店進度卡：等經濟計畫；廣告每日上限未核准
- [ ] #6 清潔阿姨洗碗：落後 main 太多，需要重做
- [ ] #14 soak／存檔升級／模擬 IAP：存檔與 IAP 部分已由 #22 重做，剩下挑有用的重做後關閉

**E. 其他**
- [ ] 啟用 GitHub 自動測試：需要使用者在電腦上跑 `gh auth refresh -s workflow`，之後把 `tools/ci/test.yml` 移到 `.github/workflows/`
- [ ] Android `npx cap sync`、真實 AdMob／RevenueCat、商標檢查：上架前再做

---

## 最近合併（2026-12-07，已在 `main`）

| PR | 內容 |
|---|---|
| **#5** | 整理：HANDOFF 對齊當時 v6.0.2、拿掉壞掉的 `node_modules` symlink、清掉過期廣告旗標。沒 bump。 |
| **#7** | **裝盤拖放**：熟菜有時拖不進盤子（出菜檯熱區太窄、鍋具熱區吃掉放開、滿盤蓋住空盤、第二指取消拖曳、拒絕沒提示／沒彈回）。`tests/plate_drop.js` 13/13；`tests/e2e_dishes.js` 51/51。當時 bump 到 603。 |
| **#8** | `tray_audit`：S 評要 combo（符合 v6 `S_RULE`）、火力條 gap≥10（v5.3 刻意改的）。測試期望，沒改遊戲、沒 bump。 |
| **#9** | **iOS Safari 結算面板溢出**：捲動內容畫到圓角鋁框外面；商店／說明同樣修。當時 bump 到 608。 |
| **#3** | **開店橫幅＋字型**（目前 cache **611**）：`banner()` 中文換行、標點斷行、太高就縮小；橫幅與 UI 改系統黑體。**NMBrush 只留**鑊氣印章 `TB('鑊氣！')`。結算「開張大吉！／今日收工」與 S/A/B/C/D 等級字母＝IZUMOJI 十六島預先畫成圖（字型檔不進包，授權不可散布；cmap 沒有烊／囉／啦，打烊用「今日收工」）。`tests/banner_fit.js` 36/36。 |

先前已上線：v6.0.0（`80aa0ed`）→ v6.0.1 首頁排版／特殊日效果／看廣告領好禮點擊 → v6.0.2 食譜書解鎖條件換行。

---

## ⏳ 尚未合併

### PR #4 飲料台（開著）

- 沒冰箱＝tier-0 **啤酒箱／汽水箱**（汽水箱是紅色台灣塑膠箱，不是重色的啤酒箱）；流理台 `sink.webp`；6 盤改 **2×3**（≤3 盤仍單排）；**生啤酒** 從第 4 天、獨立 $70 龍頭，跟瓶裝啤酒互斥。
- 分支 cache **612**（`nmchef-v6-0-12`、`?v=612`、`NM.ASSET_V='612'`）。合併時版本號會跟 611 衝突，用 612。`docs/beta/` 沒動。

另有尚未合併：PR #6 清潔阿姨洗碗（比洗碗機慢、可疊加；cache 還停在 603，合併要再 bump）。

---

## 一、已經完成、已上線（正式版 https://whelionw.github.io/night-market-chef/ ）

目前正式版：**v6.0.11**（Service Worker `nmchef-v6-0-11`，素材 `?v=611`，`NM.ASSET_V='611'`）。

| 項目 | 狀態 |
|---|---|
| 改名「台式熱炒王」（存檔、App ID、網址不變） | ✅ 上線 |
| 拿掉所有松枝裝飾 | ✅ 上線 |
| 首頁招牌＋「開店！」按鈕＝**十六島（IZUMOJI Uppurui）圖片**（不隨包字型） | ✅ v5.3.3 |
| 招牌更台式：紅壓克力燈箱、鋁框、LED 跑馬燈、黃直式側牌「現炒／宵夜」、白字＋深紅＋黃雙層描邊、下掛「營業中｜生猛海鮮・冰啤酒」 | ✅ 上線 |
| 拿掉標語「一盤一百…」，首頁重排（小螢幕 ≤700px 高另外縮） | ✅ 上線 |
| **UI 系統黑體**（PingFang TC／Noto Sans TC／Microsoft JhengHei）；DIN Condensed 拿掉。**NMBrush 只用於鑊氣！**。等級字母與結算招牌「開張大吉！／今日收工」＝十六島圖 | ✅ PR #3 |
| 店面背景分級：路邊攤 < 夜市攤位 < 熱炒店 < 連鎖分店 < 飯店中餐廳 | ✅ v5.3.4（**海產餐廳 bg_harbor 還沒重畫**） |

### v6 已上線功能（v6.0.0 起）

| 功能 | 怎麼玩到 |
|---|---|
| 熟練度：同一道菜做越多越熟，星星越多、售價一階一階往上 | 食譜書 |
| 功夫菜（4～5 樣料） | 基本菜練熟就解鎖 |
| 洗碗：乾淨盤子有數量 | 第 3 天起 |
| 特殊日活動 | 第 6 天起，每 4 天一次（day%4==2） |
| 生啤拉霸、整桌乾杯 | 第 4 天起 |
| 解鎖靠階級／常客／挑戰，不用金幣買食譜 | 食譜書 |
| 廣告：營業中不跳救援、沒有每日上限、獎勵大多不是錢；紅包「看到多少就拿多少」 | 結算 |
| S 評價依店面等級更嚴格 | 結算 |
| **炸鍋不會自動裝盤**：炸好甩油 3 下後要自己拖到盤子 | 炸鍋 |
| **新升級「自動裝盤」**（廚房）：14,400 金幣，或看廣告 10,800（75 折） | 升級商店 → 廚房 |
| **每日簽到**（加值分頁最上面）：7 天日曆；一天一次；沒簽有紅點 | 升級 → 加值 |
| **分享成就卡**：台式招牌風、十六島招牌圖、系統字＋`card_sans.woff2` | 結算 → 分享 |

存檔 key 不變：`nmchef_save_v3`。截圖：`/workspace/night-market-chef-shots/v6/`

---

## 二、試玩版 /beta/（凍結，不是正式版）

https://whelionw.github.io/night-market-chef/beta/ 停在 v=6b3。左上角綠色「試玩版 v6」標籤、存檔 `nmchef_save_v6beta` 跟正式版分開、不裝 SW。使用者決定不再更新；上線穩定後可以刪 `docs/beta/`。上面表格裡的 v6 功能已經在正式版。

---

## 三、使用者交辦項目的狀態

| # | 項目 | 狀態 | 下一步 |
|---|---|---|---|
| 1 | 十六島招牌＋開店按鈕 | ✅ 上線 | 字型檔不進 repo（box `/workspace/nmc-art/uppurui/`） |
| 2 | 拿掉「一盤一百…」 | ✅ 上線 | — |
| 3 | 字型整理 | ✅ PR #3 | NMBrush＝鑊氣；其餘黑體；結算／等級＝十六島圖 |
| 4 | 分享成就卡 | ✅ 上線 | 加新菜／新常客要重跑 `tools/v6/card_fonts.sh` |
| 5 | 店面背景分級 | ✅ 上線；**bg_harbor 進行中** | 海產餐廳要不要重畫 |
| 6 | 炸鍋拖盤＋自動裝盤 | ✅ 上線（含 #7 拖放修正） | 蒸籠／燉鍋仍是點一下裝盤 |
| 7 | 每日簽到 | ✅ 上線 | 新玩家第一天 0 金幣、簽到才有 80（已確認 OK） |
| 8 | 每日菜單上限 | ✅ 只限制菜單列幾道，出菜不限 → 保留 | — |
| 9 | 功夫菜燒焦 | ✅ 上線 | 品質多半「過熟」→ 平衡時再放寬 |
| 10 | 試玩版 /beta/ | ✅ 凍結 | 不要再跑 build-beta |
| 11 | 經濟模擬＋重新平衡 | 🔄 **進行中** | 見下方清單 1 |
| 12 | 完整測試 | 🔄 **進行中** | 見下方清單 2 |
| 13 | 「台式熱炒王」商標檢查 | 🔄 **進行中** | 見下方清單 4 |
| 14 | 多語系 | 📋 Backlog | 使用者說先不做 |
| 16 | 加值「店面主題」按鈕重疊 | ✅ 上線 | — |
| 15 | 十六島沒有「螃、螣」 | 已知 | 招牌用圖、遊戲內系統字，不影響 |
| 17 | 真實廣告／內購 | ❌ **未接** | AdMob + RevenueCat；見 `上架與賺錢指南.md` |

---

## 未完成工作清單（接手的人照這個做就好）

1. **經濟模擬＋重新平衡（最重要）** 🔄 進行中
   - 現況：只確認錢沒爆掉，沒做完整平衡。
   - 做法：用 `tools/kitchen_sim.py`（或 headless `tests/soak.js` 多天）算第 1～40 天每日收入，對照 `UP_COST_MUL`、LOCS 價格、熟練度售價、紅包遞減、功夫菜售價。
   - 目標：每個店面大約玩 5～8 天能升級；新玩家第一天 0 金幣、靠簽到 80 起步（已確認 OK）。
   - 順便放寬功夫菜完美區間（測試時多半「過熟」）：`tools/play-src/p4.js` 的 addIng／addSeason 調 `pEnd`／`pBurn`，改完跑 `bash tools/build-play.sh`。
2. **完整測試** 🔄 進行中
   - 多天 soak：`DAYS=10 node tests/soak.js`
   - iPhone Safari 實機：字型、缺字、拖曳、分享卡、結算面板 clip（#9）、裝盤（#7）
   - Android Capacitor 實機（先做第 3 項 `npx cap sync`）
   - 尊榮版（`S.iap.deluxe`）流程
   - 存檔 v5→v6：`tests/v6migrate.js` 已過、key 仍是 `nmchef_save_v3`；實機再確認一次
3. **Android `npx cap sync`** ❌ 尚未做
   - v6 已上線；主 repo 曾有壞掉的 `node_modules` symlink（PR #5 已拿掉）。出 App 前再 sync 並 build；`git checkout -- android/capacitor.settings.gradle`。
4. **「台式熱炒王」商標檢查** 🔄 進行中
   - 經濟部智慧局商標檢索（https://twtmsearch.tipo.gov.tw/ ）第 9／41／43 類；也查 App Store／Google Play 同名。結果寫回這份清單。
5. **海產餐廳背景（bg_harbor）重畫** 🔄 進行中
   - 沒有跟其他店面一起重畫。舊圖備份在 `tools/v531/`。
6. **真實 AdMob／RevenueCat** ❌ 尚未接
   - `www/js/monetization.js` 仍是 stub（模擬倒數／模擬購買）。上架前接，見 `上架與賺錢指南.md`。
7. **多語系** 📋 backlog，使用者說先不做。
8. **試玩版 /beta/**：停在 v=6b3；穩定後可 `git rm -r docs/beta`。

**延後（V3，現在不做）**
- **找錢小費客人**：付大鈔，找對有小費。
- **湯燉／涼拌小菜料理台**（與新菜）。

---

## 正式版發版步驟（v6.0.0 已完成；之後小版本照 bump／複製）

> **不要**再合併 `v6-wip`，也**不要**更新 `/beta/`。存檔 key 必須是 `nmchef_save_v3`（只有 `tools/build-beta.sh` 會改成試玩版 key）。

1. 合併 PR 到 `main`。`docs/` 衝突就重新 `cp -a www/. docs/`（不要覆蓋 `docs/beta/`）。版本號三處衝突時留較新的再加一。
2. **一定要三個一起改**（例：611 → 612）：
   - `www/sw.js`：`VER` 與 SHELL 的 `?v=`
   - `www/index.html`、`www/css/style.css`：所有 `?v=`
   - `www/js/data.js`：`NM.ASSET_V`
   - 檢查：`grep -rho "v=611\|nmchef-v6-0-11" www` 應該沒輸出
3. `bash tools/build-play.sh` → `for f in www/js/*.js; do node --check $f; done`
4. `cp -a www/. docs/`（保留 `docs/beta/`）
5. `npx cap sync` → `git checkout -- android/capacitor.settings.gradle`（目前還沒做）
6. commit／push `main`；`curl -s https://whelionw.github.io/night-market-chef/sw.js | grep VER`
7. 測試（本機 `cd www && python3 -m http.server 8765`）：`tests/e2e_dishes.js`、`tests/plate_drop.js`、`tests/banner_fit.js`、`tests/result_clip.js`、`tests/tray_audit.js`、`tests/v6checkin.js`、`tests/v6autoplate_ad.js`、`tests/soak.js`

## 使用者決定（2026-12-06 01:40 台北時間）

1. 「自動裝盤」**加上「看廣告」折扣按鈕**（75 折）。這是 v6「升級不給廣告折扣」的**唯一例外**。
2. 新玩家從 0 金幣開始（要簽到才有第一筆 80）→ OK，不改。

## 四、固定設計原則（brief 裡的）

- 台式熱炒招牌風（紅黃綠、燈箱、跑馬燈、鋁框），不要松枝、不要 emoji 當裝飾
- 不限制每天能做／能賣幾道菜
- 營業中不跳救援廣告、廣告沒有每日上限、廣告獎勵大多不是錢（例外：「自動裝盤」可看廣告 75 折）；紅包顯示多少就給多少，次數越多越少
- 解鎖靠階級／常客／挑戰，不用金幣買
- S 評價依店面等級變嚴格
- 首頁招牌／開店按鈕、結算招牌、等級字母用十六島「圖片」，不隨包字型（IZUMOJI 授權：可商用、可做 Logo／圖片，不可散布或修改字型檔）
- **NMBrush 只用於鑊氣！**；其餘 UI 用系統黑體
- 每次發版：bump Service Worker `VER`＋`?v=`＋`NM.ASSET_V`（三個一起；合併時預期會衝這三處），截圖前後對照，常 commit
- 先不做多語系

---

## 技術備註

- `www/js/play.js` 是組出來的：改 `tools/play-src/p1..p9.js` 後跑 `bash tools/build-play.sh`
- 正式部署：`cp -a www/. docs/` → `npx cap sync` → `git checkout -- android/capacitor.settings.gradle` → commit → push main
- 試玩版：`bash tools/build-beta.sh docs/beta`（已停止更新）
- 分享卡字型子集：`bash tools/v6/card_fonts.sh`
- 招牌圖：`python3 tools/v531/signboard.py`；結算招牌：`tools/v531/result_sign.py`
- 舊 SW（v5.3.3 以前）可能還會快取 /beta/，下次開正式版更新後就好
