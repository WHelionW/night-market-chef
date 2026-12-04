/* 夜市熱炒王 v2 — 遊戲資料表 */
(function () {
  const NM = (window.NM = {});

  // 廚師階級（XP）— 前期升得快，第一天打完通常就升「二廚」
  NM.RANKS = [
    { name: '學徒', xp: 0 },
    { name: '二廚', xp: 60 },
    { name: '主廚', xp: 220 },
    { name: '總舖師', xp: 500 },
    { name: '熱炒之王', xp: 1000 },
  ];

  // 海鮮／食材：t = 中火「剛好熟」秒數，b = 燒焦秒數；容器 box: tank 水族箱 / basket 竹籃
  NM.ING = {
    clam:    { name: '蛤蜊', t: 3.0, b: 6.2, box: 'tank',   rank: 0 },
    shrimp:  { name: '鮮蝦', t: 2.6, b: 5.4, box: 'tank',   rank: 0 },
    veg:     { name: '空心菜', t: 2.2, b: 4.6, box: 'basket', rank: 0 },
    squid:   { name: '中卷', t: 3.4, b: 6.8, box: 'basket', rank: 1 },
    crab:    { name: '螃蟹', t: 4.2, b: 8.0, box: 'tank',   rank: 2 },
    lobster: { name: '龍蝦', t: 4.8, b: 9.0, box: 'tank',   rank: 3 },
  };
  // 調味料（拖進鍋裡）
  NM.SEASON = {
    garlic: { name: '蒜頭', rank: 1 },
    basil:  { name: '九層塔', rank: 2 },
    chili:  { name: '辣椒', rank: 3 },
  };

  // 菜單：key = 食材 或 食材_調味；beer = 啤酒
  NM.DISHES = [
    { id: 'veg',            ing: 'veg',     season: null,     name: '炒空心菜',   price: 100, rank: 0 },
    { id: 'clam',           ing: 'clam',    season: null,     name: '炒蛤蜊',     price: 150, rank: 0 },
    { id: 'shrimp',         ing: 'shrimp',  season: null,     name: '胡椒蝦',     price: 150, rank: 0 },
    { id: 'beer',           ing: null,      season: null,     name: '冰啤酒',     price: 100, rank: 0, beer: true },
    { id: 'squid',          ing: 'squid',   season: null,     name: '炒中卷',     price: 160, rank: 1 },
    { id: 'shrimp_garlic',  ing: 'shrimp',  season: 'garlic', name: '蒜香蝦',     price: 190, rank: 1 },
    { id: 'veg_garlic',     ing: 'veg',     season: 'garlic', name: '蒜炒空心菜', price: 130, rank: 1 },
    { id: 'crab',           ing: 'crab',    season: null,     name: '炒螃蟹',     price: 200, rank: 2 },
    { id: 'clam_basil',     ing: 'clam',    season: 'basil',  name: '塔香蛤蜊',   price: 190, rank: 2 },
    { id: 'squid_basil',    ing: 'squid',   season: 'basil',  name: '三杯中卷',   price: 210, rank: 2 },
    { id: 'lobster',        ing: 'lobster', season: null,     name: '炒龍蝦',     price: 250, rank: 3 },
    { id: 'crab_chili',     ing: 'crab',    season: 'chili',  name: '辣炒螃蟹',   price: 250, rank: 3 },
    { id: 'lobster_garlic', ing: 'lobster', season: 'garlic', name: '蒜蓉龍蝦',   price: 300, rank: 4 },
  ];
  NM.DISH = {};
  NM.DISHES.forEach((d) => (NM.DISH[d.id] = d));
  NM.dishKey = (ing, season) => (season ? ing + '_' + season : ing);

  // 場地
  NM.LOCS = [
    { id: 'street', name: '路邊攤',       cost: 0,     rank: 0, price: 1.0, tables: 2, rate: 1.0,  tm: 1.0, tint: 0xffffff, desc: '一台推車兩張桌，夢想從這裡開始。' },
    { id: 'market', name: '夜市攤位',     cost: 6000,  rank: 1, price: 1.3, tables: 3, rate: 1.15, tm: 1.45, tint: 0xffe2f0, desc: '人潮洶湧的夜市黃金攤位，三張大圓桌。' },
    { id: 'rechao', name: '熱炒店',       cost: 20000, rank: 2, price: 1.7, tables: 3, rate: 1.3,  tm: 1.9, tint: 0xffd9b0, desc: '啤酒配熱炒，下班人潮擠滿整間店。' },
    { id: 'harbor', name: '海港海鮮餐廳', cost: 60000, rank: 3, price: 2.3, tables: 3, rate: 1.45, tm: 2.5, tint: 0xc8e4ff, desc: '面海的海鮮餐廳，大客人出手闊綽！' },
  ];

  NM.THEMES = [
    { id: 'lantern', name: '紅燈籠', free: true },
    { id: 'neon', name: '霓虹夜市', product: 'theme_neon' },
    { id: 'retro', name: '古早味紅白', product: 'theme_retro' },
  ];

  NM.UPGRADES = {
    woks:     { name: '增加爐灶', max: 1, cost: (lv) => [6000][lv], desc: (lv) => `爐灶 ${2 + lv} → ${3 + lv} 口` },
    stove:    { name: '快速爐火', max: 5, cost: (lv) => Math.round(1500 * Math.pow(lv + 1, 1.45) / 100) * 100, desc: () => '所有料理熟得更快 -7%' },
    patience: { name: '客人更有耐心', max: 5, cost: (lv) => Math.round(1200 * Math.pow(lv + 1, 1.5) / 100) * 100, desc: () => '客人耐心 +10%' },
    sign:     { name: '霓虹招牌', max: 4, cost: (lv) => Math.round(2000 * Math.pow(lv + 1, 1.6) / 100) * 100, desc: () => '每道菜售價 +6%' },
  };

  NM.PRODUCTS = {
    deluxe:      { name: '尊榮版', price: 'NT$170', consumable: false, desc: '全主題 + 贈 $20,000 + 多一口爐灶 + 售價 +10% + 獎勵免看廣告' },
    recipes:     { name: '祕傳食譜包', price: 'NT$90', consumable: false, desc: '立刻解鎖全部海鮮、調味料與料理' },
    wok_plus:    { name: '加購爐灶 +1', price: 'NT$60', consumable: false, desc: '永久多 1 口爐灶（最多 4 口）' },
    stove_turbo: { name: '渦輪爐火', price: 'NT$60', consumable: false, desc: '所有料理再快 12%' },
    coins_small: { name: '營業金小包', price: 'NT$30', consumable: true, coins: 5000, desc: '+$5,000' },
    coins_large: { name: '營業金大包', price: 'NT$150', consumable: true, coins: 32000, desc: '+$32,000（超值）' },
    theme_neon:  { name: '霓虹夜市主題', price: 'NT$60', consumable: false, desc: '選單外觀主題' },
    theme_retro: { name: '古早味紅白主題', price: 'NT$60', consumable: false, desc: '選單外觀主題' },
  };

  NM.MISSIONS = [
    { key: 'serve',   text: (n) => `出 ${n} 道菜`,             targets: [8, 14, 20],     coins: [400, 700, 1000], xp: [15, 25, 35] },
    { key: 'perfect', text: (n) => `做出 ${n} 道完美料理`,     targets: [4, 8, 12],      coins: [500, 800, 1200], xp: [15, 25, 35] },
    { key: 'earn',    text: (n) => `單日營業額達 $${n}`,       targets: [800, 2000, 4000], coins: [400, 800, 1500], xp: [15, 25, 40] },
    { key: 'toss',    text: (n) => `翻鍋 ${n} 次`,             targets: [30, 60, 100],   coins: [300, 600, 900],  xp: [10, 20, 30] },
    { key: 'beer',    text: (n) => `送出 ${n} 瓶啤酒`,         targets: [3, 6, 10],      coins: [300, 600, 900],  xp: [10, 20, 30] },
    { key: 'season',  text: (n) => `完成 ${n} 道調味料理`,     targets: [2, 4, 7],       coins: [500, 800, 1200], xp: [20, 30, 40], needSeason: true },
    { key: 'pass',    text: (n) => `營業過關 ${n} 天`,         targets: [1, 2, 3],       coins: [500, 900, 1400], xp: [20, 35, 50] },
  ];
  NM.LOGIN_REWARDS = [300, 500, 800, 1000, 1500, 2000, 3000];

  NM.ACH = [
    { id: 'first',    name: '開張大吉', desc: '送出第一道菜',            coins: 300,  test: (s) => s.stats.served >= 1 },
    { id: 'serve100', name: '百道料理', desc: '累計出 100 道菜',         coins: 2000, test: (s) => s.stats.served >= 100 },
    { id: 'serve500', name: '五百道傳說', desc: '累計出 500 道菜',       coins: 6000, test: (s) => s.stats.served >= 500 },
    { id: 'perfect50', name: '火候大師', desc: '累計 50 道完美料理',     coins: 2000, test: (s) => s.stats.perfect >= 50 },
    { id: 'combo5',   name: '連環出菜', desc: '單日連擊達到 x5',         coins: 1500, test: (s) => s.stats.maxCombo >= 5 },
    { id: 'wokhei',   name: '鑊氣十足', desc: '大火翻鍋做出 20 道「鑊氣」料理', coins: 1500, test: (s) => s.stats.wokhei >= 20 },
    { id: 'beer30',   name: '乾杯！',   desc: '累計送出 30 瓶啤酒',      coins: 1000, test: (s) => s.stats.beer >= 30 },
    { id: 'roach5',   name: '打蟑螂高手', desc: '打到 5 隻小強',         coins: 800,  test: (s) => s.stats.roach >= 5 },
    { id: 'star3',    name: '三星好評', desc: '單日拿到三顆星',          coins: 1500, test: (s) => Object.values(s.stars).some((v) => v >= 3) },
    { id: 'star30',   name: '星光熠熠', desc: '累積 30 顆星',            coins: 4000, test: (s) => Object.values(s.stars).reduce((a, b) => a + b, 0) >= 30 },
    { id: 'rank2',    name: '升任主廚', desc: '升到「主廚」',            coins: 3000, test: (s, r) => r >= 2 },
    { id: 'rank4',    name: '熱炒之王', desc: '升到最高階級',            coins: 10000, test: (s, r) => r >= 4 },
    { id: 'loc2',     name: '開分店',   desc: '解鎖第二個場地',          coins: 2000, test: (s) => s.locs.length >= 2 },
    { id: 'streak7',  name: '天天來店', desc: '連續登入 7 天',           coins: 3000, test: (s) => s.login.streak >= 7 },
  ];

  NM.CHARS = ['office', 'auntie', 'taike', 'student', 'grandpa', 'worker', 'lady', 'uncle'];
})();
