# 台式熱炒王 交接清單（HANDOFF）

更新時間：2026-12-07（台北時間）
正式版：https://whelionw.github.io/night-market-chef/  **v6.0.2**（`main`，SW `nmchef-v6-0-2`、`?v=602`、`NM.ASSET_V='602'`，commit `2172757`；2026-12-06 已上線並核對）
`/beta/`：凍結在 v=6b3，不再更新（使用者決定）。v6 已合併進 `main`（`80aa0ed` v6.0.0），不是 WIP 分支。

---

## ⏳ v6.0.3 開店橫幅不溢出＋字型整理（PR #3，尚未合併）

- SW `nmchef-v6-0-11`、`?v=611`、`NM.ASSET_V='611'`
- 問題：點「開店」後，座位區橫幅沒換行會溢出；書法子集缺字時還會逐字 fallback（例：「加 50%」混用兩種字）。擴充子集做出來的「桌」也不好看。
- 修正：
  - `banner()` 中文逐字換行、優先在標點處斷行、左右留白、太高就縮小字級（短句維持 60px 單行）；橫幅改系統黑體 `T()`，不再用 NMBrush。
  - **NMBrush 只留在**鑊氣印章 `TB('鑊氣！')`。`nmbrush.woff` 已縮成這三個字（含組合字「鑊」）。
  - 結算招牌「開張大吉！／今日收工」與 **S/A/B/C/D 等級字母**、首頁「熱炒王」同一套字：IZUMOJI 十六島（Uppurui）預先畫成 `sign_open.webp`／`sign_close.webp`、`grade_S.webp` 等（字型檔不進包，授權不可散布）。打烊標題不用組合字：十六島 cmap 沒有烊／囉／啦，改用字型裡都有的「今日收工」。
  - 其餘（topbar、新菜教學、練習廚房 HUD、彈窗、toast、商店、價格按鈕）改系統黑體（PingFang TC／Noto Sans TC／Microsoft JhengHei）；拿掉 DIN Condensed。
  - 分享卡仍用 `card_sans.woff2`（Noto 黑體子集，不是裝飾字）。`docs/beta/` 沒動。
- 測試：`NODE_PATH=… node tests/banner_fit.js`（6 種特殊日 + 普通日 + 第 134／9999 天；390×664 等；橫幅 getBounds 必須在畫布內）

---

## v6.0.3 裝盤拖放（尚未上線）

- SW `nmchef-v6-0-3`、`?v=603`、`NM.ASSET_V='603'`；`/beta/` 沒動
- 修正：熟菜拖到盤子「有時放不下去」（出菜檯熱區太窄、鍋具熱區吃掉對準盤子的放開、滿盤蓋住空盤、第二指誤觸取消拖曳、拒絕時沒提示／沒彈回）
- 測試：`node tests/plate_drop.js` 13/13；`node tests/e2e_dishes.js` 51/51、pageErrors=0

---

## ✅ v6.0.2 已上線（2026-12-06 凌晨 3:45 左右，台北時間）

- SW `nmchef-v6-0-2`、`?v=602`、`NM.ASSET_V='602'`，commit `2172757`；線上 sw.js 與 meta/data/style/index/sw md5 已核對；`/beta/` 沒動
- 修正：升級商店 → 食譜書，還沒解鎖的菜（尤其功夫菜）右邊的解鎖條件文字太長（例：「功夫菜考驗：「三杯中卷」3★、「塔香蛤蜊」2★」），把中間的菜名／功夫菜標籤／星星／步驟擠成一字一行。現在解鎖條件改放到卡片下方一整行，中間文字吃滿寬度（`style.css` 最後「v6.0.2 食譜書」段，用 `.item:has(> .req)`，需要 iOS Safari 15.4 以上）
- 已驗證（線上，390×664）：9 個商店分頁每張卡片的中間文字寬度都 ≥150px（`tests/recipes_shot.js`）、0 頁面錯誤。截圖 `/workspace/night-market-chef-shots/v6/v602_recipes_kungfu_390x664.png`
- 剩下待辦不變（見下方）

---

## ✅ v6.0.1 已上線（2026-12-06 凌晨 2:53 左右，台北時間）

