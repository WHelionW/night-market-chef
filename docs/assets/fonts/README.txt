nmbrush.woff — 書法標題字（v5.3.4 起換回 v5.3 以前的原版；橫幅大標題、結算等級、遊戲內書法字）
來源：Yuji Boku（Copyright 2021 The Yuji Project Authors, https://github.com/Kinutafontfactory/Yuji ；Google Fonts ofl/yujiboku）
授權：SIL Open Font License 1.1（全文見 OFL.txt），無保留字型名稱（Reserved Font Name）。
修改：只保留遊戲用到的字（subset）；「鑊 囉 啤 烊」原字型沒有，用同字型的既有筆畫裁切合併而成。
      v5.3.4 拿掉日文字形的「值（値）房（戸）練（東）」→ 這三個字改由系統字（PingFang TC）顯示。
      v6.0.3：補齊開店橫幅／特殊日說明會用到的字（含數字與 %：；，、）；Yuji Boku 沒有的「桌、丟、趕」用同字型部件組合。
      子集沒有的字一律由系統字顯示（不會缺字）。分頁、按鈕、商品名、對話框等介面文字直接用系統字。
      重做子集：YUJI_TTF=YujiBoku-Regular.ttf python3 tools/subset_nmbrush.py
修改後的字型同樣依 OFL 1.1 釋出，可自由隨遊戲散布、可商用，但不可單獨販售字型檔。
製作腳本：`tools/subset_nmbrush.py`（需 Yuji Boku Regular TTF；可設 `YUJI_TTF=`）。舊的 compose.py／subset.py 在 /workspace/nmc-art/fonts/。
（v5.3.1～v5.3.3 用過的 Reggae One 子集已不載入，留在 tools/v531/fonts_ref/ 參考。）

首頁招牌標題「台式 熱炒王」與「開店！」按鈕（assets/logo.webp、assets/btn_open.webp，v5.3.3 起）：
  字型 IZUMOJI 十六島（太筆の勢い字）0.3.7，合同会社Robse，https://izumoji.robse.jp/fonts/uppurui
  利用條件 https://izumoji.robse.jp/license ：商用免費、可用於ロゴ／圖片、不需署名；字型檔不可再散布、不可改造散布；
  嵌入 App／遊戲讓使用者能輸入文字的用法需另洽。→ 本專案只放「預先畫好的圖片」，不附字型檔。
  招牌上的小字（現炒／宵夜／營業中／生猛海鮮・冰啤酒）用 Reggae One（OFL，見上）。
  產生腳本 tools/v531/signboard.py（字型請自行從 https://izumoji.robse.jp/download 下載）：
    python3 tools/v531/signboard.py www/assets/logo.webp <IzumojiUppurui-Regular.ttf> www/assets/btn_open.webp
  還原舊版：tools/v531/logo_reggae_lightbox_revert.webp（v5.3.2 Reggae 亮面燈箱）
