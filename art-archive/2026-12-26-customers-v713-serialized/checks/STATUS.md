# v7.0.13 系列化骨架與頭身比例推廣進度（STATUS.md）
更新時間：2026-12-26（Run 3 全部完成：26 / 26 位全 3 姿統一、升版 v7.0.13）

## 1. 完成總覽（26 / 26 位 × 3 姿 ＝ 78 張素材）
- **保留為 PR #34 原版錨點（6 位，commit `f4040f0`）**：`tourist`（1.00）、`auntie`（0.92）、`grandpa`（0.90）、`newres`（0.95）、`rama`（0.87）、`lizhang`（0.96）
- **Run 1 重畫（9 位 × 3 姿，commit `7d3b6b0`）**：`kid`、`rschoolgirl`、`jptour`、`office`、`uncle`、`granny`（自然碎花長袖）、`student`、`lady`、`worker`
- **Run 2 重畫（7 位青年 × 3 姿，commit `d061dc5`）**：`rnurse`、`rstudent`、`engineer`、`exch`（無鬍＋圓框眼鏡）、`taike`、`rrider`、`coach`
- **Run 3 重畫（最後 4 位中年 × 3 姿）**：`rcritic`（0.97）、`rtaxi`（1.00）、`rfisher`（1.04）、`rguard`（1.08）

## 2. 驗證與升版
- **版本**：`v7.0.13`（`?v=713`，`VER = 'nmchef-v7-0-13'`），同步 `www/`、`docs/`、`package.json`、`package-lock.json`、`android/`、`ios/`、`tests/v6cold_labels.js`、`tests/vessel_e2e.js`。
- **Edge Check**：78 / 78 張 `c_*_{walk,sit,eat}.webp` 通過（`bad=[]`，畫布四邊 2px 內無 alpha>20，`www/` 與 `docs/` 完全一致）。
- **CHAR_FIG 與最左座位**：`measure_figs.py` 全數通過無紅點誤判；最左座位實測 `checked 104 bad []`。
- **靜態檢查**：`version_sync` PASS、`static_check` PASS（330 項）。
- **驗收圖**（`/workspace/qa-ui/v713/` 與 `art-archive/2026-12-26-customers-v713-serialized/deliverables/`）：
  - `walk_lineup_by_height_713.png`＋`walk_lineup_713_part0..2.png`
  - `walk_before712_after713.png`（上排取自 `6145f60` 真實 v7.0.12）
  - `faces_grid_713.png`
  - `game/seated_ingame_713.png`、`game/leftseat_zoom_713.png`
- **完整測試**：背景執行 `nohup npm test > /workspace/qa-ui/npm_test_713.log 2>&1 &`。
