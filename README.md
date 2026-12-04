# 夜市熱炒王

原創台灣夜市／熱炒時間管理遊戲（HTML5）。手機瀏覽器即可遊玩。

## 立刻試玩（手機）

**https://whelionw.github.io/night-market-chef/**

用手機 Safari 或 Chrome 打開上面網址即可。建議「加入主畫面」當成小 App 來玩。進度存在瀏覽器本機，清除網站資料會消失。目前廣告與內購仍是測試模擬，不會真的扣款或播廣告。

## 專案說明

- `www/`：遊戲本體（Capacitor 的 web 目錄）。v2：Phaser 3 引擎（`js/play.js`）＋ DOM 選單（`js/meta.js`）＋ 原創插畫 `assets/*.webp`
- `docs/`：與 `www/` 相同，供 GitHub Pages 發佈
- `android/`、`ios/`：Capacitor 手機專案外殼
- `上架與賺錢指南.md`：上架 Google Play / App Store 與變現說明（給非工程背景）

本機預覽：在專案根目錄執行 `npx serve www`（Phaser 載入圖片需要 http，直接雙擊 html 可能讀不到圖）。
