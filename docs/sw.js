/* 台式熱炒王 service worker：靜態素材 cache-first；同一快取版本的程式與素材一起啟用。
 * 改 VER 讓新版本上線後舊快取被清掉。Capacitor 原生 App 不會註冊本檔。
 * 版本號（VER、AV、index.html 的 ?v=、NM.ASSET_V）每次改遊戲都要一起加一；tests/version_sync.js 會檢查。 */
const VER = 'nmchef-v7-0-27';
const AV = '727';   // 素材版本（＝index.html 的 ?v= ＝ NM.ASSET_V）
// 1) 開機到首頁一定要有的檔案（網址必須跟 index.html／css 實際請求的一模一樣，包含 ?v=，離線時才對得到快取）
const SHELL = [
  './', './index.html', './css/style.css?v=' + AV,
  './js/data.js?v=' + AV, './js/operations.js?v=' + AV, './js/entitlements.js?v=' + AV, './js/save-core.js?v=' + AV, './js/audio.js?v=' + AV, './js/store-config.js?v=' + AV, './js/monetization.js?v=' + AV, './js/meta.js?v=' + AV,
  './js/phaser.min.js', './js/play.js?v=' + AV,
  './icon.png', './apple-touch-icon.png',
  './assets/logo.webp?v=' + AV, './assets/btn_open.webp?v=' + AV, './assets/fonts/nmbrush.woff?v=' + AV,
  './assets/chef.webp', './assets/bg_street.webp', './assets/ui_paper.webp', './assets/coin.webp',
];
// 2) 遊戲場景開機時 Phaser 會載入的素材（assets/<名稱>.webp?v=AV）。一併預先快取，離線第一次開店也不會缺圖。
const BOOT = [
  'automachine', 'bamboo_ok', 'bamboo_raw', 'basil', 'basket', 'beer', 'beer_open', 'bg_chain',
  'bg_harbor', 'bg_hotel', 'bg_kitchen', 'bg_market', 'bg_rechao', 'bg_stall', 'bg_street', 'bin',
  'broth_clam', 'broth_lamb', 'broth_lamb_sesame', 'broth_oyster', 'btn_open', 'c_auntie_a_v727_clean', 'c_auntie_eat_v727_clean', 'c_auntie_h_v727_clean',
  'c_auntie_sit_v727_clean', 'c_auntie_w_v727_clean', 'c_auntie_walk_v727_clean', 'c_grandpa_a_v727_clean', 'c_grandpa_eat_v727_clean', 'c_grandpa_h_v727_clean', 'c_grandpa_sit_v727_clean', 'c_grandpa_w_v727_clean',
  'c_grandpa_walk_v727_clean', 'c_granny_eat_v727_clean', 'c_granny_sit_v727_clean', 'c_granny_walk_v727_clean', 'c_lady_a_v727_clean', 'c_lady_eat_v727_clean', 'c_lady_h_v727_clean', 'c_lady_sit_v727_clean',
  'c_lady_w_v727_clean', 'c_lady_walk_v727_clean', 'c_office_a_v727_clean', 'c_office_eat_v727_clean', 'c_office_h_v727_clean', 'c_office_sit_v727_clean', 'c_office_w_v727_clean', 'c_office_walk_v727_clean',
  'c_rama_eat_v727_clean', 'c_rama_sit_v727_clean', 'c_rama_walk_v727_clean', 'c_rcritic_eat_v727_clean', 'c_rcritic_sit_v727_clean', 'c_rcritic_walk_v727_clean', 'c_rfisher_eat_v727_clean', 'c_rfisher_sit_v727_clean',
  'c_rfisher_walk_v727_clean', 'c_rguard_eat_v727_clean', 'c_rguard_sit_v727_clean', 'c_rguard_walk_v727_clean', 'c_rnurse_eat_v727_clean', 'c_rnurse_sit_v727_clean', 'c_rnurse_walk_v727_clean', 'c_rrider_eat_v727_clean',
  'c_rrider_sit_v727_clean', 'c_rrider_walk_v727_clean', 'c_rschoolgirl_eat_v727_clean', 'c_rschoolgirl_sit_v727_clean', 'c_rschoolgirl_walk_v727_clean', 'c_rstudent_eat_v727_clean', 'c_rstudent_sit_v727_clean', 'c_rstudent_walk_v727_clean',
  'c_rtaxi_eat_v727_clean', 'c_rtaxi_sit_v727_clean', 'c_rtaxi_walk_v727_clean', 'c_student_a_v727_clean', 'c_student_eat_v727_clean', 'c_student_h_v727_clean', 'c_student_sit_v727_clean', 'c_student_w_v727_clean',
  'c_student_walk_v727_clean', 'c_taike_a_v727_clean', 'c_taike_eat_v727_clean', 'c_taike_h_v727_clean', 'c_taike_sit_v727_clean', 'c_taike_w_v727_clean', 'c_taike_walk_v727_clean', 'c_tourist_eat_v727_clean',
  'c_tourist_sit_v727_clean', 'c_tourist_walk_v727_clean', 'c_kid_eat_v727_clean', 'c_kid_sit_v727_clean', 'c_kid_walk_v727_clean', 'c_lizhang_eat_v727_clean', 'c_lizhang_sit_v727_clean', 'c_lizhang_walk_v727_clean', 'c_coach_eat_v727_clean', 'c_coach_sit_v727_clean', 'c_coach_walk_v727_clean', 'c_engineer_eat_v727_clean', 'c_engineer_sit_v727_clean', 'c_engineer_walk_v727_clean', 'c_newres_eat_v727_clean', 'c_newres_sit_v727_clean', 'c_newres_walk_v727_clean', 'c_jptour_eat_v727_clean', 'c_jptour_sit_v727_clean', 'c_jptour_walk_v727_clean', 'c_exch_eat_v727_clean', 'c_exch_sit_v727_clean', 'c_exch_walk_v727_clean', 'c_uncle_a_v727_clean', 'c_uncle_eat_v727_clean', 'c_uncle_h_v727_clean', 'c_uncle_sit_v727_clean', 'c_uncle_w_v727_clean', 'c_uncle_walk_v727_clean',
  'c_worker_a_v727_clean', 'c_worker_eat_v727_clean', 'c_worker_h_v727_clean', 'c_worker_sit_v727_clean', 'c_worker_w_v727_clean', 'c_worker_walk_v727_clean', 'cabbage_burnt', 'cabbage_ok',
  'cabbage_raw', 'cardpay', 'cat_purr', 'cat_sit', 'chef', 'chili', 'chive_burnt', 'chive_ok',
  'chive_raw', 'clam_burnt', 'clam_live', 'clam_ok', 'clam_raw', 'claypot', 'coin', 'coldcase',
  'crab_burnt', 'crab_live', 'crab_ok', 'crab_raw', 'crate', 'crate_soda', 'cucumber_ok', 'cucumber_raw',
  'cuttle_burnt', 'cuttle_fried', 'cuttle_ok', 'cuttle_raw', 'd_cola', 'd_goldbeer', 'd_grasstea', 'd_melontea',
  'd_soda', 'dish_c_bamboo_garlic', 'dish_c_cucumber_sesame', 'dish_c_dougan', 'dish_c_kelp_chili', 'dish_c_kouji_chili', 'dish_c_tofu_soy', 'dish_cabbage_garlic',
  'dish_clam', 'dish_clam_basil', 'dish_crab', 'dish_crab_chili', 'dish_cuttle_basil', 'dish_f_squid_pepsalt', 'dish_hardclam_basil', 'dish_hardclam_chili',
  'dish_kf_crab', 'dish_kf_hakka', 'dish_kf_rice', 'dish_kf_sanbei', 'dish_kf_sanxian', 'dish_kf_shacha', 'dish_lamb_basil', 'dish_lobster',
  'dish_rice_cabbage', 'dish_rice_crab', 'dish_rice_garlic', 'dish_rice_lamb_sacha', 'dish_rice_shrimp', 'dish_rice_squid_basil', 'dish_s_clam', 'dish_s_crab',
  'dish_s_lobster_garlic', 'dish_s_shrimp_garlic', 'dish_s_squid_wuwei', 'dish_shrimp_garlic', 'dish_squid', 'dish_squid_basil', 'dish_squid_sacha', 'dish_st_clam_garlic',
  'dish_st_lamb', 'dish_st_lamb_sesame', 'dish_st_oyster', 'dish_veg_garlic', 'dish_veg_sacha', 'dougan_ok', 'dougan_raw', 'draft_fill_0',
  'draft_fill_1', 'draft_fill_2', 'draft_fill_3', 'draft_mug', 'draft_tap', 'fan', 'fbasket', 'fr0_cooler',
  'fr1_single', 'fr2_double', 'fr3_tower', 'fr4_craft', 'fryer', 'garlic', 'grade_A', 'grade_B',
  'grade_C', 'grade_D', 'grade_S', 'h_cashier', 'h_cook2', 'h_waiter', 'hakka_burnt', 'hakka_ok',
  'hakka_raw', 'hardclam_burnt', 'hardclam_live', 'hardclam_ok', 'hardclam_raw', 'helper', 'kelp_ok', 'kelp_raw',
  'kouji_ok', 'kouji_raw', 'lamb_burnt', 'lamb_ok', 'lamb_raw', 'lobster_burnt', 'lobster_live', 'lobster_ok',
  'lobster_raw', 'logo', 'loofah_burnt', 'loofah_ok', 'loofah_raw', 'luckycat', 'mess', 'oil',
  'opener', 'oyster_burnt', 'oyster_fried', 'oyster_ok', 'oyster_raw', 'pepsalt', 'plate', 'rag',
  'rice_burnt', 'rice_ok', 'rice_raw', 'ricecooker', 'sacha', 'sesame', 'shrimp_burnt', 'shrimp_fried',
  'shrimp_live', 'shrimp_ok', 'shrimp_raw', 'sign_close', 'sign_open', 'sink', 'soy', 'spatula',
  'spill', 'squid_burnt', 'squid_fried', 'squid_ok', 'squid_raw', 'steamer', 'steamer_lid', 'stewpot',
  'stewpot_lid', 'stove', 'table', 'table1', 'table2', 'table4', 'table6', 'tank',
  'tank_frame', 'tank_pump', 'tank_rocks', 'tank_water', 'tank_wave', 'tbl1', 'tbl1_v725_deep', 'tbl2', 'tbl3',
  'tbl4', 'tbl4_v725_metal', 'tea', 'tofu_ok', 'tofu_raw', 'tv', 'ui_heart', 'ui_heart_off', 'ui_paper',
  'ui_share', 'ui_star', 'ui_star_off', 'veg_burnt', 'veg_ok', 'veg_raw', 'vessel_bowl', 'vessel_bowl_front',
  'vessel_claypot', 'vessel_claypot_front', 'vessel_steamer', 'vessel_steamer_front', 'wok', 'wuwei',
];
const BOOT_URLS = BOOT.map(n => './assets/' + n + '.webp?v=' + AV).filter(url => !SHELL.includes(url));

// 所有必要檔案都就緒才切換版本。下載失敗時保留前一版服務，讓下次安裝重試。
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VER);
    const urls = [...SHELL, ...BOOT_URLS];
    for (let i = 0; i < urls.length; i += 10) {
      await cache.addAll(urls.slice(i, i + 10).map(u => new Request(new URL(u, self.location.href), { cache: 'reload' })));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('nmchef-') && k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/beta/') !== -1) return;   // 試玩版（/beta/）完全不經過正式版的快取
  const isAsset = /\.(webp|png|jpe?g|gif|woff2?|ogg|mp3|wav)$/i.test(url.pathname) || url.pathname.indexOf('/assets/') !== -1;
  e.respondWith((async () => {
    const cache = await caches.open(VER);
    // 同一版的部分圖檔在選單沒有查詢字串，Phaser 則會帶版本。
    const hit = await cache.match(req, { ignoreSearch: isAsset && !url.search });
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch (error) {
      if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
