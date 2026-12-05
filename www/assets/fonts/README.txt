nmsign.woff2 — 招牌字（v5.3.1 起；首頁招牌、按鈕、標題、結算、遊戲內橫幅與鑊氣印章。CSS family 名稱沿用 "NMBrush"）
來源：Reggae One（Copyright 2020 The Reggae Project Authors, https://github.com/fontworks-fonts/Reggae ；Google Fonts ofl/reggaeone）
授權：SIL Open Font License 1.1（全文見 OFL.txt），沒有保留字型名稱（Reserved Font Name），可商用、可隨遊戲散布，不可單獨販售字型檔。
涵蓋：已用 fontTools 檢查遊戲用到的繁體字。Reggae One 原本沒有的字處理方式：
  - 用同字型既有筆畫裁切合併：鑊（鋼＋獲）、囉（唱＋羅）、啤（唱＋碑）、烊（炒＋洋）、卡（上＋下）、魷（鮮＋就）、蚵（蝦＋河）、螃（蝦＋旁）、豉（頭＋枝）
  - 對應到字型裡的日文同源字形：值→値、每→毎、黃→黄、內→内、戶→戸、產→産、說→説、絕→絶、緣→縁、擊→撃、錄→録、溫→温、狀→状、步→歩
  - 只出現在對話/說明小字的少數字（例如 咖啡、桌、貓）不在子集裡，瀏覽器會自動用系統字補上；標題與按鈕都已涵蓋。
修改：只保留遊戲用到的約 1,100 字（subset，woff2 約 125 KB，font-display: swap，不擋首頁顯示）。修改後同樣依 OFL 1.1 釋出。
首頁招牌圖 assets/logo.webp 與開店鈕 assets/btn_open.webp 是用同一字型預先畫成圖片（加上墨跡/飛白效果），首頁不用等字型下載。
製作腳本：/workspace/nmc-art/fonts/compose_reggae.py、subset_sign.py；/workspace/nmc-art/v531/logo.py、paper.py（tools/v531/ 有副本）
v5.3 以前使用的 Yuji Boku（OFL 1.1）子集 nmbrush.woff 已移除。

首頁招牌標題「台式 熱炒王」與「開店！」按鈕（assets/logo.webp、assets/btn_open.webp，v5.3.3 起）：
  字型 IZUMOJI 十六島（太筆の勢い字）0.3.7，合同会社Robse，https://izumoji.robse.jp/fonts/uppurui
  利用條件 https://izumoji.robse.jp/license ：商用免費、可用於ロゴ／圖片、不需署名；字型檔不可再散布、不可改造散布；
  嵌入 App／遊戲讓使用者能輸入文字的用法需另洽。→ 本專案只放「預先畫好的圖片」，不附字型檔。
  招牌上的小字（現炒／宵夜／營業中／生猛海鮮・冰啤酒）用 Reggae One（OFL，見上）。
  產生腳本 tools/v531/signboard.py（字型請自行從 https://izumoji.robse.jp/download 下載）：
    python3 tools/v531/signboard.py www/assets/logo.webp <IzumojiUppurui-Regular.ttf> www/assets/btn_open.webp
  還原舊版：tools/v531/logo_reggae_lightbox_revert.webp（v5.3.2 Reggae 亮面燈箱）
