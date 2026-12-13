# v6.6 原生驗收紀錄

## 可重現檢查

`npm ci` 後執行 `npx cap sync`。Android Gradle 和 iOS Swift Package Manager 均納入 Preferences、RevenueCat Purchases 和 AdMob。兩個平台目前使用 Google 範例應用程式 ID。網頁保留測試對話框，原生版未設定時停用付費按鈕及廣告，不會以模擬交易發放商品。

`CANVAS=1 DSF=1 npm run test:ci` 會用 Chromium 測試橋接介面，包含授權未確認、退回廣告、獎勵條件、重複交易、無效權益、還原、清除本機統計、原生快照救援與損壞快照保護。測試沒有連線至商店。網頁樣式與裝置模擬結果不能代替下列實機測試。

## 商店與廣告

1. 在商店建立與 `www/js/monetization.js` 中 PRODUCT_IDS 相同的非訂閱商品。將永久型商品連到 RevenueCat 中同名的遊戲權益，例如 starter。將對應平台的**公開** SDK key 寫入 `www/js/store-config.js`。不要放後端私鑰。原生端接受 RevenueCat 的 VERIFIED 與 VERIFIED_ON_DEVICE，仍需商品識別碼一致、權益有效。其他驗證結果一律拒絕。還原只補永久權益。
2. 金幣包保持關閉。啟用前需在可信後端綁定玩家身分，查驗供應商訂單、狀態、SKU、交易 ID，原子寫入唯一交易與玩家餘額，支援中斷後重試、退款與跨裝置同步。設定介面 `redeem({appUserID, sku, transaction})` 僅能在後端確認成功時回傳 true。前端已處理清單僅用來避免本機重複回呼，無法取代伺服器帳本。尚未建置或部署正式核銷服務。
3. 設定 AdMob 應用程式 ID 及適用的同意訊息。將平台的 enableAds 開啟、rewardedId 留空可使用官方測試單元。先取得 UMP 允許，再請求非個人化獎勵廣告。取消或無有效獎勵不發放。正式 ID 請在驗收與隱私審查後更換。未變更每日總上限政策。
4. 使用真實 SDK 設定後，重新執行 `npx cap sync`，在簽章測試版本跑下表。不可在正式廣告單元自行點擊測試。

## 存檔與統計

原生版以 Preferences 備援本機主檔、上一份有效進度、匯入前存檔與損壞紀錄。先讀取並驗證快照，再載入主檔。主檔與本機備份均不可用時，即使原生快照版次相同或較舊，也會保留本機損毀原文並救回有效進度。相同版次的可用本機資料優先，遇到較新格式時暫停覆寫。背景切換會暫停，若系統終止程式，從當天開店前重新開始，不結算未完成收入。未支援逐幀還原。交易識別碼排除在文字匯出之外。

本機統計預設關閉。可在設定同意或刪除，資料不出裝置。記錄以 UTC 日計算的個人 D1、D7、D30 回訪、開始與結束天數、平均遊玩秒數、失誤、店面、升級和廣告及購買成功次數。沒有跨玩家的留存率或真實商業轉換率。

## 尚待外部驗收

|項目|需要的證據|狀態|
|---|---|---|
|iOS|Xcode 封存、實機安全區與低電量、背景終止、沙盒購買取消與還原、試播廣告、紀錄機型和 OS|未驗收|
|Android|Android SDK 簽章建置、Play 測試軌與實機操作、離線重啟、重複回呼、廣告同意撤回|未驗收|
|帳務|Apple、Google、RevenueCat、AdMob 後台設定，金幣包核銷、退款與撤銷測試|未提供正式帳號、憑證及後端|
|隱私|依實際服務修訂隱私政策、公開聯絡資料、保存期間、兒少設定、App Privacy、Data Safety、追蹤與 SDK 宣告|已有範本與 Preferences 的 CA92.1 聲明，尚待審查|
|商標及素材|核對遊戲名稱、招牌、商店圖、人物、字型、聲音與第三方授權，保留來源、權利人及可商用證明|尚未收到權利證明，未做法律認定|

## 原生建置回歸

`.github/workflows/native.yml` 在 PR 修改原生專案、依賴、網頁內容或建置流程時，分別由 Linux 產生 Android Debug APK、macOS 產生未簽章的 iOS 模擬器 App。兩者皆不需要商店帳號，不上傳套件、不部署。工作流程只要求讀取儲存庫。

建置後，`tests/native_bundle.py` 逐檔比對封裝中的網頁與 `www`。只略過 GitHub Pages 專用的 `.nojekyll`，容許 Capacitor 另外產生橋接檔。iOS 再檢查版本號及隱私聲明中的 UserDefaults 用途。可在專案根目錄重跑以下指令。

```sh
npm ci --ignore-scripts
npx --no-install cap sync android
(cd android && ./gradlew --no-daemon :app:assembleDebug)
python3 tests/native_bundle.py android/app/build/outputs/apk/debug/app-debug.apk
```

iOS 需在有 Xcode 26 的 macOS 環境執行。以下指令只編譯模擬器目標。

```sh
npm ci --ignore-scripts
npx --no-install cap sync ios
build_dir=$(mktemp -d)
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$build_dir" \
  CODE_SIGNING_ALLOWED=NO build
python3 tests/native_bundle.py "$build_dir/Build/Products/Debug-iphonesimulator/App.app"
```

這些檢查尚未在實機上啟動 App。簽章建置、商店沙盒付款、廣告及權利驗收仍依上表逐項執行。