- 線上：https://whelionw.github.io/night-market-chef/ ，SW `nmchef-v6-0-1`、`?v=601`、`NM.ASSET_V='601'`，commit `74a4d2b`（PR #2 已合併）
- 已驗證：線上 sw.js 是 v6-0-1；meta/play/data/style/index/sw 六個檔 md5 跟 docs/ 一致；線上首頁 390×664（特殊日）底部按鈕在畫面內（650/664）；「預覽明天」看廣告好禮按鈕可用、彈窗格式正確；0 頁面錯誤。`/beta/` 沒動
- 部署插曲：第一次 GitHub Pages 部署遇到 GitHub 502 失敗、重跑卡在排隊；用 `gh api -X POST repos/WHelionW/night-market-chef/pages/builds` 重新要求建置就好了
- 剩下待辦不變：經濟模擬與重新平衡、完整測試（實機、長 soak、尊榮版）、Android `npx cap sync`、「台式熱炒王」商標檢查、海產餐廳背景、多語系（backlog）

### v6.0.1 內容（已上線）

- 問題：iPhone Safari（約 390×664 可視）首頁底部按鈕列（升級／食譜／練習廚房／店面／任務／設定）被切掉。
- 修正：
  - 拿掉首頁的「今日菜單：…」文字（`www/js/meta.js` renderHome）
  - 下面的招牌、營業中牌、廚師、開店按鈕、底部按鈕整組往上移
  - 首頁「今天是特殊日…」橫幅原本偏左，改成跟上面兩塊（階級、第 N 天）同寬、置中（style.css「v6.0.1 首頁」段的 `.evchip`）；截圖 `/workspace/night-market-chef-shots/v6/v601_home_event_centered_390x664.png`
  - 拿掉「第 N 天 · 店面」＋金錢那一行，改放在階級格的最右側：金錢（金幣＋數字）＋撕頁日曆（紅色頁頭＝店面名、下面大數字＝第幾天＋「天」）。階級字、經驗條變窄讓位（`meta.js` renderHome 的 `.rank.hm`，style.css「v6.0.1 首頁階級格」段）。長字測過：「熱炒之王」＋1,234,567 金幣＋飯店中餐廳＋第 134 天，不截斷、不重疊。這一行只有首頁在用，其他畫面不受影響。截圖 `v601_home_calendar_390x664.png`、`v601_home_calendar_edge_390x664.png`
  - 階級格左側重排（v6.0.1b）：第 1 行＝階級名＋右邊小字「再 N XP 升「X」」（最高階顯示「最高階級！」）、第 2 行＝經驗條、第 3 行＝金錢；日曆仍在最右。測過「學徒／0」「熱炒之王／1,234,567」「再 117,606 XP 升…」都不截斷、不重疊。截圖 `v601b_home_rank_390x664.png`、`v601b_home_rank_edge_390x664.png`
  - 首頁特殊日橫幅（v6.0.1c）：第 1 行粗體「今天是特殊日：活動名」（無 emoji），第 2 行只寫實際效果（`data.js` NM.EVENTS 新增 `fx`，數字對照程式）：
    - 颱風天：客人 -38%，每桌多點 1 道
    - 發薪日：客人 +35%，耐心 -10%，小費 +5%
    - 廟會大拜拜：客人 +8%，最多來 2 團坐滿的大桌客
    - 網紅直播：小費 +25%，丟食材、送錯菜扣分加倍
    - 停電：開店第 70 秒停電 15 秒：爐火全熄、爐具暫停
    - 評論家突擊：評論家羅老師必來；他那桌做得好，帳單加 50% 小費
    - 改了 rateMul／tipAdd 等數字時要一起改 `fx`。
    - 同一格式也套用到：特殊日預告視窗、結算畫面的特殊日框（`meta.js` eventLine）、開店時的遊戲內橫幅（`p9.js`：「活動名：效果」）；停電橫幅拿掉 emoji，改成「停電了！爐火全熄，爐具暫停 15 秒」。截圖：`v601c_event_preview_popup_390x664.png`
    - **順手修正的 bug（v6.0.0 正式版也有）**：「看廣告領好禮」的按鈕（熟練度加倍、常客好感、預覽明天…）點了沒反應，因為點擊處理沒有監聽 `[data-adr]`；已加上（`meta.js` document click 的 selector）。截圖：`v601c_home_event_day10_390x664.png`、`v601c_home_event_day42_390x664.png`
  - 矮螢幕（≤700／≤640／≤580px 高）再縮一點，見 `www/css/style.css` 最後的「v6.0.1 首頁」段
