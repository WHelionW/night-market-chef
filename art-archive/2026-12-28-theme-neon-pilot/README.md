# 2026-12-28 主題研究與霓虹夜市試做歸檔

本資料夾保存兩款非預設主題的研究板、現況主題截圖，以及 `neon` 霓虹夜市試做的生成圖、去背稿、對照圖與 CSS 原型。這些試做沒有接進遊戲程式。

未收錄 `theme-refs/photos/` 的第三方參考照片，以及下載腳本與文字清單。

## 研究板與現況

- `current_themes_audit.png`：現有主題總覽
- `theme_1_taiwan_moodboard.png`、`theme_2_taiwan_moodboard.png`：兩款台灣主題研究板
- `_contact_neon.png`、`_contact_retro.png`：霓虹與復古參考聯絡表
- `current/`：燈籠、霓虹、復古三套現況畫面，以及 `bg_tint_compare.png`

## neon-pilot/

- `final/theme_neon_overlay.png` / `.webp`：第一版霓虹疊圖
- `raw/neon_overlay_attempt1.jpg`、`raw/neon_overlay_attempt2.jpg`、`raw/neon_overlay_attempt2_keyed.png`、`raw/overlay_signs_shrunk.png`
- `neon_store_preview.png`
- `neon_ui_compare_1_menus.png`、`neon_ui_compare_2_play_and_result.png`
- `ui-preview/`：390×664 前後對照截圖（`old_*` 與 `new_*`）
- `neon_theme_preview.css`：霓虹主題 CSS 原型，未接入遊戲

## neon-pilot/v2/

- `final/theme_neon_overlay_v2.png` / `.webp`
- `neon_v2_compare_rechao.png`、`neon_v2_compare_stall.png`
- `raw/audit_rechao_bubble.png`、`raw/audit_stall_bubble.png`
- `raw/keyed_on_dark.png`、`raw/keyed_on_dark_wok_bright.png`
- `raw/neon_v2_overlay_attempt1.jpg`
- `raw/overlay_v2_keyed_before_wok_brighten.png`

## neon-pilot/v3-dirB/

方向 B 試作：霓虹夜市裝潢「整店變身」。只在暫存副本注入預覽，沒有改遊戲程式。店面背景改成深靛藍夜色並保留暖光，沿用 v2 手繪紅／青雙管屋簷霓虹；因為營業畫面的客人號碼牌與「看菜單…」就在屋簷下方，燈管改成壓扁後貼在頂欄下緣。左右保留霓虹生啤杯與鍋火，右側鍋火已放大、提亮。吧台改成深靛藍加青藍／琥珀邊線，並沿用腳底貼齊橫條、桌腳藏在橫條後面的座位對位。廚房的點單列、做法列（「等客人點菜…」）、出菜檯、料理台磁磚、右側醬料架底板與底部分頁列改成深靛藍配細霓虹邊；頂欄改成深藍底加紅／青線。做法列標題改成霓虹黃，步驟小卡維持白底深字以保持清楚。

- `neon_dirB_compare_stall.png`、`neon_dirB_compare_rechao.png`：390×664 全畫面上下對照（上：方向 B；下：預設原版）
- `final/`：同上兩張對照圖、右側鍋火放大提亮後的疊圖 `theme_neon_overlay_v3dirB.png` / `.webp`、暫存副本用的注入腳本 `neon_dirB_preview_inject.js`
- `raw/`：預設原版截圖 `default_*`、方向 B 截圖 `dirB_*`，以及早期尚未有客人入座的底圖 `base_*`、`base_seated_*`

## neon-pilot/v4-dirB2/

方向 B 第二版試作：依店主意見「請使用PR中的新背景重新繪製」「UI變化差異不大，裝潢升級誘因不足」，改用 PR #37 的新店面背景重做整店霓虹變身，並加強廚房與 UI 的差異。只在暫存副本注入預覽，沒有改遊戲程式。暫存副本的 bg_stall.webp md5 為 66700285f2b0c5360c2e549886ae1245、bg_rechao.webp md5 為 f48652f25f5a82f3ce9da69d1b226b88，與 PR #37 相同。

- 店面：以 PR #37 的 bg_stall、bg_rechao 為底，重繪成霓虹夜景版本（`final/bg_stall_neon_1280x720.png`、`final/bg_rechao_neon_1280x720.png`，遊戲用 webp 同放在 `final/`）。
- 廚房：深藍色亮面磁磚牆、左右直立紅／青霓虹管、爐台下方霓虹光暈、深色出菜檯。右側沙拉油醬料架改成四邊完整的琥珀霓虹框，完全在畫面內，右邊距與左邊空心菜卡片相近。
- UI：頂欄改成霓虹招牌框；做法列改成琥珀霓虹燈箱；吧台改成黑玻璃加紅／青雙霓虹管；火力列加青色霓虹外框；底部分頁列改深藍，選中的分頁改成深色加琥珀發光框。另有爐台光暈的緩慢呼吸效果，靜態截圖看不出來。
- `neon_dirB2_compare_stall.png`、`neon_dirB2_compare_rechao.png`：390×664 全畫面上下對照（上：新版；下：預設原版，PR #37 新背景）。
- `neon_dirB2_store_closeup_stall.png`、`neon_dirB2_store_closeup_rechao.png`：店面特寫對照。
- `raw/`：兩張重繪原稿、預設原版截圖 `default_pr37_*`、第一輪試作 `dirB2_*_try1.png`、最終截圖 `dirB2_stall.png`、`dirB2_rechao.png`。
- `final/neon_dirB2_preview_inject.js`：暫存副本用的注入腳本。
