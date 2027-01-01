# 經濟方案模擬

對應 [ECONOMY-PLAN.md](../ECONOMY-PLAN.md)。這些只是分析用腳本，不屬於遊戲程式。基準版本為 commit `1b28ddb`；使用 Node.js（18 以上），不需要安裝套件。

原本在 `/workspace/econ-v7/` 的絕對路徑已改成相對於本 repo 的路徑，計算內容不變。已重新執行 `pkg/pkg.js`，結果與保存的 `pkg/v.txt` 相同。

## 執行方式

從 repo 根目錄進入：

```bash
cd notes/economy-plan-2027-01-02/sim

# v7 現況：150 天，手生、一般、高手，各 50 組固定亂數（634–683）
node run.js
node run2.js   # 有廣告／無廣告的購買紀錄
node run3.js   # 一般營業與每 7 天辦桌比較

# 整體方案：365 天（應與 pkg/v.txt 相同）
BIG=1 STAR=2 node pkg/pkg.js 365

# 圖表資料：每 10 天的存款中位數
node pkg/series.js

# 辦桌收入比較
node pkg/banq.js
```

`pkg/pkg.js` 的參數：`BIG=1` 使用擴大的裝潢與擴建項目；`STAR=2` 表示連鎖星級從約 2 天收入起算；`PCT` 預設 `small`（百分比獎勵），設為 `none` 可關閉。A＝員工培訓、B＝設備職人、C＝逐店裝潢與分店擴建、D＝名菜收藏。

## 檔案

- `out/`：v7 現況的 150 天保存結果。
- `simtools/economy_sim.js`：加入購買紀錄的 v7 模擬器。
- `pkg/economy_sim.js`：加入方案設定的模擬器副本。
- `pkg/v.txt`：整體方案的保存結果。
- `pkg/chart-data.json`：報告圖表的資料。
- `pkg/s2.js`、`pkg/dbg*.js`：分析過程中的檢查腳本，內容是早期情境，不一定是最終設定。
- `pkg/run_variants.sh`：原本只用來切換目錄，保留作紀錄。

重跑 `run.js` 與 `run2.js` 時，預設寫入系統暫存目錄下的 `nmc-economy-sim`，不會覆蓋保存的 `out/`。可用 `SIM_OUT=/path/to/dir` 指定其他輸出目錄。其餘腳本輸出到標準輸出。