- 已檢查：特殊日橫幅出現時（第 10 天），390×664、390×600、390×560 底部按鈕都在畫面內（664 高時按鈕底在 650），0 錯誤。測試：`tests/home_ev_shot.js`。截圖在 box 的 `/workspace/night-market-chef-shots/v6/v601_home_event_390x664.png`。
- **部署步驟**（不要動 `docs/beta/`）：
  1. 合併這個 PR 到 main
  2. 改版本號：
     - `grep -rl "v=600" www | xargs sed -i 's/v=600/v=601/g'`
     - `sed -i "s/NM.ASSET_V = '600'/NM.ASSET_V = '601'/" www/js/data.js`
     - `sed -i "s/nmchef-v6-0-0/nmchef-v6-0-1/" www/sw.js`
     - 再跑 `grep -rho "v=600\|nmchef-v6-0-0" www`，應該沒有輸出
  3. 建置與推送：
     - `bash tools/build-play.sh`
     - `cp -a www/. docs/`
     - `git add -A && git commit -m "v6.0.1" && git push origin main`
  4. 線上驗證：
     - `curl -s https://whelionw.github.io/night-market-chef/sw.js | grep VER` → `nmchef-v6-0-1`
     - iPhone 開一次首頁，確認底部按鈕完整

---

## ✅ v6 正式版已上線（2026-12-06 凌晨 1:55 左右，台北時間）

- 網址：https://whelionw.github.io/night-market-chef/
- 版本：v6.0.0（SW `nmchef-v6-0-0`、素材 `?v=600`、`NM.ASSET_V = '600'`），commit `80aa0ed`（main）
- 存檔 key 不變：`nmchef_save_v3`（舊玩家進度保留）；正式版沒有試玩版標籤；`/beta/` 凍結在 v=6b3 沒動

**已驗證**
- 線上 `sw.js` 是 `nmchef-v6-0-0`、標題「台式熱炒王」、meta/play/data/style/index 五個檔 md5 跟 docs/ 一致、線上 KEY＝nmchef_save_v3
- 舊存檔轉換（`tests/v6migrate.js`）：在 v5.3.4 做一份存檔（金幣 12345、XP 5000、第 9 天、炸鍋、已擁有塔香中卷、連續登入 3 天）→ v6 讀進來全部保留、0 錯誤；v5.3.4 當天已自動領過登入獎勵，所以 v6 當天不會再出現簽到按鈕（不會重複領）
- 正式營業一天做菜：蒜炒空心菜、塔香蛤蜊、鹹酥溪蝦、塔香三鮮 4/4 做好裝盤出菜、0 錯誤
- 簽到（本機＋線上各跑一次）：一天一次、+80、紅點消失、重整後不能再領、0 錯誤
- 上線前一輪（同一份程式）：練習 51/51、正式營業 51/51、2 天 soak 無卡住

**還沒驗證**
- iPhone Safari／Android 實機（字型、拖曳、分享卡、舊 SW 更新）
- 長時間 soak（5～10 天）
- 尊榮版流程
- **Android App 沒有同步**：這次 `npx cap sync` 在主 repo 失敗（node_modules 連結壞掉），網頁版不受影響；要出 App 前到 `/workspace/nmc-v532` 或修好 node_modules 再跑 `npx cap sync` 並 build

**剩下的待辦**：經濟模擬與重新平衡（含功夫菜常「過熟」）、完整測試（上面那些）、「台式熱炒王」商標檢查、海產餐廳背景要不要重畫、多語系（backlog）、上線穩定後可刪 `docs/beta/`

---

## 一、已經完成、已上線（正式版 https://whelionw.github.io/night-market-chef/ ）

目前正式版：**v6.0.2**（Service Worker `nmchef-v6-0-2`，素材 `?v=602`，`NM.ASSET_V='602'`）。v5.3.x 的招牌／字型／店面背景都還在；下面先列那些，再列 v6 已上線的內容。

