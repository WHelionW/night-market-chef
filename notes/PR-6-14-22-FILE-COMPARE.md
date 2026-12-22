# 舊 PR #6、#14、#22 與 v7.0 RC 逐檔比對（2026-12-16）

比對對象：各 PR 的 head 對它和 main 的共同祖先所改的每一個檔案，拿 PR 版本和 RC（`release/v7.0-rc`，比對時 HEAD 9ddcfd9）同一路徑的檔案比較。
PR head／共同祖先：
```
6 a4f08c9453e938137a8a16badf5dc19b6f259650 62d9dfa3e98db491449af277dca8c520d010d2da
14 fd851aeec555577de3fbe9eb596e05ee3f545c8d 7eec1c012eccfc2d1c67300202831856234ea9d4
22 bf92c33d7d75c03b55c3424534a08321522b4fbb 0f5cc045e131be61feb9ed57037f4e308e781a78
```
- **SAME**：RC 檔案和 PR 版本位元相同。**DIFF**：兩邊不同（括號為 PR→RC 的增刪行數，RC 通常較新）。**MISSING**：RC 沒有這個檔。docs/ 是 www/ 的生成複本，判斷以 www/ 為準。
- 第二張表是「PR 自己新增的每一行（≥20 字）在 RC 同檔中原樣出現的比例」。比例低不代表漏掉：多數是版本號（?v=603／615／635）或 RC 以新架構重寫（save-core.js、entitlements.js、p9.js 共用餐具）。低比例的檔案都已逐一人工核對，結論在最後。

## 一、逐檔狀態
```
## PR 6 head a4f08c9 base 62d9dfa
DIFF M ECONOMY.md +45/-27
DIFF M V6_PLAN.md +1/-1
DIFF M docs/css/style.css +177/-26
DIFF M docs/index.html +44/-11
DIFF M docs/js/data.js +207/-57
DIFF M docs/js/play.js +1513/-350
DIFF M docs/sw.js +76/-23
DIFF M tests/tray_audit.js +105/-13
DIFF A tests/v6auntie_wash.js +68/-93
DIFF M tools/economy_sim.py +5/-158
DIFF M tools/play-src/p9.js +438/-88
DIFF M www/css/style.css +177/-26
DIFF M www/index.html +44/-11
DIFF M www/js/data.js +207/-57
DIFF M www/js/play.js +1513/-350
DIFF M www/sw.js +76/-23
## PR 14 head fd851ae base 7eec1c0
DIFF M docs/css/style.css +105/-3
DIFF M docs/index.html +44/-11
DIFF M docs/js/data.js +195/-41
DIFF M docs/js/meta.js +797/-115
DIFF M docs/js/monetization.js +325/-69
DIFF M docs/sw.js +76/-23
DIFF M package.json +12/-3
DIFF A tests/full_soak.js +27/-10
DIFF A tests/lib/pw.js +5/-4
DIFF A tests/lib/v534_saves.js +2/-2
DIFF A tests/premium_iap.js +7/-16
DIFF A tests/run_handoff2.js +7/-6
DIFF M tests/soak_bot.js +15/-2
DIFF A tests/v534_migrate.js +4/-2
DIFF M www/css/style.css +105/-3
DIFF M www/index.html +44/-11
DIFF M www/js/data.js +195/-41
DIFF M www/js/meta.js +797/-115
DIFF M www/js/monetization.js +325/-69
DIFF M www/sw.js +76/-23
## PR 22 head bf92c33 base 0f5cc04
DIFF M docs/css/style.css +82/-1
DIFF M docs/index.html +44/-11
DIFF M docs/js/data.js +65/-15
DIFF M docs/js/meta.js +634/-153
DIFF M docs/sw.js +63/-66
DIFF M package-lock.json +143/-7
DIFF M package.json +9/-5
SAME M tests/banner_fit.js
SAME A tests/chrome_path.js
SAME M tests/draft_pour.js
SAME M tests/drag_stuck.js
SAME M tests/drinks_align.js
DIFF M tests/e2e_dishes.js +11/-7
SAME M tests/ev_preview_shot.js
SAME M tests/home_ev_shot.js
SAME M tests/home_shot.js
SAME M tests/kf_hakka_hint.js
SAME M tests/loc_shots.js
SAME M tests/minors_test.js
DIFF M tests/plate_drop.js +1/-1
SAME M tests/play-bot.js
SAME M tests/recipes_shot.js
SAME M tests/result_clip.js
DIFF A tests/run_suite.js +19/-10
DIFF A tests/save_safety.js +12/-6
SAME M tests/shop_shot.js
SAME M tests/sleep_wake.js
SAME M tests/soak.js
DIFF A tests/static_check.js +7/-5
SAME M tests/stew_zoom.js
DIFF A tests/sw_offline.js +12/-5
SAME M tests/v3bot.js
SAME M tests/v3small.js
SAME M tests/v4bot.js
SAME M tests/v4chars.js
SAME M tests/v4fry.js
SAME M tests/v4share.js
SAME M tests/v4shots.js
SAME M tests/v4smoke.js
SAME M tests/v4tank.js
SAME M tests/v4up.js
SAME M tests/v4view.js
SAME M tests/v51books.js
SAME M tests/v51chars.js
SAME M tests/v51chars_before.js
SAME M tests/v51load.js
SAME M tests/v51shots.js
SAME M tests/v52shots.js
SAME M tests/v531ui.js
SAME M tests/v53shots.js
SAME M tests/v53swipe.js
SAME M tests/v5pots.js
SAME M tests/v5regs.js
SAME M tests/v5shots.js
SAME M tests/v6autoplate_ad.js
SAME M tests/v6checkin.js
SAME M tests/v6cold.js
SAME M tests/v6cold_hint.js
DIFF M tests/v6cold_labels.js +2/-2
SAME M tests/v6cold_sink.js
SAME M tests/v6migrate.js
SAME M tests/v6share.js
SAME M tests/v6theme_shot.js
DIFF A tests/version_sync.js +6/-0
DIFF M tests/vessel_e2e.js +2/-2
DIFF M tests/vessel_qa.js +1/-1
DIFF M tests/viewports.js +67/-14
MISSING A tools/ci/test.yml
DIFF M www/css/style.css +82/-1
DIFF M www/index.html +44/-11
DIFF M www/js/data.js +65/-15
DIFF M www/js/meta.js +634/-153
DIFF M www/sw.js +63/-66
```

