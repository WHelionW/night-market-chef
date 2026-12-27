# 2026-12-28 店面背景重繪歸檔（v7）

本資料夾保存「台式熱炒王」v7 六級店面背景與標題頁背景重繪的全部產出：最終圖、每一次生成的原稿、被退回的版本、試畫稿與所有對照圖。依規定，所有生成或製作過的圖片一律保留，不做刪除。

遊戲內實際使用的檔案是 `www/assets/` 下的 7 個 `.webp`（repo 原本只追蹤 webp 格式）。

## 最終採用的 7 張背景（`finals/`）

| 遊戲檔案 | 店面 | 版本 | 尺寸 | 說明 |
|---|---|---|---|---|
| `www/assets/bg_stall.webp` | 路邊攤 | 第一輪定稿 | 1280×720 | 由試畫稿延伸，暖色手繪風 |
| `www/assets/bg_market.webp` | 夜市攤位 | v2 | 1280×720 | 正面平視、橫向無透視紅白條紋雨棚、左右熱鬧鄰攤；燈籠改為裸鎢絲燈泡串與鐵罩吊燈；修掉兩處小紙片亂字 |
| `www/assets/bg_rechao.webp` | 熱炒店 | 第一輪定稿 | 1280×720 | 暖色手繪畫風基準之一 |
| `www/assets/bg_harbor.webp` | 海產餐廳 | v3 | 1280×720 | 中央碎冰漁獲展示台、左右兩層藍色活海鮮魚缸、花磚、漁港夜景；燈籠改為日光燈管與小燈泡 |
| `www/assets/bg_chain.webp` | 連鎖分店 | v2 | 1280×720 | 玻璃隔間半開放快炒廚房、木格柵、紅磚與花磚、玻璃門飲料冷藏櫃；無燈籠、無菜單燈箱 |
| `www/assets/bg_hotel.webp` | 飯店中餐廳 | v2 | 1280×720 | 改為明確的 2D 手繪插畫風：木格屏風、金色吊燈、水墨山水牆面、花紋地毯；無燈籠 |
| `www/assets/bg_street.webp` | 標題頁 | 第一輪定稿 | 1024×1024 | 夜市街道 |

每張都同時保存 PNG 與 WebP。

## 試畫稿（`pilot-stall/`）

路邊攤試畫的全部檔案：`attempt1_raw.jpg`、`attempt1_fixed_strip.png`、`attempt2_warm_raw.jpg`、`bg_stall_pilot_1280x720.png/.webp`、`pilot_stall_before_after.png`、`pilot_stall_ingame_preview.png`、`pilot_stall_ingame_new_only.png`，以及當時使用的腳本、業主提供的畫風參考圖（`owner_ref_01_rechao_warm.png`、`owner_ref_02_harbor_tiles.png`）和預覽用的遊戲素材 `sprites/`。

## 原稿與迭代（`raw-iterations/`）

- 第一輪原稿：`stall_lanterns_a.jpg`、`market_a.jpg`、`market_b.jpg`、`rechao_a.jpg`、`rechao_b.jpg`、`harbor_a.jpg`、`chain_a.jpg`、`chain_b.jpg`、`hotel_a.jpg`、`street_a.jpg`
- 海產餐廳：`harbor_v1_rejected.png`（第一輪，未採用）、`harbor_v2_a.jpg`、`harbor_v2_with_lanterns.png/.webp`（業主核准的 v2，後因燈籠改版）
- 夜市攤位：`market_v1_rejected.png/.webp`（第一輪定稿，後被要求重畫）、`market_v2_a.jpg`、`market_v2_b.jpg`、`market_v2_b_small_paper.png`（修掉小紙片之前的 v2）
- 連鎖分店：`chain_v1_cafe_like.png/.webp`（第一輪定稿，業主認為沒有熱炒連鎖店的感覺）、`chain_v2_a.jpg`
- 飯店中餐廳：`hotel_v1_photolike.png/.webp`（第一輪定稿，業主認為太像照片）、`hotel_v2_a.jpg`
- 舊版對照圖：`review_sheets_v1/`、`review_sheets_v2/`、`review_sheets_v3/`

## 對照圖（`review-sheets/`）

- `current_backgrounds_audit.png`：改版前 7 張背景的檢查圖
- `taiwan_bg_moodboard_stores.png`、`taiwan_bg_moodboard_banquets.png`：台灣實景參考情緒板
- `revisions_v2_review.png`：四張改版（夜市攤位 v2、海產餐廳 v3、連鎖分店 v2、飯店中餐廳 v2）的舊版／新版／遊戲內預覽
- `all_7_backgrounds_before_after.png`、`all_6_stores_ingame_preview.png`：最新版總覽
- `bg_harbor_v2_review.png`、`bg_harbor_v3_review.png`、`bg_market_v2_review.png`、`bg_chain_v2_review.png`、`bg_hotel_v2_review.png`：單張改版對照

## 改版前的背景（`previous-backgrounds/`）

從 repo 取出的改版前背景副本，供前後比對。

## 製作腳本（`build-scripts/`）

`build_review.py`、`build_review_harbor_v2.py`：產生對照圖用的腳本。

## 台灣實景參考觀察

參考照片為網路第三方圖片，僅作為研究用途保存在工作區，未放入 repo。

- **夜市攤位**：真實攤位上方多為工作燈、日光燈管與燈泡串，少見紅燈籠；招牌多為直立發光燈箱；左右鄰攤密集；雨棚為橫向條紋帆布或防水布。
- **漁港海產店**（富基、龜吼、烏石港等）：碎冰漁獲台與活海鮮魚缸是主要特徵；上方多為日光燈或工作燈，沒有看到漁網、浮球之類的裝飾，因此 v3 以日光燈管取代燈籠。
- **飯店中餐廳**（圓山金龍廳、福華、故宮三希堂等）：以木格屏風、吊燈、天花板燈帶與地毯為主。
- **熱炒連鎖店**（嚐嚐九九、臨洋港、鑫鱻、丰禾台式小館、真珠台灣佳味）：搜到的多為菜色照片；室內照以臨洋港為主，可見開放式廚房與燈泡串；丰禾有美食街櫃檯形式，是本次刻意避開的樣子。連鎖分店的室內細節主要依業主要求繪製。

## 備註

`bg_stall`、`bg_rechao`、`bg_street` 為第一輪定稿，業主已核准，本次未修改；這三張原本就有的紅燈籠仍保留。