| 項目 | 狀態 |
|---|---|
| 改名「台式熱炒王」（存檔、App ID、網址不變） | ✅ 上線 |
| 拿掉所有松枝裝飾 | ✅ 上線 |
| 首頁招牌用 **十六島（IZUMOJI Uppurui）**，做成圖片（不隨包字型）；「開店！」按鈕也是十六島圖片 | ✅ v5.3.3 上線 |
| 招牌更台式：紅色壓克力燈箱、鋁框、LED 跑馬燈泡、黃色直式側牌「現炒／宵夜」、白字＋深紅＋黃雙層描邊、下掛白條「營業中｜生猛海鮮・冰啤酒」 | ✅ 上線 |
| 字上下左右置中：用字的「實際墨跡範圍」量出來置中（不是字框），標題上 30／下 31 px，按鈕左右 92／93、上下 23／23 | ✅ 上線 |
| 拿掉標語「一盤一百…」，首頁重新排版（小螢幕 ≤700px 高另外縮） | ✅ 上線 |
| 除了首頁招牌和開店按鈕以外，**所有文字換回 v5.3.1 以前的原版字型**（書法標題＝Yuji Boku 子集、其餘＝系統字蘋方）；Reggae One 不再載入（留在 tools/）；Yuji 裡日本字形的「值、房、練」拿掉改用系統字 → 「幫手」等不再有怪字 | ✅ v5.3.4 上線 |
| 店面背景分級：路邊攤 < 夜市攤位（不鏽鋼推車、壓克力燈箱、帳篷、燈串、折疊桌、人潮）< 熱炒店 < 連鎖分店（明亮品牌門市、同款桌椅、開放式出菜口）< 飯店中餐廳（沒有燈籠：水晶燈、雕花屏風、白桌巾、轉盤圓桌、水墨畫、金色） | ✅ v5.3.4 上線 |

截圖：`/workspace/night-market-chef-shots/v5_3/`（box 上）：`v533_home_before_after.png`、`v534_before/after_shop_*.png`、`v534_location_tiers_montage.png`、`v534_locations_before_after.png`

---

以上 v5.3.x 項目在 v6.0.2 正式版裡都還在。

### v6 已上線（v6.0.0 `80aa0ed` 起，目前 v6.0.2）

| 功能 | 怎麼玩到 |
|---|---|
| 熟練度：同一道菜做越多越熟，星星越多、售價一階一階往上 | 食譜書看每道菜的星星 |
| 功夫菜（4～5 樣料）：塔香三鮮、三杯…、海鮮總匯炒飯、避風塘炒蟹等 | 把基本菜練熟就解鎖（例：塔香三鮮要塔香中卷 3 星＋塔香蛤蜊 2 星） |
| 洗碗：乾淨盤子有數量，要洗碗工 | 第 3 天起 |
| 特殊日活動 | 第 6 天起，每 4 天一次（day%4==2） |
| 生啤拉霸、整桌乾杯 | 第 4 天起 |
| 解鎖改成靠階級／常客／挑戰，不用金幣買食譜 | 食譜書 |
| 廣告：營業中不再跳救援廣告、沒有每日上限、獎勵大多不是錢；紅包「看到多少就拿多少」、次數越多越少 | 結算畫面 |
| S 評價依店面等級更嚴格 | 結算 |
| **炸鍋不會自動裝盤**：炸好甩油 3 下後要自己拖到盤子；點一下只會提示「拖到盤子上裝盤」 | 炸鍋 |
| **新升級「自動裝盤」**（廚房分頁）：14,400 金幣，或看廣告 10,800（75 折）、階級 2、要先有炸鍋；買了之後點一下炸籃就放到空的乾淨盤子（會看洗碗的乾淨盤子數） | 升級商店 → 廚房 |
| **每日簽到**（加值分頁最上面）：取代原本自動送的登入金幣；7 天日曆、今天亮黃、簽過蓋「已簽」；一天只能領一次；連續天數、尊榮版 ×2；沒簽時加值分頁和首頁「升級」按鈕有紅點；「天天來店」任務照樣算 | 升級 → 加值 |
| **分享成就卡重做**：台式招牌風、十六島招牌圖、店面背景、手繪菜圖、沒有 emoji／松枝；字全部用系統字＋隨包 Noto Sans TC 補字子集（`card_sans.woff2`），檢查過 0 缺字 | 結算 → 分享 |

