# v7.0.13 系列化骨架與頭身比例推廣進度（STATUS.md）
更新時間：2026-12-26（Run 2 完成，22 / 26 位完成）

## 1. 保留為 PR #34 原版錨點（6 位，commit `f4040f0`，全 3 姿 100% 通過）
- `tourist`（1.00）、`auntie`（0.92）、`grandpa`（0.90）、`newres`（0.95）、`rama`（0.87）、`lizhang`（0.96）

## 2. Run 1 完成重畫（9 位 × 3 姿 ＝ 27 張，commit `7d3b6b0`）
- Pilot 5 位全 3 姿：`kid`（0.68）、`rschoolgirl`（0.84）、`jptour`（0.94）、`office`（1.00）、`uncle`（1.01）
- 新增 4 位全 3 姿：`granny`（0.84，自然碎花長袖）、`student`（0.89）、`lady`（0.97）、`worker`（1.06）

## 3. Run 2 完成重畫（7 位青年 × 3 姿 ＝ 21 張，全部 22 / 26 位完成）
- `rnurse`（0.95，青年纖細，`CHAR_FIG` 坐／吃板凳中心 166/166）
- `rstudent`（0.96，青年纖細，`CHAR_FIG` 坐／吃板凳中心 197/196）
- `engineer`（0.98，青年纖細，`CHAR_FIG` 坐／吃板凳中心 162/162）
- `exch`（1.02，青年標準，無鬍＋眼鏡，`CHAR_FIG` 坐／吃板凳中心 181/180）
- `taike`（1.02，青年精瘦，`CHAR_FIG` 坐／吃板凳中心 133/134）
- `rrider`（1.03，青年微胖，`CHAR_FIG` 坐／吃板凳中心 175/174）
- `coach`（1.06，青年精壯，圓潤卡通陰影，`CHAR_FIG` 坐／吃板凳中心 178/178）
- 78 張 `c_*_{walk,sit,eat}.webp` 邊界檢查 `bad=[]`，`www/` 與 `docs/` 一致，`version_sync` 與 `static_check` PASS。
- 22 人並排驗證圖：`art-archive/2026-12-26-customers-v713-serialized/checks/run2_22chars_lineup.png`。

## 4. Run 3（最終收尾：最後 4 位中年角色 × 3 姿 ＝ 12 次生圖 → 26 / 26 全部完成）
- `rcritic`（0.97，中年纖細，目標 4.64 頭身／98%，捲髮＋眼鏡＋深藍套裝＋筆記本）
- `rtaxi`（1.00，中年微胖，目標 4.64 頭身／101%，草帽＋毛巾＋吊嘎＋牛仔褲，友善微笑無鬍）
- `rfisher`（1.04，中年壯碩，目標 4.75 頭身／103%，草帽＋毛巾＋寬厚手臂，友善微笑／短鬍渣非滿臉鬍）
- `rguard`（1.08，中年壯碩，目標 4.87 頭身／104%，警帽＋八字鬍＋深藍制服）
- **Run 3 收尾流程**：
  1. 存檔取代的 v7.0.12（最後 4 位）＋原稿＋導引圖至 `art-archive/2026-12-26-customers-v713-serialized/`
  2. 更新 `NM.CHAR_FIG`（`measure_figs.py`），驗證全部 78 張邊界 `bad=[]`
  3. 升版 `v7.0.13`（`?v=713`，同步 `www/`、`docs/`、`sw.js`、`package.json`、`android/`、`ios/`、`tests/v6cold_labels.js`、`tests/vessel_e2e.js`）
  4. 產出並親眼檢視全體 26 位驗收圖：`walk_lineup_by_height_713.png`（＋`part0..2` 手機裁切）、`walk_before712_after713.png`、`faces_grid_713.png`、`seated_ingame_713.png`、`leftseat_zoom_713.png`
  5. 先 commit & push 到 `ui-polish-20261217`，再跑 `version_sync`、`static_check` 與背景 `nohup npm test > /workspace/qa-ui/npm_test_713.log 2>&1 &`，並更新 PR #33 繁體中文標題與內文。
