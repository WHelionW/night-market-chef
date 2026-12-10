# 出菜器皿盤點（改圖／改程式前）

夜市小廚每一道「會裝盤上桌的菜」的圖檔、目前畫進圖裡的器皿、以及統一後要由遊戲畫的器皿。

## 器皿規則（只依 data.js 裡真正存在的菜）

遊戲裡沒有麵、沒有麵湯。器皿只分四種：

| 器皿 | 何時用 | 素材 |
|---|---|---|
| **plate 盤** | 炒鍋熱炒、炒飯、涼拌、炸物（跟熱炒同一套 inset 0.70 置中） | 沿用 `plate.webp`（紅回紋瓷盤）。瓷盤升級之後可換 skin，這次不改外觀 |
| **bowl 碗** | 湯（蒜頭蛤蜊湯、鮮蚵湯） | 新圖 `vessel_bowl.webp`（湯碗空碗）＋ `vessel_bowl_front.webp` 近側唇 |
| **steamer 蒸籠** | 蒸籠台所有菜 | 沿用 `steamer.webp` 的竹蒸籠（`vessel_steamer.webp`）＋ `vessel_steamer_front.webp` 近側唇 |
| **claypot 砂鍋** | 羊肉爐、麻油羊肉爐 | 沿用 `stewpot.webp` 開口砂鍋（`vessel_claypot.webp`）＋ `vessel_claypot_front.webp` 近側唇 |

不畫器皿：

- 飲料（冰啤酒、生啤酒、汽水、青草茶、冬瓜茶、台啤金牌、快樂水）— 用瓶子／杯子本身
- 「自助白飯」是外場電鍋升級（`ricecooker.webp`），不是出菜檯上的菜，不新增器皿

出菜檯空格永遠畫空盤；菜放上去時，**同一個** sprite 換成該菜的器皿。盤類食物置中佔 0.70（熱炒現況，不要改）。蒸籠／湯碗／砂鍋食物坐在內緣井，再疊前緣唇，看起來在器皿裡而不是浮在上面。絕不畫兩層完整器皿。

乾淨餐具共用一池：不論盤／碗／蒸籠／砂鍋，裝盤扣 1、洗碗加 1。髒的回收堆疊畫對應器皿。自助白飯仍是電鍋升級，不是出菜檯上的菜。

`NM.vesselOf(dish)` 在菜沒寫 `vessel` 欄時仍依 station／炒飯／湯推導（舊存檔只有菜 id，沒有器皿欄，照樣能開）。

---

## 全表

`station`＝料理台。`baked`＝圖檔現在畫進去的器皿。`target`＝統一後遊戲要畫的器皿。

### 炒鍋 · 熱炒 → plate