截圖：`/workspace/night-market-chef-shots/v6/`（sharecard_before_after.png、after_cards_all.png、checkin_unclaimed/claimed.png、beta_home.png）

---

## 二、試玩版 /beta/（凍結，不是正式版）

https://whelionw.github.io/night-market-chef/beta/ 停在 v=6b3（含自動裝盤廣告折扣與主題按鈕修正）。左上角綠色「試玩版 v6」標籤、存檔 `nmchef_save_v6beta` 跟正式版分開、不裝 Service Worker；正式版的 SW 會略過 `/beta/`。使用者決定不再更新；上線穩定後可以刪 `docs/beta/`。上面表格裡的 v6 功能已經在正式版，不是「只在試玩版」。

---

## 三、使用者交辦項目的狀態（含未完成）

| # | 項目 | 狀態 | 檔案 | 下一步 |
|---|---|---|---|---|
| 1 | v5.3.3 首頁十六島招牌＋開店按鈕、置中、更台式的框 | ✅ 上線 | `tools/v531/signboard.py`、`www/assets/logo.webp`、`btn_open.webp` | 字型檔不進 repo（授權不能散布），在 box `/workspace/nmc-art/uppurui/` |
| 2 | 拿掉「一盤一百…」 | ✅ 上線 | `www/index.html`、`www/css/style.css` | — |
| 3 | 首頁以外的字全部換回原版字型（幫手怪字） | ✅ 上線（正式＋試玩） | `www/assets/fonts/nmbrush.woff`、style.css 最後的覆寫段 | 有些書法標題裡不在子集的字會變系統字（原版就這樣）；要更整齊可以把那些標題改純系統字 |
| 4 | 分享成就卡重做＋缺字 | ✅ 上線（v6.0.0 起） | `www/js/meta.js`（shareCard）、`tools/v6/card_fonts.sh`、`tests/v6share.js` | 加新菜／新常客要重跑 card_fonts.sh |
| 5 | 店面背景分級 | ✅ 上線 | `www/assets/bg_market/bg_chain/bg_hotel.webp`、`data.js` LOCS | 海產餐廳（bg_harbor）沒換；舊圖備份在 `tools/v531/` |
| 6 | 炸鍋拖曳裝盤＋「自動裝盤」升級 | ✅ 上線（含看廣告折扣） | `tools/play-src/p4.js`（fryTap）、`data.js` UPGRADES.autoPlate（`adPct: 0.25`）、`meta.js` upgradeCard／buyUpgrade／`data-buyad`、`tests/v6autoplate_ad.js` | 價格：14,400 金幣（基本 9000 × 升級倍率 1.6）；看廣告 75 折＝10,800（尊榮版直接顯示「尊榮價」不用看廣告），不限次數。蒸籠／燉鍋仍是點一下裝盤（原設計，有提示）；炒鍋：點一下是翻炒，裝盤只能拖 |
| 7 | 每日簽到取代自動登入獎勵 | ✅ 上線 | `meta.js`（checkinState／claimCheckin／checkinHtml）、style.css「v6 每日簽到」、`tests/v6checkin.js` | 新玩家第一天 0 金幣、簽到才有 80（使用者已確認 OK）；v6 已沒有「免費金幣」廣告（換成「看廣告領好禮」非金錢獎勵） |
| 8 | 每日菜單上限 vs「不限每日出菜」規則 | ✅ 檢查完：**只限制菜單上能列幾道**（`NM.menuCap` = min(14, 5＋2×鍋數＋2×其他爐台)），出菜、做菜數量不限 → 保留 | `data.js` menuCap/pickMenu、`meta.js` todayMenu | 使用者若連菜單數也不要限制，把 todayMenu 的 cap 拿掉即可 |
| 9 | 功夫菜燒焦修正驗證 | ✅ 上線：加料／第二樣調味會降溫並拉長時間；海鮮總匯炒飯另外補第一樣料的時間 | `p4.js` addIng／addSeason | 測試能過，但功夫菜品質多半是「過熟」→ 平衡時再放寬一點 |
| 10 | 試玩版 /beta/ 部署、獨立存檔 | ✅ 已部署且凍結（見第二節；不再更新） | `tools/build-beta.sh` → `docs/beta/` | 不要再跑 build-beta；上線穩定後可刪 `docs/beta/` |
| 11 | 經濟模擬＋重新平衡 | ⏳ **本 PR**（店面價／下一間店卡／搬家禮／功夫菜完美區間；尚未合併） | `tools/economy_sim.py`、`ECONOMY_table.md`、`www/js/data.js` LOCS／MOVE_GIFT、`meta.js` nextLocInfo、`p4.js` | 一般 F2P 搬店約第 10／29／45／56／63 天（目標 12／31／55／71／88）；第 120 天存款仍破千萬 |
| 12 | 完整測試 | ⚠️ 只做了冒煙測試（另有 `tests/v6autoplate_ad.js`） | `tests/` | 已過：練習模式 51/51、正式營業模式 51/51（分兩次跑完）、2 天 soak 無卡住、0 個頁面錯誤。還要：多天 soak、iPhone Safari 實機、Android（Capacitor）實機 |
| 13 | 「台式熱炒王」商標檢查 | ❌ **未完成** | — | 到經濟部智慧局商標檢索（https://twtmsearch.tipo.gov.tw/ ）查第 9／41 類（遊戲軟體、線上遊戲）與第 43 類；也查 App Store／Google Play 同名 |
| 14 | 多語系 | 📋 Backlog（使用者說先不做） | — | — |
| 16 | 加值分頁「店面主題」按鈕重疊 | ✅ 上線：改成一個一行、間距 10px（390×664 檢查 0 重疊） | `meta.js` renderShop（`.card.themes`）、style.css 最後、`tests/v6theme_shot.js` | — |
| 15 | 十六島沒有「螃、螣」 | 已知 | — | 招牌只用圖片、遊戲內用系統字，所以不影響 |
| 17 | 真實廣告／內購 | ❌ **未接真廣告**（仍是模擬視窗）；v6.1 已調獎勵／每日上限／尊榮成數，提案見 `MONETIZATION.md` | `www/js/monetization.js`（stub）、`MONETIZATION.md` | 上架前接 AdMob 獎勵廣告與 IAP；見 `上架與賺錢指南.md`。不要加插頁。 |

