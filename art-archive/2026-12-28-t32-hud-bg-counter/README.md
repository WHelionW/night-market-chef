# 2026-12-28 T-32 美術素材（第一階段：只做素材，未替換線上檔案）

規則：沒有覆蓋任何既有檔案；舊素材先複製到 old/；每個新版本用新檔名（_v1、_v2）。

## old/（線上素材的備份）
- bg_stall_old.webp、bg_market_old.webp、bg_rechao_old.webp、bg_kitchen_old.webp、plate_old.webp、garlic_old.webp、stove_old.webp

## generated-raw/（生成原圖，含未採用）
- dining_bg_v1_raw.jpg、steel_counter_v1_raw.jpg、plate_porcelain_v1_raw.jpg、garlic_icon_v1_raw.jpg

## candidates/（所有候選）
- hud_*_v1：第一版 HUD，牌匾誤存成 3 倍尺寸（1812×174），未採用
- hud_*_v2：修正尺寸的 HUD
- card_glow_frame_gold_v1.png：光暈太弱，未採用

## final/（建議的最終素材）與預計替換的線上檔案
| 檔案 | 尺寸 | 格式 | 預計用途 |
|---|---|---|---|
| hud_strip_green_v2.png | 720×76 | PNG RGB | 頂部 HUD 底條（目前由 p3.js buildHud 用 graphics 畫深咖啡色底＋紅條） |
| hud_plaque_parchment_v2.png | 604×58 | PNG RGBA | HUD 米色羊皮紙牌匾，放在 (8,7)，右側留給按鈕 |
| hud_btn_music_v2.png | 52×52 | PNG RGBA | 音樂鈕（目前是紅漆方牌＋畫出來的音符），中心 (W-92, 36) |
| hud_btn_pause_v2.png | 52×52 | PNG RGBA | 暫停鈕，中心 (W-34, 36) |
| bg_dining_warm_v1.webp | 1280×720 | WebP RGB | 取代 www/assets/bg_stall.webp（路邊攤用餐區背景） |
| counter_pass_steel_v1.webp | 720×128 | WebP RGB | 出菜檯底（目前 p2.js buildKitchen 用 graphics 畫，passH=128） |
| counter_work_steel_v1.webp | 720×683 | WebP RGB | 料理台／炒鍋區底（目前 graphics 畫，workTop 789 到 tabTop 1472） |
| counter_steel_full_v1.webp | 1024×576 | WebP RGB | 同一張不鏽鋼原圖的通用版本 |
| plate_porcelain_v1.webp | 298×186 | WebP RGBA | 升級瓷盤：建議新增材質鍵（例如 plate_porcelain）並寫進 NM.VESSEL_SKIN.plate 的升級等級，不要直接取代 plate.webp（否則未升級的盤子也會變） |
| garlic_icon_v1.webp | 188×146 | WebP RGBA | 取代 www/assets/garlic.webp（蒜頭：整顆蒜頭＋剝好的蒜瓣） |
| card_glow_frame_gold_v2.png | 128×128 | PNG RGBA | 下一個需要的食材卡金色光暈框，九宮格拉伸用，中間透明 |

## mock/（合成到實際遊戲畫面的檢查圖）
- cmp_all_before_after_v1.png：全部一起套用，修改前／後
- cmp_dining_seated_v1.png：用餐背景，有客人與桌上的菜
- mock_hud_zoom_v1.png、mock_hud_zoom_v2.png：HUD 放大
- render_steel_v1b.png：不鏽鋼檯面
- cmp_plate_garlic_v1.png、cmp_plate_food_v1b.png：瓷盤（空盤、放菜）
- cmp_garlic_right_v1.png：蒜頭圖示
- glow_chk_v1.png、glow_chk_v2.png：光暈框
- tool_*：產生與合成用的腳本