| 檔名 | 菜名 | 台 | 圖裡的器皿 | 目標 |
|---|---|---|---|---|
| `veg_ok.webp` | 炒空心菜 | wok | 無（菜堆） | plate |
| `dish_clam.webp` | 炒蛤蜊 | wok | 白橢圓盤 | plate |
| `cabbage_ok.webp` | 炒高麗菜 | wok | 無 | plate |
| `shrimp_ok.webp` | 胡椒蝦 | wok | 無（醬汁攤底，不是盤子） | plate |
| `dish_veg_garlic.webp` | 蒜炒空心菜 | wok | 無 | plate |
| `dish_hardclam_basil.webp` | 塔香海瓜子 | wok | 無 | plate |
| `dish_squid.webp` | 炒中卷 | wok | 無 | plate |
| `chive_ok.webp` | 蒼蠅頭 | wok | 無 | plate |
| `oyster_ok.webp` | 豆豉蚵仔 | wok | 無（醬汁攤底） | plate |
| `loofah_ok.webp` | 麻油炒絲瓜 | wok | 無 | plate |
| `dish_shrimp_garlic.webp` | 蒜香蝦 | wok | 無 | plate |
| `lamb_ok.webp` | 沙茶羊肉 | wok | 無 | plate |
| `hakka_ok.webp` | 客家小炒 | wok | 無 | plate |
| `dish_squid_basil.webp` | 三杯中卷 | wok | 無 | plate |
| `cuttle_ok.webp` | 五味花枝 | wok | 無 | plate |
| `dish_crab.webp` | 炒螃蟹 | wok | 無 | plate |
| `dish_crab_chili.webp` | 辣炒螃蟹 | wok | 無 | plate |
| `dish_lobster.webp` | 炒龍蝦 | wok | 無 | plate |
| `lobster_ok.webp` | 蒜蓉龍蝦 | wok | 無 | plate |
| `dish_cabbage_garlic.webp` | 蒜炒高麗菜 | wok | 白橢圓盤 | plate |
| `dish_veg_sacha.webp` | 沙茶空心菜 | wok | 白橢圓盤 | plate |
| `dish_clam_basil.webp` | 塔香蛤蜊 | wok | 白橢圓盤 | plate |
| `dish_hardclam_chili.webp` | 辛炒海瓜子 | wok | 白橢圓盤 | plate |
| `dish_squid_sacha.webp` | 沙茶中卷 | wok | 白橢圓盤 | plate |
| `dish_lamb_basil.webp` | 塔香羊肉 | wok | 白橢圓盤 | plate |
| `dish_cuttle_basil.webp` | 塔香花枝 | wok | 白橢圓盤 | plate |
| `dish_kf_sanxian.webp` | 塔香三鮮 | wok | 淺橢圓盤／醬緣 | plate |
| `dish_kf_sanbei.webp` | 三杯海陸 | wok | 淺橢圓盤 | plate |
| `dish_kf_shacha.webp` | 沙茶海陸雙拼 | wok | 淺橢圓盤 | plate |
| `dish_kf_hakka.webp` | 客家大鍋炒 | wok | 淺橢圓盤 | plate |
| `dish_kf_crab.webp` | 避風塘炒蟹 | wok | 無 | plate |

### 炒鍋 · 炒飯 → plate（跟涼拌／熱炒同一套）

| 檔名 | 菜名 | 台 | 圖裡的器皿 | 目標 |
|---|---|---|---|---|
| `dish_rice_garlic.webp` | 蒜香炒飯 | wok | 白橢圓盤 | plate |
| `dish_rice_cabbage.webp` | 高麗菜炒飯 | wok | 白橢圓盤 | plate |
| `dish_rice_shrimp.webp` | 蝦仁炒飯 | wok | 白橢圓盤 | plate |
| `dish_rice_squid_basil.webp` | 塔香中卷炒飯 | wok | 白橢圓盤 | plate |
| `dish_rice_lamb_sacha.webp` | 沙茶羊肉炒飯 | wok | 白橢圓盤 | plate |
| `dish_rice_crab.webp` | 蟹肉炒飯 | wok | 白橢圓盤 | plate |
| `dish_kf_rice.webp` | 海鮮總匯炒飯 | wok | 無（飯堆） | plate |

### 炸鍋 → plate

| 檔名 | 菜名 | 台 | 圖裡的器皿 | 目標 |
|---|---|---|---|---|
| `shrimp_fried.webp` | 鹹酥溪蝦 | fryer | 無 | plate |
| `oyster_fried.webp` | 鹹酥蚵仔 | fryer | 無 | plate |
| `cuttle_fried.webp` | 椒鹽花枝 | fryer | 無 | plate |
| `dish_f_squid_pepsalt.webp` | 椒鹽中卷 | fryer | 竹籃＋油紙 | plate |

### 蒸籠 → steamer

