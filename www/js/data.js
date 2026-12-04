/* 夜市熱炒王 — 遊戲資料表（食材、料理、場地、階級、升級、任務、成就） */
(function () {
  const NM = (window.NM = {});

  // ===== 廚師階級（用經驗值 XP 升級；階級決定解鎖哪些料理與場地）=====
  NM.RANKS = [
    { name: '學徒', xp: 0, icon: '🥄' },
    { name: '二廚', xp: 120, icon: '🍳' },
    { name: '主廚', xp: 400, icon: '👨‍🍳' },
    { name: '總舖師', xp: 900, icon: '🎖️' },
    { name: '熱炒之王', xp: 1800, icon: '👑' },
  ];

  // ===== 食材 =====
  NM.ING = {
    veg:    { name: '空心菜', e: '🥬', rank: 0 },
    shrimp: { name: '鮮蝦',   e: '🦐', rank: 0 },
    clam:   { name: '蛤蜊',   e: '🐚', rank: 0 },
    egg:    { name: '雞蛋',   e: '🥚', rank: 1 },
    squid:  { name: '花枝',   e: '🦑', rank: 1 },
    rice:   { name: '白飯',   e: '🍚', rank: 1 },
    fish:   { name: '鮮魚',   e: '🐟', rank: 2 },
    noodle: { name: '麵條',   e: '🍜', rank: 2 },
    crab:   { name: '螃蟹',   e: '🦀', rank: 3 },
  };

  // ===== 料理（cook = 基礎「剛好熟」秒數；每種食材速度不同；ing 兩樣＝套餐組合菜）=====
  NM.DISHES = [
    { id: 'veg',    name: '蒜炒空心菜', ing: ['veg'],            cook: 3,  price: 12, rank: 0 },
    { id: 'shrimp', name: '蒜香炒蝦',   ing: ['shrimp'],         cook: 4,  price: 20, rank: 0 },
    { id: 'clam',   name: '塔香蛤蜊',   ing: ['clam'],           cook: 5,  price: 18, rank: 0 },
    { id: 'egg',    name: '菜脯蛋',     ing: ['egg'],            cook: 4,  price: 16, rank: 1 },
    { id: 'squid',  name: '椒鹽花枝',   ing: ['squid'],          cook: 6,  price: 24, rank: 1 },
    { id: 'rice',   name: '黃金炒飯',   ing: ['rice'],           cook: 4,  price: 18, rank: 1 },
    { id: 'shrimp_rice', name: '蝦仁炒飯', ing: ['shrimp', 'rice'], cook: 6, price: 34, rank: 1 },
    { id: 'shrimp_egg',  name: '蝦仁滑蛋', ing: ['shrimp', 'egg'],  cook: 5, price: 30, rank: 1 },
    { id: 'squid_veg',   name: '花枝炒青菜', ing: ['squid', 'veg'], cook: 6, price: 36, rank: 1 },
    { id: 'fish',   name: '糖醋魚片',   ing: ['fish'],           cook: 8,  price: 32, rank: 2 },
    { id: 'noodle', name: '古早味炒麵', ing: ['noodle'],         cook: 5,  price: 18, rank: 2 },
    { id: 'clam_noodle', name: '蛤蜊炒麵', ing: ['clam', 'noodle'], cook: 6, price: 34, rank: 2 },
    { id: 'squid_noodle', name: '海鮮炒麵', ing: ['squid', 'noodle'], cook: 7, price: 40, rank: 2 },
    { id: 'crab',   name: '三杯螃蟹',   ing: ['crab'],           cook: 10, price: 45, rank: 3 },
    { id: 'crab_egg', name: '蟹黃炒蛋', ing: ['crab', 'egg'],    cook: 9,  price: 62, rank: 3 },
  ];
  NM.DISH = {};
  NM.DISHES.forEach((d) => {
    d.emoji = d.ing.map((i) => NM.ING[i].e).join('');
    d.combo = d.ing.length > 1;
    NM.DISH[d.id] = d;
  });
  NM.findDish = (ings) => {
    const key = ings.slice().sort().join('+');
    return NM.DISHES.find((d) => d.ing.slice().sort().join('+') === key) || null;
  };

  // ===== 場地（路邊攤 → 夜市攤位 → 熱炒店 → 海港海鮮餐廳）=====
  NM.LOCS = [
    { id: 'street',  name: '路邊攤',       icon: '🏮', cost: 0,    rank: 0, price: 1.0, seats: 3, rate: 1.0,  tm: 1.0, decor: '🏮🌃🚲🏮🌃', desc: '一台推車、一口鍋，夢想從這裡開始。' },
    { id: 'market',  name: '夜市攤位',     icon: '🎪', cost: 500,  rank: 1, price: 1.4, seats: 4, rate: 1.15, tm: 1.5, decor: '🎪🏮🎡🏮🎈', desc: '人潮洶湧的夜市黃金攤位，客人更多、價格更高。' },
    { id: 'rechao',  name: '熱炒店',       icon: '🍻', cost: 1800, rank: 2, price: 1.9, seats: 5, rate: 1.3,  tm: 2.1, decor: '🍻🏮🍺🏮🍻', desc: '啤酒配熱炒，下班客人擠滿整間店。' },
    { id: 'harbor',  name: '海港海鮮餐廳', icon: '⚓', cost: 5000, rank: 3, price: 2.6, seats: 5, rate: 1.5,  tm: 2.9, decor: '🌊⚓🦞🚢🌊', desc: '面海的高級海鮮餐廳，大客人出手闊綽！' },
  ];

  // ===== 外觀主題（付費可解鎖，純外觀）=====
  NM.THEMES = [
    { id: 'lantern', name: '紅燈籠', icon: '🏮', free: true },
    { id: 'neon',    name: '霓虹夜市', icon: '🌈', product: 'theme_neon' },
    { id: 'retro',   name: '古早味紅白', icon: '📻', product: 'theme_retro' },
  ];

  // ===== 金幣升級 =====
  NM.UPGRADES = {
    woks:     { name: '增加爐灶', icon: '🔥', max: 2, cost: (lv) => [200, 600][lv], desc: (lv) => `爐灶 ${3 + lv} → ${4 + lv} 口` },
    stove:    { name: '快速爐火', icon: '⚡', max: 5, cost: (lv) => Math.round(100 * Math.pow(lv + 1, 1.45)), desc: () => '煮熟時間 -8%' },
    patience: { name: '客人更有耐心', icon: '🍵', max: 5, cost: (lv) => Math.round(80 * Math.pow(lv + 1, 1.5)), desc: () => '客人耐心 +10%' },
    sign:     { name: '招牌看板', icon: '🪧', max: 4, cost: (lv) => Math.round(150 * Math.pow(lv + 1, 1.6)), desc: () => '每道菜售價 +6%' },
  };

  // ===== 付費商品（IAP；實際價格以商店後台設定為準，這裡只是顯示用）=====
  NM.PRODUCTS = {
    deluxe:       { name: '尊榮版', icon: '👑', price: 'NT$170', consumable: false, desc: '全主題 + 贈 2,000 金幣 + 額外爐灶 + 售價 +10% + 領獎勵免看廣告' },
    recipes:      { name: '祕傳食譜包', icon: '📜', price: 'NT$90', consumable: false, desc: '立刻解鎖全部食材與料理（含套餐組合菜）' },
    wok_plus:     { name: '加購爐灶 +1', icon: '🍳', price: 'NT$60', consumable: false, desc: '永久多 1 口爐灶（最多 6 口）' },
    stove_turbo:  { name: '渦輪爐火', icon: '🚀', price: 'NT$60', consumable: false, desc: '煮熟速度再 -12%' },
    coins_small:  { name: '金幣小包', icon: '🪙', price: 'NT$30', consumable: true, coins: 500, desc: '+500 金幣' },
    coins_large:  { name: '金幣大包', icon: '💰', price: 'NT$150', consumable: true, coins: 3200, desc: '+3,200 金幣（超值）' },
    theme_neon:   { name: '霓虹夜市主題', icon: '🌈', price: 'NT$60', consumable: false, desc: '外觀主題' },
    theme_retro:  { name: '古早味紅白主題', icon: '📻', price: 'NT$60', consumable: false, desc: '外觀主題' },
  };

  // ===== 每日任務 =====
  NM.MISSIONS = [
    { key: 'serve',   text: (n) => `供應 ${n} 道菜`,         targets: [8, 12, 18], coins: [60, 90, 130], xp: [15, 20, 30] },
    { key: 'perfect', text: (n) => `做出 ${n} 道完美料理`,   targets: [4, 7, 10],  coins: [70, 100, 150], xp: [15, 25, 35] },
    { key: 'earn',    text: (n) => `單日累積賺 ${n} 金幣`,   targets: [120, 220, 350], coins: [60, 100, 150], xp: [15, 25, 35] },
    { key: 'combo',   text: (n) => `完成 ${n} 道套餐組合菜`, targets: [2, 4, 6],   coins: [80, 120, 160], xp: [20, 30, 40], needCombo: true },
    { key: 'pass',    text: (n) => `成功營業過關 ${n} 天`,   targets: [1, 2, 3],   coins: [80, 130, 200], xp: [20, 35, 50] },
  ];
  NM.LOGIN_REWARDS = [50, 80, 120, 160, 220, 300, 500];

  // ===== 成就 =====
  NM.ACH = [
    { id: 'first',   name: '開張大吉', desc: '送出第一道菜',        coins: 50,  test: (s) => s.stats.served >= 1 },
    { id: 'serve100', name: '百道料理', desc: '累計供應 100 道菜',  coins: 200, test: (s) => s.stats.served >= 100 },
    { id: 'serve500', name: '五百道傳說', desc: '累計供應 500 道菜', coins: 500, test: (s) => s.stats.served >= 500 },
    { id: 'perfect50', name: '火候大師', desc: '累計 50 道完美料理', coins: 200, test: (s) => s.stats.perfect >= 50 },
    { id: 'combo10', name: '套餐達人', desc: '累計 10 道套餐組合菜', coins: 150, test: (s) => s.stats.combo >= 10 },
    { id: 'star3',   name: '三星好評', desc: '單日拿到三顆星',     coins: 150, test: (s) => Object.values(s.stars).some((v) => v >= 3) },
    { id: 'star30',  name: '星光熠熠', desc: '累積 30 顆星',        coins: 400, test: (s) => Object.values(s.stars).reduce((a, b) => a + b, 0) >= 30 },
    { id: 'clean',   name: '一塵不染', desc: '單日出 10 道菜以上且零燒焦', coins: 150, test: (s) => s.stats.cleanDay },
    { id: 'rank2',   name: '升任主廚', desc: '升到「主廚」階級',    coins: 300, test: (s, r) => r >= 2 },
    { id: 'rank4',   name: '熱炒之王', desc: '升到最高階級',        coins: 1000, test: (s, r) => r >= 4 },
    { id: 'loc2',    name: '開枝散葉', desc: '解鎖第二個場地',      coins: 200, test: (s) => s.locs.length >= 2 },
    { id: 'rich',    name: '賺大錢',   desc: '累計賺進 5,000 金幣', coins: 300, test: (s) => s.stats.earned >= 5000 },
    { id: 'streak7', name: '天天來店', desc: '連續登入 7 天',       coins: 300, test: (s) => s.login.streak >= 7 },
  ];

  NM.TIPS = [
    '💡 蝦、空心菜熟得快；螃蟹、魚要多等一會兒。',
    '💡 熟度條變綠才是「完美」，多賺 20%！',
    '💡 客人耐心還剩一半以上上菜，有快速上菜小費！',
    '💡 套餐組合菜：兩種食材要在剛下鍋時放進同一口鍋。',
    '💡 燒焦的鍋要拖到 🗑️ 倒掉，才能再用。',
    '💡 同時開好幾口鍋，才趕得上越來越多的客人。',
    '💡 先做耐心條快紅的客人！',
    '💡 升級「快速爐火」可以縮短所有料理時間。',
  ];
})();
