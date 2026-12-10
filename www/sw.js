/* 台式熱炒王 service worker：靜態素材 cache-first；HTML/JS/CSS 網路優先。
 * 改 VER 讓新版本上線後舊快取被清掉。Capacitor 原生 App 不會註冊本檔。
 * 版本號（VER、AV、index.html 的 ?v=、NM.ASSET_V）每次改遊戲都要一起加一；tests/version_sync.js 會檢查。 */
const VER = 'nmchef-v6-3-5';
const AV = '635';   // 素材版本（＝index.html 的 ?v= ＝ NM.ASSET_V）
// 1) 開機到首頁一定要有的檔案（網址必須跟 index.html／css 實際請求的一模一樣，包含 ?v=，離線時才對得到快取）
const SHELL = [
  './', './index.html', './css/style.css?v=' + AV,
  './js/data.js?v=' + AV, './js/audio.js?v=' + AV, './js/monetization.js?v=' + AV, './js/meta.js?v=' + AV,
  './js/phaser.min.js', './js/play.js?v=' + AV,
  './icon.png', './apple-touch-icon.png',
  './assets/logo.webp?v=' + AV, './assets/btn_open.webp?v=' + AV, './assets/fonts/nmbrush.woff?v=' + AV,
  './assets/chef.webp', './assets/bg_street.webp', './assets/ui_paper.webp', './assets/coin.webp',
];
// 2) 遊戲場景開機時 Phaser 會載入的素材（assets/<名稱>.webp?v=AV）。一併預先快取，離線第一次開店也不會缺圖。
const BOOT = [
  'basil', 'basket', 'beer', 'beer_open', 'bg_stall', 'bin', 'broth_clam', 'broth_lamb', 'broth_lamb_sesame',
  'broth_oyster', 'c_auntie_eat', 'c_auntie_sit', 'c_auntie_walk', 'c_grandpa_eat', 'c_grandpa_sit',
  'c_grandpa_walk', 'c_granny_eat', 'c_granny_sit', 'c_granny_walk', 'c_lady_eat', 'c_lady_sit', 'c_lady_w',
  'c_lady_walk', 'c_office_eat', 'c_office_sit', 'c_office_walk', 'c_rfisher_eat', 'c_rfisher_sit', 'c_rfisher_walk',
  'c_rguard_sit', 'c_rnurse_eat', 'c_rnurse_sit', 'c_rnurse_walk', 'c_rrider_eat', 'c_rrider_sit', 'c_rrider_walk',
  'c_rschoolgirl_eat', 'c_rschoolgirl_sit', 'c_rschoolgirl_walk', 'c_rtaxi_eat', 'c_rtaxi_sit', 'c_rtaxi_walk',
  'c_student_eat', 'c_student_sit', 'c_student_walk', 'c_taike_eat', 'c_taike_sit', 'c_taike_walk', 'c_tourist_eat',
  'c_tourist_sit', 'c_tourist_walk', 'c_uncle_a', 'c_uncle_eat', 'c_uncle_h', 'c_uncle_sit', 'c_uncle_walk',
  'c_worker_eat', 'c_worker_sit', 'c_worker_walk', 'cabbage_burnt', 'cabbage_ok', 'cabbage_raw', 'chili',
  'chive_burnt', 'chive_ok', 'chive_raw', 'clam_burnt', 'clam_live', 'clam_ok', 'clam_raw', 'coldcase', 'crate',
  'crate_soda', 'd_soda', 'dish_c_bamboo_garlic', 'dish_c_cucumber_sesame', 'dish_c_dougan', 'dish_c_kelp_chili',
  'dish_c_kouji_chili', 'dish_c_tofu_soy', 'dish_cabbage_garlic', 'dish_clam', 'dish_clam_basil', 'dish_crab',
  'dish_crab_chili', 'dish_cuttle_basil', 'dish_f_squid_pepsalt', 'dish_hardclam_basil', 'dish_hardclam_chili',
  'dish_kf_crab', 'dish_kf_hakka', 'dish_kf_rice', 'dish_kf_sanbei', 'dish_kf_sanxian', 'dish_kf_shacha',
  'dish_lamb_basil', 'dish_lobster', 'dish_rice_cabbage', 'dish_rice_crab', 'dish_rice_garlic',
  'dish_rice_lamb_sacha', 'dish_rice_shrimp', 'dish_rice_squid_basil', 'dish_s_clam', 'dish_s_crab',
  'dish_s_lobster_garlic', 'dish_s_shrimp_garlic', 'dish_s_squid_wuwei', 'dish_shrimp_garlic', 'dish_squid',
  'dish_squid_basil', 'dish_squid_sacha', 'dish_st_clam_garlic', 'dish_st_lamb', 'dish_st_lamb_sesame',
  'dish_st_oyster', 'dish_veg_garlic', 'dish_veg_sacha', 'fryer', 'garlic', 'hardclam_burnt', 'hardclam_live',
  'hardclam_ok', 'hardclam_raw', 'lamb_burnt', 'lamb_ok', 'lamb_raw', 'mess', 'oil', 'opener', 'oyster_burnt',
  'oyster_fried', 'oyster_ok', 'oyster_raw', 'pepsalt', 'plate', 'rag', 'rice_burnt', 'rice_ok', 'rice_raw', 'sacha',
  'sesame', 'shrimp_burnt', 'shrimp_fried', 'shrimp_live', 'shrimp_ok', 'shrimp_raw', 'soy', 'spill', 'squid_burnt',
  'squid_fried', 'squid_ok', 'squid_raw', 'steamer', 'stewpot', 'stove', 'table1', 'table2', 'tank', 'tank_frame',
  'tank_pump', 'tank_rocks', 'tank_water', 'tank_wave', 'tbl1', 'tbl2', 'veg_burnt', 'veg_ok', 'veg_raw',
  'vessel_bowl', 'vessel_bowl_front', 'vessel_claypot', 'vessel_claypot_front', 'vessel_steamer',
  'vessel_steamer_front', 'wok', 'wuwei',
];
const BOOT_URLS = BOOT.map((n) => './assets/' + n + '.webp?v=' + AV).concat(['./assets/coin.webp?v=' + AV]);

// 一個一個加：任何一個 404／連線失敗都只略過那一個，不會讓整個預先快取失敗
async function precache(cache, urls, parallel) {
  let i = 0, failed = [];
  const worker = async () => {
    while (i < urls.length) {
      const u = urls[i++];
      try { const res = await fetch(u, { cache: 'reload' }); if (res && res.ok) await cache.put(u, res); else failed.push(u); } catch (err) { failed.push(u); }
    }
  };
  await Promise.all(Array.from({ length: parallel }, worker));
  return failed;
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    try {
      const c = await caches.open(VER);
      await precache(c, SHELL, 6);
      self.skipWaiting();
      await precache(c, BOOT_URLS, 8);
    } catch (err) { /* 快取不可用就算了，遊戲照常線上跑 */ }
    self.skipWaiting();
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
  if (isAsset) {
    e.respondWith(caches.open(VER).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(fetch(req).then((res) => {
    if (res && res.ok) caches.open(VER).then((c) => c.put(req, res.clone()));
    return res;
  }).catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));   // 只有「開網頁」才退回首頁；JS/CSS 缺檔不要回傳 HTML 假裝成功
});