| 檔名 | 菜名 | 台 | 圖裡的器皿 | 目標 |
|---|---|---|---|---|
| `dish_s_clam.webp` | 清蒸蛤蜊 | steamer | 白橢圓盤 | steamer |
| `dish_s_shrimp_garlic.webp` | 蒜蓉蒸蝦 | steamer | 白橢圓盤 | steamer |
| `dish_s_squid_wuwei.webp` | 五味中卷 | steamer | 白橢圓盤 | steamer |
| `dish_s_crab.webp` | 清蒸螃蟹 | steamer | 白橢圓盤 | steamer |
| `dish_s_lobster_garlic.webp` | 蒜蓉蒸龍蝦 | steamer | 白橢圓盤 | steamer |

### 燉鍋 · 湯 → bowl

| 檔名 | 菜名 | 台 | 圖裡的器皿 | 目標 |
|---|---|---|---|---|
| `dish_st_clam_garlic.webp` | 蒜頭蛤蜊湯 | stew | 白瓷碗 | bowl |
| `dish_st_oyster.webp` | 鮮蚵湯 | stew | 白瓷碗 | bowl |

### 燉鍋 · 爐 → claypot

| 檔名 | 菜名 | 台 | 圖裡的器皿 | 目標 |
|---|---|---|---|---|
| `dish_st_lamb.webp` | 羊肉爐 | stew | 砂鍋＋木墊 | claypot |
| `dish_st_lamb_sesame.webp` | 麻油羊肉爐 | stew | 砂鍋＋木墊 | claypot |

### 涼拌 → plate

這六張就是「雙層盤子」的來源：菜圖已含紅回紋盤，出菜檯又再畫一個空盤。

| 檔名 | 菜名 | 台 | 圖裡的器皿 | 目標 |
|---|---|---|---|---|
| `dish_c_cucumber_sesame.webp` | 涼拌小黃瓜 | cold | 紅回紋盤（與 `plate.webp` 同款） | plate |
| `dish_c_tofu_soy.webp` | 皮蛋豆腐 | cold | 紅回紋盤 | plate |
| `dish_c_kelp_chili.webp` | 涼拌海帶絲 | cold | 紅回紋盤 | plate |
| `dish_c_dougan.webp` | 滷豆干 | cold | 紅回紋盤 | plate |
| `dish_c_bamboo_garlic.webp` | 涼拌竹筍 | cold | 紅回紋盤 | plate |
| `dish_c_kouji_chili.webp` | 口水雞 | cold | 紅回紋盤 | plate |

### 飲料（不畫器皿）

| 檔名 | 名稱 | 備註 |
|---|---|---|
| `beer_open.webp` | 冰啤酒 | 瓶子 |
| `draft_mug.webp` | 生啤酒 | 杯 |
| `d_soda.webp` | 汽水 | 瓶子 |
| `d_grasstea.webp` | 青草茶 | 杯子 |
| `d_melontea.webp` | 冬瓜茶 | 杯子 |
| `d_goldbeer.webp` | 台啤金牌 | 瓶子 |
| `d_cola.webp` | 快樂水 | 瓶子 |

這些圖出現在：出菜檯、點菜單氣泡、點單大圖、食譜書、升級／練習卡、客人桌上、結算招牌卡。

---

## 數量（改前／改後）

57 道會裝盤的菜（`NM.DISHES` 扣掉冰啤酒、生啤酒）。飲料 7 種另計。

| 器皿 | 圖檔現在畫進去（改前） | 遊戲要畫（改後） |
|---|---|---|
| plate（白盤／紅回紋盤／淺橢圓盤） | 29 | 48（熱炒 31＋炒飯 7＋炸 4＋涼 6） |
| bowl | 2（兩道湯） | 2（蒜頭蛤蜊湯、鮮蚵湯） |
| steamer | 0 | 5 |
| claypot | 2 | 2 |
| basket 竹籃 | 1（椒鹽中卷） | 0（改放盤） |
| 無（只有食物） | 23 | 57（所有菜圖＝食物，器皿另外畫） |

改前「圖裡有器皿」＝ 29＋2＋2＋1 ＝ **34** 張會跟出菜檯空盤疊兩層。
改後菜圖全部食物、器皿只畫一次。
