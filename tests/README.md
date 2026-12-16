# 整合測試

在專案根目錄執行，使用 Node.js 22 以上和 Python 3。首次執行需安裝瀏覽器及其系統相依套件。

```sh
npm ci
npx playwright-core install --with-deps chromium webkit
sh tools/build-play.sh
node tests/tray_audit.js
node tests/economy.js
npm run serve
```

在另一個終端機執行下列測試，預設網址是 http://localhost:8080/index.html 。

```sh
npm run test:handoff2
PROFILE=android-800 DAYS=3 CANVAS=1 npm run test:handoff2
PROFILE=iphone-664 OUT=/tmp/harbor node tests/harbor_layout.js
```

- 預設跑 WebKit 的 iphone-844、iphone-664 及 Chromium 的 android-800。可用環境變數 `PROFILE` 指定一種。可用 `CHROME` 指定 Chromium 執行檔，也可用 `URL` 指向本機其他埠。
- `TESTS=v534_migrate,premium_iap,v6auntie_wash,full_soak` 可選一或多項。依序檢查五種舊存檔、模擬收據、四種器皿與雙計時器、多日營業重讀。預設 10 個營業日。若軟體 WebGL 速度過慢，可用 `CANVAS=1` 另測 Chromium 的 Canvas 路徑。
- 海產餐廳測試會儲存截圖。確認左右背景魚缸、中間碎冰台、座位和角色的層次，並查看下方食材魚缸及流理台。截圖與失敗紀錄預設存放在系統暫存目錄，也可用 `OUT` 指定。
- 自動測試使用獨立瀏覽器環境，封鎖 Service Worker 並模擬購買及廣告。發版前仍需用實機檢查更新快取、拖曳、休眠恢復及正式商店交易。

## v7.0 RC 增補（2026-12-14）

統一入口是 `node tests/run_suite.js [quick|ci|full]`（即 `npm run test:quick`、`npm run test:ci`、`npm test`）。它會自己開本機伺服器。這個容器沒有 WebKit，瀏覽器測試都以 `CHROME=/opt/pw-browsers/chromium` 指定 Chromium 執行。

```sh
CHROME=/opt/pw-browsers/chromium npm run test:quick
CHROME=/opt/pw-browsers/chromium CANVAS=1 DSF=1 npm run test:ci
CHROME=/opt/pw-browsers/chromium CANVAS=1 DSF=1 ONLY=store_sync,ad_race node tests/run_suite.js ci
```

`ONLY=名稱1,名稱2` 只跑指定的測試，名稱不存在會直接失敗。

|測試|層級|類型|內容|
|---|---|---|---|
|`entitlements`|quick|純邏輯|權益帳本：來源、撤銷寬限、贈品不重發、購買意圖|
|`save_core`|quick|純邏輯|存檔結構驗證、版本遷移、語意修復、匯入限制|
|`redeem_ledger`|quick|純邏輯（記憶體替身）|金幣包核銷帳本參考實作：冪等、並行、退款、跨裝置|
|`store_sync`|ci|Chromium＋商店替身|啟動與前景同步、在地價格、離線與未驗證、退款撤銷、付款後中斷補發、舊存檔權益|
|`storage_rescue`|ci|Chromium＋Preferences 替身|寫入失敗回報與重試、假成功偵測、付款後存檔失敗、存檔救援各情境、匯入限制|
|`ad_race`|ci|Chromium＋AdMob 替身|連點、取消、SDK 失敗、播放中匯入／跨日／購買／權益變動、紅包金額、存檔失敗|

`tools/rollback_check.js` 需要 git 歷史，不在測試入口內，用法與結果見 `ROLLBACK-v7.0.md`。

替身測試只驗證遊戲端邏輯。商店沙盒、真實廣告、實機儲存與 WebKit 尚未執行，狀態見 `QA-REPORT-v7.0.md`。
