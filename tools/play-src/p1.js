/* 台式熱炒王 v3 — Phaser 3 遊戲核心
 * 模式：day（營業一天 180 秒）/ practice（練習廚房）/ lesson（新菜、新設備教學）
 * 設備：炒鍋（翻炒、火候、鑊氣）、炸鍋（下籃、油溫、起鍋、甩油）
 * 外場：入口排隊 → 走到空桌 → 點菜單（一桌一張，不重疊）→ 吃 → 留下髒桌 → 從出口走出 */
(function () {
  'use strict';
  const D = window.NM;
  const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei","Heiti TC",sans-serif';
  const BRUSH = '"NMBrush",' + FONT;
  const W = 720;
  let H = 1400;
  const FIRE = [{ n: '小火', m: 0.6, c: 0x3b82f6 }, { n: '中火', m: 1.0, c: 0xf59e0b }, { n: '大火', m: 1.5, c: 0xef4444 }];
  const CORE_KIT = ['wok', 'stove', 'plate', 'vessel_bowl', 'vessel_bowl_front', 'vessel_steamer', 'vessel_steamer_front', 'vessel_claypot', 'vessel_claypot_front', 'broth_clam', 'broth_oyster', 'broth_lamb', 'broth_lamb_sesame', 'bin', 'crate', 'crate_soda', 'beer', 'beer_open', 'opener', 'oil', 'coin', 'd_soda', 'tank', 'tank_water', 'tank_wave', 'tank_pump', 'tank_rocks', 'tank_frame', 'basket',
    'table1', 'table2', 'mess', 'spill', 'rag', 'bg_stall', 'tbl1', 'tbl1_v725_deep', 'tbl2'];
  const EXTRA_KIT = ['steamer', 'steamer_lid', 'stewpot', 'stewpot_lid', 'fr0_cooler', 'fr1_single', 'fr2_double', 'fr3_tower', 'fr4_craft',
    'table4', 'table6', 'fan', 'tea', 'tv', 'fryer', 'fbasket', 'helper', 'chef', 'cat_sit', 'cat_purr', 'tbl3', 'tbl4', 'tbl4_v725_metal', 'claypot',
    'bg_market', 'bg_rechao', 'bg_harbor', 'bg_chain', 'bg_hotel', 'luckycat', 'ricecooker', 'cardpay', 'automachine', 'h_cook2', 'h_waiter', 'h_cashier',
    'd_grasstea', 'd_melontea', 'd_goldbeer', 'd_cola',
    'draft_tap', 'draft_fill_0', 'draft_fill_1', 'draft_fill_2', 'draft_fill_3', 'draft_mug', 'sink',
    'c_uncle_a', 'c_uncle_h', 'c_lady_w', 'coldcase'];
  const ASSETS = CORE_KIT.concat(EXTRA_KIT);
  Object.keys(D.SEASON).forEach((s) => ASSETS.push(s));
  Object.keys(D.ING).forEach((k) => {
    const states = D.ING[k].box === 'cold' ? ['raw', 'ok'] : ['raw', 'ok', 'burnt'];
    states.forEach((s) => ASSETS.push(`${k}_${s}`));
    if (D.ING[k].fry) ASSETS.push(`${k}_fried`);
  });
  D.DISH_ART.forEach((k) => ASSETS.push(`dish_${k}`));
  Object.keys(D.ING).forEach((k) => { if (D.ING[k].box === 'tank') ASSETS.push(`${k}_live`); });
  D.ALL_CHARS.forEach((c) => ['walk', 'sit', 'eat'].forEach((e) => ASSETS.push(`c_${c}_${e}`)));

  const ingKeys = (k) => {
    if (!k || !D.ING[k]) return [];
    const out = D.ING[k].box === 'cold' ? [`${k}_raw`, `${k}_ok`] : [`${k}_raw`, `${k}_ok`, `${k}_burnt`];
    if (D.ING[k].fry) out.push(`${k}_fried`);
    if (D.ING[k].box === 'tank') out.push(`${k}_live`);
    return out;
  };
  const isFreshDay1 = (S) => {
    if (!S || (S.day || 1) > 1) return false;
    if (S.locs && S.locs.length > 1) return false;
    if (S.iap && (S.iap.starter || S.iap.deluxe || S.iap.pack_fry || S.iap.pack_harbor)) return false;
    if (S.up && Object.values(S.up).some((v) => v > 0)) return false;
    return true;
  };
  const keysForCfg = (cfg, S, opt) => {
    const lean = !!(opt && opt.lean);
    const set = new Set(CORE_KIT);
    Object.keys(D.SEASON).forEach((s) => set.add(s));
    ['c_uncle_a', 'c_uncle_h', 'c_lady_w'].forEach((k) => set.add(k));
    const ings = new Set();
    const addDish = (id) => {
      const d = D.DISH[id]; if (!d) return;
      if (d.ing) ings.add(d.ing); if (d.add) ings.add(d.add);
      (d.adds || []).forEach((k) => ings.add(k));
      const img = D.dishImg(d); if (img) set.add(img);
      const vv = D.vesselOf(d); if (vv) { set.add(D.vesselTex(vv, (cfg && cfg.porcelain) || 0)); const fr = D.vesselFront(vv); if (fr) set.add(fr); }
      const br = D.brothTex(d); if (br) set.add(br);
      if (d.drink && d.img) set.add(d.img);
    };
    (cfg && cfg.menu || []).forEach(addDish);
    if (S) {
      Object.keys(S.owned || {}).forEach(addDish);
      Object.keys(S.learned || {}).forEach(addDish);
    }
    ings.forEach((k) => ingKeys(k).forEach((x) => set.add(x)));
    const poses = lean ? ['walk'] : ['walk', 'sit', 'eat'];
    D.CHARS.forEach((c) => poses.forEach((p) => set.add(`c_${c}_${p}`)));
    if (lean) ['office', 'auntie', 'worker', 'lady'].forEach((c) => ['sit', 'eat'].forEach((p) => set.add(`c_${c}_${p}`)));
    ((cfg && cfg.regulars) || []).forEach((g) => ['walk', 'sit', 'eat'].forEach((p) => set.add(`c_${g.char}_${p}`)));
    if (cfg) {
      if (cfg.fryer || cfg.nFry) { set.add('fryer'); set.add('fbasket'); set.add('oil'); }
      if (cfg.nSteam) { set.add('steamer'); set.add('steamer_lid'); }
      if (cfg.nStew) { set.add('stewpot'); set.add('stewpot_lid'); set.add('claypot'); }
      if (cfg.nCold) set.add('coldcase');
      if (cfg.room?.ornament === 1) set.add('luckycat');
      if (cfg.helper) set.add('helper');
      if (cfg.waiter) set.add('h_waiter');
      if (cfg.cook2) set.add('h_cook2');
      if (cfg.automachine) set.add('automachine');
      if (cfg.fan) set.add('fan');
      if (cfg.tea) set.add('tea');
      if (cfg.tv) set.add('tv');
      if (cfg.rice) set.add('ricecooker');
      if (cfg.luckycat) set.add('luckycat');
      if (cfg.cardpay) set.add('cardpay');
      if (cfg.bg) set.add(cfg.bg);
      set.add('d_soda');
      (cfg.drinks || []).forEach((id) => { const d = D.DISH[id]; if (d && d.img) set.add(d.img); else if (id) set.add(id); });
      if (cfg.draftTap) ['draft_tap', 'draft_fill_0', 'draft_fill_1', 'draft_fill_2', 'draft_fill_3', 'draft_mug'].forEach((k) => set.add(k));
      if (cfg.platesOn) set.add('sink');
      const nT = cfg.nTables || 3, lv = cfg.tableLv || 0;
      if (nT >= 4 || lv >= 2) { set.add('table4'); set.add('tbl3'); }
      if (nT >= 6 || lv >= 3) { set.add('table6'); set.add('tbl4'); set.add('tbl4_v725_metal'); }
    }
    // 底部分頁列：未解鎖的料理台也會顯示（變暗的）設備圖示，所以不管有沒有買都要先載入
    (D.TABS || []).forEach((t) => { if (t.icon) set.add(t.icon); });
    const fridgeLv = S && S.up ? (S.up.fridge || 0) : 0;
    if (fridgeLv >= 1) set.add('fr1_single');
    if (fridgeLv >= 2) set.add('fr2_double');
    if (fridgeLv >= 3) set.add('fr3_tower');
    if (fridgeLv >= 4) set.add('fr4_craft');
    return [...set].filter(Boolean);
  };
  const firstWaveKeys = () => {
    const S = window.NMGame && NMGame.S;
    let cfg = null;
    try { cfg = S && NMGame.dayConfig && NMGame.dayConfig(); } catch (e) { cfg = null; }
    if (cfg && S && !isFreshDay1(S)) return keysForCfg(cfg, S, { lean: false });
    return keysForCfg(cfg || { mode: 'day', day: 1, menu: ['veg', 'clam', 'beer'], nWoks: 1, bg: 'bg_stall', regulars: [], nTables: 3 }, S, { lean: true });
  };
  // 2026-12-17 分階段載入（擁有者指令第 7 點）：背景預載只載「這個存檔用得到或即將用到」的素材。
  // 下列素材改成開店時按需載入（NMPlay.start → ensure；素材不刪、畫質不變，原生包仍內含全部檔案）：
  //   沒買的店面背景、沒擁有／沒學會的料理圖與只有它們用到的食材、常客專屬立繪（排到當天才載）、沒買的設備配件。
  // 今天這一天要用的（keysForCfg）一律保留在預載裡。
  const laterKeys = (S, keep) => {
    const later = new Set();
    if (!S) return later;
    const own = new Set((S.locs || [0]).map((i) => D.LOCS[i] && D.LOCS[i].bg));
    D.LOCS.forEach((l) => { if (l.bg && !own.has(l.bg)) later.add(l.bg); });
    const mine = new Set(Object.keys(S.owned || {}).concat(Object.keys(S.learned || {})));
    const useIng = new Set();
    D.DISHES.forEach((d) => { if (mine.has(d.id)) [d.ing, d.add].concat(d.adds || []).forEach((k) => k && useIng.add(k)); });
    D.DISHES.forEach((d) => { if (!mine.has(d.id)) { const img = D.dishImg(d); if (img && img.indexOf('dish_') === 0) later.add(img); } });
    Object.keys(D.ING).forEach((k) => { if (!useIng.has(k)) ingKeys(k).forEach((x) => later.add(x)); });
    Object.keys(D.CHAR_INFO).forEach((c) => { if (D.CHAR_INFO[c].reg) ['walk', 'sit', 'eat'].forEach((p) => later.add('c_' + c + '_' + p)); });
    const up = S.up || {};
    if (!up.fryer) ['fryer', 'fbasket'].forEach((k) => later.add(k));
    if (!up.steamer) ['steamer', 'steamer_lid'].forEach((k) => later.add(k));
    if (!up.stew) ['stewpot', 'stewpot_lid', 'claypot'].forEach((k) => later.add(k));
    if (!up.cold) later.add('coldcase');
    ['fr2_double', 'fr3_tower', 'fr4_craft'].forEach((k, i) => { if ((up.fridge || 0) < i + 2) later.add(k); });
    keep.forEach((k) => later.delete(k));
    return later;
  };
  const restKeys = (already) => {
    const have = new Set(already || []);
    const S = window.NMGame && NMGame.S;
    let today = [];
    try { const cfg = S && NMGame.dayConfig && NMGame.dayConfig(); if (cfg) today = keysForCfg(cfg, S, { lean: false }); } catch (e) { today = []; }
    const later = laterKeys(S, new Set(today.concat(already || [])));
    NMPlay.deferred = [...later];
    const pri = [];
    ['shrimp', 'squid', 'hardclam', 'oyster', 'cabbage', 'rice', 'chive', 'lamb'].forEach((k) => ingKeys(k).forEach((x) => pri.push(x)));
    (D.DISH_ART || []).forEach((k) => pri.push(`dish_${k}`));
    D.ALL_CHARS.forEach((c) => ['sit', 'eat', 'walk'].forEach((p) => pri.push(`c_${c}_${p}`)));
    ['fryer', 'fbasket', 'steamer', 'steamer_lid', 'helper', 'h_waiter', 'bg_market', 'coldcase'].forEach((k) => pri.push(k));
    const ordered = [], seen = new Set();
    pri.concat(ASSETS).forEach((k) => { if (k && !have.has(k) && !seen.has(k) && !later.has(k)) { seen.add(k); ordered.push(k); } });
    return ordered;
  };

  const ensureCrateSoda = (sc) => {
    if (!sc || !sc.textures) return false;
    if (sc.textures.exists('crate_soda')) return true;
    if (!sc.textures.exists('crate') || !sc.textures.exists('d_soda')) return false;
    const crate = sc.textures.get('crate').getSourceImage();
    const soda = sc.textures.get('d_soda').getSourceImage();
    const w = crate.width, h = crate.height;
    const tex = sc.textures.createCanvas('crate_soda', w, h);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(crate, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-atop';          // 只染箱子像素，透明底保持透明
    ctx.fillStyle = 'rgba(232, 120, 40, 0.22)';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    const sca = Math.min((w * 0.26) / soda.width, (h * 0.58) / soda.height);
    const dw = soda.width * sca, dh = soda.height * sca;
    [-0.2, 0.02, 0.22].forEach((t) => { ctx.drawImage(soda, w * (0.5 + t) - dw / 2, h * 0.34 - dh * 0.5, dw, dh); });
    tex.refresh();
    return true;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function T(sc, x, y, s, size, color, extra) {
    return sc.add.text(x, y, s, Object.assign({
      fontFamily: FONT, fontSize: size + 'px', fontStyle: '900', color: color || '#ffffff',
      stroke: '#3a1606', strokeThickness: Math.max(3, Math.round(size / 5)), resolution: 2,
    }, extra || {}));
  }
  const TB = (sc, x, y, s, size, color, extra) => T(sc, x, y, s, size, color, Object.assign({ fontFamily: BRUSH, fontStyle: 'normal' }, extra || {}));
    // 名稱銘牌：全圓角膠囊（出菜盤菜名、流理台乾淨餐具…）。T() 預設描邊在縮小後會疊出雙影，這裡不用描邊。
  function pill(g, x, y, w, h, fill, alpha) {
    g.fillStyle(fill == null ? 0x3a1606 : fill, alpha == null ? 0.88 : alpha);
    g.fillRoundedRect(x, y, w, h, h / 2);
  }
  function nameBar(sc, x, y, s, size, extra) {
    extra = extra || {};
    const h = extra.h || 22, padX = extra.padX != null ? extra.padX : 10;
    let fs = size || 14;
    const txt = T(sc, 0, 0, s, fs, extra.color || '#fff3d6', Object.assign({ strokeThickness: 0 }, extra.style || {}));
    txt.setOrigin(0.5);
    if (extra.maxW) {
      const maxInner = Math.max(8, extra.maxW - padX * 2);
      if (txt.width > maxInner) {
        fs = Math.max(12, Math.floor(fs * maxInner / txt.width));
        txt.setFontSize(fs + 'px');
      }
    }
    const w = Math.max(h, Math.min(extra.maxW || 1e9, Math.ceil(txt.width) + padX * 2));
    const g = sc.add.graphics();
    pill(g, -w / 2, -h / 2, w, h);
    // 圖形畫在 ±w/2，容器 x/y 就是膠囊中心（對齊盤子中心）
    const c = sc.add.container(x, y, [g, txt]);
    if (extra.depth != null) c.setDepth(extra.depth);
    c.bar = g; c.txt = txt; c.barH = h; c.padX = padX; c.barW = w;
    c.setCaption = (ns, col) => {
      if (col) txt.setColor(col);
      txt.setText(ns);
      let nw = Math.ceil(txt.width) + padX * 2;
      if (extra.maxW) nw = Math.min(extra.maxW, nw);
      nw = Math.max(h, nw);
      g.clear(); pill(g, -nw / 2, -h / 2, nw, h);
      c.barW = nw;
    };
    return c;
  }
  function foodScale(im, w, h, inset) {
    inset = inset != null ? inset : (D.FOOD_INSET || 0.7);
    return Math.min((w * inset) / Math.max(1, im.width), (h * inset) / Math.max(1, im.height));
  }
  function wellFoodScale(im, lay) {
    const fill = lay.foodFill || 1;
    return Math.max(lay.foodW / Math.max(1, im.width), lay.foodH / Math.max(1, im.height)) * fill;
  }
  function wellClipGfx(sc, ox, oy, lay, scale) {
    if (!lay || !lay.wellRx) return null;
    const k = scale == null ? 1 : scale;
    const g = sc.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(ox + (lay.wellCx || 0), oy + (lay.wellCy || 0), lay.wellRx * 2 * k, lay.wellRy * 2 * k);
    g.setVisible(false);
    return g;
  }
  function clipToWell(objs, gfx) {
    if (!gfx) return null;
    const mask = gfx.createGeometryMask();
    (objs || []).forEach((o) => { if (o) o.setMask(mask); });
    return gfx;
  }
  function clipWellLayers(sc, ox, oy, lay, broth, food) {
    const wellGfx = clipToWell(broth ? [broth] : [], wellClipGfx(sc, ox, oy, lay, 1));
    const foodGfx = clipToWell(food ? [food] : [], wellClipGfx(sc, ox, oy, lay, lay.foodClip || 1));
    return { wellGfx, foodGfx };
  }
  function addPlated(sc, x, y, d, opts) {
    opts = opts || {};
    const w = opts.w || 100, h = opts.h || 72;
    const skin = opts.skin != null ? opts.skin : (sc.cfg && sc.cfg.porcelain) || 0;
    const g = sc.add.container(x, y);
    if (opts.depth != null) g.setDepth(opts.depth);
    if (!d || d.beer || d.drink) {
      const im = sc.add.image(0, 0, opts.img || D.dishImg(d));
      im.setScale(d && d.beer ? ((opts.beerH || h) / im.height) : Math.min(w / im.width, h / im.height));
      g.add(im); g.food = im; g.vessel = null; g.front = null; g.broth = null;
      return g;
    }
    const kind = D.vesselOf(d) || 'plate';
    const lay = D.vesselLayout(w, h, kind);
    const v = sc.add.image(0, 0, D.vesselTex(kind, skin));
    v.setDisplaySize(w, h);
    g.add(v); g.vessel = v;
    const brTex = D.brothTex(d);
    if (brTex) {
      const br = sc.add.image(0, 0, brTex);
      br.setDisplaySize(w, h);
      g.add(br); g.broth = br;
    } else g.broth = null;
    const f = sc.add.image(lay.foodDx, lay.foodDy, opts.img || D.dishImg(d));
    f.setScale(lay.wellRx ? wellFoodScale(f, lay) : foodScale(f, lay.foodW, lay.foodH, 1));
    g.add(f); g.food = f;
    if (lay.wellRx) {
      const c = clipWellLayers(sc, x, y, lay, g.broth, f);
      g.wellGfx = c.wellGfx; g.foodGfx = c.foodGfx;
    } else { g.wellGfx = null; g.foodGfx = null; }
    if (lay.front) {
      const fr = sc.add.image(0, 0, lay.front);
      fr.setDisplaySize(w, h);
      g.add(fr); g.front = fr;
    } else g.front = null;
    return g;
  }
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const fitTo = (img, w, h) => { img.setScale(Math.min(w / img.width, (h || 1e9) / img.height)); return img; };

  // ===================== Boot =====================
  class Boot extends Phaser.Scene {
    constructor() { super('Boot'); }
    preload() {
      this.load.setPath('assets/');
      this._first = firstWaveKeys();
      this._first.forEach((n) => this.load.image(n, (/^c_/.test(n) ? n + '_v727_clean' : n) + '.webp?v=' + (D.ASSET_V || '')));
      this.load.on('progress', (p) => NMPlay.onProgress && NMPlay.onProgress(p));
      this.load.on('loaderror', (f) => { try { console.warn('[nm] asset fail', f && (f.src || f.key || f)); } catch (e) {} });
    }
    create() {
      const c = this.textures.createCanvas('soft', 64, 64), x = c.getContext();
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); c.refresh();
      // 火舌貼圖（細長淚滴）
      const f = this.textures.createCanvas('flame', 48, 96), fx = f.getContext();
      const fg = fx.createRadialGradient(24, 70, 2, 24, 60, 40);
      fg.addColorStop(0, 'rgba(255,255,255,1)'); fg.addColorStop(0.5, 'rgba(255,255,255,0.75)'); fg.addColorStop(1, 'rgba(255,255,255,0)');
      fx.fillStyle = fg; fx.beginPath(); fx.moveTo(24, 0); fx.bezierCurveTo(44, 40, 48, 70, 24, 96); fx.bezierCurveTo(0, 70, 4, 40, 24, 0); fx.fill(); f.refresh();
      const gr = this.make.graphics({ x: 0, y: 0, add: false });
      gr.fillStyle(0xffffff, 1); gr.fillCircle(8, 8, 8); gr.generateTexture('dot', 16, 16); gr.clear();
      gr.lineStyle(5, 0x3a1606, 1); gr.fillStyle(0xffffff, 1);
      gr.fillRoundedRect(22, 4, 18, 46, 9); gr.strokeRoundedRect(22, 4, 18, 46, 9);
      gr.fillRoundedRect(8, 36, 50, 44, 16); gr.strokeRoundedRect(8, 36, 50, 44, 16);
      gr.fillRoundedRect(22, 4, 18, 40, 9);
      gr.generateTexture('hand', 66, 86); gr.destroy();
      ensureCrateSoda(this);
      const missing = this._first.filter(k => !NMPlay.hasTex(k));
      if (missing.length) {
        NMPlay.assetFailure(missing);
        return;
      }
      const done = () => { NMPlay.ready = true; NMPlay.onReady && NMPlay.onReady(); if (NMPlay.startBgLoad) NMPlay.startBgLoad(this._first || []); };
      if (document.fonts && document.fonts.load) Promise.race([document.fonts.load('40px NMBrush'), new Promise((r) => setTimeout(r, 1500))]).then(done, done);
      else done();
    }
  }

  // ===================== Play =====================
  class Play extends Phaser.Scene {
    constructor() { super('Play'); }
    init(data) { this.cfg = data.cfg; this.cb = data.cb || {}; this.mode = this.cfg.mode || 'day'; }

    create() {
      const cfg = this.cfg;
      // Phaser 會重用同一個場景物件：每次開場把上一場留下的狀態清乾淨
      this.timeScale = 1; this.time.timeScale = 1; this.tweens.timeScale = 1;
      this.paused = false; this.lessonDone = false; this.lessonLog = []; this.lastGrade = null; this.practiceKey = null;
      this.sel = null; this.curSel = null; this.regSeen = []; this.qBadge = null; this.nullFx = null; this.rc = null; this.rcSig = ''; this.view = null;
      this.spills = []; this.cat = null; this.helper = null; this.helperBusy = false; this.fryer = null; this._left = -1; this.drag = null;
      this.st = {
        time: 0, len: this.mode === 'day' ? cfg.dayLen : 1e9, earned: 0, served: 0, perfect: 0, burnt: 0, lost: 0, xp: 0,
        combo: 0, lastServe: -99, maxCombo: 0, beer: 0, season: 0, tosses: 0, wokhei: 0, clean: 0, fried: 0, group6: 0, parties: 0, waste: 0, wasteN: 0, wasteScore: 0, wrongN: 0, wrongScore: 0,
        lastOrderT: -99, catT: rnd(35, 70), catDone: false, pets: 0, ticketNo: 0, ordered: 0, food: 0, inOrder: 0, waitSum: 0, waitN: 0, messes: 0, dirtySec: 0, spillT: rnd(35, 55), over: false, hintT: 0, closed: false, slotT: 0, queueT: 0,
      };
      this.sounds = [];
      this.parties = [];
      this.queue = [];
      this.buildLayout();
      this.buildDining();
      this.buildKitchen();
      this.buildRecipe();
      this.buildHud();
      this.buildFx();
      this.buildHints();
      this.setupInput();
      this.setupSchedule();
      this.buildUpgrades(); this.buildV6();
      Sfx.ambience(this.mode === 'day');
      this.events.once('shutdown', () => this.cleanup());
      if (this.mode === 'day') this.banner(cfg.banquet ? cfg.banquet.name+' · 請照順序上菜' : `第 ${cfg.day} 天　開店囉！`, '#ffd166');
      if (this.mode !== 'day') this.startPracticeOrder();
      this.dirtyHud = true;
    }
    cleanup() { this.sounds.forEach((s) => s.stop()); this.sounds = []; Sfx.ambience(false); }

    // ---------- 版面（v4：上方攤位 → 點單列 → 做法列 → 出菜檯 → 料理台 → 分頁列） ----------
    buildLayout() {
      const L = (this.L = {});
      const ex = H - 1240;
      L.hud = 76;
      // v5：上方攤位、點單列、做法列、出菜檯都縮一點，料理台變高（iPhone 每欄可放 4 格食材不用翻頁）
      L.stallH = Math.round(262 + ex * 0.4);
      L.stallBot = L.hud + L.stallH;
      L.counterH = 40;                                   // v5：攤位最下方一條櫃檯（刷卡機、飯鍋、電扇、電視、招財貓放這裡）
      L.floorY = L.stallBot - L.counterH - 12;                        // 客人腳底／椅腳
      L.seatH = Math.round(L.stallH * 0.64);             // 坐姿立繪高度
      L.tkTop = L.stallBot; L.tkH = 124;                 // 點單列
      L.rcTop = L.tkTop + L.tkH; L.rcH = 72;             // 目前做法列（兩排步驟格：功夫菜蒜頭／辣椒才畫得下）
      L.passTop = L.rcTop + L.rcH; L.passH = (this.mode === 'day' && this.cfg.platesOn) ? 128 : 88;        // 出菜檯（盤子、垃圾桶；有洗碗槽時加高，橫式流理台才放得下）
      L.counterY = L.passTop + L.passH / 2;
      L.tabH = 86; L.tabTop = H - L.tabH;                // 分頁列
      L.workTop = L.passTop + L.passH; L.workBot = L.tabTop;
      // v5 加開桌數：3 張（原本位置）／4 張／5 張平均排在候位區左邊；桌子依間距等比例縮小，不會擠在一起
      const nT = this.mode === 'day' ? Math.max(3, Math.min(5, this.cfg.nTables || 3)) : 3;
      L.tableXs = nT === 3 ? [104, 306, 508] : Array.from({ length: nT }, (_, i) => Math.round(70 + i * ((580 - 70) / (nT - 1))));
      L.tableSp = nT === 3 ? 202 : (580 - 70) / (nT - 1);
      L.queueX = 666;
      const tl = D.TABLES[this.cfg.tableLv || 0], src = this.textures.get(tl.tex).getSourceImage();
      // 桌面大約在客人大腿的高度：擋住腿上方，腳和板凳露出來
      L.tableH = Math.round(Math.min((tl.w * src.height) / src.width, L.seatH * 0.48));
      L.tableW = Math.round(Math.max((L.tableH * src.width) / src.height, tl.w * 0.9));
      if (L.tableW > L.tableSp - 12) { const k = (L.tableSp - 12) / L.tableW; L.tableW = Math.round(L.tableW * k); L.tableH = Math.round(L.tableH * Math.max(k, 0.8)); }
      L.tableY = L.floorY + 8 - L.tableH * 0.8;          // 桌面高度（放盤子）
      // PR #32：桌子放大（最多 1.5 倍），相鄰桌子至少留 8px，左右不超出畫面
      {
        const gap = 8, xs = L.tableXs;
        const maxW = Math.min(L.tableSp - gap, 2 * (xs[0] - 4), 2 * (W - 4 - xs[xs.length - 1]));
        const k = Math.min(1.5, maxW / L.tableW);
        if (k > 1) { L.tableW = Math.round(L.tableW * k); L.tableH = Math.round(L.tableH * k); }
        L.tableY = L.floorY + 8 - L.tableH * 0.8;
        // 桌面上緣／前緣在貼圖裡的高度比例（用來把盤子放在桌面上）
        const top = { tbl1: [0.144, 0.332], tbl1_v725_deep: [0.1365, 0.3564], tbl2: [0.003, 0.282], tbl3: [0.003, 0.27], tbl4: [0.0, 0.345], tbl4_v725_metal: [0.0, 0.27] }[tl.tex] || [0.0, 0.3];
        const st = L.floorY + 8 - L.tableH;
        const fullTableH = L.tableH; // 壓矮前、原本比例的桌子高度
        L.tableTopY = st + top[0] * L.tableH; L.tableLipY = st + top[1] * L.tableH;
        // v7.0.24：矮的客人（小孩）腳踩在桌腳線上時，臉要露在桌面後緣上方。
        // 桌面後緣太高就只把桌子壓矮（寬度不變、桌腳底部不動），讓後緣降到 y=320 以下。
        // 開關：false 就回到 v7.0.23 的桌子高度（Yu Ni 說小孩臉這項先不用改，要還原時只改這一行）。
        const LOWER_TABLE_FOR_KID_FACE = true;
        L.lowerTableForKidFace = LOWER_TABLE_FOR_KID_FACE;
        L.faceLineY = 320;
        if (LOWER_TABLE_FOR_KID_FACE && L.tableTopY < L.faceLineY) {
          const newH = Math.floor((L.floorY + 8 - L.faceLineY) / (1 - top[0]));
          if (newH < L.tableH) {
            L.tableH = newH;
            L.tableY = L.floorY + 8 - L.tableH * 0.8;
            const st2 = L.floorY + 8 - L.tableH;
            L.tableTopY = st2 + top[0] * L.tableH; L.tableLipY = st2 + top[1] * L.tableH;
          }
        }
        // v7.0.25：Yu Ni「桌面可以降到你現在調整桌腳長度的位置看看」——
        // 桌面後緣維持在上面壓矮後的高度（小孩的臉露得出來），但桌子不再壓扁：
        // 恢復原本比例的高度，整張桌子往下移，桌腳伸到咖啡色橫條後面（橫條 depth 23 在桌子 depth 22 前面）。
        // 開關 LOWER_TABLE_BY_DROP=false 就回到 v7.0.24 壓矮桌子的做法。
        const LOWER_TABLE_BY_DROP = true;
        L.lowerTableByDrop = LOWER_TABLE_BY_DROP;
        L.tableBottomY = L.floorY + 8;
        L.tableDrop = 0;
        if (LOWER_TABLE_BY_DROP && LOWER_TABLE_FOR_KID_FACE && L.tableH < fullTableH) {
          const wantTop = L.tableTopY, wantLip = L.tableLipY;
          L.tableH = fullTableH;
          // 讓後緣落在壓矮後的位置：bottom = wantTop + (1 - top[0]) * H
          L.tableBottomY = Math.round(wantTop + (1 - top[0]) * L.tableH);
          L.tableDrop = L.tableBottomY - (L.floorY + 8);
          const st3 = L.tableBottomY - L.tableH;
          L.tableTopY = st3 + top[0] * L.tableH; L.tableLipY = st3 + top[1] * L.tableH;
          L.tableY = L.tableBottomY - L.tableH * 0.8;
        }
      }
      // v7.0.25：4 張桌子 Lv1／Lv2 看起來幾乎連成一張長桌。相鄰桌子之間至少留 28px：
      // 桌子等比例縮小（比例不變），桌面後緣維持原本高度，桌腳底部跟著往上收。
      if (nT === 4 && L.tableBottomY != null) {
        const MIN_TABLE_GAP_4 = 28;
        const top = { tbl1: [0.144, 0.332], tbl1_v725_deep: [0.1365, 0.3564], tbl2: [0.003, 0.282], tbl3: [0.003, 0.27], tbl4: [0.0, 0.345], tbl4_v725_metal: [0.0, 0.27] }[tl.tex] || [0.0, 0.3];
        if (L.tableSp - L.tableW < MIN_TABLE_GAP_4) {
          const kk = (L.tableSp - MIN_TABLE_GAP_4) / L.tableW;
          const keepTop = L.tableTopY;
          L.tableW = Math.round(L.tableW * kk); L.tableH = Math.round(L.tableH * kk);
          L.tableBottomY = Math.round(keepTop + (1 - top[0]) * L.tableH);
          L.tableDrop = L.tableBottomY - (L.floorY + 8);
          const st4 = L.tableBottomY - L.tableH;
          L.tableTopY = st4 + top[0] * L.tableH; L.tableLipY = st4 + top[1] * L.tableH;
          L.tableY = L.tableBottomY - L.tableH * 0.8;
        }
      }
      // v7.0.25：Yu Ni「右邊第一張紅色的桌面，可以和右邊第二張一樣大嗎？」
      // Lv0 紅桌桌面改成和 Lv1 一樣寬、一樣深；Lv2／Lv3 也對齊 Lv1 的桌面寬度與深度，透視一致。
      // 只改顯示尺寸，NM.TABLES 的人數上限與價格不動。Lv1 本身維持原樣。
      if ((this.cfg.tableLv || 0) !== 1 && L.tableBottomY != null) {
        const topM = { tbl1: [0.144, 0.332], tbl1_v725_deep: [0.1365, 0.3564], tbl2: [0.003, 0.282], tbl3: [0.003, 0.27], tbl4: [0.0, 0.345], tbl4_v725_metal: [0.0, 0.27] }[tl.tex] || [0.0, 0.3];
        const ref = { 3: { w: 194, d: 48.0 }, 4: { w: 135, d: 33.4 }, 5: { w: 120, d: 29.6 } }[nT];
        if (ref) {
          const minGap = nT === 4 ? 28 : 8;
          const wantW = Math.min(ref.w, L.tableSp - minGap);
          const depthRatio = Math.max(0.05, topM[1] - topM[0]);
          const naturalH = wantW * src.height / src.width;
          const naturalDepth = depthRatio * naturalH;
          let wantH = naturalH;
          if (naturalDepth > ref.d + 0.6) wantH = naturalH * (ref.d / naturalDepth);
          const keepTop = L.tableTopY;
          L.tableW = Math.round(wantW);
          L.tableH = Math.round(wantH);
          L.tableBottomY = Math.round(keepTop + (1 - topM[0]) * L.tableH);
          L.tableDrop = L.tableBottomY - (L.floorY + 8);
          const stM = L.tableBottomY - L.tableH;
          L.tableTopY = stM + topM[0] * L.tableH;
          L.tableLipY = stM + topM[1] * L.tableH;
          L.tableY = L.tableBottomY - L.tableH * 0.8;
        }
      }
      // v7.0.28：整張桌子先往下降 3px，讓小孩的臉完全露在桌面後緣上方；桌子不壓扁。
      // 原桌面太淺，無法讓原尺寸的菜和飲料完整放在桌面上，因此再把桌面往前（向下）加深。
      if (this.mode === 'day' && L.tableTopY != null) {
        const DROP = 3;
        for (const k of ['tableTopY', 'tableLipY', 'tableY', 'tableBottomY']) if (L[k] != null) L[k] += DROP;
        L.tableDrop = (L.tableDrop || 0) + DROP;
        const ratios = { tbl1: [0.144, 0.332], tbl1_v725_deep: [0.1365, 0.3564], tbl2: [0.003, 0.282], tbl3: [0.003, 0.27], tbl4: [0.0, 0.345], tbl4_v725_metal: [0.0, 0.27] }[tl.tex] || [0.0, 0.3];
        const oldDepth = L.tableLipY - L.tableTopY;
        const extra = Math.max(0, Math.ceil(63 - oldDepth));
        // Lv3 桌布下垂的部分縮短，加深桌面後客人的腳仍看得到。
        const clothEnd = 0.48;
        const clothCut = tl.tex === 'tbl4_v725_metal' ? Math.max(0, Math.round((clothEnd - ratios[1]) * L.tableH - 10)) : 0;
        L.tableDeep = { tex: tl.tex, top: ratios[0], lip: ratios[1], oldH: L.tableH, extra, clothEnd, clothCut };
        L.tableLipY += extra;
        L.tableBottomY += extra - clothCut;
        L.tableY += extra;
        L.tableH += extra - clothCut;
        L.tableDrop += extra - clothCut;
      }
      L.seatY = L.floorY;
      L.kTop = L.stallBot;                               // 舊名稱：廚房頂端
    }

    buildDining() {
      const L = this.L, cfg = this.cfg;
      // 攤位背景：沒有任何文字，只留燈籠、啤酒箱的氣氛；稍微調暗讓客人更明顯
      const bg = this.add.image(W / 2, L.stallBot + 6, cfg.bg && this.textures.exists(cfg.bg) ? cfg.bg : 'bg_stall').setOrigin(0.5, 1).setDepth(0);
      bg.setScale(Math.max(W / bg.width, (L.stallH + 20) / bg.height));
      const tint = cfg.decorTint || cfg.loc.tint; if (tint && tint !== 0xffffff) bg.setTint(tint);
      const g = this.add.graphics().setDepth(1);
      g.fillStyle(0x000000, 0.22); g.fillRect(0, L.hud, W, L.stallH);
      g.fillStyle(0x000000, 0.25); g.fillRect(0, L.floorY - 30, W, L.stallBot - L.floorY + 30);
      const room = cfg.room || {};
      if (room.wall) bg.setTint(room.wall === 1 ? 0xb0f4e6 : 0xffb7ae);
      if (room.lamp) {
        const lights = this.add.graphics().setDepth(3);
        for (let i=0; i<8; i++) {
          const x=45+i*90;
          lights.fillStyle(0xffc548,.15).fillCircle(x,L.hud+22,29);
          lights.fillStyle(room.lamp === 1 ? 0xffdf88 : 0xd83222,1).fillEllipse(x,L.hud+22,26,31);
          lights.lineStyle(2,0xffde89).lineBetween(x,L.hud,x,L.hud+8);
          lights.lineBetween(x,L.hud+37,x,L.hud+44);
        }
      }
      if (room.sign || cfg.banquet) {
        const name = cfg.banquet ? cfg.banquet.name : D.ops.decor.sign[room.sign+1];
        T(this,W/2,L.hud+22,name,21,'#ffedaf',{backgroundColor:'#8a1b10',padding:{x:12,y:4},strokeThickness:0}).setOrigin(.5).setDepth(4);
      }
      if (room.ornament === 1) fitTo(this.add.image(W-52,L.hud+70,'luckycat'),62,64).setDepth(4);
      if (room.ornament === 2) T(this,W-52,L.hud+70,'囍',44,'#ffe098',{backgroundColor:'#bb2217'}).setOrigin(.5).setDepth(4);
      // 設備：電風扇 / 電視 / 奉茶桶
      // 櫃檯木條（客人、桌子都在它上面，櫃檯上的小設備不會擋到人）
      const cg = this.add.graphics().setDepth(23), cy0 = L.stallBot - L.counterH;
      // v7.0.28：橫條上方的陰影畫在客人後面，不再把鞋底壓暗，讓鞋底看起來貼著咖啡色橫條。
      const ledgeShadow = this.add.graphics().setDepth(19.5);
      ledgeShadow.fillStyle(0x000000, 0.3); ledgeShadow.fillRect(0, cy0 - 4, W, 4);
      cg.fillStyle(0x7a4520, 1); cg.fillRect(0, cy0, W, 12);
      cg.fillStyle(0xa8642e, 1); cg.fillRect(0, cy0, W, 4);
      cg.fillStyle(0x4a2511, 1); cg.fillRect(0, cy0 + 12, W, L.counterH - 12);
      cg.lineStyle(1, 0x2a130b, 0.6); for (let x = 40; x < W; x += 80) cg.lineBetween(x, cy0 + 14, x, L.stallBot);
      if (cfg.tea) fitTo(this.add.image(W - 22, L.floorY - 30, 'tea'), 40, 60).setDepth(4);
      // 入口候位（用圖示表示，文字只留在小標籤）
      const qg = this.add.graphics().setDepth(3);
      qg.fillStyle(0xffd166, 0.16); qg.fillRoundedRect(L.queueX - 54, L.floorY - 12, 108, 22, 11);
      qg.lineStyle(3, 0xffd166, 0.55);
      for (let x = L.queueX - 50; x < L.queueX + 50; x += 16) qg.lineBetween(x, L.floorY + 14, x + 8, L.floorY + 14);
      // 桌子（不含椅子；椅子在坐姿立繪裡）
      const tl = D.TABLES[cfg.tableLv || 0];
      let tableTex = tl.tex;
      if (L.tableDeep && L.tableDeep.extra > 0) {
        const g = L.tableDeep, src = this.textures.get(g.tex).getSourceImage();
        const key = g.tex + '_v728_t' + L.tableXs.length;
        if (!this.textures.exists(key)) {
          // 只加深桌面；前緣與桌腳維持原比例，整段往下移。
          const k = src.height / g.oldH;
          const a = Math.round(g.top * src.height), b = Math.round(g.lip * src.height);
          const add = Math.round(g.extra * k);
          const cut = Math.round((g.clothCut || 0) * k);
          const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height + add - cut;
          const ctx = cv.getContext('2d');
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          if (a > 0) ctx.drawImage(src, 0, 0, src.width, a, 0, 0, src.width, a);
          ctx.drawImage(src, 0, a, src.width, b - a, 0, a, src.width, b - a + add);
          if (cut > 0) {
            const c = Math.round(g.clothEnd * src.height);
            ctx.drawImage(src, 0, b, src.width, c - b, 0, b + add, src.width, c - b - cut);
            ctx.drawImage(src, 0, c, src.width, src.height - c, 0, c + add - cut, src.width, src.height - c);
          } else ctx.drawImage(src, 0, b, src.width, src.height - b, 0, b + add, src.width, src.height - b);
          this.textures.addCanvas(key, cv);
        }
        tableTex = key;
      }
      this.tables = L.tableXs.map((x, i) => {
        const img = this.add.image(x, L.tableBottomY != null ? L.tableBottomY : L.floorY + 8, tableTex).setOrigin(0.5, 1).setDepth(22);
        if (L.tableDrop > 0 && L.tableBottomY > L.stallBot) {
          // 桌腳比咖啡色橫條底部還低的部分裁掉，不要伸進下面的點單列
          const m = this.make.graphics({ add: false });
          m.fillStyle(0xffffff, 1); m.fillRect(0, 0, W, L.stallBot);
          img.setMask(m.createGeometryMask());
          this.tableLegMask = m;
        }
        img.setDisplaySize(L.tableW, L.tableH);
        if (room.table) img.setTint(room.table === 1 ? 0x97ffce : 0xffc275);
        const zone = this.add.zone(x, (L.hud + L.floorY) / 2 + 20 + (L.tableDrop || 0) / 2, Math.min(196, L.tableSp - 4), L.floorY - L.hud + (L.tableDrop || 0)).setInteractive().setDepth(25);
        if (tl.booth && this.mode === 'day') { // 包廂：桌子後面一片紅漆屏風（在客人後面，不擋人）
          const bw = Math.min(L.tableSp - 10, 190), g = this.add.graphics().setDepth(19).setAlpha(0.92), top = Math.max(L.hud + 70, L.floorY - L.seatH * 0.92);
          g.fillStyle(0x000000, 0.25); g.fillRoundedRect(x - bw / 2 + 3, top + 4, bw, L.floorY - top - 6, 8);
          g.fillStyle(0x7a1515, 1); g.fillRoundedRect(x - bw / 2, top, bw, L.floorY - top - 10, 8);
          g.lineStyle(2, 0xd6a648, 1); for (let k = 0; k < 3; k++) g.strokeRoundedRect(x - bw / 2 + 4 + (k * (bw - 8)) / 3, top + 4, (bw - 8) / 3 - 2, L.floorY - top - 18, 5);
        }
        zone.role = { type: 'table', i };
        return { i, x, img, zone, party: null, reserved: false, dirty: 0, mess: null, spill: null, food: [], cash: null };
      });
      if (this.mode !== 'day') {
        this.tables.forEach((t, i) => { if (i !== 1) { t.img.setAlpha(0.25); t.disabled = true; } });
        T(this, W / 2, L.hud + 40, this.mode === 'lesson' ? '新菜教學' : '練習廚房', 40, '#ffd166').setOrigin(0.5).setDepth(5);
      }
      if (cfg.helper) {
        this.helper = this.fitChar(this.add.image(-60, L.floorY + 12, 'helper'), 'helper').setDepth(31);
        this.helperBusy = false;
      }
    }