## 二、PR 新增行在 RC 中的覆蓋率
```
## PR 6
  0% 0/5 ECONOMY.md
    miss e.g.: **幫手分工**（data.js `NM.HELPER_TIP`、`NM.helperTip`、`NM.PLATES`）： | | Lv1 | 只收桌；順便洗碗（每 4.5 秒一個） | 收錢＋上菜，小費 +10% | | | Lv2 | 收桌＋收錢，小費 +5%；洗碗每 3.5 秒 | 更快，小費 +15% |
  0% 0/1 V6_PLAN.md
    miss e.g.: 5. 洗碗工：乾淨盤子有限，髒盤子回收要洗；洗碗工 = 洗更快 + 更多盤子；清潔阿姨收桌＋收錢，也會洗碗（比洗碗機慢、可疊加）
  0% 0/3 tests/tray_audit.js
    miss e.g.: ok(D.PLATES.ladySec && D.PLATES.ladySec[1] > D.PLATES.autoSec[1] && D.PLATES.ladySec[2] >  | [0, 1, 2].forEach((lv) => ok(/洗碗/.test(D.UPGRADES.helper.desc(lv)), `helper lv${lv + 1} de | ok(/清潔阿姨一起洗/.test(D.UPGRADES.dishwasher.desc(0)), 'dishwasher desc mentions stacking with 
  5% 3/64 tests/v6auntie_wash.js
    miss e.g.: // 清潔阿姨洗碗：沒有洗碗機時會洗；有洗碗機時更快；練習／第 1 天盤子系統關閉時不洗也不會炸 | const { chromium } = require('playwright-core'); | const OUT = process.env.OUT || '/tmp/';
  0% 0/2 tools/economy_sim.py
    miss e.g.: # v6：洗碗機自動洗碗；阿姨各級也會洗碗（較慢、可疊加）→ 盤子比較不容易卡住 | eff = min(0.97, EFF + 0.04 * U['waiter'] + 0.01 * max(0, U['helper'] - 1) + 0.008 * U['hel
  0% 0/9 tools/play-src/p9.js
    miss e.g.: const lady = auto === 'lady'; | this.floatTxt('阿姨洗碗', this.sink.x, this.sink.y - 56, '#fff7e0', 22); | this.tweens.add({ targets: this.sink.c, scale: { from: 1.08, to: 1 }, duration: 140 });
  0% 0/1 www/css/style.css
    miss e.g.: @font-face { font-family: "NMBrush"; src: url(../assets/fonts/nmbrush.woff?v=603) format("
  0% 0/10 www/index.html
    miss e.g.: <link rel="preload" href="assets/logo.webp?v=603" as="image"> | <link rel="preload" href="assets/fonts/nmbrush.woff?v=603" as="font" type="font/woff" cros | <link rel="stylesheet" href="css/style.css?v=603">
 17% 1/6 www/js/data.js
    miss e.g.: // v6：阿姨各級也會洗碗（比同級洗碗機慢，獨立計時可疊加；見 NM.PLATES.ladySec） | helper:    { cat: 'helper', name: '清潔阿姨', max: 3, cost: L([15000, 30000, 60000]), rank: L( | dishwasher:{ cat: 'kitchen', name: '洗碗機', max: 3, cost: L([6000, 16000, 34000]), rank: L([
  0% 0/9 www/js/play.js
    miss e.g.: const lady = auto === 'lady'; | this.floatTxt('阿姨洗碗', this.sink.x, this.sink.y - 56, '#fff7e0', 22); | this.tweens.add({ targets: this.sink.c, scale: { from: 1.08, to: 1 }, duration: 140 });
  0% 0/3 www/sw.js
    miss e.g.: const VER = 'nmchef-v6-0-3'; | './icon.png', './assets/logo.webp?v=603', './assets/chef.webp', './assets/btn_open.webp?v= | './assets/bg_street.webp', './assets/fonts/nmbrush.woff?v=603', './assets/ui_paper.webp', 
## PR 14
100% 1/1 package.json
 96% 153/159 tests/full_soak.js
 92% 49/53 tests/lib/pw.js
 98% 81/83 tests/lib/v534_saves.js
 90% 123/136 tests/premium_iap.js
 75% 18/24 tests/run_handoff2.js
 88% 7/8 tests/soak_bot.js
 98% 128/130 tests/v534_migrate.js
  0% 0/1 www/css/style.css
    miss e.g.: @font-face { font-family: "NMBrush"; src: url(../assets/fonts/nmbrush.woff?v=615) format("
  0% 0/10 www/index.html
    miss e.g.: <link rel="preload" href="assets/logo.webp?v=615" as="image"> | <link rel="preload" href="assets/fonts/nmbrush.woff?v=615" as="font" type="font/woff" cros | <link rel="stylesheet" href="css/style.css?v=615">
  0% 0/1 www/js/data.js
    miss e.g.: NM.ASSET_V = '615'; // 素材快取版本：換圖時加一，iPhone Safari 才不會拿到舊圖
 75% 12/16 www/js/meta.js
 77% 10/13 www/js/monetization.js
  0% 0/3 www/sw.js
    miss e.g.: const VER = 'nmchef-v6-1-5'; | './icon.png', './assets/logo.webp?v=615', './assets/chef.webp', './assets/btn_open.webp?v= | './assets/bg_street.webp', './assets/fonts/nmbrush.woff?v=615', './assets/ui_paper.webp', 
## PR 22
 50% 4/8 package-lock.json
    miss e.g.: "playwright-core": "^1.59.1" | "version": "1.66.0", | "resolved": "https://registry.npmjs.org/playwright-core/-/playwright-core-1.66.0.tgz",
 50% 3/6 package.json
    miss e.g.: "test:ci": "node tests/run_suite.js ci", | "test:quick": "node tests/run_suite.js quick" | "playwright-core": "^1.59.1"
100% 1/1 tests/banner_fit.js
100% 5/5 tests/chrome_path.js
100% 1/1 tests/draft_pour.js
100% 1/1 tests/drag_stuck.js
100% 1/1 tests/drinks_align.js
  0% 0/1 tests/e2e_dishes.js
    miss e.g.: const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-
100% 1/1 tests/ev_preview_shot.js
100% 1/1 tests/home_ev_shot.js
100% 1/1 tests/home_shot.js
100% 1/1 tests/kf_hakka_hint.js
100% 1/1 tests/loc_shots.js
100% 1/1 tests/minors_test.js
  0% 0/1 tests/plate_drop.js
    miss e.g.: const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-
100% 1/1 tests/play-bot.js
100% 1/1 tests/recipes_shot.js
100% 3/3 tests/result_clip.js
 74% 29/39 tests/run_suite.js
 98% 217/222 tests/save_safety.js
100% 1/1 tests/shop_shot.js
100% 1/1 tests/sleep_wake.js
100% 1/1 tests/soak.js
 89% 39/44 tests/static_check.js
100% 1/1 tests/stew_zoom.js
 91% 53/58 tests/sw_offline.js
100% 1/1 tests/v3bot.js
100% 1/1 tests/v3small.js
100% 1/1 tests/v4bot.js
100% 1/1 tests/v4chars.js
100% 1/1 tests/v4fry.js
100% 1/1 tests/v4share.js
100% 1/1 tests/v4shots.js
100% 1/1 tests/v4smoke.js
100% 1/1 tests/v4tank.js
100% 1/1 tests/v4up.js
100% 1/1 tests/v4view.js
100% 1/1 tests/v51books.js
100% 1/1 tests/v51chars.js
100% 1/1 tests/v51chars_before.js
100% 1/1 tests/v51load.js
100% 1/1 tests/v51shots.js
100% 1/1 tests/v52shots.js
100% 1/1 tests/v531ui.js
100% 1/1 tests/v53shots.js
100% 1/1 tests/v53swipe.js
100% 1/1 tests/v5pots.js
100% 1/1 tests/v5regs.js
100% 1/1 tests/v5shots.js
100% 1/1 tests/v6autoplate_ad.js
100% 1/1 tests/v6checkin.js
100% 1/1 tests/v6cold.js
100% 1/1 tests/v6cold_hint.js
  0% 0/2 tests/v6cold_labels.js
    miss e.g.: const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use- | if (two && two.asset !== '635') fail('ASSET_V not 635');
100% 1/1 tests/v6cold_sink.js
100% 1/1 tests/v6migrate.js
100% 1/1 tests/v6share.js
100% 1/1 tests/v6theme_shot.js
100% 49/49 tests/version_sync.js
  0% 0/2 tests/vessel_e2e.js
    miss e.g.: const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use- | if (loaded.asset !== '635') fail('ASSET_V ' + loaded.asset);
  0% 0/1 tests/vessel_qa.js
    miss e.g.: const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-
  0% 0/1 tests/viewports.js
    miss e.g.: const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-
  0% 0/15 tools/ci/test.yml
    miss e.g.: # 這個檔案要放到 .github/workflows/test.yml 才會生效。放在這裡是因為推送用的 gh 權杖沒有 workflow 權限（要用 `gh auth refr | #  - quick：語法、資料與素材完整性、play.js 與 tools/play-src 一致、www/ 與 docs/ 同步、版本號一致（純 Node，幾秒） | #  - browser：存檔安全／購買發放／匯出匯入、Service Worker 離線開機（確定性的瀏覽器測試）
 80% 4/5 www/css/style.css
  0% 0/10 www/index.html
    miss e.g.: <link rel="preload" href="assets/logo.webp?v=635" as="image"> | <link rel="preload" href="assets/fonts/nmbrush.woff?v=635" as="font" type="font/woff" cros | <link rel="stylesheet" href="css/style.css?v=635">
  0% 0/1 www/js/data.js
    miss e.g.: NM.ASSET_V = '635'; // 素材快取版本：換圖時加一，iPhone Safari 才不會拿到舊圖
 56% 72/129 www/js/meta.js
    miss e.g.: // v6.4 存檔安全：主存檔 KEY ＋ 上一份有效備份 KEY_BAK；存檔格式版本 sv（遷移用） | const SAVE_SV = 1;                // 目前的存檔格式版本 | const MIGRATIONS = {};            // MIGRATIONS[n] = (s) => { … }：把 sv=n 的存檔升到 n+1（目前沒有，之後
 19% 10/53 www/sw.js
    miss e.g.: const VER = 'nmchef-v6-3-5'; | const AV = '635';   // 素材版本（＝index.html 的 ?v= ＝ NM.ASSET_V） | './js/data.js?v=' + AV, './js/audio.js?v=' + AV, './js/monetization.js?v=' + AV, './js/met
```

## 三、人工核對結論
|PR|結論|依據|
|---|---|---|
|#6 清潔阿姨洗碗|**已被取代（等效重做）**，沒有遺漏功能|RC 的 `play.js`（p9）用 `D.PLATES.ladySec`＋`ladyWashT` 讓阿姨獨立計時洗碗、可和洗碗機疊加；`data.js` 清潔阿姨與洗碗機說明都寫了洗碗秒數與「可一起洗」。#6 的 `tray_audit` 斷言、`v6auntie_wash.js` 舊寫法、NMBrush 字型與 v=603 版號屬舊基底（v6.0.3），不採用；RC 的 `v6auntie_wash` 測試通過。|
|#14 soak／舊存檔升級／模擬 IAP|**已被取代（測試已移植）**|8 個測試檔 75–98% 原樣存在，差異是 Chrome 路徑、旗標等調整。meta.js 缺的 4 行（重複 grant 不重發）在 RC 改由 `grant()` 的 `p.once`＋`ENT.owns`（權益帳本）處理；monetization.js 的本機模擬收據還原改為 RevenueCat `restorePurchases`＋網頁模擬，`premium_iap`、`store_sync` 通過。其餘只差版本號。|
|#22 v6.4 穩定性|**已被取代（以新架構重做並加強）**|30 多個舊測試只改 `chrome_path` 引用，RC 完全相同。`save_safety`、`static_check`、`sw_offline`、`version_sync`、`run_suite` 74–100% 存在。meta.js 的 `saveValid／parseSave／MIGRATIONS` 改由 `save-core.js`（結構驗證、遷移 sv 1→2、語意修復）取代；sw.js 的預快取清單改成 RC 的 SHELL＋BOOT 產生方式；`tools/ci/test.yml` 範本不採用，因為 RC 已有真正的 `.github/workflows/test.yml`。|

三件舊 PR 都**保持開啟**，依計畫等 v7.0 正式部署驗收後再處理。