---

## 正式版上線步驟（v6.0.0 已完成；之後的小版本照同樣 bump／複製流程）

> v6 已在 `main` 上線（`80aa0ed` v6.0.0，之後 `74a4d2b` v6.0.1、`2172757` v6.0.2）。下面是當時的步驟，留給之後發版對照。**不要**再合併 `v6-wip`，也**不要**更新 `/beta/`。

1. **合併**：~~在 GitHub 把 PR #1（`v6-wip` → `main`）合併~~ ✅ 已完成（`80aa0ed`）。之後發版直接在 `main` 上改。如果 `docs/` 衝突，以重新 `cp -a www/. docs/` 為準（不要覆蓋 `docs/beta/`）。
2. **存檔 key 與存檔轉換**
   - `www/js/meta.js` 第 17 行必須是 `const KEY = 'nmchef_save_v3';`，跟正式版同一個，玩家的進度才會保留。
   - 只有 `tools/build-beta.sh` 會在複製出去的檔案裡改成 `nmchef_save_v6beta`；`www/` 本身不要改。
   - `load()` 會用 `merge(defSave(), 舊存檔)` 補上 v6 的新欄位（熟練度、簽到、盤子等），所以舊存檔不會壞。
   - 要檢查的 v6 差異：
     - 以前用金幣買的食譜 → 用 `S.owned` 照樣算已擁有
     - 每日登入金幣改成手動簽到（`S.login.streak` 會沿用）
     - 舊的升級等級照樣保留
   - 試玩版的存檔不會搬到正式版：key 不同，這是刻意的。
