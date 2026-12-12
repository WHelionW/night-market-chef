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
