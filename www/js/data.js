/* 台式熱炒王 v3 — 遊戲資料表（數值平衡請改這裡；說明見 ECONOMY.md） */
(function () {
  const NM = (window.NM = {});

  // 每天營業 180 秒（約 3 分鐘）
  NM.DAY_LEN = 180;

  // 廚師階級（XP）：一天約 40～120 XP
  NM.RANKS = [
    { name: '學徒', xp: 0 },
    { name: '二廚', xp: 150 },
    { name: '主廚', xp: 600 },
    { name: '大廚', xp: 1500 },
    { name: '總舖師', xp: 3200 },
    { name: '熱炒之王', xp: 6000 },
  ];

  // 食材：t＝中火炒到「剛好熟」秒數，wp＝完美區間秒數，wo＝過熟到燒焦的秒數
  // box：tank 水族箱 / basket 竹籃；fry：可以下炸鍋
  NM.ING = {
    veg:      { name: '空心菜', t: 3.0, wp: 6.0, wo: 4.0, box: 'basket' },
    clam:     { name: '蛤蜊',   t: 3.8, wp: 6.0, wo: 4.0, steam: true, stew: true, box: 'tank' },
    cabbage:  { name: '高麗菜', t: 3.4, wp: 6.0, wo: 4.0, box: 'basket' },
    shrimp:   { name: '鮮蝦',   t: 3.4, wp: 5.5, wo: 4.0, steam: true, box: 'tank', fry: true },
    hardclam: { name: '海瓜子', t: 3.6, wp: 5.5, wo: 3.8, steam: true, box: 'tank' },
    squid:    { name: '中卷',   t: 4.0, wp: 5.0, wo: 3.6, steam: true, box: 'basket', fry: true },
    chive:    { name: '韭菜花絞肉', t: 3.6, wp: 5.0, wo: 3.6, box: 'basket' },
    oyster:   { name: '蚵仔',   t: 3.6, wp: 5.0, wo: 3.4, stew: true, box: 'basket', fry: true },
    loofah:   { name: '絲瓜',   t: 3.8, wp: 5.0, wo: 3.4, box: 'basket' },
    lamb:     { name: '羊肉',   t: 4.2, wp: 4.6, wo: 3.2, stew: true, box: 'basket' },
    hakka:    { name: '客家小炒料', t: 4.4, wp: 4.6, wo: 3.2, box: 'basket' },
    cuttle:   { name: '花枝',   t: 4.2, wp: 4.6, wo: 3.2, box: 'basket', fry: true },
    crab:     { name: '螃蟹',   t: 5.0, wp: 4.6, wo: 3.2, steam: true, box: 'tank' },
    // v5 炒飯：白飯（從櫃檯飯鍋盛）先下鍋，再加一樣已有的料（蝦、高麗菜、羊肉、中卷、螃蟹）＋調味；要多翻 4 下
    rice:     { name: '白飯',   t: 4.6, wp: 5.0, wo: 3.4, box: 'basket', toss: 4, binImg: 'ricecooker' },
    lobster:  { name: '龍蝦',   t: 5.6, wp: 4.4, wo: 3.0, steam: true, box: 'tank' },
    // 涼拌小菜：預先備好、冷藏櫃拿 → 淋醬／ garnished → 裝盤（沒有火候）
    cucumber: { name: '小黃瓜', t: 0, wp: 99, wo: 99, box: 'cold' },
    tofu:     { name: '豆腐',   t: 0, wp: 99, wo: 99, box: 'cold' },
    kelp:     { name: '海帶絲', t: 0, wp: 99, wo: 99, box: 'cold' },
    dougan:   { name: '滷豆干', t: 0, wp: 99, wo: 99, box: 'cold' },
    bamboo:   { name: '竹筍',   t: 0, wp: 99, wo: 99, box: 'cold' },
    kouji:    { name: '雞肉',   t: 0, wp: 99, wo: 99, box: 'cold' },
  };
  // 調味料
  NM.SEASON = {
    garlic:  { name: '蒜頭' },
    basil:   { name: '九層塔' },
    chili:   { name: '辣椒' },
    sesame:  { name: '麻油' },
    sacha:   { name: '沙茶醬' },
    wuwei:   { name: '五味醬' },
    pepsalt: { name: '胡椒鹽' },
    soy:     { name: '醬油' },
  };

  NM.SEASON_DRAG_K = 1.25;   // 拖曳中的調味料＝料理台上圖示 ×1.25（再加上拿起來的 1.08 彈跳）
  NM.SEASON_DRAG_BOX = 84;   // 拖曳中的調味料最長邊（遊戲座標），瓶子和碗裝的看起來一樣大
  NM.SEASON_DRAG_BOTTLE_H = 64;   // v7.0.8：細長瓶（高 > 寬 1.5 倍）拖曳時的高度上限，和蒜頭碗（約 84×65）同量級

  // 烹飪設備（料理會指定需要哪種設備）
  NM.STATIONS = {
    wok:     { name: '炒鍋', desc: '翻炒、火候、鑊氣。熱炒的靈魂。' },
    fryer:   { name: '炸鍋', desc: '放籃下鍋 → 看油溫冒泡 → 金黃時起鍋 → 甩油 → 撒胡椒鹽。' },
    steamer: { name: '蒸籠', desc: '食材放進蒸籠 → 蓋上蓋子等蒸氣 → 看到綠色區間打開、裝盤。不用翻，但蒸過頭會乾掉。' },
    stew:    { name: '燉鍋', desc: '食材放進砂鍋慢慢燉 → 時間比較長、可以同時照顧其他鍋 → 燉好再端出。' },
    cold:    { name: '涼拌台', desc: '從冷藏櫃拿出備好的小菜 → 淋醬或撒配料 → 裝盤。不用開火，出餐最快。' },
  };

  // 料理：station 設備；cost＝食譜價（0＝開店就會）；rank＝需要階級；premium＝付費食譜包可提前解鎖
  NM.DISHES = [
    { id: 'veg',            station: 'wok',   ing: 'veg',      season: null,      name: '炒空心菜',   price: 70, rank: 0, cost: 0 },
    { id: 'clam',           station: 'wok',   ing: 'clam',     season: null,      name: '炒蛤蜊',     price: 105, rank: 0, cost: 0 },
    { id: 'beer',           station: null,    ing: null,       season: null,      name: '冰啤酒',     price: 55,  rank: 0, cost: 0, beer: true, alcohol: true },
    { id: 'd_draft',        station: null,    ing: null,       season: null,      name: '生啤酒',     price: 70,  rank: 0, cost: 0, beer: true, tap: true, alcohol: true, img: 'draft_mug' },
    { id: 'cabbage',        station: 'wok',   ing: 'cabbage',  season: null,      name: '炒高麗菜',   price: 75, rank: 0, cost: 600 },
    { id: 'shrimp',         station: 'wok',   ing: 'shrimp',   season: null,      name: '胡椒蝦',     price: 110, rank: 0, cost: 1200 },
    { id: 'veg_garlic',     station: 'wok',   ing: 'veg',      season: 'garlic',  name: '蒜炒空心菜', price: 90, rank: 1, cost: 1500 },
    { id: 'hardclam_basil', station: 'wok',   ing: 'hardclam', season: 'basil',   name: '塔香海瓜子', price: 125, rank: 1, cost: 2500 },
    { id: 'f_shrimp_pepsalt', station: 'fryer', ing: 'shrimp', season: 'pepsalt', name: '鹹酥溪蝦',   price: 135, rank: 1, cost: 0, needs: 'fryer' },
    { id: 'squid',          station: 'wok',   ing: 'squid',    season: null,      name: '炒中卷',     price: 120, rank: 1, cost: 3000 },
    { id: 'chive_chili',    station: 'wok',   ing: 'chive',    season: 'chili',   name: '蒼蠅頭',     price: 110, rank: 1, cost: 3500 },
    { id: 'oyster',         station: 'wok',   ing: 'oyster',   season: null,      name: '豆豉蚵仔',   price: 135, rank: 2, cost: 4500 },
    { id: 'f_oyster_pepsalt', station: 'fryer', ing: 'oyster', season: 'pepsalt', name: '鹹酥蚵仔',   price: 145, rank: 2, cost: 5000, needs: 'fryer' },
    { id: 'loofah_sesame',  station: 'wok',   ing: 'loofah',   season: 'sesame',  name: '麻油炒絲瓜', price: 110, rank: 2, cost: 4000 },
    { id: 'shrimp_garlic',  station: 'wok',   ing: 'shrimp',   season: 'garlic',  name: '蒜香蝦',     price: 140, rank: 2, cost: 5500 },
    { id: 'lamb_sacha',     station: 'wok',   ing: 'lamb',     season: 'sacha',   name: '沙茶羊肉',   price: 155, rank: 2, cost: 7000 },
    { id: 'hakka',          station: 'wok',   ing: 'hakka',    season: null,      name: '客家小炒',   price: 155, rank: 3, cost: 9000 },
    { id: 'squid_basil',    station: 'wok',   ing: 'squid',    season: 'basil',   name: '三杯中卷',   price: 170, rank: 3, cost: 10000 },
    { id: 'cuttle_wuwei',   station: 'wok',   ing: 'cuttle',   season: 'wuwei',   name: '五味花枝',   price: 175, rank: 3, cost: 12000 },
    { id: 'f_cuttle_pepsalt', station: 'fryer', ing: 'cuttle', season: 'pepsalt', name: '椒鹽花枝',   price: 180, rank: 3, cost: 12000, needs: 'fryer' },
    { id: 'crab',           station: 'wok',   ing: 'crab',     season: null,      name: '炒螃蟹',     price: 210, rank: 4, cost: 18000, premium: true },
    { id: 'crab_chili',     station: 'wok',   ing: 'crab',     season: 'chili',   name: '辣炒螃蟹',   price: 240, rank: 4, cost: 24000, premium: true },
    { id: 'lobster',        station: 'wok',   ing: 'lobster',  season: null,      name: '炒龍蝦',     price: 295, rank: 5, cost: 36000, premium: true },
    { id: 'lobster_garlic', station: 'wok',   ing: 'lobster',  season: 'garlic',  name: '蒜蓉龍蝦',   price: 335, rank: 5, cost: 48000, premium: true },
    // v5 同食材多變化：用已有的食材＋調味料組出新菜（不增加食材種類，欄位不用多翻頁）
    { id: 'cabbage_garlic', station: 'wok',   ing: 'cabbage',  season: 'garlic',  name: '蒜炒高麗菜', price: 90,  rank: 1, cost: 1800 },
    { id: 'veg_sacha',      station: 'wok',   ing: 'veg',      season: 'sacha',   name: '沙茶空心菜', price: 95,  rank: 1, cost: 2000 },
    { id: 'clam_basil',     station: 'wok',   ing: 'clam',     season: 'basil',   name: '塔香蛤蜊',   price: 120, rank: 1, cost: 2200 },
    { id: 'hardclam_chili', station: 'wok',   ing: 'hardclam', season: 'chili',   name: '辛炒海瓜子', price: 135, rank: 2, cost: 4200 },
    { id: 'squid_sacha',    station: 'wok',   ing: 'squid',    season: 'sacha',   name: '沙茶中卷',   price: 145, rank: 2, cost: 5000 },
    { id: 'f_squid_pepsalt', station: 'fryer', ing: 'squid',   season: 'pepsalt', name: '椒鹽中卷',   price: 150, rank: 2, cost: 6000, needs: 'fryer' },
    { id: 'lamb_basil',     station: 'wok',   ing: 'lamb',     season: 'basil',   name: '塔香羊肉',   price: 165, rank: 3, cost: 9000 },
    { id: 'cuttle_basil',   station: 'wok',   ing: 'cuttle',   season: 'basil',   name: '塔香花枝',   price: 180, rank: 3, cost: 11000 },
    { id: 's_lobster_garlic', station: 'steamer', ing: 'lobster', season: 'garlic', name: '蒜蓉蒸龍蝦', price: 360, rank: 5, cost: 52000, needs: 'steamer', premium: true },
    // v5 炒飯家族（炒鍋）：白飯＋已有的料＋調味；翻炒要 4 下
    { id: 'rice_garlic',      station: 'wok', ing: 'rice', season: 'garlic', name: '蒜香炒飯',     price: 85,  rank: 0, cost: 1200 },
    { id: 'rice_cabbage',     station: 'wok', ing: 'rice', add: 'cabbage', season: null, name: '高麗菜炒飯', price: 95,  rank: 1, cost: 1600 },
    { id: 'rice_shrimp',      station: 'wok', ing: 'rice', add: 'shrimp',  season: null, name: '蝦仁炒飯',   price: 120, rank: 1, cost: 2800 },
    { id: 'rice_squid_basil', station: 'wok', ing: 'rice', add: 'squid',   season: 'basil', name: '塔香中卷炒飯', price: 140, rank: 2, cost: 4800 },
    { id: 'rice_lamb_sacha',  station: 'wok', ing: 'rice', add: 'lamb',    season: 'sacha', name: '沙茶羊肉炒飯', price: 160, rank: 3, cost: 8500 },
    { id: 'rice_crab',        station: 'wok', ing: 'rice', add: 'crab',    season: null, name: '蟹肉炒飯',   price: 230, rank: 4, cost: 22000, premium: true },
    // v5 蒸籠：贈送「清蒸蛤蜊」；其餘靠階級＋食譜費
    { id: 's_clam',          station: 'steamer', ing: 'clam',   season: null,      name: '清蒸蛤蜊',   price: 125, rank: 1, cost: 0, needs: 'steamer' },
    { id: 's_shrimp_garlic', station: 'steamer', ing: 'shrimp', season: 'garlic',  name: '蒜蓉蒸蝦',   price: 160, rank: 2, cost: 6000, needs: 'steamer' },
    { id: 's_squid_wuwei',   station: 'steamer', ing: 'squid',  season: 'wuwei',   name: '五味中卷',   price: 150, rank: 2, cost: 6500, needs: 'steamer' },
    { id: 's_crab',          station: 'steamer', ing: 'crab',   season: null,      name: '清蒸螃蟹',   price: 265, rank: 4, cost: 26000, needs: 'steamer', premium: true },
    // v5 燉鍋：贈送「蒜頭蛤蜊湯」
    { id: 'st_clam_garlic',  station: 'stew',  ing: 'clam',   season: 'garlic',  name: '蒜頭蛤蜊湯', price: 140, rank: 2, cost: 0, needs: 'stew' },
    { id: 'st_oyster',       station: 'stew',  ing: 'oyster', season: null,      name: '鮮蚵湯',     price: 155, rank: 3, cost: 8000, needs: 'stew' },
    { id: 'st_lamb',         station: 'stew',  ing: 'lamb',   season: null,      name: '羊肉爐',     price: 180, rank: 3, cost: 11000, needs: 'stew' },
    { id: 'st_lamb_sesame',  station: 'stew',  ing: 'lamb',   season: 'sesame',  name: '麻油羊肉爐', price: 200, rank: 4, cost: 16000, needs: 'stew' },
    // 涼拌小菜：冷藏櫃拿現成＋淋醬（1～3 下），便宜、快、配熱炒
    { id: 'c_cucumber_sesame', station: 'cold', ing: 'cucumber', season: 'sesame', name: '涼拌小黃瓜', price: 50, rank: 0, cost: 0, needs: 'cold' },
    { id: 'c_tofu_soy',        station: 'cold', ing: 'tofu',     season: 'soy',    name: '皮蛋豆腐',   price: 55, rank: 1, cost: 0, needs: 'cold' },
    { id: 'c_kelp_chili',      station: 'cold', ing: 'kelp',     season: 'chili',  name: '涼拌海帶絲', price: 60, rank: 1, cost: 0, needs: 'cold' },
    { id: 'c_dougan',          station: 'cold', ing: 'dougan',   season: null,     name: '滷豆干',     price: 50, rank: 1, cost: 0, needs: 'cold' },
    { id: 'c_bamboo_garlic',   station: 'cold', ing: 'bamboo',   season: 'garlic', name: '涼拌竹筍',   price: 65, rank: 2, cost: 0, needs: 'cold' },
    { id: 'c_kouji_chili',     station: 'cold', ing: 'kouji',    season: 'chili',  name: '口水雞',     price: 80, rank: 2, cost: 0, needs: 'cold' },
  ];
  // 每七個遊戲日換季，營業限當季，學過的食譜可全年練習。
  NM.seasonAt = day => Math.floor((day - 1) / 7) % 4;
  NM.SEASONS = ['春・迎新','夏・海風','秋・賞月','冬・進補'];
  [
    ['hardclam','garlic','蒜香海瓜子'],
    ['clam','chili','辣炒蛤蜊'],
    ['squid','garlic','蒜香中卷'],
    ['rice','sesame','麻油炒飯']
  ].forEach(([ing,season,name],quarter) => NM.DISHES.push({
    id:ing+'_'+season, station:'wok', ing, season, name, quarter, rank:0, cost:0
  }));
  NM.DISH = {};
  NM.DISHES.forEach((d) => (NM.DISH[d.id] = d));
  NM.KEY_PREFIX = { fryer: 'f_', steamer: 's_', stew: 'st_', cold: 'c_' };
  NM.dishKey = (station, ing, season, add) => (NM.KEY_PREFIX[station] || '') + ing + (add ? '_' + add : '') + (season ? '_' + season : '');
  NM.RICE_ADD = ['shrimp', 'cabbage', 'lamb', 'squid', 'crab'];   // 可以加進炒飯的料（都是已有的食材）
  // v4：食譜費 ×1.3（四捨五入到 100）
  NM.DISHES.forEach((d) => (d.cost = Math.round((d.cost * 1.3) / 100) * 100));
  // 同食材不同調味的菜，用專屬圖示（點菜單上一眼分得出來）
  NM.DISH_ART = ['rice_garlic', 'rice_cabbage', 'rice_shrimp', 'rice_squid_basil', 'rice_lamb_sacha', 'rice_crab', 'cabbage_garlic', 'veg_sacha', 'clam_basil', 'hardclam_chili', 'squid_sacha', 'f_squid_pepsalt', 'lamb_basil', 'cuttle_basil', 's_lobster_garlic', 'clam', 'hardclam_basil', 'veg_garlic', 'shrimp_garlic', 'squid', 'squid_basil', 'crab', 'crab_chili', 'lobster', 's_clam', 's_shrimp_garlic', 's_squid_wuwei', 's_crab', 'st_clam_garlic', 'st_oyster', 'st_lamb', 'st_lamb_sesame', 'c_cucumber_sesame', 'c_tofu_soy', 'c_kelp_chili', 'c_dougan', 'c_bamboo_garlic', 'c_kouji_chili'];
  NM.dishImg = (d) => { if (!d) return 'plate'; if (d.tap) return d.img || 'draft_mug'; if (d.drink) return d.img || d.id; if (NM.DISH_ART.includes(d.id)) return `dish_${d.id}`; if (d.beer) return 'beer_open'; if (d.station === 'fryer') return `${d.ing}_fried`; return d.ing ? `${d.ing}_ok` : 'plate'; };
  // 菜圖只有食物；出菜時依類別在底下畫器皿。skin＝瓷盤升級（之後可換圖，這次外觀不變）
  // 熱炒裝盤：食物佔器皿 0.70、置中。炒飯／涼拌／炸物同一套。蒸籠／湯碗／砂鍋用內緣井＋前緣遮罩，讓食物坐在器皿裡。
  NM.FOOD_INSET = 0.70;
  NM.VESSEL_SKIN = {
    plate: ['plate', 'plate', 'plate'],
    bowl: ['vessel_bowl', 'vessel_bowl', 'vessel_bowl'],
    steamer: ['vessel_steamer', 'vessel_steamer', 'vessel_steamer'],
    claypot: ['vessel_claypot', 'vessel_claypot', 'vessel_claypot'],
  };
  // cx/cy/rx/ry＝內緣開口橢圓（佔顯示框 0–1）。食物 cover-scale 後裁進這顆橢圓，前緣 overlay 只畫外殼。
  // foodW/foodH＝井的外接框（= 2rx / 2ry）。fill＝略放大讓食物鋪滿開口（再裁掉溢出）。
  NM.VESSEL_WELL = {
    plate:   { inset: 0.70, dy: 0, front: null },
    bowl:    { cx: 0.50, cy: 0.445, rx: 0.390, ry: 0.275, foodW: 0.78, foodH: 0.55, fill: 1.02, foodClip: 0.96, front: 'vessel_bowl_front' },
    steamer: { cx: 0.50, cy: 0.340, rx: 0.380, ry: 0.238, foodW: 0.76, foodH: 0.476, fill: 1.10, foodClip: 1, front: 'vessel_steamer_front' },
    claypot: { cx: 0.50, cy: 0.318, rx: 0.342, ry: 0.190, foodW: 0.684, foodH: 0.38, fill: 1.12, foodClip: 1, front: 'vessel_claypot_front' },
  };
  NM.BROTH_TEX = { st_clam_garlic: 'broth_clam', st_oyster: 'broth_oyster', st_lamb: 'broth_lamb', st_lamb_sesame: 'broth_lamb_sesame' };
  NM.inferVessel = (d) => {
    if (!d || d.beer || d.drink) return null;
    const st = d.station || 'wok';
    if (st === 'steamer') return 'steamer';
    if (st === 'stew') return d.ing === 'lamb' ? 'claypot' : 'bowl';
    return 'plate';
  };
  NM.vesselOf = (d) => {
    if (!d || d.beer || d.drink) return null;
    return d.vessel || NM.inferVessel(d);
  };
  NM.vesselTex = (vessel, skin) => {
    const row = NM.VESSEL_SKIN[vessel] || NM.VESSEL_SKIN.plate;
    const i = Math.max(0, Math.min(row.length - 1, skin || 0));
    return row[i] || 'plate';
  };
  NM.vesselFront = (vessel) => {
    const w = NM.VESSEL_WELL[vessel];
    return (w && w.front) || null;
  };
  NM.vesselLayout = (pw, ph, vessel) => {
    const w = NM.VESSEL_WELL[vessel] || NM.VESSEL_WELL.plate;
    if (w.front) {
      return {
        foodW: pw * (w.foodW || (2 * w.rx)), foodH: ph * (w.foodH || (2 * w.ry)),
        foodDx: (w.cx - 0.5) * pw, foodDy: (w.cy - 0.5) * ph,
        foodFill: w.fill || 1,
        foodClip: w.foodClip || 1,
        wellCx: (w.cx - 0.5) * pw, wellCy: (w.cy - 0.5) * ph,
        wellRx: w.rx * pw, wellRy: w.ry * ph,
        front: w.front,
      };
    }
    const inset = w.inset != null ? w.inset : (NM.FOOD_INSET || 0.7);
    return { foodW: pw * inset, foodH: ph * inset, foodDx: 0, foodDy: (w.dy || 0) * ph, wellRx: 0, wellRy: 0, front: null };
  };
  NM.brothTex = (d) => {
    const id = d && (d.id || d.key);
    return (id && NM.BROTH_TEX[id]) || null;
  };

  // 場地
  // 店面等級（資料驅動：要加新等級只要在這裡加一列＋一張沒有文字的背景圖）
  // bg 背景圖、rate 客人量倍率、price 售價倍率、dishLoc＝需要這一級以上才能學的菜
  NM.LOCS = [
    { id: 'street', name: '路邊攤',       cost: 0,       rank: 0, price: 1.0,  rate: 1.0,  tm: 1.0,  bg: 'bg_stall',  tint: 0xffffff, desc: '三張破桌子，夢想從這裡開始。' },
    { id: 'market', name: '夜市攤位',     cost: 9500,   rank: 1, price: 1.2,  rate: 1.12, tm: 1.2,  bg: 'bg_market', tint: 0xffffff, desc: '人潮洶湧的夜市黃金攤位，客人更多。' },
    { id: 'rechao', name: '熱炒店',       cost: 38000,   rank: 3, price: 1.45, rate: 1.25, tm: 1.45, bg: 'bg_rechao', tint: 0xffffff, desc: '啤酒配熱炒，下班人潮擠滿整間店。' },
    { id: 'harbor', name: '海產餐廳',     cost: 98000,  rank: 4, price: 1.8,  rate: 1.38, tm: 1.8,  bg: 'bg_harbor', tint: 0xffffff, desc: '面海的海產餐廳，可以賣螃蟹、龍蝦！' },
    { id: 'chain',  name: '連鎖分店',     cost: 255000,  rank: 5, price: 2.1,  rate: 1.5,  tm: 2.1,  bg: 'bg_chain',  tint: 0xffffff, desc: '開分店了！明亮的品牌門市、開放式廚房，整天客滿。' },
    { id: 'hotel',  name: '飯店中餐廳',   cost: 750000,  rank: 5, price: 2.6,  rate: 1.6,  tm: 2.6,  bg: 'bg_hotel',  tint: 0xffffff, desc: '五星飯店的中餐廳：水晶燈、圓桌白桌巾，大客戶出手最闊綽。' },
  ];
  // 高級菜要有對應的店面才賣得出去
  NM.DISH_LOC = { crab: 3, crab_chili: 3, lobster: 3, lobster_garlic: 3, s_crab: 3 };

  // 飲料（買「飲料菜單」解鎖；未成年也有得喝）。alcohol＝酒精飲料，未成年不點
  NM.DRINKS = [
    { id: 'd_soda',     name: '汽水',     price: 35, lv: 0, alcohol: false },
    { id: 'd_grasstea', name: '青草茶',   price: 40, lv: 2, alcohol: false },
    { id: 'd_melontea', name: '冬瓜茶',   price: 40, lv: 3, alcohol: false },
    { id: 'd_goldbeer', name: '台啤金牌', price: 80, lv: 4, alcohol: true },
    { id: 'd_cola',     name: '快樂水',   price: 45, lv: 5, alcohol: false },
  ];
  NM.DRINKS.forEach((d) => (NM.DISH[d.id] = { id: d.id, name: d.name, price: d.price, beer: true, drink: true, alcohol: d.alcohol, img: d.id, station: null, ing: null }));

  // 行銷活動：買了只對「下一天營業」有效（一次性），客人變多、難度也跟著
  NM.MARKETING = [
    { id: 'flyer',      name: '發傳單',   cost: 600,   rank: 0, mul: 1.15, desc: '明天客人 +15%' },
    { id: 'checkin',    name: '打卡送小菜', cost: 2500, rank: 2, mul: 1.3,  desc: '明天客人 +30%，小費 +5%', tip: 0.05 },
    { id: 'influencer', name: '網紅來店', cost: 9000,  rank: 4, mul: 1.6,  desc: '明天客人 +60%，人潮爆滿！', tip: 0.08 },
  ];


  // 桌椅等級：cap＝每桌最多幾位客人（同桌一張點菜單，不會互相擋住）
  NM.TABLES = [
    { name: '夜市紅桌',   tex: 'tbl1_v725_deep', cap: 1, w: 120 }, // v7.0.25：桌面加深的新圖，舊圖 tbl1.webp 保留
    { name: '紅石面小吃桌', tex: 'tbl2', cap: 2, w: 150 },
    { name: '白鐵方桌',   tex: 'tbl3', cap: 4, w: 168 },
    { name: '格紋桌布包廂桌', tex: 'tbl4_v725_metal', cap: 6, w: 180, booth: true }, // v7.0.25：桌面加深的新圖，舊圖 tbl4.webp 保留
  ];
  // v5 桌椅三條升級線：樣子（上面 TABLES）、舒適度（椅子）、數量（依店面等級有上限）
  NM.CHAIRS = ['塑膠凳', '木椅', '靠背椅', '沙發座'];
  NM.CHAIR_FX = { pat: 0.06, tip: 0.02 };                 // 每級：耐心 +6%、小費 +2%
  NM.TABLE_N_CAP = [4, 4, 5, 5, 5, 5];                    // 各店面最多幾張桌（路邊攤／夜市 4、熱炒店以上 5）
  // v5 幫手：清潔阿姨（1 級收桌、洗碗；2 級起也收錢、小費 +5%→+10%）、外場幫手（1 級起收錢＋送菜、小費 +10%→+20%）
  NM.HELPER_TIP = { helper: [0, 0, 0.05, 0.10], waiter: [0, 0.10, 0.15, 0.20], cap: 0.25 };
  NM.helperTip = (up) => Math.min(NM.HELPER_TIP.cap, NM.HELPER_TIP.helper[up.helper || 0] + NM.HELPER_TIP.waiter[up.waiter || 0]);

  NM.THEMES = [
    { id: 'lantern', name: '紅燈籠（預設）', free: true },
    { id: 'neon', name: '霓虹夜市裝潢', product: 'decor_neon', tint: 0xe9d5ff },
    { id: 'retro', name: '古早紅白裝潢', product: 'decor_retro', tint: 0xfff1e0 },
  ];

  // 升級（金幣主要出口）。v6 起只有 autoPlate 有廣告折扣（adPct），其餘沒有
  const L = (arr) => (lv) => arr[lv];
  NM.UPGRADES = {
    // 廚房
    woks:      { cat: 'kitchen', name: '加開炒鍋', max: 3, cost: L([2500, 9000, 24000]), rank: L([0, 1, 2]), desc: (lv) => `炒鍋 ${1 + lv} → ${2 + lv} 口` },
    fryer:     { cat: 'kitchen', name: '炸鍋', max: 4, cost: L([6000, 12000, 24000, 45000]), rank: L([1, 2, 3, 4]), desc: (lv) => (lv ? `炸鍋 ${lv} → ${lv + 1} 口（2×2 排列）` : '新設備！解鎖炸物（附送食譜「鹹酥溪蝦」）') },
    steamer:   { cat: 'kitchen', name: '蒸籠', max: 4, cost: L([10000, 14000, 26000, 48000]), rank: L([2, 3, 4, 4]), desc: (lv) => (lv ? `蒸籠 ${lv} → ${lv + 1} 座（2×2 排列）` : '新設備！清蒸海鮮不用翻鍋（附送食譜「清蒸蛤蜊」）') },
    stew:      { cat: 'kitchen', name: '燉鍋', max: 4, cost: L([14000, 18000, 32000, 56000]), rank: L([3, 4, 4, 5]), desc: (lv) => (lv ? `燉鍋 ${lv} → ${lv + 1} 口（2×2 排列）` : '新設備！慢燉湯品（附送食譜「蒜頭蛤蜊湯」）') },
    cold:      { cat: 'kitchen', name: '涼拌台', max: 1, cost: L([4000]), rank: L([1]), desc: () => '新設備！冷藏櫃拿現成小菜、淋醬就上桌（附送食譜「涼拌小黃瓜」）' },
    stability: { cat: 'kitchen', name: '穩定火候', max: 5, cost: L([800, 1600, 3200, 6000, 11000]), rank: L([0, 0, 1, 2, 3]), desc: () => '完美熟度區間 +15%（比較不容易焦）' },
    stove:     { cat: 'kitchen', name: '快速爐', max: 4, cost: L([1500, 4000, 9000, 18000]), rank: L([0, 1, 2, 3]), desc: () => '所有料理熟得更快 +8%' },
    fryTemp:   { cat: 'kitchen', name: '恆溫炸鍋', max: 2, cost: L([3000, 8000]), rank: L([1, 2]), desc: () => '油溫更穩、金黃區間 +20%', needs: 'fryer' },
    plates:    { cat: 'kitchen', name: '多一個出菜盤', max: 2, cost: L([1200, 5000]), rank: L([0, 1]), desc: (lv) => `出菜盤 ${2 + lv} → ${Math.min(4, 3 + lv)} 個（最多 4）` },
    fridge:    { cat: 'drinks', name: '飲料冰箱', max: 4, cost: L([2500, 8000, 18000, 40000]), rank: L([0, 1, 2, 3]), desc: (lv) => { const n = NM.FRIDGE[lv + 1]; return `升級成「${n.name}」：${n.blurb}`; } },
    // 外場
    tables:    { cat: 'dining', name: '桌子樣式', max: 3, cost: L([3000, 9000, 24000]), rank: L([0, 1, 3]), desc: (lv) => `${NM.TABLES[lv].name} → ${NM.TABLES[lv + 1].name}（一桌最多 ${NM.TABLES[lv + 1].cap} 人，可接團體客${NM.TABLES[lv + 1].booth ? '，加屏風包廂' : ''}）` },
    chairs:    { cat: 'dining', name: '椅子舒適度', max: 3, cost: L([3000, 9000, 22000]), rank: L([0, 1, 3]), desc: (lv) => `${NM.CHAIRS[lv]} → ${NM.CHAIRS[lv + 1]}：客人耐心 +${Math.round(NM.CHAIR_FX.pat * 100 * (lv + 1))}%、小費 +${Math.round(NM.CHAIR_FX.tip * 100 * (lv + 1))}%（累計）` },
    tableN:    { cat: 'dining', name: '加開桌數', max: 2, cost: L([12000, 30000]), rank: L([2, 3]), desc: (lv) => `桌子 ${3 + lv} → ${4 + lv} 張（同時接更多組客人）`, capReq: (lv, S) => (4 + lv > NM.TABLE_N_CAP[S.loc || 0] ? `目前店面最多 ${NM.TABLE_N_CAP[S.loc || 0]} 張，搬到「熱炒店」以上才能再加` : '') },
    fan:       { cat: 'dining', name: '電風扇', max: 3, cost: L([1500, 4000, 9000]), rank: L([0, 1, 2]), desc: () => '客人涼快，耐心下降 -10%' },
    tea:       { cat: 'dining', name: '奉茶桶', max: 2, cost: L([2000, 6000]), rank: L([1, 2]), desc: () => '客人入座先喝茶，初始耐心 +12%' },
    tv:        { cat: 'dining', name: '棒球轉播電視', max: 1, cost: L([8000]), rank: L([2]), desc: () => '看球看到忘記等，耐心下降 -15%' },
    sign:      { cat: 'dining', name: '霓虹招牌', max: 4, cost: L([2500, 6000, 13000, 26000]), rank: L([0, 1, 2, 3]), desc: () => '每道菜售價 +5%' },
    // 清潔
    rag:       { cat: 'kitchen', name: '超細纖維抹布', max: 1, cost: L([800]), rank: L([0]), desc: () => '打翻的湯汁點 1 下就乾淨（原本要 2 下）' },
    helper:    { cat: 'helper', name: '清潔阿姨', max: 3, cost: L([15000, 30000, 60000]), rank: L([2, 3, 4]), desc: (lv) => ['1 級：收碗盤、擦桌子、拖地，桌子空得更快（不收錢）', '2 級：收桌時也收錢，小費 +5%', '3 級：收錢更勤快，小費 +10%'][lv] + `，每 ${NM.PLATES.ladySec[lv + 1]} 秒洗碗一次` + '（和外場的小費加成相加，最多 +25%）' },
    // v4b 新增（資料驅動；ECONOMY.md / economy_sim.py 用同一份數值）
    porcelain: { cat: 'kitchen', name: '盤子升級', max: 2, cost: L([4000, 14000]), rank: L([1, 3]), desc: (lv) => (lv ? '高級瓷盤：出菜盤 +1（最多 4）、小費 +3%' : '美耐皿換瓷盤：出菜盤 +1（最多 4）、小費 +3%') },
    dishwasher:{ cat: 'kitchen', name: '洗碗機', max: 3, cost: L([6000, 16000, 34000]), rank: L([1, 2, 3]), desc: (lv) => `自動洗髒餐具（每 ${NM.PLATES.autoSec[lv + 1]} 秒一個），乾淨餐具 +${4 * (lv + 1)} 個（可和清潔阿姨一起洗）` },
    rice:      { cat: 'dining', name: '自助白飯', max: 1, cost: L([5000]), rank: L([1]), desc: () => '電鍋白飯吃到飽：客人耐心下降 -10%' },
    menuboard: { cat: 'dining', name: '菜單看板', max: 1, cost: L([3500]), rank: L([1]), desc: () => '客人看板點菜，初始耐心 +8%' },
    cardpay:   { cat: 'dining', name: '刷卡機／行動支付', max: 2, cost: L([6000, 16000]), rank: L([1, 3]), desc: (lv) => (lv ? '行動支付：小費再 +3%' : '刷卡機（付款方式，不是幫手）：沒人收的錢 3 秒後自動刷卡入帳，小費 +3%') },
    takeout:   { cat: 'dining', name: '外帶窗口', max: 1, cost: L([20000]), rank: L([3]), desc: () => '外帶客：每天收入 +8%（不佔桌位）' },
    fan2:      { cat: 'dining', name: '工業大風扇', max: 2, cost: L([9000, 20000]), rank: L([2, 4]), desc: () => '耐心下降再 -6%', needs: 'fan' },
    drinks:    { cat: 'drinks', name: '飲料菜單', max: 5, cost: L([2000, 4000, 7000, 12000, 18000]), rank: L([0, 1, 2, 3, 3]), desc: (lv) => `解鎖「${NM.DRINKS[lv].name}」`, hidden: true },
    beertower: { cat: 'drinks', name: '自動開瓶器', max: 1, cost: L([12000]), rank: L([2]), desc: () => '已併入飲料冰箱（啤酒塔）', hidden: true },
    luckycat:  { cat: 'decor', name: '招財貓', max: 3, cost: L([3000, 9000, 22000]), rank: L([0, 2, 4]), desc: () => '櫃檯招財貓揮手：小費 +2%' },
    lantern:   { cat: 'decor', name: '幸運紅燈籠', max: 2, cost: L([5000, 15000]), rank: L([1, 3]), desc: () => '好運滿滿：評價小費 +2%' },
    cashier:   { cat: 'helper', name: '收銀員', max: 2, cost: L([30000, 70000]), rank: L([3, 4]), desc: () => '已併入外場幫手（收錢）', hidden: true },
    waiter:    { cat: 'helper', name: '外場幫手', max: 3, cost: L([45000, 80000, 130000]), rank: L([3, 4, 5]), desc: (lv) => ['1 級：收錢＋把裝好盤的菜送到對的那桌（每 3.6 秒一盤），小費 +10%', '2 級：送菜更快（每 3 秒），小費 +15%', '3 級：送菜最快（每 2.4 秒），小費 +20%'][lv] + '（和清潔阿姨一起收錢更快；小費加成最多 +25%）' },
    cook2:     { cat: 'helper', name: '二廚', max: 3, cost: L([120000, 200000, 320000]), rank: L([4, 5, 5]), desc: (lv) => `二廚接手 1 口鍋，自動炒${['炒空心菜／炒蛤蜊', '＋高麗菜／蒜炒空心菜', '＋大部分不調味的菜'][lv]}（偶爾失手、沒有鍋氣）`, needs: 'woks' },
    automachine:{ cat: 'helper', name: '自動料理機', max: 2, cost: L([380000, 600000]), rank: L([5, 5]), desc: (lv) => `機器自動做 ${lv + 1} 道指定的菜：品質普通、沒有鍋氣（手炒才拿得到最高分）` },
    autoPlate: { cat: 'kitchen', name: '自動裝盤', max: 1, cost: L([9000]), rank: L([2]), adPct: 0.25, desc: () => '炸好、甩完油後點一下炸籃，就自動裝到空的乾淨盤子（沒買＝要自己拖到盤子上）', needs: 'fryer' },
  };
  NM.SHOP_TABS = [['kitchen', '廚房'], ['dining', '外場'], ['drinks', '飲料'], ['decor', '裝飾'], ['helper', '幫手'], ['market', '行銷']];
  // 二廚各級會做的菜（低階、不調味為主）
  NM.COOK2_DISHES = [['veg', 'clam'], ['veg', 'clam', 'cabbage', 'veg_garlic'], ['veg', 'clam', 'cabbage', 'veg_garlic', 'shrimp', 'squid', 'oyster']];

  // v4 經濟：升級要存好幾天的錢（原價 ×1.6，四捨五入到 100）
  NM.UP_COST_MUL = 1.6;
  Object.values(NM.UPGRADES).forEach((u) => { const c = u.cost; u.cost = (lv) => Math.round((c(lv) * NM.UP_COST_MUL) / 100) * 100; });
  // 入門設備與第一級助手先降低門檻，進階設備維持原倍率。
  for (const [id, first] of Object.entries({woks: 2800, fryer: 6000, helper: 13500, dishwasher: 6800})) {
    const cost = NM.UPGRADES[id].cost;
    NM.UPGRADES[id].cost = lv => lv === 0 ? first : cost(lv);
  }
  NM.MARKETING.forEach((m) => (m.cost = Math.round(m.cost / 100) * 100));

  // 付費內購（價格由商店後台決定，這裡只是顯示文字）
  NM.PRODUCTS = {
    starter:     { name: '新手禮包（限購一次）', price: 'NT$60',  once: true, desc: '立刻多一口炒鍋 + $3,000 + 抹布' },
    deluxe:      { name: '尊榮版', price: 'NT$270', once: true, desc: '所有獎勵免看廣告、營業收入 +10%、每日登入獎勵加倍、多一口炒鍋' },
    pack_fry:    { name: '酥炸達人包', price: 'NT$90',  once: true, desc: '立刻獲得炸鍋 + 全部炸物食譜（鹹酥溪蝦、鹹酥蚵仔、椒鹽花枝）' },
    pack_harbor: { name: '海港名菜包', price: 'NT$150', once: true, desc: '提前解鎖螃蟹、龍蝦等高價名菜（不用等階級和店面）' },
    coins_s:     { name: '營業金小包', price: 'NT$30',  coins: 2500,  desc: '+$2,500' },
    coins_m:     { name: '營業金中包', price: 'NT$90',  coins: 8500,  desc: '+$8,500（多送 13%）' },
    coins_l:     { name: '營業金大包', price: 'NT$300', coins: 32000, desc: '+$32,000（多送 28%）' },
    decor_neon:  { name: '霓虹夜市裝潢', price: 'NT$60', once: true, desc: '店面改成霓虹色系 + 選單主題（純外觀）' },
    decor_retro: { name: '古早紅白裝潢', price: 'NT$60', once: true, desc: '古早味紅白配色 + 選單主題（純外觀）' },
  };

  NM.MISSIONS = [
    { key: 'serve',   text: (n) => `出 ${n} 道菜`,             targets: [8, 16, 28],      coins: [90, 180, 300], xp: [10, 20, 30] },
    { key: 'perfect', text: (n) => `做出 ${n} 道完美料理`,     targets: [4, 10, 18],      coins: [90, 180, 300], xp: [10, 20, 30] },
    { key: 'earn',    text: (n) => `單日營業額達 $${n}`,       targets: [600, 1800, 4200], coins: [90, 210, 360], xp: [10, 20, 35] },
    { key: 'wokhei',  text: (n) => `炒出 ${n} 次「鑊氣」`,     targets: [2, 5, 10],       coins: [90, 180, 300], xp: [10, 20, 30] },
    { key: 'beer',    text: (n) => `送出 ${n} 瓶啤酒`,         targets: [2, 5, 9],        coins: [70, 150, 240], xp: [8, 15, 25] },
    { key: 'clean',   text: (n) => `清理 ${n} 次髒亂`,         targets: [3, 6, 10],       coins: [70, 150, 240], xp: [8, 15, 25] },
    { key: 'grade',   text: (n) => `拿到 A 以上評價 ${n} 天`,  targets: [1, 2, 3],        coins: [120, 240, 360], xp: [15, 25, 40] },
    { key: 'order',   text: (n) => `照點單順序出菜 ${n} 道`,   targets: [5, 12, 24],      coins: [70, 150, 240], xp: [8, 15, 25] },
  ];
  NM.LOGIN_REWARDS = [80, 100, 140, 180, 220, 280, 420];

  NM.ACH = [
    { id: 'professional', name: '職人當家', desc: '職人挑戰中獲得 A 以上評價', coins: 1500, test: s => s.stats.proDays > 0 },
    { id: 'first',    name: '開張大吉', desc: '送出第一道菜',            coins: 100,  test: (s) => s.stats.served >= 1 },
    { id: 'serve100', name: '百道料理', desc: '累計出 100 道菜',         coins: 800,  test: (s) => s.stats.served >= 100 },
    { id: 'serve500', name: '五百道傳說', desc: '累計出 500 道菜',       coins: 3000, test: (s) => s.stats.served >= 500 },
    { id: 'perfect50', name: '火候大師', desc: '累計 50 道完美料理',     coins: 1000, test: (s) => s.stats.perfect >= 50 },
    { id: 'wokhei10', name: '鑊氣十足', desc: '累計 10 次鑊氣',          coins: 600,  test: (s) => s.stats.wokhei >= 10 },
    { id: 'wokhei100', name: '火焰之手', desc: '累計 100 次鑊氣',        coins: 3000, test: (s) => s.stats.wokhei >= 100 },
    { id: 'combo5',   name: '連環出菜', desc: '單日連擊達到 x5',         coins: 600,  test: (s) => s.stats.maxCombo >= 5 },
    { id: 'beer30',   name: '乾杯！',   desc: '累計送出 30 瓶啤酒',      coins: 500,  test: (s) => s.stats.beer >= 30 },
    { id: 'clean30',  name: '整潔模範', desc: '累計清理 30 次髒亂',      coins: 500,  test: (s) => s.stats.clean >= 30 },
    { id: 'fry20',    name: '酥炸好手', desc: '累計 20 道炸物',          coins: 1000, test: (s) => s.stats.fried >= 20 },
    { id: 'group6',   name: '辦桌囉',   desc: '服務一組 6 人團體客',     coins: 1500, test: (s) => s.stats.group6 >= 1 },
    { id: 'star3',    name: '三星好評', desc: '單日拿到三顆星',          coins: 500,  test: (s) => Object.values(s.stars).some((v) => v >= 3) },
    { id: 'gradeS',   name: '完美服務', desc: '累計 3 天拿到 S 評價',     coins: 600, test: (s) => (s.stats.gradeS || 0) >= 3 },
    { id: 'catfriend', name: '店貓好朋友', desc: '摸店貓 10 次',          coins: 300,  test: (s) => (s.stats.pets || 0) >= 10 },
    { id: 'noangry10', name: '好脾氣老闆', desc: '累計 10 天沒有氣走客人', coins: 800, test: (s) => (s.stats.calmDays || 0) >= 10 },
    { id: 'dishes10', name: '菜單豐富', desc: '學會 10 道料理',          coins: 1500, test: (s) => Object.keys(s.learned).length >= 10 },
    { id: 'rank2',    name: '升任主廚', desc: '升到「主廚」',            coins: 1000, test: (s, r) => r >= 2 },
    { id: 'rank5',    name: '熱炒之王', desc: '升到最高階級',            coins: 10000, test: (s, r) => r >= 5 },
    { id: 'loc2',     name: '搬進夜市', desc: '解鎖第二個場地',          coins: 1000, test: (s) => s.locs.length >= 2 },
    { id: 'streak7',  name: '天天來店', desc: '連續登入 7 天',           coins: 800,  test: (s) => s.login.streak >= 7 },
  ];

  // 客人類型（全身立繪：c_<id>_walk / _sit / _eat）。minor＝未成年：絕對不點酒精飲料
  // fav＝偏好的菜（會比較常點）、beer＝點啤酒傾向、pat＝耐心倍率
  NM.CHAR_INFO = {
    office:  { name: '上班族',   minor: false, beer: 1.3, pat: 0.95, fav: ['veg_garlic', 'shrimp', 'c_kelp_chili'] },
    auntie:  { name: '菜市場阿姨', minor: false, beer: 0.4, pat: 1.1, fav: ['veg', 'cabbage', 'loofah_sesame', 'c_cucumber_sesame', 'c_tofu_soy'] },
    taike:   { name: '台客',     minor: false, beer: 1.8, pat: 0.85, fav: ['clam', 'lamb_sacha', 'chive_chili', 'rice_lamb_sacha', 'c_kouji_chili'] },
    student: { name: '高中生',   minor: true,  beer: 0,   pat: 1.0, fav: ['f_shrimp_pepsalt', 'squid', 'veg', 'rice_shrimp', 'rice_garlic', 'c_tofu_soy'] },
    grandpa: { name: '老伯',     minor: false, beer: 0.8, pat: 1.25, fav: ['hakka', 'oyster', 'clam'] },
    worker:  { name: '工人',     minor: false, beer: 1.6, pat: 0.9, fav: ['lamb_sacha', 'shrimp', 'cabbage', 'rice_cabbage', 'rice_lamb_sacha'] },
    lady:    { name: '小資女',   minor: false, beer: 0.7, pat: 1.0, fav: ['hardclam_basil', 'loofah_sesame', 'squid_basil'] },
    uncle:   { name: '阿伯',     minor: false, beer: 1.4, pat: 1.05, fav: ['crab', 'clam', 'f_oyster_pepsalt'] },
    granny:  { name: '阿嬤',     minor: false, beer: 0,   pat: 1.3, fav: ['cabbage', 'loofah_sesame', 'veg', 'c_dougan', 'c_cucumber_sesame'] },
    tourist: { name: '外國觀光客', minor: false, beer: 1.5, pat: 1.1, fav: ['shrimp', 'f_shrimp_pepsalt', 'chive_chili'] },
  };
  // 常見客群組合（情侶、家庭、同事）：人數剛好時有機會整組出現
  NM.GROUPS = [
    { name: '情侶', chars: ['lady', 'office'] },
    { name: '情侶', chars: ['lady', 'taike'] },
    { name: '家庭', chars: ['uncle', 'auntie', 'student'] },
    { name: '家庭', chars: ['office', 'lady', 'student', 'granny'] },
    { name: '工地同事', chars: ['worker', 'taike', 'worker'] },
    { name: '觀光客', chars: ['tourist', 'tourist'] },
  ];
  // v5 新常客的專屬立繪（reg: true → 不會出現在一般隨機客人裡）
  Object.assign(NM.CHAR_INFO, {
    rtaxi:       { name: '運將',   reg: true, minor: false, beer: 0,   pat: 0.9,  fav: ['veg_sacha', 'rice_garlic'] },
    rfisher:     { name: '漁夫',   reg: true, minor: false, beer: 1.6, pat: 1.1,  fav: ['f_shrimp_pepsalt', 'clam_basil'] },
    rnurse:      { name: '護理師', reg: true, minor: false, beer: 0.3, pat: 0.95, fav: ['cabbage_garlic', 'st_clam_garlic'] },
    rschoolgirl: { name: '國中生', reg: true, minor: true,  beer: 0,   pat: 1.1,  fav: ['rice_shrimp', 'f_shrimp_pepsalt'] },
    rrider:      { name: '外送員', reg: true, minor: false, beer: 0,   pat: 0.8,  fav: ['rice_lamb_sacha', 'rice_cabbage'] },
    rguard:      { name: '保全',   reg: true, minor: false, beer: 0.6, pat: 1.0,  fav: ['hardclam_chili', 'squid_sacha'] },
    rama:        { name: '阿嬤',   reg: true, minor: false, beer: 0,   pat: 1.3,  fav: ['st_clam_garlic', 'cabbage_garlic'] },
    rstudent:    { name: '大學生', reg: true, minor: false, beer: 1.1, pat: 1.0,  fav: ['rice_garlic', 'rice_squid_basil'] },
    rcritic:     { name: '美食評論家', reg: true, minor: false, beer: 0.4, pat: 0.95, fav: ['f_squid_pepsalt', 'cuttle_basil'] },
  });
  // v7.0 新客人（隨機客人池；點單只用現有的菜重新組合，啤酒量與耐心都在原本範圍內）
  Object.assign(NM.CHAR_INFO, {
    kid:      { name: '小學生',     minor: true,  beer: 0,   pat: 0.95, fav: ['rice_shrimp', 'f_shrimp_pepsalt', 'c_tofu_soy'] },
    lizhang:  { name: '里長伯',     minor: false, beer: 1.2, pat: 1.15, fav: ['crab_chili', 'st_lamb', 'clam_basil'] },
    coach:    { name: '健身教練',   minor: false, beer: 0.2, pat: 1.0,  fav: ['shrimp_garlic', 'veg_garlic', 'st_clam_garlic'] },
    engineer: { name: '竹科工程師', minor: false, beer: 0.5, pat: 0.9,  fav: ['squid_basil', 'rice_squid_basil', 'cabbage_garlic'] },
  });
  // v7.0.3 多元新客人（隨機客人池；點單只用現有的菜，啤酒量在原本範圍內）
  Object.assign(NM.CHAR_INFO, {
    newres: { name: '新住民媽媽',   minor: false, beer: 0.2, pat: 1.1,  fav: ['cabbage_garlic', 'loofah_sesame', 'st_clam_garlic'] },
    jptour: { name: '日本觀光客',   minor: false, beer: 0.8, pat: 1.15, fav: ['f_shrimp_pepsalt', 'squid_basil', 'hakka'] },
    exch:   { name: '外籍交換學生', minor: false, beer: 1.0, pat: 1.0,  fav: ['rice_garlic', 'chive_chili', 'rice_shrimp'] },
  });
  NM.GROUPS.push(
    { name: '家庭', chars: ['lizhang', 'auntie', 'kid'] },
    { name: '家庭', chars: ['engineer', 'office', 'kid'] },
    { name: '同事', chars: ['engineer', 'office'] },
  );
  // v7.0.3 頭基準縮放（擁有者 12/17）：每位成人的頭在畫面上一樣大，孩童依年齡層較小。
  // CHAR_HEAD：走路圖中「頭頂（不含帽子）到下巴」的像素，人工量測（tools/measure_heads.md）。
  // 顯示倍率 = 目標頭高 / 圖上頭高；身體比例不另外調整，胖瘦只影響寬度。
  NM.CHAR_HEAD = { auntie: 88, coach: 84, engineer: 90, grandpa: 90, granny: 92, kid: 98, lady: 86, lizhang: 96, office: 86, rama: 92, rcritic: 86, rfisher: 78, rguard: 88, rnurse: 90, rrider: 88, rschoolgirl: 94, rstudent: 90, rtaxi: 90, student: 94, taike: 90, tourist: 82, uncle: 100, worker: 78, helper: 92, h_waiter: 80, h_cook2: 70, newres: 84, jptour: 88, exch: 84 };
  NM.HEAD_STD = { adult: 0.25, teen: 0.235, child: 0.215 };   // 目標頭高 ÷ seatH（390×664 時 seatH=168 → 成人 42px）
  NM.HEAD_GROUP = { student: 'teen', rschoolgirl: 'teen', kid: 'child' };
  NM.headStd = (c) => NM.HEAD_STD[NM.HEAD_GROUP[c] || 'adult'];
  // v7.0.5 坐姿比例（擁有者 12/17：以「路邊攤第 6 天的日本觀光客」為正確大小）：
  // 7.0.4 的頭基準縮放讓頭小的圖（工人、台客、遊客、保全、外送員…）整個人被放大到比桌子、板凳大一截。
  // 改成「身高基準」：坐著時頭頂（不含帽子）到腳底一樣高、走路時全身一樣高，再依性別／年齡乘上身高係數；
  // 坐姿以板凳中心對齊座位（不是圖片中心），身體坐正在板凳上。
  // CHAR_FIG[c] = [走姿身高, 坐姿身高, 坐姿板凳中心 x, 吃姿板凳中心 x, 坐姿可見頂端 y（含帽子，頭上氣泡用）]（素材像素，300×480 畫布，身高不含帽子；
  // 用 tools/v7/measure_figs.py 量測）
  NM.CHAR_FIG = {auntie: [386, 360, 151, 150, 112], coach: [385, 365, 168, 200, 103], engineer: [385, 365, 171, 170, 103], exch: [385, 365, 126, 126, 103], grandpa: [386, 371, 152, 153, 101], granny: [385, 365, 159, 158, 103], jptour: [385, 365, 184, 183, 103], kid: [371, 351, 157, 156, 103], lady: [385, 365, 162, 162, 103], lizhang: [388, 380, 182, 182,  92], newres: [384, 356, 150, 150, 116], office: [385, 365, 166, 168, 103], rama: [376, 365, 151, 150,  93], rcritic: [385, 365, 158, 158, 103], rfisher: [357, 337, 185, 170, 103], rguard: [361, 341, 176, 177, 103], rnurse: [385, 365, 181, 180, 103], rrider: [363, 343, 176, 174, 103], rschoolgirl: [385, 365, 188, 186, 103], rstudent: [385, 365, 204, 204, 103], rtaxi: [385, 365, 136, 136, 103], student: [385, 365, 182, 200, 103], taike: [385, 365, 139, 140, 103], tourist: [386, 384, 149, 146,  88], uncle: [385, 365, 146, 146, 103], worker: [345, 325, 178, 178, 103]};
  // v7.0.11 各角色身高係數（依年齡層分組，再依體型微調；擁有者 12/25：「身高應依照角色年齡層有不同的高矮胖瘦」）：
  // 疊在 FIG_BASE 之上，遊戲內走、坐、吃都乘上這個係數；常客圖鑑也用同一個係數縮放，相對身高一致。
  // 外國觀光客 tourist = 1.00 為基準。幫手（helper、h_waiter、h_cook2）不在此表，維持原本大小。
  // 年齡層分組：
  //   - 兒童／小學生（0.68，約 3.6 頭身兒童比例）：kid
  //   - 青少年（0.84～0.89，約 4.1～4.5 頭身）：rschoolgirl（國中 0.84）、student（高中 0.89）
  //   - 長者（0.84～0.96，略矮微駝或圓潤）：granny 0.84、rama 0.87、grandpa 0.90、lizhang 0.96
  //   - 青年（0.94～1.06，瘦／標準／壯／微胖）：jptour 0.94、rnurse 0.95、rstudent 0.96、lady 0.97、engineer 0.98、office 1.00、tourist 1.00、exch 1.02、taike 1.02、rrider 1.03、coach 1.06
  //   - 中年（0.92～1.08，腰身較厚／福態／壯碩／俐落）：auntie 0.92、newres 0.95、rcritic 0.97、rtaxi 1.00、uncle 1.01、rfisher 1.04、worker 1.06、rguard 1.08
  NM.CHAR_HT = {
    // 兒童／小學生（Elementary）
    kid: 0.68,
    // 青少年（Teen: Middle / High School）
    rschoolgirl: 0.84, student: 0.89,
    // 長者（Elderly）
    granny: 0.84, rama: 0.87, grandpa: 0.90, lizhang: 0.96,
    // 青年（Young Adult）
    jptour: 0.94, rnurse: 0.95, rstudent: 0.96, lady: 0.97, engineer: 0.98,
    office: 1.00, tourist: 1.00, exch: 1.02, taike: 1.02, rrider: 1.03, coach: 1.06,
    // 中年（Middle-Aged）
    auntie: 0.92, newres: 0.95, rcritic: 0.97, rtaxi: 1.00, uncle: 1.01,
    rfisher: 1.04, worker: 1.06, rguard: 1.08,
  };
  NM.charHt = (c) => NM.CHAR_HT[c] || 1;
  NM.FIG_BASE = { walk: 0.966, sit: 0.893 };   // v7.0.20：再放大 1.5 倍（目標 1.341／1.241）會讓高個客人頭頂切進 HUD、多人桌臉疊在一起，改採可行上限：v7.0.17 × 1.08；常客圖鑑不用 FIG_BASE，大小不變   // v7.0.17：遊戲內客人放大 1.5 倍（0.596／0.551 × 1.5，回到 v7.0.8 縮小前；常客圖鑑不用 FIG_BASE，大小不變）
  NM.figScale = (c, pose, seatH) => {
    const f = NM.CHAR_FIG[c]; if (!f) return null;
    const k = NM.charHt(c), walk = (seatH * NM.FIG_BASE.walk * k) / f[0];
    if (pose !== 'sit' && pose !== 'eat') return walk;
    const sit = (seatH * NM.FIG_BASE.sit * k) / f[1];
    return Math.max(walk * 0.94, Math.min(walk * 1.06, sit));   // 坐下時大小不跳太多
  };
  NM.figOriginX = (c, pose) => { const f = NM.CHAR_FIG[c]; if (!f || (pose !== 'sit' && pose !== 'eat')) return 0.5; return (pose === 'eat' ? f[3] : f[2]) / (NM.CHAR_CANVAS_W || 300); };
  NM.CHARS = Object.keys(NM.CHAR_INFO).filter((k) => !NM.CHAR_INFO[k].reg);   // 隨機客人池
  NM.ALL_CHARS = Object.keys(NM.CHAR_INFO);                                   // 預載用（含常客專屬立繪）
  // 全身立繪統一畫布（tools/normalize_chars.py）：可見身高 CHAR_BODY_H，腳在畫布底部
  NM.CHAR_CANVAS_W = 300; NM.CHAR_CANVAS_H = 480; NM.CHAR_BODY_H = 380; NM.CHAR_FOOT_PAD = 8;
  NM.isMinor = (c) => !!(NM.CHAR_INFO[c] && NM.CHAR_INFO[c].minor);
  // 常客（具名、會回訪、記得最愛的菜；好感度給小獎勵）
  NM.REGULARS = [
    { id: 'ahsheng', char: 'worker',  name: '阿勝',   from: 3,  fav: 'veg',            lines: ['老闆，老樣子！', '今天工地好累，來盤菜補一下', '你這攤我吃三年了啦'] },
    { id: 'meiyu',   char: 'auntie',  name: '美玉姨', from: 5,  fav: 'cabbage',        lines: ['高麗菜要脆脆的喔', '我介紹鄰居來吃了！', '你媽媽有沒有教你煮湯？'] },
    { id: 'chen',    char: 'office',  name: '陳經理', from: 8,  fav: 'shrimp',         lines: ['加班完就想吃胡椒蝦', '這週業績達標，請客！', '你的鑊氣越來越夠了'] },
    { id: 'axiong',  char: 'taike',   name: '阿雄',   from: 12, fav: 'chive_chili',    lines: ['蒼蠅頭配啤酒，讚啦！', '兄弟，夠辣喔', '下次帶整團來捧場'] },
    { id: 'lin',     char: 'grandpa', name: '林伯',   from: 16, fav: 'hakka',          lines: ['客家小炒要有魷魚乾', '年輕人手藝不錯', '這味道跟以前一樣'] },
    { id: 'xiaowen', char: 'lady',    name: '小雯',   from: 20, fav: 'hardclam_basil', lines: ['九層塔多一點～', '我拍照上傳了！', '你們家是我心中第一名'] },
    // ---- v5 新常客（專屬立繪、個性、多章故事、特別點單挑戰） ----
    { id: 'azhong', char: 'rtaxi', name: '運將阿忠', from: 4, fav: 'veg_sacha', favs: ['veg_sacha', 'rice_garlic', 'veg'], ch: ['fast', 'fire'], persona: '開了二十年小黃，吃飯永遠趕時間，最怕等。',
      lines: ['快快快，我車停紅線！', '老闆，照舊、要快！', '今天載到一個怪客人，聽我說…'],
      story: ['阿忠每天收班都在這裡吃一盤再回家，說這是他一天唯一的「休息站」。', '他偷偷說，女兒考上台大了，學費就是一趟一趟載出來的。', '阿忠決定把小黃換成新車，第一趟「載」的是你——帶整車同事來捧場。'], friends: ['worker', 'office'] },
    { id: 'haibo', char: 'rfisher', name: '海伯', from: 6, fav: 'f_shrimp_pepsalt', favs: ['f_shrimp_pepsalt', 'clam_basil', 'clam'], ch: ['fire', 'combo'], persona: '港口討海人，嘴很挑，海鮮不新鮮會直接念。',
      lines: ['蝦要炸到殼都能吃！', '這蛤蜊是今天的吼？', '少年仔，火要夠大！'],
      story: ['海伯年輕時在遠洋船上當廚工，最懂「海味」怎麼煮才不腥。', '他說颱風天船不能出，就是來你這裡看大家吃飯最開心。', '海伯把自家漁船抓的溪蝦介紹給你，說：「這樣才配得上你的手藝」。'], friends: ['uncle', 'worker'] },
    { id: 'xiaofang', char: 'rnurse', name: '護理師小芳', from: 7, fav: 'cabbage_garlic', favs: ['cabbage_garlic', 'st_clam_garlic', 'cabbage'], ch: ['nobasil', 'fast'], persona: '大夜班護理師，下班只想吃清爽的，不吃九層塔。',
      lines: ['九層塔不要喔，拜託～', '剛下大夜，好餓…', '你們的高麗菜是我的充電站'],
      story: ['小芳值完十二小時的班，總是點一盤蒜炒高麗菜配白飯，說「吃到青菜才像活過來」。', '她說病房最難的不是累，是看著病人沒胃口——所以她特別珍惜好好吃一頓。', '小芳帶整個護理站的同事來慶功：「今天的病人全部順利出院！」'], friends: ['lady', 'office'] },
    { id: 'xiaoan', char: 'rschoolgirl', name: '小安', from: 9, fav: 'rice_shrimp', favs: ['rice_shrimp', 'f_shrimp_pepsalt', 'rice_garlic'], ch: ['fast', 'combo'], persona: '補習班下課的國中生，零用錢不多，最愛蝦仁炒飯。（未成年，不點酒）',
      lines: ['老闆，蝦仁炒飯一份！', '我今天考一百分！', '可以多一點蝦仁嗎？嘿嘿'],
      story: ['小安說爸媽都上晚班，補習完就自己來吃炒飯，邊吃邊寫作業。', '她偷偷說長大想當廚師，問你炒飯要怎麼才會粒粒分明。', '小安帶爸媽一起來吃，爸爸說：「原來她天天講的就是這家！」'], friends: ['student', 'auntie'] },
    { id: 'akai', char: 'rrider', name: '外送阿凱', from: 10, fav: 'rice_lamb_sacha', favs: ['rice_lamb_sacha', 'rice_cabbage', 'lamb_sacha'], ch: ['fast'], persona: '外送員，一邊吃一邊看單，每分鐘都是錢。',
      lines: ['我下一單 10 分鐘後！', '沙茶羊肉炒飯，快！', '你們家外送評價超高的'],
      story: ['阿凱一天跑四十單，只有在這裡吃飯時會把手機翻面放。', '他說存錢是為了開一家自己的小吃店，問你一開始最難的是什麼。', '阿凱的小吃店開幕了！他說招牌菜是跟你學的沙茶炒飯。'], friends: ['taike', 'worker'] },
    { id: 'dege', char: 'rguard', name: '保全德哥', from: 11, fav: 'hardclam_chili', favs: ['hardclam_chili', 'squid_sacha', 'hardclam_basil'], ch: ['fire', 'nobasil'], persona: '大樓夜班保全，愛吃辣，喜歡跟老闆聊天。',
      lines: ['要大火！要辣！', '今晚巡邏前補一下體力', '老闆，你這鑊氣有練過喔'],
      story: ['德哥以前是職業軍人，退伍後當保全，說夜班最需要一盤夠辣的菜提神。', '他說社區有個獨居老人，他每天會多帶一份菜過去。', '德哥退休了，最後一班帶著整個保全隊來吃，說要謝謝你陪他們過每個夜班。'], friends: ['grandpa', 'uncle'] },
    { id: 'xiulan', char: 'rama', name: '秀蘭阿嬤', from: 13, fav: 'st_clam_garlic', favs: ['st_clam_garlic', 'cabbage_garlic', 'cabbage'], ch: ['combo'], persona: '市場賣菜的阿嬤，什麼都要「剛剛好」。',
      lines: ['湯要清，蛤蜊要開', '阿嬤賣的菜最新鮮', '少年仔，吃飽沒？'],
      story: ['秀蘭阿嬤在市場賣了五十年的菜，你的高麗菜就是跟她批的。', '她說年輕時也開過小吃攤，後來為了照顧孫子才收起來。', '阿嬤把她的老鍋鏟送給你：「這支炒過幾萬盤，換你傳下去」。'], friends: ['granny', 'auntie'] },
    { id: 'azhe', char: 'rstudent', name: '大學生阿哲', from: 14, fav: 'rice_garlic', favs: ['rice_garlic', 'rice_squid_basil', 'chive_chili'], ch: ['combo', 'fast'], persona: '宵夜之王，常常揪一整群同學。',
      lines: ['宵夜時間到！', '三盤一起上，我們要開黑', '老闆，蒜香炒飯加大！'],
      story: ['阿哲說期末考前一定要來吃蒜香炒飯，是他們系上的「考試保佑餐」。', '他在網路上幫你寫了一篇超長食記，按讚破千。', '阿哲畢業了，畢業典禮完第一個地方就是帶全班來你這裡。'], friends: ['student', 'tourist'] },
    { id: 'luo', char: 'rcritic', name: '評論家羅老師', from: 8, fav: 'f_squid_pepsalt', favs: ['f_squid_pepsalt', 'cuttle_basil', 'shrimp_garlic'], ch: ['fire', 'nobasil', 'combo'], critic: true, persona: '美食專欄作家，每道菜都會記在小本子上。她的好評是搬到更大店面的門檻。',
      lines: ['我只說一次：火候。', '擺盤…還可以。', '這道菜，我會寫進專欄。'],
      story: ['羅老師第一次來只寫了一行：「鑊氣不錯，待觀察。」', '她說吃過上千家熱炒，最在意的是「每一盤都一樣好」。', '羅老師的專欄頭版：「夜市裡的熱炒王」——你的店上報了！'], friends: ['office', 'lady'] },
  ];
  // 常客故事章節：好感到 3／6／9 解鎖第 1／2／3 章
  NM.REG_CHAPTER_AT = [3, 6, 9];
  // 特別點單挑戰（隨天數、店面變難）
  NM.REG_CHALLENGE = {
    minAff: 2, chance: 0.5,
    fast: { name: '60秒內上菜', limit: (day, loc) => Math.round(Math.max(40, Math.min(75, 75 - 0.6 * day - 4 * loc))) },
    fire: { name: '要大火（鑊氣）' },
    nobasil: { name: '不要九層塔' },
    combo: { name: '套餐一起上', n: (day) => (day >= 25 ? 4 : 3) },
    reward: { aff: 1, tip: 0.25 },     // 成功：好感再 +1、這桌小費 +25%
  };
  // 評論家門檻：搬到第 i 個店面（i ≥ 2）需要評論家好評次數
  NM.CRITIC_GATE = [0, 0, 1, 3, 5, 7];
  NM.FRIEND_AFF = 6;                    // 好感 6 以上，常客有機會帶朋友來
  // 好感度：每次服務好 +1（最多 10）；每 3 點一張集點章 → 小費加成與台詞
  NM.regularBonus = (aff) => Math.min(0.15, 0.03 * Math.floor(aff / 2));

  // 料理台分頁（資料驅動：之後加新設備、新飲料只要加在這裡）
  // wok / fryer / steamer / stew / cold / drinks 都已實作；買了對應升級才解鎖（未買顯示「未解鎖」）。roadmap 才會顯示「即將推出」。
  NM.TABS = [
    { id: 'wok',    name: '炒鍋', icon: 'wok' },
    { id: 'fryer',  name: '炸物', icon: 'fryer', needs: 'fryer' },
    { id: 'steamer', name: '蒸籠', icon: 'steamer', needs: 'steamer' },
    { id: 'stew',   name: '燉鍋', icon: 'stewpot', needs: 'stew' },
    { id: 'cold',   name: '涼拌', icon: 'coldcase', needs: 'cold' },
    { id: 'drinks', name: '飲料', icon: 'beer' },
  ];
  // 每個分頁最多幾個食材格（版面保證放得下，今日菜單會依此挑選）
  NM.TRAY_CAP = { wok: 9, fryer: 6, steamer: 6, stew: 6, cold: 8 };
  // 同一種設備最多幾口（炸鍋／蒸籠／燉鍋都是 2×2；炒鍋另外算）
  NM.POT_MAX = 4;
  // 出菜檯盤子：最多 4 個、永遠單排（升級加總超過 4 仍只顯示 4 格；瓷盤升級的小費加成照給）
  NM.PLATE_SLOTS_MAX = 4;
  NM.plateSlots = up => Math.min(NM.PLATE_SLOTS_MAX, 2 + (up.plates || 0) + (up.porcelain || 0));
  NM.UPGRADES.plates.capReq = (lv, s) => NM.plateSlots(s.up) >= NM.PLATE_SLOTS_MAX ? '出菜盤已達上限' : '';
  // 炒鍋火力列：鍋子正下方獨立一條（h 高、gap 和翻鍋區的空隙、pad 觸控區多出的邊、每格寬 segMin～segMax）
  NM.ASSET_V = '725'; // 素材快取版本：換圖時加一，iPhone Safari 才不會拿到舊圖
  NM.HEAT_STRIP = { h: 60, gap: 10, pad: 14, segMin: 60, segMax: 104 };
  const uniq = (a) => [...new Set(a)];
  // 某分頁需要的食材格：[{ kind: 'oil'|'ing'|'season', k }]（每樣只出現一次）
  NM.trayFor = (menu, station) => {
    const ds = menu.map((k) => NM.DISH[k]).filter((d) => d && !d.beer && d.station === station);
    if (!ds.length) return [];
    const parts = (d) => ({ adds: d.adds || (d.add ? [d.add] : []), seasons: d.seasons || (d.season ? [d.season] : []) });
    const ings = uniq(ds.flatMap((d) => [d.ing].concat(parts(d).adds)));
    const seas = uniq(ds.flatMap((d) => parts(d).seasons));
    const out = [];
    if (station === 'wok') out.push({ kind: 'oil', k: 'oil' });
    ings.filter((k) => NM.ING[k].box !== 'tank' && NM.ING[k].box !== 'cold').forEach((k) => out.push({ kind: 'ing', k }));
    seas.forEach((k) => out.push({ kind: 'season', k }));
    ings.filter((k) => NM.ING[k].box === 'tank' || NM.ING[k].box === 'cold').forEach((k) => out.push({ kind: 'ing', k }));
    if (station === 'fryer') out.push({ kind: 'oil', k: 'oil' });
    return out;
  };
  // 今日菜單：v4b 起不設上限——學會的菜每天都能點（料理台用調味料架＋翻頁放得下所有食材）
  NM.MENU_MAX = Infinity;
  // 版面最小尺寸（遊戲座標；最窄 375pt 寬時 1pt ≈ 1.92 單位）：菜籃／海鮮格 ≥64pt、調味料格 ≥48pt
  // 材料格約 48pt（390 寬手機仍好點）；海鮮櫃與炒鍋／炸鍋盡量大
  NM.LAYOUT_MIN = { bin: 88, binW: 106, tank: 140, rack: 106, rackH: 88, pager: 52, binMin: 72, bin2W: 80, tankW: 108, gap: 3 };
  // v5 版面規則：一個料理台的食材盡量「一次全部列出」— 一欄放得下就 1 欄，放不下就改 2 欄（格子小一點、字緊一點），真的不夠才翻頁
  // v6 今日菜單：學會的菜太多時，只上「最划算的 N 道」（熟練度×售價÷步驟），最新學會的那道一定上（讓你練熟）。
  // 經濟模擬（tools/kitchen_sim.py）：菜單全上時料理台太雜、認錯菜變多，學越多賺越少；限制道數後學越多賺越多
  NM.menuCap = (o) => Math.min(14, 5 + 2 * ((o && o.woks) || 1) + 2 * ((o && o.stations) || 0));
  NM.pickMenu = (learned, day, o) => {
    let menu = learned.filter((k) => NM.DISH[k] && !NM.DISH[k].beer);
    const cap = o && o.cap;
    if (cap && menu.length > cap) {
      const M = (o && o.mastery) || {}, newest = o.newest && menu.includes(o.newest) ? o.newest : null;
      const sc = (k) => (NM.priceOf ? NM.priceOf(k, M) : NM.DISH[k].price) * (1 + 0.1 * (M[k] || 0)) / (NM.dishSteps(NM.DISH[k]) + 3);
      const rest = menu.filter((k) => k !== newest).sort((a, b) => sc(b) - sc(a));
      const featured = (o.featured || []).filter(k => menu.includes(k)).slice(0,3);
      const keep = new Set([...new Set([...featured, ...(newest ? [newest] : []), ...rest])].slice(0, cap));
      menu = menu.filter((k) => keep.has(k));
    }
    if (learned.includes('beer')) menu.push('beer');
    if (learned.includes('d_draft')) menu.push('d_draft');
    return menu;
  };

  // ---------- 每日難度曲線（ECONOMY.md 的模型也用這些公式） ----------
  NM.curve = {
    parties: (day) => Math.round(6.5 + 0.45 * (day - 1)),                 // 一天來幾組客人（第 1 天 6～7 組）
    itemsMax: (day) => (day <= 2 ? 1 : day <= 5 ? 2 : 3),                // 每人最多點幾道
    multiChance: (day) => (day <= 2 ? 0 : Math.min(0.65, 0.2 + 0.03 * (day - 3))),
    beerChance: (day) => (day === 1 ? 0.2 : 0.28),
    patience: (day, items) => (85 + 25 * (items - 1)) * Math.max(0.8, 1 - 0.005 * (day - 1)), // 秒；每上一道菜再回補 35%
    queuePatience: 60,                                                     // 候位區可以等幾秒
    winMul: (day) => Math.max(0.7, 1 - 0.01 * (day - 1)),                // 完美區間隨天數慢慢變窄
  };

  // ---------- 每日評價（沒有過關門檻：每天一定結束、一定前進；表現越好小費／獎勵越多） ----------
  // 各項 0～1 分 × 權重 = 0～100 分
  NM.MODES = {
    relaxed: {name:'輕鬆營業', patience:1.35, window:1.25},
    standard: {name:'標準營業', patience:1, window:1},
    pro: {name:'職人挑戰', patience:0.82, window:0.82}
  };
  // 預留末桌 24 秒，排隊塞車只順延到店，不將遲到的組別重新插隊。
  NM.arrivalPlan = (day, rate, length = NM.DAY_LEN, rng = Math.random) => {
    const first = 0.4, gap = Math.max(6, 15 - day), last = length - 24;
    const capacity = Math.max(0, 1 + Math.floor((last - first) / gap));
    const count = Math.min(capacity, Math.max(3, Math.round(NM.curve.parties(day) * rate)));
    const times = [];
    for (let i = 0; i < count; i++) {
      const target = i / count * (length - 45) * (0.85 + 0.27 * rng()) + 2;
      times.push(i ? Math.min(last - (count - i - 1) * gap, Math.max(times[i-1] + gap, target)) : first);
    }
    return {times, gap, capacity};
  };
  NM.flow = st => ({
    planned: st.totalParties, arrived: st.parties, served: st.completed || 0,
    lost: st.lost, pending: st.totalParties - st.parties,
    unfinished: st.parties - (st.completed || 0) - st.lost
  });
  NM.technique = (dish, wait) => {
    const d = NM.DISH[dish.key];
    if (d.beer) return d.tap ? dish.draft === 'perfect' : wait <= 12;
    if (d.station === 'wok') return !!dish.wokhei || (dish.q === '完美' && dish.tosses >= (NM.ING[d.ing].toss || 2));
    if (d.station === 'fryer') return dish.q === '完美' && !dish.greasy;
    if (d.station === 'cold') return dish.q === '完美' && wait <= 20;
    return dish.q === '完美';
  };
  NM.RATING = {
    weights: { service: 30, wait: 20, calm: 15, clean: 15, technique: 10, noburn: 10 },
    grades: [
      { g: 'S', min: 90, stars: 3, tip: 0.12, xp: 30, text: '完美服務！' },
      { g: 'A', min: 75, stars: 3, tip: 0.09, xp: 22, text: '客人讚不絕口' },
      { g: 'B', min: 60, stars: 2, tip: 0.06, xp: 15, text: '生意不錯' },
      { g: 'C', min: 40, stars: 1, tip: 0.03, xp: 10, text: '還可以更好' },
      { g: 'D', min: 0,  stars: 1, tip: 0.01, xp: 5,  text: '明天再加油' },
    ],
  };
  const c01 = (v) => Math.max(0, Math.min(1, v));
  // st：play.js 結算資料（ordered 點了幾道、served、waitSum/waitN、wokhei、food、dirtySec/messes、burnt、lost）

  // 飲料冰箱分階（0＝還沒買冰箱：常溫箱子；升級 1～4＝冰鎮冰箱）。slots 出餐位、drinks 解鎖飲料種數、cold 冰鎮小費加成、stock 每輪庫存
  NM.FRIDGE = [
    { name: '保冷箱',       slots: 1, drinks: 0, autoOpen: false, autoServe: false, cold: 0,    stock: 8,  restock: 5,   blurb: '常溫啤酒箱＋汽水箱，1 個出餐位' },
    { name: '單門冰箱',     slots: 2, drinks: 1, autoOpen: false, autoServe: false, cold: 0.03, stock: 14, restock: 3.5, blurb: '2 個出餐位、飲料改冰鎮售價（比常溫 +25%）、冰鎮小費 +3%' },
    { name: '雙門玻璃冰箱', slots: 3, drinks: 3, autoOpen: false, autoServe: false, cold: 0.05, stock: 22, restock: 2.5, blurb: '3 個出餐位、解鎖青草茶／冬瓜茶、冰鎮 +5%' },
    { name: '啤酒塔',       slots: 4, drinks: 4, autoOpen: true,  autoServe: false, cold: 0.07, stock: 32, restock: 1.6, blurb: '4 個出餐位、自動開瓶、解鎖台啤金牌、冰鎮 +7%' },
    { name: '精釀生啤機',   slots: 5, drinks: 5, autoOpen: true,  autoServe: true,  cold: 0.1,  stock: 48, restock: 0.8, blurb: '5 個出餐位、自動把開好的酒端給客人、解鎖快樂水、冰鎮 +10%' },
  ];
  NM.FRIDGE_IMG = ['fr0_cooler', 'fr1_single', 'fr2_double', 'fr3_tower', 'fr4_craft'];
  NM.fridgeOf = (up) => NM.FRIDGE[Math.max(0, Math.min(NM.FRIDGE.length - 1, up && up.fridge || 0))];
  NM.ROOM_MUL = 0.8;
  NM.isChilled = (upOrCfg) => {
    if (!upOrCfg) return false;
    if (upOrCfg.chilled != null) return !!upOrCfg.chilled;
    const lv = upOrCfg.fridgeLv != null ? upOrCfg.fridgeLv : (upOrCfg.fridge || 0);
    return lv >= 1;
  };
  NM.drinkName = (key, chilled) => {
    const d = NM.DISH[key]; if (!d) return '';
    if (d.tap) return d.name;                              // 生啤酒不走常溫「冰／不冰」命名
    if (key === 'beer') return chilled ? '冰啤酒' : '啤酒';
    return d.name;
  };
  NM.drinkPrice = (key, chilled, mast) => {
    const p = NM.priceOf(key, mast);
    const d = NM.DISH[key];
    if (!d || !d.beer) return p;
    if (d.tap) return p;                                   // 生啤酒永遠冷、不打折
    return chilled ? p : Math.round((p * NM.ROOM_MUL) / 5) * 5;
  };

  // 食材損耗：丟掉食材或倒掉一盤菜，扣當天營業額（不會變成負的）＋扣評分；有任何損耗當天最高只能拿 A
  NM.WASTE = {
    capIng: 30, capDish: 50,
    scoreIng: 3, scoreDish: 4, scoreBurnt: 6,
    ofIng(k) {
      const prices = NM.DISHES.filter((d) => d.ing === k && d.price).map((d) => d.price);
      const base = prices.length ? Math.min.apply(null, prices) * 0.18 : 15;
      return Math.max(8, Math.min(this.capIng, Math.round(base / 5) * 5));
    },
    ofSeason() { return 10; },
    ofOil() { return 8; },
    ofDrink(k) { const d = NM.DISH[k]; return Math.max(8, Math.min(25, Math.round(((d && d.price) || 35) * 0.25 / 5) * 5)); },
    ofDish(key, burnt, unknown) {
      const d = NM.DISH[key], price = d ? d.price : 40;
      const mul = burnt ? 0.28 : unknown ? 0.22 : 0.2;
      return Math.max(12, Math.min(this.capDish, Math.round(price * mul / 5) * 5));
    },
  };

  NM.rate = (st, loc) => {
    const avgWait = st.waitN ? st.waitSum / st.waitN : 0;
    const avgDirty = st.messes ? st.dirtySec / st.messes : 0;
    const part = {
      service: st.ordered ? c01(st.served / st.ordered) : 1,
      wait: c01(1 - (avgWait - 20) / 50),          // 平均每道 20 秒內上桌＝滿分，70 秒＝0
      calm: c01(1 - 0.25 * st.lost),               // 氣走 1 組扣 25%
      clean: c01(1 - (avgDirty - 6) / 24),         // 髒桌平均 6 秒內收好＝滿分
      technique: st.served ? c01((st.technique ?? st.wokhei ?? 0) / Math.max(1, st.served * 0.6)) : 0,
      noburn: c01(1 - 0.2 * st.burnt),
    };
    let score = 0;
    for (const k in NM.RATING.weights) score += part[k] * NM.RATING.weights[k];
    score = Math.max(0, Math.round(score) - (st.wasteScore || 0) - (st.wrongScore || 0));
    // 有損耗時當天最高 A（不在畫面上寫成禁止，而是用小提示鼓勵下次少丟一點）
    if (!st.served) score = 0;
    let grade = NM.RATING.grades.find((g) => score >= g.min);
    // v6：S 要「零損耗＋平均上菜時間＋最高連擊」都達標，店面越高級越嚴（NM.S_RULE）
    const SR = NM.S_RULE ? NM.S_RULE[Math.max(0, Math.min(NM.S_RULE.length - 1, loc || 0))] : null;
    const sMiss = [];
    if ((st.wasteN || 0) > 0) sMiss.push('waste');
    if (SR && grade && grade.g === 'S') { if (score < SR.min) sMiss.push('score'); if (avgWait > SR.wait) sMiss.push('wait'); if ((st.maxCombo || 0) < SR.combo) sMiss.push('combo'); }
    const sBlocked = sMiss.length > 0;
    if (sBlocked && grade && grade.g === 'S') grade = NM.RATING.grades.find((g) => g.g === 'A');
    return { score, grade, part, avgWait: Math.round(avgWait), avgDirty: Math.round(avgDirty),
      waste: st.waste || 0, wasteN: st.wasteN || 0, wasteScore: st.wasteScore || 0, wrongN: st.wrongN || 0, wrongScore: st.wrongScore || 0, sBlocked, sMiss, sRule: SR,
      tips: NM.tips(st, part, { avgWait, score, sBlocked, sMiss, SR }), comments: NM.comments(st, part, { avgWait }) };
  };
  // v5 送錯菜：評分 −5（一天最多扣 25）、耐心 −20%、這桌之後的菜少 10%（最多 −30%）
  NM.WRONG = { score: 5, cap: 25, pat: 0.2, tipCut: 0.1, tipCutMax: 0.3 };
  // v5 結算小提示：挑最弱的 1–3 項，用友善、具體的話說明下次怎麼做
  // ---------- 結果頁「客人留言」：依今天的表現挑 2～3 句（好壞都有，具體點名菜色） ----------
  // v7.0.5（擁有者 12/17）：每句來自今天真的來過的不同客人（用他的頭像），台詞依菜色／狀況從較大的句庫挑，同一次結算不重複。
  NM.FACE_EXPR = ['auntie', 'grandpa', 'lady', 'office', 'student', 'taike', 'uncle', 'worker'];   // 有表情頭像（_h 開心、_w 不滿）的客人
  NM.guestFace = (c, good) => (NM.FACE_EXPR.includes(c) ? 'c_' + c + (good ? '_h' : '_w') : NM.CHAR_INFO[c] ? 'face_' + c : (good ? 'c_uncle_h' : 'c_lady_w'));
  NM.COMMENT_LINES = {
    wok:     ['{n}鑊氣十足！', '{n}一上桌就冒煙，香！', '{n}有焦香味，是大火炒的', '{n}夠熱夠香，這才叫熱炒'],
    fryer:   ['{s}好酥！', '{s}外酥內嫩，涮嘴', '{s}炸得剛剛好，不油', '{s}一口接一口停不下來'],
    steamer: ['{n}好鮮好嫩～', '{n}蒸得剛好，湯汁好甜', '{n}好新鮮，吃得到海味'],
    stew:    ['{n}燉得好入味', '{n}湯頭好濃，喝了暖起來', '{n}肉燉到軟爛，讚'],
    cold:    ['{n}清爽開胃', '{n}冰冰涼涼，配熱炒剛好'],
    rice:    ['{n}粒粒分明，讚！', '{n}炒得好乾爽，一粒一粒', '{n}好香，一碗不夠'],
    wokhei:  ['這鑊氣，跟老店一樣香！', '鍋氣十足，香到隔壁桌都在看', '火候剛好，這才叫熱炒', '大火快炒的香味，回家煮不出來'],
    beer:    ['配啤酒剛剛好，乾啦！', '啤酒冰、菜夠味，今晚值得', '再來一手啤酒！', '下班來一杯配熱炒，人生啊～'],
    fast:    ['上菜好快，下次再來！', '才坐下菜就來了，效率一流', '趕時間也吃得到熱炒，讚', '完全不用等，太舒服了'],
    slow:    ['等好久…肚子好餓', '下次可以快一點嗎？', '菜好吃，但等太久了', '等到啤酒都退冰了…'],
    angry:   ['等不到菜，先走了…', '坐半天沒上菜，下次再說吧', '餓到受不了，換一家'],
    burnt:   ['{n}今天有點焦焦的', '{n}吃起來有點苦味', '{n}炒過頭了啦'],
    wrong:   ['老闆，我沒點{n}啦…', '送錯桌了吧？{n}不是我的', '我的菜呢？怎麼來了{n}'],
    wrong0:  ['老闆送錯菜了', '這盤好像不是我們點的'],
    meh:     ['{n}普普通通，再加油', '{n}還可以，差一點火候', '{n}味道淡了一點'],
    dirty:   ['桌子有點髒，坐不太下去', '桌上還有上一桌的碗盤…'],
    good:    ['老闆人很好，會再來～', '這攤是我的口袋名單！', '吃飽飽，明天再來', '價錢實在、份量又足', '帶朋友來準沒錯', '夜市就是要吃這一味'],
  };
  NM.comments = (st, part, x, rnd) => {
    rnd = rnd || Math.random;
    const L = NM.COMMENT_LINES, mist = st.mist || {}, ds = st.dishStats || {};
    const nm = (k) => (NM.DISH[k] ? NM.DISH[k].name : '');
    const pickT = (arr, k) => { const n = nm(k), s = n.replace(/^(鹹酥|椒鹽|酥炸)/, ''); const pool = arr.filter((t) => !used.has(t.replace('{n}', n).replace('{s}', s))); const t = (pool.length ? pool : arr)[Math.floor(rnd() * (pool.length || arr.length))]; return t.replace('{n}', n).replace('{s}', s); };
    const used = new Set();
    // 今天的客人：同一種客人只留一位，頭像才不會重複
    const seen = new Set(), guests = [];
    (st.guests || []).forEach((g) => { if (g && g.c && !seen.has(g.c)) { seen.add(g.c); guests.push(g); } });
    const free = () => guests.filter((g) => !g._used);
    const take = (pref) => { const pool = free(); if (!guests.length) return null; const g = pool.find(pref || (() => true)) || null; return g; };
    const cand = [];   // { s: 好/壞, kind, k（菜）, who（挑客人的條件）, pri }
    const praiseKind = (k) => { const d = NM.DISH[k]; if (/炒飯$/.test(d.name)) return 'rice'; return L[d.station] ? d.station : 'wok'; };
    Object.keys(ds).filter((k) => nm(k) && ds[k].perfect).sort((a, b) => ds[b].perfect - ds[a].perfect).slice(0, 2)
      .forEach((k, i) => cand.push({ s: 1, kind: praiseKind(k), k, pri: i ? 6 : 10, who: (g) => !g.angry && g.srv.some((v) => v.k === k && v.q === '完美') }));
    const wrong = Object.keys(mist).find((k) => mist[k].wrong);
    if (st.wrongN) cand.push(wrong && nm(wrong) ? { s: 0, kind: 'wrong', k: wrong, pri: 9, who: (g) => g.wrong } : { s: 0, kind: 'wrong0', pri: 9, who: (g) => g.wrong });
    if (st.lost) cand.push({ s: 0, kind: 'angry', pri: 8.5, who: (g) => g.angry });
    if (part.wait < 0.7 || st.lost) cand.push({ s: 0, kind: 'slow', pri: 8, who: (g) => !g.angry && (g.patR < 0.5 || g.wait > 45) });
    const burnt = Object.keys(mist).filter((k) => mist[k].burnt && nm(k));
    if (burnt.length) cand.push({ s: 0, kind: 'burnt', k: burnt[0], pri: 7.5, who: (g) => g.order.includes(burnt[0]) });
    const meh = Object.keys(mist).filter((k) => mist[k].meh && nm(k) && !burnt.includes(k));
    if (meh.length) cand.push({ s: 0, kind: 'meh', k: meh[0], pri: 5, who: (g) => g.srv.some((v) => v.k === meh[0] && v.q !== '完美') });
    if (part.clean < 0.7) cand.push({ s: 0, kind: 'dirty', pri: 6 });
    if (st.wokhei >= 3) cand.push({ s: 1, kind: 'wokhei', pri: 8, who: (g) => !g.angry && g.srv.some((v) => v.wok) });
    if (st.beer >= 3) cand.push({ s: 1, kind: 'beer', pri: 7, who: (g) => !g.angry && !NM.isMinor(g.c) && (g.srv.some((v) => v.beer) || ((NM.CHAR_INFO[g.c] || {}).beer || 0) >= 0.5) });
    if (part.calm >= 0.95 && part.wait >= 0.85) cand.push({ s: 1, kind: 'fast', pri: 6.5, who: (g) => !g.angry && g.wait < 25 });
    const reg = guests.find((g) => g.reg && !g.angry);
    if (reg) { const R = (NM.REGULARS || []).find((r) => r.id === reg.reg); if (R && R.lines && R.lines.length) cand.push({ s: 1, kind: 'reg', lines: R.lines, pri: 6.8, who: (g) => g === reg }); }
    cand.push({ s: 1, kind: 'good', pri: 1 }, { s: 1, kind: 'good', pri: 0.5 });
    // 好評、負評交錯，最多 3 句；有客人資料時一句一位客人
    const pos = cand.filter((o) => o.s).sort((a, b) => b.pri - a.pri), neg = cand.filter((o) => !o.s).sort((a, b) => b.pri - a.pri), order = [];
    while (order.length < 6 && (pos.length || neg.length)) { if (pos.length) order.push(pos.shift()); if (neg.length) order.push(neg.shift()); }
    const max = guests.length ? Math.min(3, guests.length) : 3, res = [];
    for (const o of order) {
      if (res.length >= max) break;
      let g = null;
      if (guests.length) {
        const loose = o.s ? (h) => !h.angry : o.kind === 'dirty' ? () => true : (h) => h.angry || h.patR < 0.6 || h.srv.some((v) => !v.beer && v.q !== '完美');
        g = take(o.who) || (o.kind === 'angry' || o.kind === 'wrong' || o.kind === 'wrong0' ? null : take(o.k ? (h) => loose(h) && h.order.includes(o.k) : loose) || take(loose));
        if (!g) continue;
        g._used = true;
      }
      const t = o.kind === 'reg' ? o.lines[Math.floor(rnd() * o.lines.length)] : pickT(L[o.kind], o.k);
      if (used.has(t)) { if (g) g._used = false; continue; }
      used.add(t);
      const fallback = o.s ? ['c_uncle_h', 'c_taike_h', 'c_auntie_h'][res.length % 3] : ['c_lady_w', 'c_office_w', 'c_grandpa_w'][res.length % 3];
      res.push({ good: !!o.s, t, c: g ? g.c : null, face: g ? NM.guestFace(g.c, !!o.s) : fallback });
    }
    guests.forEach((g) => { delete g._used; });
    return res;
  };

  NM.tips = (st, part, x) => {
    const c = [];
    const add = (sev, t) => c.push({ sev, t });
    if (st.wasteN) add(0.5 + 0.1 * st.wasteN, `今天丟了 ${st.wasteN} 次食材，下鍋前先看一眼點單和食譜順序`);
    if (st.wrongN) add(0.55 + 0.1 * st.wrongN, `送錯菜 ${st.wrongN} 次，上菜前對一下點單上的桌號和菜色`);
    if (st.burnt) add(0.45 + 0.1 * st.burnt, `火候太大燒焦了 ${st.burnt} 道，進度條到綠色就起鍋`);
    if (st.lost) add(0.6 + 0.15 * st.lost, `有 ${st.lost} 組客人等不及先走了，先照顧耐心快沒的那桌`);
    if (part.wait < 0.75) add(1 - part.wait, `有客人等太久（平均 ${x.avgWait} 秒），可以先出快的菜`);
    if (part.clean < 0.75) add(0.9 - part.clean, '桌子髒比較久，客人走了記得點一下收桌');
    if (part.service < 0.85 && st.ordered > 2) add(1 - part.service, '還有菜沒送到，從最左邊那張點單開始做');
    if (part.technique < 0.5 && st.food > 4) add(0.35, '注意各料理台的火候、調味與出餐速度');
    // 依「每道菜的失誤」給具體建議：哪一道最常燒焦／火候不完美／送錯
    const mist = st.mist || {}, nm = (k) => (NM.DISH[k] ? NM.DISH[k].name : '');
    const worst = (kind) => Object.keys(mist).filter((k) => nm(k) && mist[k][kind]).sort((a, b) => mist[b][kind] - mist[a][kind])[0];
    const wb = worst('burnt'), wm = worst('meh'), ww = worst('wrong');
    if (wb && mist[wb].burnt >= 1) { const i = c.findIndex((o) => o.t.includes('燒焦')); if (i >= 0) c[i].t = `「${nm(wb)}」燒焦 ${mist[wb].burnt} 次，${NM.DISH[wb].station === 'fryer' ? '炸鍋油溫高時早點撈起' : NM.DISH[wb].station && NM.DISH[wb].station !== 'wok' ? '蒸／燉好了就開蓋起鍋' : '進度條到綠色就起鍋'}`; }
    if (wm && mist[wm].meh >= 2) add(0.4 + 0.05 * mist[wm].meh, `「${nm(wm)}」有 ${mist[wm].meh} 盤不夠完美，起鍋抓在綠色正中間`);
    if (ww && mist[ww].wrong >= 1) { const i = c.findIndex((o) => o.t.includes('送錯菜')); if (i >= 0) c[i].t = `「${nm(ww)}」送錯桌 ${mist[ww].wrong} 次，上菜前對一下點單上的桌號`; }
    c.sort((a, b) => b.sev - a.sev);
    const out = c.slice(0, 3).map((o) => o.t);
    if (x.sBlocked && x.score >= 90 && out.length < 3) {
      const m = x.sMiss || ['waste'], R = x.SR || {};
      out.push('差一點就 S 了！' + (m.includes('waste') ? '明天少丟一次食材' : m.includes('wait') ? `這家店的 S 要平均 ${R.wait} 秒內上菜` : m.includes('combo') ? `這家店的 S 要連擊 ${R.combo} 以上` : '分數再高一點') + '試試看');
    }
    if (!out.length) out.push('做得很好！明天試試更多菜色、更多鍋');
    return out;
  };
  // ======================================================================
  // v6（Phase B）：步驟計價、熟練度、功夫菜、洗碗、特殊日、S 門檻、食譜解鎖、生啤拉霸、整桌乾杯、廣告
  // ======================================================================
  // ---- 功夫菜：4～5 種食材（主料＋加料＋調味），沿用既有食材；wok 下料 → 加料 → 調味 → 翻炒 ----
  NM.DISHES.push(
    { id: 'kf_sanxian',  station: 'wok', ing: 'squid', adds: ['shrimp', 'clam'],   seasons: ['basil'],          name: '塔香三鮮',     rank: 3, kungfu: true },
    { id: 'kf_sanbei',   station: 'wok', ing: 'lamb',  adds: ['cuttle'],           seasons: ['basil', 'sesame'], name: '三杯海陸',     rank: 3, kungfu: true },
    { id: 'kf_shacha',   station: 'wok', ing: 'lamb',  adds: ['squid', 'veg'],     seasons: ['sacha'],          name: '沙茶海陸雙拼', rank: 4, kungfu: true },
    { id: 'kf_hakka',    station: 'wok', ing: 'hakka', adds: ['squid', 'chive'],   seasons: ['garlic', 'chili'], name: '客家大鍋炒',   rank: 4, kungfu: true },
    { id: 'kf_rice',     station: 'wok', ing: 'rice',  adds: ['shrimp', 'squid', 'clam'], seasons: ['garlic'],  name: '海鮮總匯炒飯', rank: 4, kungfu: true },
    { id: 'kf_crab',     station: 'wok', ing: 'crab',  adds: ['chive'],            seasons: ['garlic', 'chili'], name: '避風塘炒蟹',   rank: 5, kungfu: true, premium: true },
  );
  NM.DISH_LOC.kf_crab = 3;
  NM.DISHES.forEach((d) => (NM.DISH[d.id] = d));
  NM.DISHES.forEach((d) => { d.vessel = NM.inferVessel(d); });
  NM.DISH_ART.push('kf_sanxian', 'kf_sanbei', 'kf_shacha', 'kf_hakka', 'kf_rice', 'kf_crab');
  NM.dishParts = (d) => ({ adds: (d && (d.adds || (d.add ? [d.add] : []))) || [], seasons: (d && (d.seasons || (d.season ? [d.season] : []))) || [] });
  // 某道菜要的「加料」：功夫菜可以在鍋裡加 1～3 樣已有的食材
  NM.isAddFor = (menu, ing, have, k) => menu.some((id) => { const d = NM.DISH[id]; if (!d || d.station !== 'wok' || d.ing !== ing) return false; const p = NM.dishParts(d); return p.adds.includes(k) && !have.includes(k) && have.every((h) => p.adds.includes(h)); });
  NM.canSeason2 = (menu, ing, have, s) => menu.some((id) => { const d = NM.DISH[id]; if (!d || d.ing !== ing) return false; const p = NM.dishParts(d); return p.seasons.length > have.length && p.seasons.includes(s) && have.every((h) => p.seasons.includes(h)); });
  // 鍋裡的東西 → 哪一道菜（順序不拘）
  NM.matchDish = (station, ing, seasons, adds) => {
    const ss = (seasons || []).filter(Boolean).slice().sort().join(','), aa = (adds || []).filter(Boolean).slice().sort().join(',');
    const hit = NM.DISHES.find((d) => (d.station || 'wok') === station && d.ing === ing && NM.dishParts(d).seasons.slice().sort().join(',') === ss && NM.dishParts(d).adds.slice().sort().join(',') === aa);
    return hit ? hit.id : null;
  };

  // ---- 步驟計價：步驟越多、食材越好、設備越久 → 越貴（同一套公式算所有菜，新菜也一樣）----
  NM.ING_VALUE = { veg: 30, cabbage: 33, rice: 44, loofah: 40, chive: 40, clam: 52, hardclam: 62, shrimp: 58, oyster: 64, squid: 64, lamb: 78, hakka: 80, cuttle: 86, crab: 132, lobster: 195, cucumber: 22, tofu: 26, kelp: 24, dougan: 28, bamboo: 26, kouji: 36 };
  NM.STEP_VALUE = 12;
  NM.dishSteps = (d) => {
    if (!d || d.beer || d.drink) return 2;
    const st = d.station || 'wok', p = NM.dishParts(d), ex = p.adds.length + p.seasons.length, ing = NM.ING[d.ing] || {};
    if (st === 'wok') return 1 + ex + (ing.toss || 2) + 1;
    if (st === 'fryer') return 5 + ex;
    if (st === 'steamer') return 3 + ex;
    if (st === 'cold') return 2 + ex;
    return 2 + ex;
  };
  NM.basePrice = (d) => {
    if (!d || d.beer || d.drink) return d ? d.price : 0;
    const p = NM.dishParts(d), v = NM.ING_VALUE[d.ing] || 60;
    const addV = p.adds.reduce((a, k) => a + 0.55 * (NM.ING_VALUE[k] || 50), 0);
    const stB = { wok: 0, fryer: 14, steamer: 20, stew: 28, cold: -6 }[d.station || 'wok'];
    return Math.round(((v + addV + NM.STEP_VALUE * NM.dishSteps(d) + stB) * (1 + 0.1 * (d.rank || 0)) * (d.kungfu ? 1.1 : 1)) / 5) * 5;
  };
  NM.DISHES.forEach((d) => { if (!d.beer && !d.drink) { d.price0 = d.price; d.price = NM.basePrice(d); } d.cost = 0; });

  // ---- 熟練度：每道菜做越多、越完美 → 星星（0～5）、售價 +6%/星、客人越常點 ----
  NM.MASTERY = { at: [0, 4, 12, 28, 55, 100], priceStep: 0.06, orderW: 0.3, names: ['生手', '入門', '熟手', '拿手', '招牌', '神級'] };
  NM.masteryPts = (o) => (o ? (o.n || 0) + (o.perfect || 0) : 0);
  NM.masteryLv = (o) => { const p = NM.masteryPts(o); let lv = 0; NM.MASTERY.at.forEach((t, i) => { if (p >= t) lv = i; }); return lv; };
  NM.masteryNext = (o) => { const lv = NM.masteryLv(o); return lv >= 5 ? null : NM.MASTERY.at[lv + 1] - NM.masteryPts(o); };
  NM.priceOf = (key, mast) => { const d = NM.DISH[key]; if (!d) return 40; const lv = (mast && mast[key]) || 0; return Math.round((d.price * (1 + NM.MASTERY.priceStep * lv)) / 5) * 5; };

  // ---- 食譜解鎖：不用花錢買。升階級自動解鎖、常客好感到了會傳授拿手菜、功夫菜要先把基本菜練熟（付費包＝提早解鎖）----
  // unlock：{ rank } 預設；{ reg, aff } 常客傳授；{ mast: { 菜: 星 } } 熟練挑戰
  const UNL = {
    veg_sacha: { reg: 'azhong', aff: 2 }, clam_basil: { reg: 'haibo', aff: 2 }, cabbage_garlic: { reg: 'xiaofang', aff: 2 },
    rice_shrimp: { reg: 'xiaoan', aff: 3 }, hardclam_chili: { reg: 'dege', aff: 3 }, rice_lamb_sacha: { reg: 'akai', aff: 3 },
    rice_squid_basil: { reg: 'azhe', aff: 3 }, st_oyster: { reg: 'xiulan', aff: 3 }, hakka: { reg: 'lin', aff: 2 }, cuttle_basil: { reg: 'luo', aff: 4 },
    kf_sanxian: { mast: { squid_basil: 3, clam_basil: 2 } }, kf_sanbei: { mast: { lamb_basil: 3 } }, kf_shacha: { mast: { lamb_sacha: 3, squid_sacha: 2 } },
    kf_hakka: { mast: { hakka: 3, chive_chili: 3 } }, kf_rice: { mast: { rice_shrimp: 3, rice_squid_basil: 2 } }, kf_crab: { mast: { crab_chili: 3 } },
  };
  const DAY_GATE = { cabbage: 2, shrimp: 3, rice_garlic: 4, d_draft: 4, c_tofu_soy: 3, c_kelp_chili: 4, c_dougan: 5 };   // 學徒期的菜：開店第幾天自動學會（取代以前的 $600～$1,200 食譜費）
  NM.DISHES.forEach((d) => { d.unlock = UNL[d.id] || { rank: d.rank || 0, day: DAY_GATE[d.id] || 0 }; });
  // 解鎖條件文字
  NM.unlockText = (d) => {
    const u = d.unlock || {};
    if (u.reg) { const g = NM.REGULARS.find((x) => x.id === u.reg); return `常客「${g ? g.name : u.reg}」好感 ${u.aff} 時傳授`; }
    if (u.mast) return '功夫菜考驗：' + Object.entries(u.mast).map(([k, n]) => `「${NM.DISH[k].name}」${n}★`).join('、');
    if (u.day && !u.rank) return `開店第 ${u.day} 天自動學會`;
    return `階級「${NM.RANKS[u.rank || 0].name}」自動解鎖`;
  };

  // ---- 洗碗：乾淨餐具共用一池（盤／碗／蒸籠／砂鍋都算 1）；客人吃完收桌，髒的回到洗碗槽 ----
  NM.PLATES = { base: 8, perDw: 4, tapWash: 1, autoSec: [0, 3.2, 1.9, 1.1], ladySec: [0, 4.5, 3.5, 2.5], pile: 14 };

  // ---- 特殊日事件（第 6 天起，約每 4 天一次；可以看廣告預覽／重抽明天）----
  NM.EVENTS = [
    { id: 'typhoon', fx: '客人 -38%，每桌多點 1 道', name: '颱風天',     icon: '🌀', desc: '客人少一半，但來的都是大胃王：每桌多點一道', rateMul: 0.62, itemsAdd: 1 },
    { id: 'payday', fx: '客人 +35%，耐心 -10%，小費 +5%',  name: '發薪日',     icon: '💰', desc: '下班人潮！客人多 35%、比較沒耐心，小費 +5%', rateMul: 1.35, patMul: 0.9, tipAdd: 0.05 },
    { id: 'temple', fx: '客人 +8%，最多來 2 團坐滿的大桌客',  name: '廟會大拜拜', icon: '🏮', desc: '會來 2 團大桌客，一次點很多菜', rateMul: 1.08, bigGroups: 2 },
    { id: 'live', fx: '小費 +25%，丟食材、送錯菜扣分加倍',    name: '網紅直播',   icon: '📱', desc: '直播中！小費 +25%，但失誤扣分加倍', tipAdd: 0.25, mistakeMul: 2 },
    { id: 'outage', fx: '開店第 70 秒停電 15 秒：爐火全熄、爐具暫停',  name: '停電',       icon: '🕯️', desc: '中途會停電 15 秒，爐火全熄，鍋子先別放料', outageAt: 70, outageLen: 15 },
    { id: 'critic', fx: '評論家羅老師必來；他那桌做得好，帳單加 50% 小費',  name: '評論家突擊', icon: '📝', desc: '羅老師今天一定會來，做得好有大額小費', forceCritic: true, criticTip: 0.5 },
  ];
  NM.eventFor = (day, roll) => {
    if (day < 6 || (day % 4) !== 2) return null;
    const i = Math.abs(Math.floor(Math.sin(day * 12.9898 + (roll || 0) * 78.233) * 43758.5453)) % NM.EVENTS.length;
    return NM.EVENTS[i];
  };

  // ---- S 評價：店面越高級越嚴（零損耗 ＋ 平均上菜時間 ＋ 最高連擊）----
  NM.S_RULE = [
    { min: 90, wait: 36, combo: 3 }, { min: 90, wait: 33, combo: 4 }, { min: 91, wait: 30, combo: 5 },
    { min: 92, wait: 28, combo: 6 }, { min: 93, wait: 26, combo: 7 }, { min: 94, wait: 24, combo: 8 },
  ];

  // ---- 生啤拉霸：按住倒酒、液面碰到綠色泡沫線再放開；整桌乾杯：一桌的飲料在幾秒內送齊 ----
  // fillSec＝倒到 f=1 的基準秒數；進完美區後再乘 slowMul，綠線比較好瞄、觸控放開晚一點也不會立刻滿出。
  // perfect／ok 是杯內液面比例（跟綠帶同一套座標）；ok[1] 也是滿出閾值（要超過約 1.08 才算溢）。
  NM.DRAFT = { fillSec: 2.8, perfect: [0.70, 0.92], ok: [0.50, 1.08], slowMul: 0.72, tip: 0.25, unlockDay: 4, priceMul: 1.3 };
  NM.TOAST = { window: 7, tip: 0.12, minDrinks: 2 };

  // ---- 廣告（v6）：營業中不再有救援廣告、沒有每日上限；獎勵多半不是錢 ----
  // 唯一的金錢廣告＝打烊「加碼紅包」：隨機 +20～50%，同一天看越多次越少，第 4 次起改送非金錢獎勵；畫面上顯示的金額＝實際入帳
  NM.ADS = { double: 0, coins: 0, discount: 0, patience: 0, coinsAmt: 0, discountPct: 0,
    envelope: { min: 0.2, max: 0.5, decay: 0.8, moneyViews: 3, cap: 6000 } };
  NM.AD_REWARDS = [
    { id: 'mastx2',  name: '熟練度加倍',     desc: '下一天做的菜，熟練度算兩倍' },
    { id: 'affinity', name: '常客好感 +1',   desc: '隨機一位認識的常客好感 +1' },
    { id: 'preview', name: '預覽明天',       desc: '先看明天會不會是特殊日，可以重抽一次' },
    { id: 'theme',   name: '裝潢試用 1 天',   desc: '免費試用一款付費裝潢一天' },
    { id: 'shards',  name: '裝潢碎片 ×3',    desc: '集滿 10 片換一款裝潢' },
  ];
  NM.SHARDS_PER_THEME = 10;
  NM.envelopePct = (views, r) => { const E = NM.ADS.envelope; return (E.min + (E.max - E.min) * r) * Math.pow(E.decay, views); };

})();