3. **拿掉試玩版標籤**：`www/` 裡本來就沒有標籤，標籤只由 `build-beta.sh` 加到 docs/beta。所以只要**不要**用 build-beta.sh 部署正式版即可。上線後可以把 `docs/beta/` 刪掉（`git rm -r docs/beta`）。另外把正式 `sw.js` 裡略過 `/beta/` 的那一行保留或拿掉都可以。
4. **版本號（一定要三個一起改，例如 534 → 600）**
   - `www/sw.js`：`const VER = 'nmchef-v5-3-4'` → `'nmchef-v6-0-0'`；SHELL 清單裡的 `?v=534` → `?v=600`
   - `www/index.html`、`www/css/style.css`：所有 `?v=534` → `?v=600`
   - `www/js/data.js`：`NM.ASSET_V = '534'` → `'600'`
   - 一行指令：`grep -rl "v=534" www | xargs sed -i 's/v=534/v=600/g'; sed -i "s/NM.ASSET_V = '534'/NM.ASSET_V = '600'/" www/js/data.js; sed -i "s/nmchef-v5-3-4/nmchef-v6-0-0/" www/sw.js`
   - 改完檢查：`grep -rn "534" www --include=*.js --include=*.html --include=*.css` 應該沒有剩下版本號
5. **建置與部署**
   - `bash tools/build-play.sh` → `for f in www/js/*.js; do node --check $f; done`
   - `cp -a www/. docs/`（**不要**覆蓋或刪掉 `docs/beta/`，除非決定刪試玩版）
   - `npx cap sync` → `git checkout -- android/capacitor.settings.gradle`
   - `git add -A && git commit -m "v6.0.0" && git push origin main`
6. **線上驗證**（GitHub Pages 約 1～3 分鐘）
   - `curl -s https://whelionw.github.io/night-market-chef/sw.js | grep VER` → 要是新的 VER
   - 抽幾個檔比 md5：`curl -s <線上網址>/js/meta.js | md5sum` 對照 `md5sum docs/js/meta.js`
   - 手機開一次（舊 SW 會 skipWaiting 換成新版），再重開確認是新版
7. **測試清單**（本機 `cd www && python3 -m http.server 8765`）
   - [ ] 練習模式全部菜：`node tests/e2e_dishes.js` → 51/51、pageErrors=0
   - [ ] 正式營業版面：`DAY=1 VW=375 VH=667 node tests/e2e_dishes.js` → 51/51
   - [ ] 多天 soak：`DAYS=5 node tests/soak.js` → `fails: []`
   - [ ] 簽到：`node tests/v6checkin.js`（一天一次、紅點會消失）
   - [ ] 自動裝盤廣告價：`node tests/v6autoplate_ad.js`（14,400／看廣告 10,800）
   - [ ] 店面主題不重疊：`node tests/v6theme_shot.js` → overlaps 0
   - [ ] 分享卡：`URL=… OUT=dir/ TAG=after node tests/v6share.js`，看 6 張卡都沒缺字
   - [ ] 首頁 390×664：`node tests/home_shot.js`（招牌、開店按鈕置中、沒有「一盤一百」）
   - [ ] **舊存檔升級**：先在正式版 v5.3.4 玩一兩天，再換成 v6 版，確認金幣、階級、升級、食譜都還在，而且沒有錯誤
   - [ ] iPhone Safari 實機：沒有缺字或日本字形（幫手、分頁、商店、菜名、分享卡），拖曳裝盤、炸鍋拖盤
   - [ ] Android（Capacitor）實機一次

## 未完成工作清單（接手的人照這個做就好）

1. **經濟模擬＋重新平衡（最重要）**
   - ⏳ 本 PR（尚未合併）：`python3 tools/economy_sim.py --compare --days 120`，表在 `ECONOMY_table.md`。
   - 店面價改成玩家看到的數字：夜市 $6,000、熱炒 $22,000、海產 $60,000、連鎖 $160,000、飯店 $360,000（拿掉 ×1.4）。
   - 首頁「下一間店」進度卡；搬家禮 + 頭 3 天客流緩升／耐心 +8%。
   - 功夫菜加料／第二樣調味把完美區間再放寬（`p4.js`）。
   - 後期金幣仍會膨脹（一般 F2P 第 120 天約 $1,285 萬）→ 還需要後期錢坑（裝修／辦桌／限定外觀），本 PR 沒做。
2. **完整測試**
   - 多天 soak：`DAYS=10 node tests/soak.js`
   - iPhone Safari 實機：字型、缺字、拖曳、分享卡
   - Android Capacitor 實機：`npx cap sync` 後 build
   - 尊榮版（`S.iap.deluxe`）流程
   - 存檔從 v5 升級到 v6：上線前 `tests/v6migrate.js` 已過、key 仍是 `nmchef_save_v3`；實機再確認一次較穩
