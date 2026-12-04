/* 夜市熱炒王 v3 — 遊戲資料表（數值平衡請改這裡；說明見 ECONOMY.md） */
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
    clam:     { name: '蛤蜊',   t: 3.8, wp: 6.0, wo: 4.0, box: 'tank' },
    cabbage:  { name: '高麗菜', t: 3.4, wp: 6.0, wo: 4.0, box: 'basket' },
    shrimp:   { name: '鮮蝦',   t: 3.4, wp: 5.5, wo: 4.0, box: 'tank', fry: true },
    hardclam: { name: '海瓜子', t: 3.6, wp: 5.5, wo: 3.8, box: 'tank' },
    squid:    { name: '中卷',   t: 4.0, wp: 5.0, wo: 3.6, box: 'basket' },
    chive:    { name: '韭菜花絞肉', t: 3.6, wp: 5.0, wo: 3.6, box: 'basket' },
    oyster:   { name: '蚵仔',   t: 3.6, wp: 5.0, wo: 3.4, box: 'basket', fry: true },
    loofah:   { name: '絲瓜',   t: 3.8, wp: 5.0, wo: 3.4, box: 'basket' },
    lamb:     { name: '羊肉',   t: 4.2, wp: 4.6, wo: 3.2, box: 'basket' },
    hakka:    { name: '客家小炒料', t: 4.4, wp: 4.6, wo: 3.2, box: 'basket' },
    cuttle:   { name: '花枝',   t: 4.2, wp: 4.6, wo: 3.2, box: 'basket', fry: true },
    crab:     { name: '螃蟹',   t: 5.0, wp: 4.6, wo: 3.2, box: 'tank' },
    lobster:  { name: '龍蝦',   t: 5.6, wp: 4.4, wo: 3.0, box: 'tank' },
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
  };

  // 烹飪設備（料理會指定需要哪種設備）
  NM.STATIONS = {
    wok:     { name: '炒鍋', desc: '翻炒、火候、鑊氣。熱炒的靈魂。' },
    fryer:   { name: '炸鍋', desc: '放籃下鍋 → 看油溫冒泡 → 金黃時起鍋 → 甩油 → 撒胡椒鹽。' },
    steamer: { name: '蒸籠', desc: '清蒸魚、蒸蝦、蒸蛋（開發中）', roadmap: true },
    claypot: { name: '煲鍋', desc: '三杯雞煲、羊肉爐（開發中）', roadmap: true },
  };

  // 料理：station 設備；cost＝食譜價（0＝開店就會）；rank＝需要階級；premium＝付費食譜包可提前解鎖
  NM.DISHES = [
    { id: 'veg',            station: 'wok',   ing: 'veg',      season: null,      name: '炒空心菜',   price: 100, rank: 0, cost: 0 },
    { id: 'clam',           station: 'wok',   ing: 'clam',     season: null,      name: '炒蛤蜊',     price: 150, rank: 0, cost: 0 },
    { id: 'beer',           station: null,    ing: null,       season: null,      name: '冰啤酒',     price: 80,  rank: 0, cost: 0, beer: true },
    { id: 'cabbage',        station: 'wok',   ing: 'cabbage',  season: null,      name: '炒高麗菜',   price: 110, rank: 0, cost: 600 },
    { id: 'shrimp',         station: 'wok',   ing: 'shrimp',   season: null,      name: '胡椒蝦',     price: 160, rank: 0, cost: 1200 },
    { id: 'veg_garlic',     station: 'wok',   ing: 'veg',      season: 'garlic',  name: '蒜炒空心菜', price: 130, rank: 1, cost: 1500 },
    { id: 'hardclam_basil', station: 'wok',   ing: 'hardclam', season: 'basil',   name: '塔香海瓜子', price: 180, rank: 1, cost: 2500 },
    { id: 'f_shrimp_pepsalt', station: 'fryer', ing: 'shrimp', season: 'pepsalt', name: '鹹酥溪蝦',   price: 190, rank: 1, cost: 0, needs: 'fryer' },
    { id: 'squid',          station: 'wok',   ing: 'squid',    season: null,      name: '炒中卷',     price: 170, rank: 1, cost: 3000 },
    { id: 'chive_chili',    station: 'wok',   ing: 'chive',    season: 'chili',   name: '蒼蠅頭',     price: 160, rank: 1, cost: 3500 },
    { id: 'oyster',         station: 'wok',   ing: 'oyster',   season: null,      name: '豆豉蚵仔',   price: 190, rank: 2, cost: 4500 },
    { id: 'f_oyster_pepsalt', station: 'fryer', ing: 'oyster', season: 'pepsalt', name: '鹹酥蚵仔',   price: 210, rank: 2, cost: 5000, needs: 'fryer' },
    { id: 'loofah_sesame',  station: 'wok',   ing: 'loofah',   season: 'sesame',  name: '麻油炒絲瓜', price: 160, rank: 2, cost: 4000 },
    { id: 'shrimp_garlic',  station: 'wok',   ing: 'shrimp',   season: 'garlic',  name: '蒜香蝦',     price: 200, rank: 2, cost: 5500 },
    { id: 'lamb_sacha',     station: 'wok',   ing: 'lamb',     season: 'sacha',   name: '沙茶羊肉',   price: 220, rank: 2, cost: 7000 },
    { id: 'hakka',          station: 'wok',   ing: 'hakka',    season: null,      name: '客家小炒',   price: 220, rank: 3, cost: 9000 },
    { id: 'squid_basil',    station: 'wok',   ing: 'squid',    season: 'basil',   name: '三杯中卷',   price: 240, rank: 3, cost: 10000 },
    { id: 'cuttle_wuwei',   station: 'wok',   ing: 'cuttle',   season: 'wuwei',   name: '五味花枝',   price: 250, rank: 3, cost: 12000 },
    { id: 'f_cuttle_pepsalt', station: 'fryer', ing: 'cuttle', season: 'pepsalt', name: '椒鹽花枝',   price: 260, rank: 3, cost: 12000, needs: 'fryer' },
    { id: 'crab',           station: 'wok',   ing: 'crab',     season: null,      name: '炒螃蟹',     price: 300, rank: 4, cost: 18000, premium: true },
    { id: 'crab_chili',     station: 'wok',   ing: 'crab',     season: 'chili',   name: '辣炒螃蟹',   price: 340, rank: 4, cost: 24000, premium: true },
    { id: 'lobster',        station: 'wok',   ing: 'lobster',  season: null,      name: '炒龍蝦',     price: 420, rank: 5, cost: 36000, premium: true },
    { id: 'lobster_garlic', station: 'wok',   ing: 'lobster',  season: 'garlic',  name: '蒜蓉龍蝦',   price: 480, rank: 5, cost: 48000, premium: true },
  ];
  NM.DISH = {};
  NM.DISHES.forEach((d) => (NM.DISH[d.id] = d));
  NM.dishKey = (station, ing, season) => (station === 'fryer' ? 'f_' : '') + ing + (season ? '_' + season : '');
  NM.dishImg = (d) => (d.beer ? 'beer_open' : d.station === 'fryer' ? `${d.ing}_fried` : `${d.ing}_ok`);

  // 場地
  NM.LOCS = [
    { id: 'street', name: '路邊攤',       cost: 0,      rank: 0, price: 1.0,  rate: 1.0,  tm: 1.0,  tint: 0xffffff, desc: '三張破桌子，夢想從這裡開始。' },
    { id: 'market', name: '夜市攤位',     cost: 15000,  rank: 1, price: 1.2,  rate: 1.1,  tm: 1.2,  tint: 0xffe2f0, desc: '人潮洶湧的夜市黃金攤位。' },
    { id: 'rechao', name: '熱炒店',       cost: 45000,  rank: 3, price: 1.45, rate: 1.2,  tm: 1.45, tint: 0xffd9b0, desc: '啤酒配熱炒，下班人潮擠滿整間店。' },
    { id: 'harbor', name: '海港海鮮餐廳', cost: 100000, rank: 4, price: 1.8,  rate: 1.3,  tm: 1.8,  tint: 0xc8e4ff, desc: '面海的海鮮餐廳，大客人出手闊綽！' },
  ];

  // 桌椅等級：cap＝每桌最多幾位客人（同桌一張點菜單，不會互相擋住）
  NM.TABLES = [
    { name: '破舊小桌', tex: 'table1', cap: 1, w: 170 },
    { name: '雙人桌',   tex: 'table2', cap: 2, w: 200 },
    { name: '四人桌',   tex: 'table4', cap: 4, w: 214 },
    { name: '六人圓桌', tex: 'table6', cap: 6, w: 226 },
  ];

  NM.THEMES = [
    { id: 'lantern', name: '紅燈籠（預設）', free: true },
    { id: 'neon', name: '霓虹夜市裝潢', product: 'decor_neon', tint: 0xe9d5ff },
    { id: 'retro', name: '古早紅白裝潢', product: 'decor_retro', tint: 0xfff1e0 },
  ];

  // 升級（金幣主要出口）。ad：可以看廣告打 75 折
  const L = (arr) => (lv) => arr[lv];
  NM.UPGRADES = {
    // 廚房
    woks:      { cat: 'kitchen', name: '加開炒鍋', max: 3, cost: L([2500, 9000, 24000]), rank: L([0, 1, 2]), desc: (lv) => `炒鍋 ${1 + lv} → ${2 + lv} 口`, ad: true },
    fryer:     { cat: 'kitchen', name: '炸鍋', max: 1, cost: L([6000]), rank: L([1]), desc: () => '新設備！解鎖炸物（附送食譜「鹹酥溪蝦」）', ad: true },
    stability: { cat: 'kitchen', name: '穩定火候', max: 5, cost: L([800, 1600, 3200, 6000, 11000]), rank: L([0, 0, 1, 2, 3]), desc: () => '完美熟度區間 +15%（比較不容易焦）', ad: true },
    stove:     { cat: 'kitchen', name: '快速爐', max: 4, cost: L([1500, 4000, 9000, 18000]), rank: L([0, 1, 2, 3]), desc: () => '所有料理熟得更快 +8%', ad: true },
    fryTemp:   { cat: 'kitchen', name: '恆溫炸鍋', max: 2, cost: L([3000, 8000]), rank: L([1, 2]), desc: () => '油溫更穩、金黃區間 +20%', needs: 'fryer', ad: true },
    plates:    { cat: 'kitchen', name: '多一個出菜盤', max: 2, cost: L([1200, 5000]), rank: L([0, 1]), desc: (lv) => `出菜盤 ${2 + lv} → ${3 + lv} 個` },
    fridge:    { cat: 'kitchen', name: '啤酒冰箱', max: 1, cost: L([1500]), rank: L([0]), desc: () => '出餐口多一個啤酒位' },
    // 外場
    tables:    { cat: 'dining', name: '升級桌椅', max: 3, cost: L([3000, 9000, 24000]), rank: L([0, 1, 3]), desc: (lv) => `${NM.TABLES[lv].name} → ${NM.TABLES[lv + 1].name}（一桌最多 ${NM.TABLES[lv + 1].cap} 人，可接團體客）`, ad: true },
    fan:       { cat: 'dining', name: '電風扇', max: 3, cost: L([1500, 4000, 9000]), rank: L([0, 1, 2]), desc: () => '客人涼快，耐心下降 -10%', ad: true },
    tea:       { cat: 'dining', name: '奉茶桶', max: 2, cost: L([2000, 6000]), rank: L([1, 2]), desc: () => '客人入座先喝茶，初始耐心 +12%' },
    tv:        { cat: 'dining', name: '棒球轉播電視', max: 1, cost: L([8000]), rank: L([2]), desc: () => '看球看到忘記等，耐心下降 -15%' },
    sign:      { cat: 'dining', name: '霓虹招牌', max: 4, cost: L([2500, 6000, 13000, 26000]), rank: L([0, 1, 2, 3]), desc: () => '每道菜售價 +5%' },
    // 清潔
    rag:       { cat: 'clean', name: '超細纖維抹布', max: 1, cost: L([800]), rank: L([0]), desc: () => '髒桌、打翻的湯汁點 1 下就乾淨（原本要 3 下）' },
    helper:    { cat: 'clean', name: '請清潔阿姨', max: 1, cost: L([15000]), rank: L([2]), desc: () => '阿姨會自動收桌、拖地' },
  };

  // 付費內購（價格由商店後台決定，這裡只是顯示文字）
  NM.PRODUCTS = {
    starter:     { name: '新手禮包（限購一次）', price: 'NT$60',  once: true, desc: '立刻多一口炒鍋 + $3,000 + 抹布' },
    deluxe:      { name: '尊榮版', price: 'NT$270', once: true, desc: '所有獎勵免看廣告、營業收入 +10%、每日登入獎勵加倍、多一口炒鍋' },
    pack_fry:    { name: '酥炸達人包', price: 'NT$90',  once: true, desc: '立刻獲得炸鍋 + 全部炸物食譜（鹹酥溪蝦、鹹酥蚵仔、椒鹽花枝）' },
    pack_harbor: { name: '海港名菜包', price: 'NT$150', once: true, desc: '提前解鎖螃蟹、龍蝦 4 道高價名菜（免階級、免食譜費）' },
    coins_s:     { name: '營業金小包', price: 'NT$30',  coins: 2500,  desc: '+$2,500' },
    coins_m:     { name: '營業金中包', price: 'NT$90',  coins: 8500,  desc: '+$8,500（多送 13%）' },
    coins_l:     { name: '營業金大包', price: 'NT$300', coins: 32000, desc: '+$32,000（多送 28%）' },
    decor_neon:  { name: '霓虹夜市裝潢', price: 'NT$60', once: true, desc: '店面改成霓虹色系 + 選單主題（純外觀）' },
    decor_retro: { name: '古早紅白裝潢', price: 'NT$60', once: true, desc: '古早味紅白配色 + 選單主題（純外觀）' },
  };

  // 自願觀看的獎勵廣告（每天上限）
  NM.ADS = { double: 1, coins: 3, coinsAmt: 300, discount: 3, discountPct: 0.25, patience: 1 };

  NM.MISSIONS = [
    { key: 'serve',   text: (n) => `出 ${n} 道菜`,             targets: [8, 16, 28],      coins: [150, 300, 500], xp: [10, 20, 30] },
    { key: 'perfect', text: (n) => `做出 ${n} 道完美料理`,     targets: [4, 10, 18],      coins: [150, 300, 500], xp: [10, 20, 30] },
    { key: 'earn',    text: (n) => `單日營業額達 $${n}`,       targets: [800, 2500, 6000], coins: [150, 350, 600], xp: [10, 20, 35] },
    { key: 'wokhei',  text: (n) => `炒出 ${n} 次「鑊氣」`,     targets: [2, 5, 10],       coins: [150, 300, 500], xp: [10, 20, 30] },
    { key: 'beer',    text: (n) => `送出 ${n} 瓶啤酒`,         targets: [2, 5, 9],        coins: [120, 250, 400], xp: [8, 15, 25] },
    { key: 'clean',   text: (n) => `清理 ${n} 次髒亂`,         targets: [3, 6, 10],       coins: [120, 250, 400], xp: [8, 15, 25] },
    { key: 'grade',   text: (n) => `拿到 A 以上評價 ${n} 天`,  targets: [1, 2, 3],        coins: [200, 400, 600], xp: [15, 25, 40] },
    { key: 'order',   text: (n) => `照點單順序出菜 ${n} 道`,   targets: [5, 12, 24],      coins: [120, 250, 400], xp: [8, 15, 25] },
  ];
  NM.LOGIN_REWARDS = [100, 150, 200, 250, 300, 400, 600];

  NM.ACH = [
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

  NM.CHARS = ['office', 'auntie', 'taike', 'student', 'grandpa', 'worker', 'lady', 'uncle'];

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
  NM.RATING = {
    weights: { service: 30, wait: 20, calm: 15, clean: 15, wokhei: 10, noburn: 10 },
    grades: [
      { g: 'S', min: 90, stars: 3, tip: 0.25, xp: 30, text: '完美服務！' },
      { g: 'A', min: 75, stars: 3, tip: 0.18, xp: 22, text: '客人讚不絕口' },
      { g: 'B', min: 60, stars: 2, tip: 0.12, xp: 15, text: '生意不錯' },
      { g: 'C', min: 40, stars: 1, tip: 0.06, xp: 10, text: '還可以更好' },
      { g: 'D', min: 0,  stars: 1, tip: 0.02, xp: 5,  text: '明天再加油' },
    ],
  };
  const c01 = (v) => Math.max(0, Math.min(1, v));
  // st：play.js 結算資料（ordered 點了幾道、served、waitSum/waitN、wokhei、food、dirtySec/messes、burnt、lost）
  NM.rate = (st) => {
    const avgWait = st.waitN ? st.waitSum / st.waitN : 0;
    const avgDirty = st.messes ? st.dirtySec / st.messes : 0;
    const part = {
      service: st.ordered ? c01(st.served / st.ordered) : 1,
      wait: c01(1 - (avgWait - 20) / 50),          // 平均每道 20 秒內上桌＝滿分，70 秒＝0
      calm: c01(1 - 0.25 * st.lost),               // 氣走 1 組扣 25%
      clean: c01(1 - (avgDirty - 6) / 24),         // 髒桌平均 6 秒內收好＝滿分
      wokhei: st.food ? c01(st.wokhei / Math.max(1, st.food * 0.3)) : 0,
      noburn: c01(1 - 0.2 * st.burnt),
    };
    let score = 0;
    for (const k in NM.RATING.weights) score += part[k] * NM.RATING.weights[k];
    score = Math.round(score);
    const grade = NM.RATING.grades.find((g) => score >= g.min);
    return { score, grade, part, avgWait: Math.round(avgWait), avgDirty: Math.round(avgDirty) };
  };
})();