3. **商標檢查「台式熱炒王」**
   - 去經濟部智慧局商標檢索系統查第 9、41、43 類。
   - 也查 App Store／Google Play 有沒有同名。
   - 結果寫回這份清單。
4. ~~v6 正式上線~~ ✅ 已完成（見最上面）；**Android `npx cap sync` 還沒做**
   - ~~合併 PR #1~~ ✅（`80aa0ed`）
   - 存檔 key 仍是 `nmchef_save_v3`（只有 build-beta.sh 會換成試玩版的 key）
   - 之後發版仍要 bump SW `VER`、`?v=`、`NM.ASSET_V`
   - 新分享卡已跟 v6 一起上線
   - 主 repo 曾有壞掉的 `node_modules` symlink，`npx cap sync` 失敗；symlink 應從 git 拿掉，修好後再 sync 並 build
5. **海產餐廳背景（bg_harbor）**：沒有跟其他店面一起重畫；要不要重畫等使用者決定。
6. **試玩版 /beta/ 停止更新**（使用者決定）：停在 v=6b3（含自動裝盤廣告折扣與主題按鈕修正）。另外，v5.3.3 以前的 SW 可能快取試玩版，使用者開一次正式版就會更新；正式上線後可以刪掉 `docs/beta/`。
7. **多語系**：backlog，使用者說先不做。
8. **真實廣告／內購**：`www/js/monetization.js` 仍是 stub（模擬倒數／模擬購買，不會播真廣告、不會扣款）。上架前要接 AdMob 與 IAP，見 `上架與賺錢指南.md`。

## 使用者決定（2026-12-06 01:40 台北時間）

1. 「自動裝盤」**加上「看廣告」折扣按鈕**，跟 v6 以前的升級廣告折扣一樣（75 折）。這是 v6「升級不給廣告折扣」原則的**明確例外**，只有這一項；其他升級維持沒有廣告折扣。
2. 新玩家從 0 金幣開始（要簽到才有第一筆 80）→ OK，不改。

## 四、固定設計原則（brief 裡的）

- 台式熱炒招牌風（紅黃綠、燈箱、跑馬燈、鋁框），不要松枝、不要 emoji 當裝飾
- 不限制每天能做／能賣幾道菜
- 營業中不跳救援廣告、廣告沒有每日上限、廣告獎勵大多不是錢（例外：「自動裝盤」可看廣告 75 折）；紅包顯示多少就給多少，次數越多越少
- 解鎖靠階級／常客／挑戰，不用金幣買
- S 評價依店面等級變嚴格
- 首頁招牌與按鈕用十六島「圖片」，不隨包字型（IZUMOJI 授權：可商用、可做 Logo／圖片，不可散布或修改字型檔）
- 其他文字用原版字型；一定要檢查缺字與日本字形
- 每次發版：bump Service Worker 版本＋`?v=`＋`NM.ASSET_V`，截圖前後對照，常 commit
- 先不做多語系

---

## 技術備註

- `www/js/play.js` 是組出來的：改 `tools/play-src/p1..p9.js` 後跑 `bash tools/build-play.sh`
- 正式部署：`cp -a www/. docs/` → `npx cap sync` → `git checkout -- android/capacitor.settings.gradle` → commit → push main；驗證線上 `sw.js` 與素材 md5
- 試玩版：`bash tools/build-beta.sh docs/beta`（換存檔 key、移除 SW 註冊、加標籤、`?v=6b3`；試玩版已停止更新）
- 測試（本機 server 例：`python3 -m http.server 8765` 在 www）：
  - `node tests/e2e_dishes.js`（練習模式全部菜）；`DAY=1 VW=375 VH=667 node tests/e2e_dishes.js`（正式營業版面）
  - `DAYS=2 node tests/soak.js`；`node tests/v6checkin.js`；`URL=… OUT=dir/ TAG=after node tests/v6share.js`
- 分享卡字型子集：`bash tools/v6/card_fonts.sh`（Noto Sans CJK TC Bold → `www/assets/fonts/card_sans.woff2`）
- 招牌圖：`python3 tools/v531/signboard.py www/assets/logo.webp <十六島 ttf> www/assets/btn_open.webp`
- 舊 SW（v5.3.3 以前）可能還會快取 /beta/，下次開正式版更新後就好
