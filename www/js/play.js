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

    // ---------- 料理台（v4：不鏽鋼中式料理台、出菜檯、分頁：炒鍋／炸物／飲料） ----------
    buildKitchen() {
      const L = this.L, cfg = this.cfg;
      const g = this.add.graphics().setDepth(5);
      // 點單列（木頭橫桿）
      g.fillStyle(0x2a1810, 1); g.fillRect(0, L.tkTop, W, L.tkH);
      g.fillStyle(0x6b3a1f, 1); g.fillRect(0, L.tkTop, W, 10);
      g.fillStyle(0x8f5530, 1); g.fillRect(0, L.tkTop, W, 4);
      // 點單列：可左右滑動的容器＋邊緣淡出（提示還有沒看見的單）
      this.tkLayer = this.add.container(0, 0).setDepth(50);
      this.tkScroll = 0; this.tkScrollV = 0; this.tkMaxScroll = 0; this.tkPtr = null; this.tkDragging = false;
      const mkM = this.add.graphics().setDepth(50);
      mkM.fillStyle(0xffffff, 1); mkM.fillRect(0, L.tkTop, W, L.tkH);
      this.tkLayer.setMask(mkM.createGeometryMask()); mkM.setVisible(false);
      const fade = (side) => {
        const fg = this.add.graphics().setDepth(51);
        return { g: fg, side, draw: (on) => {
          fg.clear(); if (!on) return;
          const w = 48;
          for (let i = 0; i < w; i++) {
            const a = 0.82 * (1 - i / w) * (1 - i / w);
            fg.fillStyle(0x120806, a);
            fg.fillRect(side < 0 ? i : W - 1 - i, L.tkTop, 1, L.tkH);
          }
          // 金色小箭頭：讓「還有單據」比單純漸層更明顯
          const cx = side < 0 ? 16 : W - 16, cy = L.tkTop + L.tkH / 2, s = 9;
          fg.fillStyle(0x000000, 0.35);
          fg.fillTriangle(cx + 1, cy + 1, cx + 1, cy + 1, cx + 1, cy + 1);
          fg.fillStyle(0xffe08a, 0.95);
          if (side < 0) fg.fillTriangle(cx - s, cy, cx + s * 0.6, cy - s, cx + s * 0.6, cy + s);
          else fg.fillTriangle(cx + s, cy, cx - s * 0.6, cy - s, cx - s * 0.6, cy + s);
        } };
      };
      this.tkFadeL = fade(-1); this.tkFadeR = fade(1);
      // 做法列（米色面板）
      g.fillStyle(0xfff3d6, 1); g.fillRoundedRect(8, L.rcTop + 4, W - 16, L.rcH - 8, 14);
      g.lineStyle(3, 0x3a1606, 1); g.strokeRoundedRect(8, L.rcTop + 4, W - 16, L.rcH - 8, 14);
      // 出菜檯（深色不鏽鋼層架）
      g.fillStyle(0x4b5560, 1); g.fillRect(0, L.passTop, W, L.passH);
      g.fillStyle(0x6b7783, 1); g.fillRect(0, L.passTop, W, 8);
      g.fillStyle(0x2f363d, 1); g.fillRect(0, L.passTop + L.passH - 6, W, 6);
      // 料理台（拉絲不鏽鋼）
      g.fillStyle(0x9aa5b1, 1); g.fillRect(0, L.workTop, W, L.workBot - L.workTop);
      g.lineStyle(1, 0xffffff, 0.12);
      for (let y = L.workTop + 6; y < L.workBot; y += 7) g.lineBetween(0, y, W, y);
      g.fillStyle(0xffffff, 0.18); g.fillRect(0, L.workTop, W, 4);
      // 出菜盤：永遠單排、最多 4 個。從左排到流理台前，縮小間隙、盤子+菜放大。
      // 1～3 盤也用 4 格的寬高／間距，左邊留白跟 main 四盤列一樣，盤子不會撐滿切到螢幕。
      const maxSlots = D.PLATE_SLOTS_MAX || 4;
      const np = Math.min(maxSlots, Math.max(1, cfg.plates || 2));
      const platesOn = this.mode === 'day' && cfg.platesOn;
      const rightKeep = platesOn ? this.passRightKeep() : 150;   // 流理台左緣＋縫，盤子不要疊上去
      const cols = np, rows = 1;
      const leftPad = 4, gap = 2;
      const avail = Math.max(90, W - rightKeep - (cfg.automachine ? 96 : 0) - leftPad);
      const labelBand = 24;                                 // 菜名列：不要壓到做法列／盤子
      const maxPh = Math.max(52, L.passH - labelBand - 6);
      const pw = Math.min((avail - gap * (maxSlots - 1)) / maxSlots, maxPh / 0.72);
      const ph = Math.min(maxPh, pw * 0.72);
      const sp = pw + gap;
      const yTop = L.passTop + labelBand + (L.passH - labelBand - ph) / 2 + ph / 2;
      this.plateCols = cols; this.plateRows = rows;
      this.plates = Array.from({ length: np }, (_, i) => {
        const col = i % cols, row = 0;
        const x = leftPad + pw / 2 + col * sp, y = yTop;
        const img = this.add.image(x, y, 'plate').setDisplaySize(pw, ph).setDepth(40);
        const zone = this.add.zone(x, y - 4, sp, L.passH).setInteractive().setDepth(60);
        zone.role = { type: 'plate', i };
        return { i, x, y, img, zone, dish: null, food: null, lbl: null, pw, ph, sp, row, col };
      });
      // 垃圾桶（所有分頁共用）
      this.tools = {};
      const binImg = fitTo(this.add.image(W - 60, L.counterY, 'bin'), 80, 86).setDepth(40);
      this.tools.bin = { k: 'bin', x: W - 60, y: L.counterY, img: binImg };
      this.binRect = new Phaser.Geom.Rectangle(W - 120, L.passTop, 120, L.passH);

      // 分頁與各分頁內容
      this.menuIngs = [...new Set(cfg.menu.map((k) => D.DISH[k].ing).filter(Boolean))];
      this.boxSlots = []; this.seasonSlots = []; this.bins = []; this.pagers = {};
      this.views = {}; this.tabList = [];
      const has = (st) => cfg.menu.some((k) => D.DISH[k].station === st);
      const wantWok = (cfg.nWoks === undefined ? 1 : cfg.nWoks) > 0;
      const wantFry = !!cfg.fryer || cfg.nFry > 0;
      const wantDrinks = cfg.menu.includes('beer') || (cfg.drinks || []).length > 0;
      this.woks = []; this.fryer = null; this.fryers = []; this.pots = { steamer: [], stew: [] }; this.beerSlots = []; this.coldBoard = null;
      if (wantWok) this.buildView('wok', () => this.buildWokView());
      if (wantFry) this.buildView('fryer', () => this.buildFryView());
      ['steamer', 'stew'].forEach((k) => { const n = k === 'steamer' ? cfg.nSteam : cfg.nStew; if (n > 0) this.buildView(k, () => this.buildPotView(k, n)); });
      if ((cfg.nCold || 0) > 0) this.buildView('cold', () => this.buildColdView());
      if (wantDrinks) this.buildView('drinks', () => this.buildDrinkView());
      this.buildTabs();
      const first = wantWok && has('wok') ? 'wok' : ['fryer', 'steamer', 'stew', 'cold'].find((k) => this.views[k] && has(k)) || (wantWok ? 'wok' : Object.keys(this.views)[0]);
      this.switchView(first, true);
    }
    // 把建立期間新增的物件記到某個分頁
    buildView(id, fn) {
      const n0 = this.children.list.length;
      fn();
      this.views[id] = { objs: this.children.list.slice(n0) };
    }
    addToView(id, obj) { const v = this.views[id]; if (!v) return; v.objs.push(obj); if (v.set) v.set.add(obj); if (this.view !== id) { obj._was = true; obj._vOff = true; obj.setVisible(false); if (obj.input) obj.input.enabled = false; } }
    switchView(id, quiet) {
      if (!this.views[id]) return;
      this.view = id;
      Object.entries(this.views).forEach(([k, v]) => {
        const on = k === id;
        // 關掉時記住原本是否可見，打開時還原（避免把「快翻鍋！」之類的提示誤打開）
        v.objs.forEach((o) => {
          if (!o.active) return;
          if (o.setVisible) { if (!on) { if (o._vOff !== true) { o._was = o.visible; o._vOff = true; } o.setVisible(false); } else { if (o._vOff) { o.setVisible(o._was !== false); o._vOff = false; } } }
          if (on && o._pageOff) { if (o.setVisible) o.setVisible(false); o._vOff = false; }
          if (o.input) o.input.enabled = on && !o._pageOff;
          // v5 省電：看不到的分頁，粒子和無限循環的動畫先暫停（水族箱泡泡、海鮮游動…）
          if (o.type === 'ParticleEmitter') { if (on) { if (o._vPaused) { o.resume(); o._vPaused = false; } } else if (!o.paused) { o.pause(); o._vPaused = true; } }
        });
        this.tweens.getTweens().forEach((t) => {
          if (!t.targets || !t.targets.length) return;
          const tg = t.targets[0]; if (!v.set) v.set = new Set(v.objs);
          if (!v.set.has(tg) && !(tg && tg.parentContainer && v.set.has(tg.parentContainer))) return;
          const inf = t.loop === -1 || (t.data && t.data.some((d) => d.repeat === -1));
          if (!inf) return;
          if (on && t._vPaused) { t.resume(); t._vPaused = false; } else if (!on && !t.paused) { t.pause(); t._vPaused = true; }
        });
      });
      (this.tabList || []).forEach((t) => t.draw());
      if (!quiet) { Sfx.click(); this.markHint('tab'); }
      this.dirtyRecipe = true;
    }
    // 食材格的位置：左右兩欄 ＋ 下排（版面保證每格 ≥ 64pt）
    binGrid(nBottom) {
      const L = this.L, top = L.workTop + 8, bot = L.workBot - 8;
      const bw = 124, bh = Math.min(150, Math.floor((bot - top) / 3) - 8);
      const pos = [];
      for (const x of [68, W - 68]) for (let r = 0; r < 3; r++) pos.push({ x, y: top + (bh + 8) * r + bh / 2 + 2, w: bw, h: bh, col: true });
      const bottom = [];
      for (let j = 0; j < nBottom; j++) bottom.push({ x: W / 2 + (j - (nBottom - 1) / 2) * 140, y: bot - bh / 2, w: 128, h: bh, col: false });
      return { pos, bottom, bh, stTop: top, stBot: nBottom ? bot - bh - 10 : bot };
    }
    makeBin(item, p, view) {
      const k = item.k, x = p.x, y = p.y, w = p.w, h = p.h;
      const isTank = item.kind === 'ing' && D.ING[k].box === 'tank';
      const isCold = item.kind === 'ing' && D.ING[k].box === 'cold';
      const comp = !!p.comp, compact = !!p.compact; // comp＝長型海鮮櫃的一格；compact＝調味料架的小格
      const c = this.add.container(x, y).setDepth(40);
      const bg = this.add.graphics();
      if (isTank) {
        // 底下一塊深色木座放名稱（字一定看得清楚）
        if (!comp) bg.fillStyle(0x3a1606, 1), bg.fillRoundedRect(-w / 2, h / 2 - 34, w, 34, { tl: 0, tr: 0, bl: 16, br: 16 });
      } else if (isCold) {
        bg.fillStyle(0xbfe9ff, 1); bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
        bg.fillStyle(0xe8f7ff, 1); bg.fillRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 9);
        bg.fillStyle(0xffffff, 0.35); bg.fillRoundedRect(-w / 2 + 8, -h / 2 + 8, w * 0.28, h * 0.45, 6);
      } else {
        // v5 緊湊格：圖示放大到幾乎填滿，名稱用小字壓在底部深色條上
        bg.fillStyle(0xfff3d6, 1); bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
        bg.fillStyle(0xe9dcc0, 1); bg.fillRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 9);
      }
      if (!isTank) { bg.lineStyle(3, 0x3a1606, 1); bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 12); }
      c.add(bg);
      let im;
      if (isTank) {
        // 原本的玻璃水族箱（有框、碎石、水）＋活海鮮在裡面游；拿出來才變成料理用的部位
        if (!comp) { const tk = this.add.image(0, -17, 'tank'); tk.setDisplaySize(w + 4, h - 30); c.add(tk); }
        const padT = comp ? 10 : 16, padB = comp ? 34 : 40;
        const ww = w - 16, wy0 = -h / 2 + padT, wh = h - padT - padB;
        const shell = k === 'clam' || k === 'hardclam';
        // 活海鮮盡量填滿這一格（約 1.6～2 倍於舊版），仍留一點邊以免碰到框
        im = this.add.image(0, shell ? wy0 + wh * 0.62 : wy0 + wh * 0.5, `${k}_live`);
        im.setScale(Math.min((ww * 0.98) / im.width, (wh * (shell ? 0.92 : 0.96)) / im.height));
        c.add(im);
        if (shell) {
          // 貝類：在底上輕輕呼吸（微微縮放）
          this.tweens.add({ targets: im, scaleY: im.scaleY * 0.96, duration: 1300 + Math.random() * 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        } else {
          // 蝦、蟹、龍蝦：上下浮動＋左右慢慢游
          this.tweens.add({ targets: im, y: im.y - 4, duration: 900 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          this.tweens.add({ targets: im, x: { from: -3, to: 3 }, angle: { from: -3, to: 3 }, duration: 2200 + Math.random() * 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        }
        // 水面反光
        if (!comp) { const glare = this.add.rectangle(-w / 2 + 16, wy0 + wh * 0.4, 5, wh * 0.6, 0xffffff, 0.22); c.add(glare); }
      } else {
        // 一般食材：圖片跟拖曳時、下鍋時是同一張
        const tex = item.kind === 'ing' ? (isCold ? `${k}_ok` : `${k}_raw`) : k;
        im = this.add.image(0, -7, tex);
        // v607 等比 contain：箱子／瓶子都不裁、不撐滿卡片
        im.setScale(Math.min((w - 10) / im.width, (h - 26) / im.height));
        c.add(im);
      }
      const name = item.kind === 'ing' ? D.ING[k].name : item.kind === 'season' ? D.SEASON[k].name : '沙拉油';
      if (comp) { const pill = this.add.graphics(); pill.fillStyle(0x3a1606, 0.92); pill.fillRoundedRect(-w / 2 + 6, h / 2 - 32, w - 12, 28, 10); c.add(pill); }
      if (!isTank) { const pl = this.add.graphics(); pl.fillStyle(0x3a1606, 0.88); pl.fillRoundedRect(-w / 2 + 4, h / 2 - 22, w - 8, 18, { tl: 6, tr: 6, bl: 9, br: 9 }); c.add(pl); }
      const lfs = isTank ? (name.length > 4 ? 16 : 19) : Math.max(12, Math.min(15, Math.floor((w - 12) / Math.max(2, name.length))));
      const lbl = T(this, 0, isTank ? h / 2 - 17 : h / 2 - 13, name, lfs, isTank ? '#fff3d6' : '#fff3d6', isTank ? { stroke: '#3a1606', strokeThickness: 3 } : { strokeThickness: 0 }).setOrigin(0.5);
      c.add(lbl);
      if (item.kind === 'oil') {
        const cap = T(this, w / 2 - 6, -h / 2 + 6, view === 'fryer' ? '油溫↑' : '大火', 11, '#ffffff', { backgroundColor: '#c1121f', padding: { x: 4, y: 2 }, strokeThickness: 0, align: 'center' }).setOrigin(1, 0);
        c.add(cap);
      }
      if (isTank) {
        const bub = this.add.particles(0, 0, 'dot', { x: { min: -w / 2 + 18, max: w / 2 - 18 }, y: comp ? h / 2 - 44 : h / 2 - 50, speedY: { min: -36, max: -18 }, speedX: { min: -4, max: 4 }, scale: { start: 0.3, end: 0.12 }, alpha: { start: 0.85, end: 0 }, lifespan: 1700, frequency: 380, tint: 0xe8f6ff });
        c.add(bub);
      }
      const zone = this.add.zone(x, y, w, h).setInteractive().setDepth(62);
      const slot = { k, kind: item.kind, x, y, w, h, c, zone, view, img: im, lbl, tank: isTank, comp };
      zone.role = { type: 'src', item: k, slot };
      this.bins.push(slot);
      if (item.kind === 'ing') this.boxSlots.push(slot);
      if (item.kind === 'season') this.seasonSlots.push(slot);
      if (view === 'wok' || !this.tools[k]) this.tools[k] = slot;
      return slot;
    }
    layoutStations(kinds, top, bot) {
      const n = kinds.length;
      const rows = n <= 2 ? [n] : [2, n - 2];
      const left = 132, right = W - 132, aw = right - left;
      const rowH = (bot - top) / rows.length;
      const pos = []; let sz;
      rows.forEach((cnt, r) => {
        const cw = aw / cnt;
        const s = Math.min(n === 1 ? 1.35 : 1.0, cw / 285, rowH / 245);
        sz = sz === undefined ? s : Math.min(sz, s);
        for (let k = 0; k < cnt; k++) pos.push({ x: left + cw * (k + 0.5), y: top + rowH * (r + 0.5) + 12 });
      });
      return { pos, sz };
    }
    // v4b 料理台規則（每個分頁都一樣）：左＝主食材（菜、肉、魷魚…）緊湊一欄、右＝調味料＋沙拉油緊湊一欄、
    // 下＝長型海鮮櫃；設備放中間。一欄放不下就在欄內翻頁（材料格不縮到 48pt 以下；海鮮櫃與設備盡量大）。
    stationLayout(items, view) {
      const L = this.L, M = D.LAYOUT_MIN;
      const rack = items.filter((i) => i.kind !== 'ing');
      const tanks = items.filter((i) => i.kind === 'ing' && D.ING[i.k] && (D.ING[i.k].box === 'tank' || D.ING[i.k].box === 'cold'));
      const baskets = items.filter((i) => i.kind === 'ing' && D.ING[i.k] && D.ING[i.k].box !== 'tank' && D.ING[i.k].box !== 'cold');
      const top = L.workTop + 6, bot = L.workBot - 6;
      this.pagers = this.pagers || {};
      let midBot = bot;
      if (tanks.length) {
        const th = Math.max(M.tank + 24, Math.min(200, Math.floor((bot - top) * 0.3))), ty = bot - th / 2;
        midBot = bot - th - 6;
        if (view === 'cold') this.drawColdCase(6, bot - th, W - 12, th);
        else this.drawSeafoodCase(6, bot - th, W - 12, th);
        this.pagedRow(view + '_tank', tanks, 18, W - 18, ty - 2, th - 18, M.tankW, (it, q) => this.makeBin(it, { ...q, comp: true }, view));
      }
      // 左右各一欄（較窄、可翻頁），中間把炒鍋／炸鍋做大
      const colH = midBot - top, rows1 = Math.floor((colH + M.gap) / (M.binMin + M.gap));
      const colsFor = (n) => (!n ? 0 : n <= rows1 ? 1 : 2);
      const bc = colsFor(baskets.length), rc = colsFor(rack.length);
      const lw = bc === 2 ? M.bin2W * 2 + M.gap : bc ? M.binW : 0;
      const lCol = this.pagedGrid(view + '_basket', baskets, 6, 6 + lw, top, midBot, bc === 2 ? M.bin2W : M.binW, M.binMin, (it, q) => this.makeBin(it, q, view));
      const rw = rc === 2 ? M.bin2W * 2 + M.gap : rc ? M.rack : 0;
      this.layoutInfo = this.layoutInfo || {}; this.layoutInfo[view] = { left: baskets.length, leftCols: bc, right: rack.length, rightCols: rc, tank: tanks.length, colH: Math.round(colH) };
      const rb = this.add.graphics().setDepth(39); rb.fillStyle(0x5b2a0e, 0.9); rb.fillRoundedRect(W - 10 - rw, top - 2, rw + 8, midBot - top + 4, 10);
      this.pagedGrid(view + '_rack', rack, W - 6 - rw, W - 6, top, midBot, rc === 2 ? M.bin2W : M.rack, M.binMin, (it, q) => this.makeBin(it, { ...q, compact: true }, view));
      return { left: 6 + (baskets.length ? lw : 0) + 6, right: W - 12 - rw, top, bot: midBot };
    }
    gridFit(h, ch, cols) { return Math.max(1, Math.floor((h + 4) / (ch + 4))) * cols; }
    // 欄內格子；放不下就在欄底加「◀ 1/2 ▶」翻頁
    pagedGrid(id, list, x0, x1, y0, y1, cw, ch, mk) {
      if (!list.length) return [];
      const G = D.LAYOUT_MIN.gap, PG = D.LAYOUT_MIN.pager + 4;
      const cols = Math.max(1, Math.floor((x1 - x0 + G) / (cw + G)));
      let rows = Math.max(1, Math.floor((y1 - y0 + G) / (ch + G))), pg = false;
      if (list.length > rows * cols) { pg = true; rows = Math.max(1, Math.floor((y1 - y0 - PG + G) / (ch + G))); }
      else rows = Math.ceil(list.length / cols);          // 放得下：只用需要的列數，格子盡量大
      const per = rows * cols, w = Math.floor((x1 - x0 - G * (cols - 1)) / cols);
      const h = Math.min(Math.floor((y1 - y0 - (pg ? PG : 0) - G * (rows - 1)) / rows), 118);
      const slots = list.map((it, i) => { const j = i % per, c = j % cols, r = Math.floor(j / cols); return mk(it, { x: x0 + c * (w + G) + w / 2, y: y0 + r * (h + G) + h / 2, w, h, col: true }); });
      if (pg) this.makePager(id, slots, per, { x0, x1, y: y1 - D.LAYOUT_MIN.pager / 2, h: D.LAYOUT_MIN.pager, col: true });
      return slots;
    }
    buildWokView() {
      const cfg = this.cfg;
      const items = D.trayFor(cfg.menu, 'wok');
      if (!items.some((i) => i.kind === 'oil')) items.unshift({ kind: 'oil', k: 'oil' });
      const A = this.stationLayout(items, 'wok');
      const nw = cfg.nWoks === undefined ? 1 : cfg.nWoks;
      const kinds = Array.from({ length: nw }, () => 'wok');
      const S = this.layoutStationsIn(kinds, A.left, A.right, A.top, A.bot);
      kinds.forEach((_, i) => this.woks.push(this.makeWok(i, S.pos[i].x, S.pos[i].y, S.sz)));
    }
    // v5：幾口鍋就試幾種排法（並排、上下疊、2×2），挑「每口鍋最大」的那一種
    // 炒鍋下方另外留一條火力列（不跟翻鍋區重疊），所以炒鍋的高度多算 strip
    layoutStationsIn(kinds, left, right, top, bot, foot) {
      const n = kinds.length, wok = kinds[0] === 'wok';
      const fw = foot === 'pot' ? 222 : kinds[0] === 'fryer' ? 292 : 244, fh = foot === 'pot' ? 200 : kinds[0] === 'fryer' ? 186 : 176, strip = wok ? D.HEAT_STRIP.h + D.HEAT_STRIP.gap : 0;
      const cap = n === 1 ? 1.7 : n === 2 ? 1.5 : n === 3 ? 1.25 : 1.15;
      const opts = { 1: [[1]], 2: [[2], [1, 1]], 3: [[2, 1], [3], [1, 1, 1]], 4: [[2, 2], [4], [1, 1, 1, 1]] }[n] || [[n]];
      const aw = right - left;
      let best = null;
      opts.forEach((rows) => {
        const rowH = (bot - top) / rows.length;
        let s = cap;
        rows.forEach((cnt) => { s = Math.min(s, (aw / cnt - 4) / fw, (rowH - 4 - strip) / fh); });
        if (!best || s > best.sz + 0.01) best = { rows, sz: s, rowH };
      });
      const pos = [];
      best.rows.forEach((cnt, r) => {
        const cw = aw / cnt;
        for (let k = 0; k < cnt; k++) pos.push({ x: left + cw * (k + 0.5), y: top + best.rowH * (r + 0.5) + 10 - strip / 2 });
      });
      return { pos, sz: Math.max(0.3, best.sz), rows: best.rows };
    }
    // 一排等寬格；放不下（低於最小寬度）就加左右翻頁箭頭
    pagedRow(id, list, x0, x1, y, h, minW, mk, center) {
      if (!list.length) return [];
      let avail = x1 - x0, n = list.length, per = n, aw = 0;
      if (avail / n < minW) { aw = 56; per = Math.max(1, Math.floor((avail - 2 * aw) / minW)); }
      const w = Math.min(id === 'rack' ? 112 : 200, Math.floor((avail - 2 * aw) / per) - 4);
      const used = per * (w + 4) - 4, sx = (x0 + x1) / 2 - used / 2;
      const slots = list.map((it, i) => mk(it, { x: sx + (i % per) * (w + 4) + w / 2, y, w, h }));
      if (id === 'tank') for (let j = 1; j < Math.min(per, n); j++) { const gx = sx + j * (w + 4) - 2; const g = this.add.graphics().setDepth(41); g.fillStyle(0xdff4ff, 0.55); g.fillRect(gx - 2, y - h / 2 + 6, 4, h - 42); g.fillStyle(0xffffff, 0.8); g.fillRect(gx - 1, y - h / 2 + 6, 1.5, h - 42); }
      if (aw) this.makePager(id, slots, per, { x0, x1, y, h, aw, tank: true });
      return slots;
    }
    drawSeafoodCase(x, y, w, h) {
      // 水族箱：外框用原本風格的高解析框圖「等比」九宮格（只橫向拉長均勻的上下框條，角不變形）；
      // 水用平鋪；氧氣機、石頭、水草等比縮放、淡淡的；氣泡粒子從氧氣機冒出
      const objs = [];
      const FT = { l: 36, r: 36, t: 64, b: 56 };
      const hasF = this.textures.exists('tank_frame');
      const fs = hasF ? h / this.textures.get('tank_frame').getSourceImage().height : 1;
      const gx = x + (hasF ? FT.l * fs : 8), gw = w - (hasF ? (FT.l + FT.r) * fs : 16);
      const gy = y + (hasF ? FT.t * fs * 0.78 : 6), gh = h - (hasF ? (FT.t * 0.78 + FT.b * 0.92) * fs : 26);
      const clip = this.add.graphics().setDepth(38);
      clip.fillStyle(0xffffff, 1); clip.fillRect(gx, gy, gw, gh);
      const mask = clip.createGeometryMask(); clip.setVisible(false);
      const body = this.add.graphics().setDepth(38);
      const water = this.cfg.room?.tank || 0;
      body.fillStyle([0x2a86cf,0x137e6d,0xbc5b50][water], 1); body.fillRect(gx, gy, gw, gh);
      body.fillStyle([0x56aee6,0x57bca1,0xfa9583][water], 1); body.fillRect(gx, gy, gw, gh * 0.3);
      objs.push(clip, body);
      if (this.textures.exists('tank_water')) { const ts = this.add.tileSprite(gx + gw / 2, gy + gh * 0.62, gw, gh * 0.76, 'tank_water').setDepth(38).setAlpha(0.85); ts.setMask(mask); objs.push(ts); }
      if (this.textures.exists('tank_wave')) {
        const wv = this.textures.get('tank_wave').getSourceImage(), waveH = Math.min(40, Math.max(18, gh * 0.2));
        const wave = this.add.tileSprite(gx + gw / 2, gy + waveH * 0.55, gw, waveH, 'tank_wave').setDepth(38);
        wave.setTileScale(waveH / Math.max(1, wv.height)); wave.setMask(mask); objs.push(wave);
      }
      // 淡淡的造景（在海鮮後面）
      if (this.textures.exists('tank_pump')) {
        const pump = this.add.image(gx + 34, gy + gh + 2, 'tank_pump').setOrigin(0.5, 1).setDepth(38).setAlpha(0.6);
        pump.setScale((gh * 1.02) / pump.height); pump.setMask(mask); objs.push(pump);
        const bub = this.add.particles(gx + 52, gy + gh - 18, 'dot', { x: { min: -4, max: 6 }, speedY: { min: -48, max: -26 }, speedX: { min: -6, max: 6 }, scale: { start: 0.42, end: 0.2 }, alpha: { start: 0.75, end: 0 }, lifespan: Math.max(900, gh * 22), frequency: 260, tint: 0xeaf8ff }).setDepth(38);
        bub.setMask(mask); objs.push(bub);
      }
      if (this.textures.exists('tank_rocks')) {
        const rocks = this.add.image(gx + gw - 10, gy + gh + 3, 'tank_rocks').setOrigin(1, 1).setDepth(38).setAlpha(0.7);
        rocks.setScale(Math.min((gh * 0.42) / rocks.height, 150 / rocks.width)); rocks.setMask(mask); objs.push(rocks);
        const rocks2 = this.add.image(gx + gw * 0.47, gy + gh + 3, 'tank_rocks').setOrigin(0.5, 1).setDepth(38).setAlpha(0.45).setFlipX(true);
        rocks2.setScale(rocks.scale * 0.7); rocks2.setMask(mask); objs.push(rocks2);
      }
      if (hasF) {
        const fr = this.add.nineslice(x + w / 2, y + h / 2, 'tank_frame', null, w / fs, h / fs, FT.l, FT.r, FT.t, FT.b).setScale(fs).setDepth(40);
        objs.push(fr);
      }
      return objs;
    }
    drawColdCase(x, y, w, h) {
      // 冷藏展示櫃：不鏽鋼外框＋冰藍色內部＋玻璃反光（小菜預先備好放裡面）
      const objs = [];
      const g = this.add.graphics().setDepth(38);
      g.fillStyle(0x6b7783, 1); g.fillRoundedRect(x, y, w, h, 10);
      g.fillStyle(0x9aa5b1, 1); g.fillRoundedRect(x + 4, y + 4, w - 8, 10, 4);
      g.fillStyle(0xc5edff, 1); g.fillRoundedRect(x + 8, y + 14, w - 16, h - 28, 8);
      g.fillStyle(0xe8f7ff, 0.55); g.fillRoundedRect(x + 12, y + 18, (w - 24) * 0.22, h - 40, 6);
      g.fillStyle(0x4b5560, 1); g.fillRect(x + 8, y + h - 16, w - 16, 8);
      g.lineStyle(2, 0xd6e8f5, 0.7); g.strokeRoundedRect(x + 8, y + 14, w - 16, h - 28, 8);
      objs.push(g);
      const tag = T(this, x + w / 2, y + 8, '冷藏櫃', 13, '#e8f7ff', { stroke: '#1f2937', strokeThickness: 3 }).setOrigin(0.5).setDepth(41);
      objs.push(tag);
      return objs;
    }
    // v5 翻頁鈕：夜市木招牌風（紅漆木框＋米色圓角按鍵＋深咖啡箭頭、軟陰影、按下會壓下去）
    // 欄位：欄底一塊招牌，左右兩顆鍵、中間小圓點；水族箱：鑲在箱框左右的木頭小把手，不蓋住海鮮，圓點放在底座木條上
    drawPagerKey(g, x, y, w, h, dir, down) {
      // 小巧的紅漆木牌：細金邊、米色面、深咖啡箭頭、柔和陰影；按下時往下壓 2px、面變暗
      g.clear();
      const r = Math.min(10, h / 2 - 1), oy = down ? 2 : 0;
      if (!down) { g.fillStyle(0x000000, 0.28); g.fillRoundedRect(x - w / 2 + 1, y - h / 2 + 3, w, h, r); }
      g.fillStyle(0x8e1b1b, 1); g.fillRoundedRect(x - w / 2, y - h / 2 + oy, w, h, r);
      g.fillStyle(down ? 0xe9d3a6 : 0xfbeccb, 1); g.fillRoundedRect(x - w / 2 + 3, y - h / 2 + 3 + oy, w - 6, h - 6, r - 2);
      g.lineStyle(1, 0xd6a648, 1); g.strokeRoundedRect(x - w / 2 + 3, y - h / 2 + 3 + oy, w - 6, h - 6, r - 2);
      const a = Math.min(w, h) * 0.17, cx = x + dir * a * 0.2, cy = y + oy;
      g.fillStyle(0x4a2511, 1); g.fillTriangle(cx - dir * a, cy - a * 1.15, cx - dir * a, cy + a * 1.15, cx + dir * a, cy);
    }
    makePager(id, slots, per, pos) {
      const pages = Math.ceil(slots.length / per);
      const pg = { id, slots, per, pages, page: 0, col: !!pos.col, x0: pos.x0, x1: pos.x1 };
      slots.forEach((q) => { q.pager = pg; });
      const dots = this.add.graphics().setDepth(44);
      let dx = 0, dy = 0, dw = 0;
      const drawDots = () => {
        dots.clear();
        if (pages > 5 || dw < pages * 12) { pg.txt.setVisible(true); pg.txt.setText(`${pg.page + 1}/${pages}`); return; }
        pg.txt.setVisible(false);
        for (let k = 0; k < pages; k++) {
          const x = dx + (k - (pages - 1) / 2) * 12, on = k === pg.page;
          dots.fillStyle(on ? 0xe63946 : 0xfbeccb, on ? 1 : 0.7); dots.fillCircle(x, dy, on ? 4.5 : 3.2);
          if (on) { dots.lineStyle(1, 0xffd166, 1); dots.strokeCircle(x, dy, 4.5); }
        }
      };
      const set = (n) => {
        pg.page = (n + pages) % pages;
        slots.forEach((q, i) => {
          const on = Math.floor(i / per) === pg.page;
          [q.c, q.zone].forEach((o) => { o._pageOff = !on; if (this.view === q.view || !this.view) { if (o.setVisible) o.setVisible(on); if (o.input) o.input.enabled = on; } else { o._was = on; } });
        });
        drawDots();
      };
      pg.set = set;
      // 觸控區比看得到的按鍵大一圈
      const mkKey = (x, y, w, h, d, zx, zy, zw, zh) => {
        const g = this.add.graphics().setDepth(43);
        this.drawPagerKey(g, x, y, w, h, d, false);
        const z = this.add.zone(zx, zy, zw, zh).setInteractive().setDepth(63);
        z.on('pointerdown', () => { this.drawPagerKey(g, x, y, w, h, d, true); set(pg.page + d); Sfx.click(); this.time.delayedCall(130, () => g.active && this.drawPagerKey(g, x, y, w, h, d, false)); });
        pg.keys = (pg.keys || []).concat([{ g, z }]);
      };
      if (pos.col) {
        // 欄底木招牌
        const { x0, x1, y, h } = pos, w = x1 - x0;
        const sign = this.add.graphics().setDepth(42);
        // 看得到的木牌只有 34 高，觸控區是整個欄寬一半 × 56 高（往外延伸到螢幕邊）
        const vh = 34, sx0 = x0 + 6, sw = w - 12;
        sign.fillStyle(0x000000, 0.25); sign.fillRoundedRect(sx0 + 1, y - vh / 2 + 3, sw, vh, 10);
        sign.fillStyle(0x5a2f12, 1); sign.fillRoundedRect(sx0, y - vh / 2, sw, vh, 10);
        sign.lineStyle(1, 0xb07a3a, 0.9); sign.strokeRoundedRect(sx0 + 2, y - vh / 2 + 2, sw - 4, vh - 4, 8);
        const kw = 30, kh = 26;
        mkKey(sx0 + 4 + kw / 2, y, kw, kh, -1, (x0 + (x0 + x1) / 2) / 2 - 3, y, w / 2 + 6, h);
        mkKey(sx0 + sw - 4 - kw / 2, y, kw, kh, 1, ((x0 + x1) / 2 + x1) / 2 + 3, y, w / 2 + 6, h);
        dx = (x0 + x1) / 2; dy = y; dw = sw - 2 * kw - 12;
        pg.txt = T(this, dx, y, '', 13, '#fbeccb', { stroke: '#3a1606', strokeThickness: 3 }).setOrigin(0.5).setDepth(44);
      } else {
        // 水族箱：左右木把手鑲在箱框上；觸控區是整個側邊（裡面不放海鮮）
        const { x0, x1, y, h, aw } = pos, kh = Math.min(64, h - 60), kw = 28;
        mkKey(x0 + 6, y - 8, kw, kh, -1, x0 + aw / 2 - 8, y - 4, aw + 8, h);
        mkKey(x1 - 6, y - 8, kw, kh, 1, x1 - aw / 2 + 8, y - 4, aw + 8, h);
        dx = (x0 + x1) / 2; dy = y + h / 2 + 3; dw = 200;
        pg.txt = T(this, dx, dy, '', 14, '#fff3d6', { stroke: '#3a1606', strokeThickness: 3 }).setOrigin(0.5).setDepth(44);
      }
      this.pagers[id] = pg;
      set(0);
      return pg;
    }
    // 讓某個食材那一頁翻出來（教學提示、機器人測試用）
    showBin(k, view) {
      const vw = view || this.view || 'wok';
      Object.values(this.pagers || {}).forEach((pg) => {
        const i = pg.slots.findIndex((q) => q.k === k && q.view === vw);
        if (i >= 0 && Math.floor(i / pg.per) !== pg.page) pg.set(Math.floor(i / pg.per));
      });
      return this.bins.find((s) => s.k === k && s.view === vw) || this.tools[k];
    }
    buildFryView() {
      const items = D.trayFor(this.cfg.menu, 'fryer');
      if (!items.some((i) => i.kind === 'oil')) items.push({ kind: 'oil', k: 'oil' });
      if (!items.some((i) => i.kind === 'season')) items.splice(items.length - 1, 0, { kind: 'season', k: 'pepsalt' });
      const A = this.stationLayout(items, 'fryer');
      const n = Math.max(1, Math.min(D.POT_MAX, this.cfg.nFry || 1));
      const S = this.layoutStationsIn(Array.from({ length: n }, () => 'fryer'), A.left, A.right, A.top, A.bot);
      this.fryers = S.pos.map((q, i) => this.makeFryer(q.x, q.y, S.sz, i));
      this.fryer = this.fryers[0];
    }
    buildDrinkView() {
      const L = this.L, cfg = this.cfg;
      const G = this.binGrid(0);
      const op = G.pos[3];
      if (!cfg.beertower) {
        const x = op.x, y = op.y, w = op.w, h = op.h;
        const ob = this.add.graphics().setDepth(40);
        ob.fillStyle(0xfff3d6, 1); ob.fillRoundedRect(x - w / 2, y - h / 2, w, h, 12);
        ob.fillStyle(0xe9dcc0, 1); ob.fillRoundedRect(x - w / 2 + 4, y - h / 2 + 4, w - 8, h - 8, 9);
        ob.lineStyle(3, 0x3a1606, 1); ob.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 12);
        const opl = this.add.graphics().setDepth(40);
        opl.fillStyle(0x3a1606, 0.88); opl.fillRoundedRect(x - w / 2 + 4, y + h / 2 - 22, w - 8, 18, { tl: 6, tr: 6, bl: 9, br: 9 });
        this.openerHome = { x, y: y - 10 };
        this.opener = this.add.image(x, y - 10, 'opener').setDepth(45);
        this.opener.setScale(Math.min((w - 18) / this.opener.width, (h - 38) / this.opener.height)).setAngle(-15);
        T(this, x, y + h / 2 - 13, '開瓶器', 14, '#fff3d6', { strokeThickness: 0 }).setOrigin(0.5).setDepth(45);
        const oz = this.add.zone(x, y, w, h).setInteractive().setDepth(61);
        oz.role = { type: 'src', item: 'opener' };
      } else { this.opener = null; this.openerHome = { x: op.x, y: op.y - 10 }; }
      // 底部：沒買冰箱＝常溫箱子；買了冰箱＝冰鎮冰箱框。出餐位在上方。
      // 面板加高、啤酒／汽水按鈕加大，高度從中間空位拿；中間仍留給生啤大杯／開瓶。
      const fh = this.drinkPanelH(), fy = L.workBot - fh;
      const nb = cfg.beerSlots || 1;
      const cy = (L.workTop + fy) / 2 + 4;
      const sp = Math.min(nb <= 2 ? 196 : 150, (W - 268) / Math.max(1, nb));
      this.beerSlots = Array.from({ length: nb }, (_, i) => {
        const x = W / 2 + (i - (nb - 1) / 2) * sp, y = cy;
        const ring = this.add.ellipse(x, y + 60, 110, 30, 0x000000, 0.25).setDepth(40);
        const zoneW = Math.min(140, sp), zoneH = 220;
        const zone = this.add.zone(x, y, zoneW, zoneH).setInteractive().setDepth(60);
        zone.role = { type: 'beerslot', i };
        return { i, x, y, ring, zone, zoneW, zoneH, state: null, img: null };
      });
      this.drinkStock = cfg.drinkStock || 8; this.restockT = 0;
      const lv = cfg.fridgeLv != null ? cfg.fridgeLv : Math.max(0, Math.min(4, (D.FRIDGE.findIndex((f) => f.name === cfg.fridgeName) >= 0 ? D.FRIDGE.findIndex((f) => f.name === cfg.fridgeName) : 0)));
      this.fridgeArt = { lv };
      if (lv >= 1) this.buildDrinkFridge(fy, fh, lv);
      else this.buildDrinkCrates(fy, fh);
      const tip = (cfg.beertower ? '啤酒會自動開瓶。' : '瓶裝：拿出 → 開瓶 → 上桌。') + (cfg.draftTap ? '\n生啤：按住拉霸，看中間杯子倒到綠線。' : '') + (cfg.autoBeer ? '\n拉霸會自動端酒。' : '');
      const gapW = W - 124 * 2 - 32;
      T(this, W / 2, L.workTop + 26, tip, 15, '#3a1606', { stroke: '#e5e7eb', strokeThickness: 3, align: 'center', wordWrap: { width: gapW } }).setOrigin(0.5).setDepth(41);
      if (cfg.draftTap) this.buildDraft(G.pos[0]);
    }
    // 390 寬螢幕上 64 CSS px ≈ 118 遊戲座標；啤酒／汽水按鈕至少這麼寬才好按。
    drinkPanelH() {
      const workH = this.L.workBot - this.L.workTop;
      return Math.round(Math.min(236, Math.max(212, workH * 0.33)));
    }
    drinkPanelCardY(fy, fh, cardH) {
      const headerBot = fy + 4 + 22, panelBot = fy + fh;
      const pad = ((panelBot - headerBot) - cardH) / 2;
      return headerBot + pad + cardH / 2;
    }
    drinkBtnLayout(entries, fx, fw, cardH) {
      const minTouch = 118, gap = 10, side = 18;
      const x0 = fx + 18, x1 = fx + fw - 18, n = Math.max(1, entries.length);
      const avail = x1 - x0;
      const maxEach = Math.max(72, Math.floor((avail - gap * Math.max(0, n - 1)) / n));
      const prefer = n <= 2 ? 180 : n <= 3 ? 156 : n <= 4 ? 132 : minTouch;
      const specs = entries.map((e) => {
        const tex = e.tex || e.k;
        let artW = 40;
        if (this.textures.exists(tex)) {
          const src = this.textures.get(tex).getSourceImage();
          artW = src.width * Math.min(1, (cardH - 26) / Math.max(1, src.height));
        }
        const labelMin = 16 + Math.max(2, e.name.length) * 13;
        const w = Math.round(Math.min(maxEach, Math.max(minTouch, prefer, artW + side * 2, labelMin)));
        return { ...e, w };
      });
      if (n === 2 && specs[0].w !== specs[1].w) {
        const even = Math.min(maxEach, Math.max(specs[0].w, specs[1].w));
        specs[0].w = specs[1].w = even;
      }
      const used = specs.reduce((s, x) => s + x.w, 0) + gap * Math.max(0, n - 1);
      return { specs, gap, startX: Math.max(x0, (x0 + x1) / 2 - used / 2) };
    }
    buildDrinkCrates(fy, fh) {
      ensureCrateSoda(this);
      const fx = 8, fw = W - 16;
      const g = this.add.graphics().setDepth(39);
      g.fillStyle(0x4a2a12, 1); g.fillRoundedRect(fx + 3, fy + 5, fw, fh, 14);
      g.fillStyle(0x6b3a17, 1); g.fillRoundedRect(fx, fy, fw, fh, 14);
      g.fillStyle(0x8f5530, 1); g.fillRoundedRect(fx + 4, fy + 4, fw - 8, fh - 8, 12);
      g.fillStyle(0x3a1606, 0.92); g.fillRoundedRect(fx + 8, fy + 4, fw - 16, 22, 8);
      g.lineStyle(3, 0x3a1606, 1); g.strokeRoundedRect(fx, fy, fw, fh, 14);
      T(this, fx + 18, fy + 13, '常溫飲料', 15, '#fff3d6', { strokeThickness: 0 }).setOrigin(0, 0.5).setDepth(41);
      this.stockLbl = T(this, fx + fw - 18, fy + 13, `庫存 ${this.drinkStock}`, 14, '#ffd166', { strokeThickness: 0 }).setOrigin(1, 0.5).setDepth(41);
      const cardH = fh - 38, cardY = this.drinkPanelCardY(fy, fh, cardH);
      this.drinkTray = { fx, fy, fw, fh, headerBot: fy + 4 + 22, panelBot: fy + fh, cardH, cardY };
      const crates = [{ k: 'crate', tex: 'crate', item: 'beer', name: '啤酒箱' }, { k: 'crate_soda', tex: 'crate_soda', item: 'd_soda', name: '汽水箱' }];
      const lay = this.drinkBtnLayout(crates, fx, fw, cardH);
      let x = lay.startX;
      lay.specs.forEach((spec) => {
        const q = { x: x + spec.w / 2, y: cardY, w: spec.w, h: cardH };
        const sl = this.makeBin({ kind: 'tool', k: spec.k }, q, 'drinks');
        sl.lbl.setText(spec.name);
        sl.lbl.setFontSize(Math.max(13, Math.min(16, Math.floor((spec.w - 12) / Math.max(2, spec.name.length)))));
        sl.zone.role.item = spec.item;
        sl.k = spec.item;
        if (spec.item === 'beer') this.tools.beer = sl;
        else this.tools[spec.item] = sl;
        x += spec.w + lay.gap;
      });
    }
    buildDrinkFridge(fy, fh, lv) {
      const fx = 8, fw = W - 16;
      const headerBot = fy + 4 + 22, panelBot = fy + fh;
      const bluePad = 8;
      const cardH = Math.max(148, panelBot - headerBot - bluePad * 2 - 8);
      const glassH = cardH + bluePad * 2;
      const mid = (headerBot + panelBot) / 2;
      const glassY = mid - glassH / 2, glassX = fx + 12, glassW = fw - 24, cardY = mid;
      this.drawFridgeFrame(fx, fy, fw, fh, lv, { x: glassX, y: glassY, w: glassW, h: glassH });
      const headerY = fy + 13;
      T(this, fx + 18, headerY, this.cfg.fridgeName || '單門冰箱', 15, '#fff3d6', { strokeThickness: 0 }).setOrigin(0, 0.5).setDepth(41);
      this.stockLbl = T(this, fx + fw - 18, headerY, `庫存 ${this.drinkStock}`, 14, '#ffd166', { strokeThickness: 0 }).setOrigin(1, 0.5).setDepth(41);
      const drinks = (this.cfg.drinks || []).map((k) => ({ k, tex: k, name: (D.DISH[k] && D.DISH[k].name) || k }));
      const items = [{ k: 'beer', tex: 'beer', name: '啤酒' }].concat(drinks);
      this.drinkTray = { fx, fy, fw, fh, headerBot, panelBot, cardH, cardY, glassY, glassH, glassX, glassW, bluePad };
      const lay = this.drinkBtnLayout(items, fx, fw, cardH);
      let x = lay.startX;
      lay.specs.forEach((spec) => {
        const q = { x: x + spec.w / 2, y: cardY, w: spec.w, h: cardH };
        const sl = this.makeBin({ kind: 'tool', k: spec.k }, q, 'drinks');
        sl.lbl.setText(spec.name);
        sl.lbl.setFontSize(Math.max(13, Math.min(16, Math.floor((spec.w - 12) / Math.max(2, spec.name.length)))));
        sl.zone.role.item = spec.k;
        sl.k = spec.k;
        if (spec.k === 'beer') this.tools.beer = sl;
        x += spec.w + lay.gap;
      });
    }
    drawFridgeFrame(x, y, w, h, lv, glass) {
      // 寬冰箱框：鋼體＋玻璃門感，階級用顏色／飾條對應保冷箱／單門／雙門／啤酒塔／精釀機
      const g = this.add.graphics().setDepth(39);
      const cool = lv === 0;
      const body = cool ? 0x3a7cc4 : 0x8b98a6, bodyHi = cool ? 0x6aa3dc : 0xc5ced6, bodyLo = cool ? 0x245a96 : 0x5c6874;
      const glowA = [0, 0.1, 0.18, 0.3, 0.42][lv];
      if (glowA) {
        const gl = this.add.image(x + w / 2, y + h / 2, 'soft').setDepth(38).setTint(lv >= 3 ? 0xffd27a : 0xbfe6ff).setAlpha(glowA).setBlendMode('ADD');
        gl.setDisplaySize(w * 1.12, h * 1.18);
        if (lv >= 3) this.tweens.add({ targets: gl, alpha: { from: glowA * 0.7, to: glowA }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
      g.fillStyle(0x000000, 0.28); g.fillRoundedRect(x + 3, y + 5, w, h, 14);
      g.fillStyle(bodyLo, 1); g.fillRoundedRect(x, y, w, h, 14);
      g.fillStyle(body, 1); g.fillRoundedRect(x + 3, y + 3, w - 6, h - 6, 12);
      g.fillStyle(bodyHi, 0.85); g.fillRect(x + 8, y + 6, 5, h - 14);
      g.fillStyle(0x000000, 0.2); g.fillRect(x + w - 13, y + 6, 5, h - 14);
      if (lv >= 3) g.fillStyle(0xd6a648, 1);
      else if (lv >= 2) g.fillStyle(0xc1121f, 1);
      else g.fillStyle(0x3a1606, 0.92);
      g.fillRoundedRect(x + 8, y + 4, w - 16, 22, 8);
      if (lv >= 2 && lv < 3) { g.fillStyle(0xe11d48, 0.4); g.fillRect(x + 12, y + 6, w - 24, 7); }
      const ix = glass ? glass.x : x + 12, iy = glass ? glass.y : y + 28;
      const iw = glass ? glass.w : w - 24, ih = glass ? glass.h : h - 38;
      g.fillStyle(0x1e2d38, 1); g.fillRoundedRect(ix, iy, iw, ih, 8);
      g.fillStyle(lv >= 3 ? 0xffe08a : 0x7ec8e8, lv >= 1 ? 0.5 : 0.32);
      g.fillRoundedRect(ix + 5, iy + 5, iw - 10, ih - 10, 6);
      g.fillStyle(0xffffff, 0.2); g.fillRoundedRect(ix + 10, iy + 8, iw * 0.22, ih - 18, 4);
      g.lineStyle(3, 0x3a1606, 1); g.strokeRoundedRect(x, y, w, h, 14);
      g.lineStyle(2, 0xe8f1f6, 0.4); g.strokeRoundedRect(ix, iy, iw, ih, 8);
      return g;
    }
    // 分頁列（資料驅動：NM.TABS）
    buildTabs() {
      const L = this.L;
      const g = this.add.graphics().setDepth(190);
      g.fillStyle(0x2a130b, 1); g.fillRect(0, L.tabTop, W, L.tabH);
      g.fillStyle(0xc1121f, 1); g.fillRect(0, L.tabTop, W, 5);
      const tabs = D.TABS.filter((t) => this.views[t.id] || t.roadmap || (t.needs && this.mode === 'day'));
      const tw = W / tabs.length;
      tabs.forEach((t, i) => {
        const x = tw * (i + 0.5), y = L.tabTop + L.tabH / 2 + 2;
        const open = !!this.views[t.id];
        const c = this.add.container(x, y).setDepth(191);
        const bg = this.add.graphics();
        const hasIc = !window.NMPlay || !NMPlay.hasTex || NMPlay.hasTex(t.icon);
        const ic = this.add.image(0, -11, hasIc ? t.icon : 'soft'); ic.setScale(Math.min(72 / ic.width, 60 / ic.height));
        if (!hasIc && window.NMPlay && NMPlay.ensure) {
          NMPlay.ensure(t.icon).then(() => {
            if (!ic.scene || !NMPlay.hasTex(t.icon)) return;
            ic.setTexture(t.icon); ic.setScale(Math.min(72 / ic.width, 60 / ic.height));
          });
        }
        const lb = T(this, 0, 30, open ? t.name : t.roadmap ? '即將推出' : '未解鎖', open ? 19 : 15, '#fff3d6').setOrigin(0.5);
        if (i) { const dv = this.add.graphics().setDepth(190); dv.fillStyle(0xd6a648, 0.25); dv.fillRect(tw * i - 1, L.tabTop + 18, 2, L.tabH - 30); }
        const badge = this.add.container(tw / 2 - 26, -26);
        const bc = this.add.circle(0, 0, 14, 0xef4444).setStrokeStyle(3, 0xffffff);
        const bt = T(this, 0, 0, '', 15, '#fff', { strokeThickness: 0 }).setOrigin(0.5);
        badge.add([bc, bt]); badge.setVisible(false);
        c.add([bg, ic, lb, badge]);
        if (!open) { ic.setAlpha(0.35); lb.setAlpha(0.6); }
        const tab = { id: t.id, x, y, c, open, badge, bt, bc, n: 0,
          draw: () => { bg.clear(); const on = this.view === t.id; const bw = Math.min(tw - 10, 124), bh = L.tabH - 14, by = -L.tabH / 2 + 8;
            if (on) { bg.fillStyle(0x000000, 0.3); bg.fillRoundedRect(-bw / 2 + 1, by + 3, bw, bh, 10); bg.fillStyle(0xfff0cf, 1); bg.fillRoundedRect(-bw / 2, by, bw, bh, 10); bg.fillStyle(0xc1121f, 1); bg.fillRoundedRect(-bw / 2 + 10, by, bw - 20, 4, 2); bg.lineStyle(1.5, 0xd6a648, 1); bg.strokeRoundedRect(-bw / 2 + 2, by + 2, bw - 4, bh - 4, 8); }
            lb.setColor(on ? '#7a1010' : '#f3dcb0'); lb.setStroke(on ? '#fff0cf' : '#2a130b', on ? 0 : 3); ic.setAlpha(open ? (on ? 1 : 0.8) : 0.35); } };
        tab.draw();
        const zone = this.add.zone(x, y, tw - 4, L.tabH).setInteractive().setDepth(192);
        zone.role = { type: 'btn', fn: () => { if (open) this.switchView(t.id); else this.say(t.roadmap ? '這個料理台還在準備中！' : '到商店購買後解鎖', x, L.tabTop - 30); } };
        this.tabList.push(tab);
      });
    }
    // 分頁上的紅點：那個料理台有幾道菜要做
    refreshTabBadges() {
      const need = { wok: 0, fryer: 0, steamer: 0, stew: 0, cold: 0, drinks: 0 };
      this.parties.forEach((p) => p.state === 'wait' && p.order.forEach((o, k) => { if (p.got[k]) return; const d = D.DISH[o]; need[d.beer ? 'drinks' : d.station]++; }));
      const units = {wok:this.woks, fryer:this.fryers, steamer:this.pots.steamer, stew:this.pots.stew};
      this.tabList.forEach(t => {
        const n = need[t.id] || 0;
        const status = (units[t.id] || []).reduce((level,u) => {
          const f = u.food;
          return !f ? level : Math.max(level, u.burnt ? 4 : f.p > f.pEnd ? 3 : f.p >= 1 ? 2 : f.p >= 0.8 ? 1 : 0);
        }, 0);
        if (t.status === status && t.n === n && t.wasView === this.view) return;
        t.n = n; t.status = status; t.wasView = this.view;
        const a = status >= 2 && this.view !== t.id;
        t.badge.setVisible(t.open && !!(n || status));
        t.bt.setText(status ? ['', '近','好','速','焦'][status] : String(n));
        t.bc.setFillStyle([0xad361f,0x98600c,0x16704b,0xcd3819,0x341b11][status]);
        if (a && !t._pulse) t._pulse = this.tweens.add({ targets: t.c, scale: { from: 1, to: 1.08 }, duration: 260, yoyo: true, repeat: -1 });
        if (!a && t._pulse) { t._pulse.stop(); t._pulse = null; t.c.setScale(1); }
      });
    }
    refreshSlots() {}

    makeWok(i, x, y, sz) {
      const stove = this.add.image(x, y + 44 * sz, 'stove').setDepth(40); stove.setScale((190 * sz) / stove.width);
      const flame = this.add.particles(x, y + 30 * sz, 'flame', {
        speedY: { min: -280, max: -130 }, speedX: { min: -40, max: 40 },
        scale: { start: 0.7 * sz, end: 0.05 }, alpha: { start: 0.95, end: 0 },
        lifespan: { min: 220, max: 420 }, tint: [0xfff1a8, 0xffb02e, 0xff6a00, 0xff3d00],
        blendMode: 'ADD', frequency: 90, quantity: 1,
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 170 * sz, 28 * sz) },
      }).setDepth(41);
      const glow = this.add.image(x, y - 22 * sz, 'soft').setTint(0xffc83d).setBlendMode('ADD').setScale(3.4 * sz, 1.9 * sz).setAlpha(0).setDepth(42);
      const cont = this.add.container(x, y).setDepth(43);
      const wokImg = this.add.image(0, 0, 'wok'); wokImg.setScale((236 * sz) / Math.max(1, wokImg.width - 32));
      const foodLayer = this.add.container(0, -20 * sz);
      cont.add([wokImg, foodLayer]);
      const steam = this.add.particles(x, y - 34 * sz, 'soft', {
        speedY: { min: -90, max: -40 }, speedX: { min: -25, max: 25 }, scale: { start: 0.4, end: 1.6 },
        alpha: { start: 0.32, end: 0 }, lifespan: 1300, tint: 0xffffff, frequency: -1,
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 120 * sz, 20 * sz) },
      }).setDepth(70);
      const smoke = this.add.particles(x, y - 34 * sz, 'soft', {
        speedY: { min: -120, max: -60 }, speedX: { min: -30, max: 30 }, scale: { start: 0.6, end: 2.2 },
        alpha: { start: 0.55, end: 0 }, lifespan: 1500, tint: [0x2b2b2b, 0x444444, 0x1a1a1a], frequency: -1,
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 120 * sz, 20 * sz) },
      }).setDepth(71);
      const bar = this.add.graphics().setDepth(46);
      const warn = T(this, x, y - 100 * sz, '快翻鍋！', 24, '#ff5a4f').setOrigin(0.5).setDepth(72).setVisible(false);
      const pips = this.add.graphics().setDepth(47);
      // v5：火力改成鍋子下方獨立的「小／中／大」三格列，和翻鍋區中間留空隙（翻鍋不會誤按到火力）
      const HS = D.HEAT_STRIP, kx = x, ky = y + 92 * sz + HS.gap + HS.h / 2;
      const segW = Math.round(Math.max(HS.segMin, Math.min(HS.segMax, (250 * sz) / 3 - 8))), stripW = segW * 3;
      const knob = this.add.container(kx, ky).setDepth(47);
      const kg = this.add.graphics();
      const kts = ['小', '中', '大'].map((n, f) => T(this, (f - 1) * segW, 0, n + '火', 19, '#fff3d6', { stroke: '#3a1606', strokeThickness: 3 }).setOrigin(0.5));
      const kt = kts[1];
      knob.add([kg, ...kts]);
      [0, 1, 2].forEach((f) => { const kz = this.add.zone(kx + (f - 1) * segW, ky, segW - 2, HS.h + HS.pad).setInteractive().setDepth(63); kz.role = { type: 'knob', i, f }; });
      // 翻鍋區只到爐子底，不碰到火力列
      const zone = this.add.zone(x, y - 6 * sz, Math.min(286 * sz, 236 * sz + 48), 190 * sz).setInteractive().setDepth(61);
      zone.role = { type: 'wok', i };
      const w = { kind: 'wok', i, x, y, sz, fire: 1, food: null, burnt: false, stove, flame, glow, cont, wokImg, foodLayer, steam, smoke, bar, warn, pips, knob, kg, kt, kts, segW, zone, snd: Sfx.sizzle(), flashT: 0 };
      this.sounds.push(w.snd);
      this.drawKnob(w);
      return w;
    }
    drawKnob(w) {
      const HS = D.HEAT_STRIP, sw = w.segW, hh = HS.h, g = w.kg;
      g.clear();
      // 木框底座＋三格（目前火力那格亮起來、用該火色）
      g.fillStyle(0x000000, 0.28); g.fillRoundedRect(-sw * 1.5 - 4, -hh / 2 + 4, sw * 3 + 8, hh, 14);
      g.fillStyle(0x6b3a17, 1); g.fillRoundedRect(-sw * 1.5 - 6, -hh / 2 - 4, sw * 3 + 12, hh + 8, 16);
      FIRE.forEach((F, k) => {
        const on = k === w.fire, x0 = (k - 1.5) * sw + 2;
        g.fillStyle(on ? F.c : 0x2a130b, 1); g.fillRoundedRect(x0, -hh / 2, sw - 4, hh, 12);
        if (on) { g.fillStyle(0xffffff, 0.22); g.fillRoundedRect(x0 + 4, -hh / 2 + 3, sw - 12, hh * 0.38, 9); }
        g.lineStyle(on ? 3 : 2, on ? 0xfff3d6 : 0x8a5427, 1); g.strokeRoundedRect(x0, -hh / 2, sw - 4, hh, 12);
        w.kts[k].setColor(on ? '#ffffff' : '#c9a46a');
      });
      w.flame.setFrequency(w.food ? [55, 26, 10][w.fire] : 110, w.food && w.fire === 2 ? 2 : 1);
      this.drawPips(w);
    }
    drawPips(w) { // 鑊氣進度：大火翻 3 下
      const g = w.pips; g.clear();
      if (!w.food || w.burnt || w.food.wokhei) return;
      const n = w.food.bigTosses || 0, x0 = w.x - 112 * w.sz, y0 = w.y + 52 * w.sz;
      for (let k = 0; k < 3; k++) {
        g.fillStyle(k < n ? 0xff6a00 : 0x000000, k < n ? 1 : 0.45); g.fillCircle(x0, y0 - 22 + k * 22, 8);
        g.lineStyle(2, 0xffd166, w.fire === 2 ? 1 : 0.4); g.strokeCircle(x0, y0 - 22 + k * 22, 8);
      }
    }

    makeFryer(x, y, sz, i = 0) {
      const potX = x - 34 * sz, potY = y + 6 * sz;
      const basket = this.add.container(x + 70 * sz, y - 52 * sz).setDepth(73); // 提起來時在鍋子前面；深度高於出菜檯，手把不被裁
      const bImg = this.add.image(0, 0, 'fbasket'); bImg.setScale((160 * sz) / Math.max(1, bImg.width - 32)).setAngle(-4);
      // 食物畫在網子前面（網在下、菜在上），放在籃肚正中央，才看得清楚熟度
      const foodL = this.add.container(-18 * sz, 10 * sz);
      basket.add([bImg, foodL]);
      const pot = this.add.image(potX, potY, 'fryer').setDepth(44); pot.setScale((190 * sz) / Math.max(1, pot.width - 48));
      const bubbles = this.add.particles(potX, potY - 50 * sz, 'soft', {
        speedY: { min: -60, max: -20 }, speedX: { min: -20, max: 20 }, scale: { start: 0.12, end: 0.32 }, alpha: { start: 0.9, end: 0 },
        lifespan: 500, tint: [0xfff7c2, 0xffe08a], frequency: -1, blendMode: 'ADD',
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 120 * sz, 22 * sz) },
      }).setDepth(45);
      const drips = this.add.particles(0, 0, 'dot', { speedY: { min: 40, max: 120 }, speedX: { min: -20, max: 20 }, gravityY: 600, scale: { start: 0.35, end: 0.15 }, lifespan: 500, tint: 0xffd166, emitting: false }).setDepth(46);
      // 下鍋時：籃子在鍋前、下半部被半透明熱油蓋住（看得到食物顏色）
      const oilFront = this.add.graphics().setDepth(46).setVisible(false);
      oilFront.fillStyle(0xd98e04, 0.42); oilFront.fillEllipse(potX, potY - 40 * sz, 150 * sz, 34 * sz);
      oilFront.fillStyle(0xffe08a, 0.35); oilFront.fillEllipse(potX - 20 * sz, potY - 46 * sz, 60 * sz, 8 * sz);
      const gauge = this.add.graphics().setDepth(46);
      const bar = this.add.graphics().setDepth(46);
      const label = T(this, potX, potY + 96 * sz, i ? `炸鍋 ${i + 1}` : '炸鍋', 16, '#fff3d6').setOrigin(0.5).setDepth(46);
      const tip = T(this, x, y - 128 * sz, '', 22, '#ffd166').setOrigin(0.5).setDepth(72);
      const zone = this.add.zone(x, y - 10 * sz, Math.min(300 * sz, 240 * sz + 40), 200 * sz).setInteractive().setDepth(61);
      zone.role = { type: 'fry', i };
      const fr = { kind: 'fryer', i, x, y, sz, potX, potY, basket, bImg, oilFront, foodL, pot, bubbles, drips, gauge, bar, label, tip, zone, state: 'empty', food: null, temp: 0.62, burnt: false, snd: Sfx.fryLoop(), upPos: { x: x + 70 * sz, y: y - 52 * sz }, downPos: { x: potX + 16 * sz, y: potY - 52 * sz } };
      this.sounds.push(fr.snd);
      return fr;
    }

    buildHud() {
      const L = this.L;
      const g = this.add.graphics().setDepth(200);
      g.fillStyle(0x2a130b, 0.94); g.fillRect(0, 0, W, L.hud);
      g.fillStyle(0xc1121f, 1); g.fillRect(0, L.hud - 6, W, 6);
      g.fillStyle(0xffd166, 1); for (let x = 8; x < W; x += 28) g.fillCircle(x, L.hud - 3, 2);
      const mk = (x, label, fn, w) => {
        // v5 精緻小漆牌：紅漆底＋細金線＋柔和陰影；看起來小、點擊範圍維持 ≥44pt（透明加大）
        w = w || 46; const h = 40;
        const c = this.add.container(x, 36).setDepth(203);
        const bg = this.add.graphics();
        bg.fillStyle(0x000000, 0.3); bg.fillRoundedRect(-w / 2 + 1, -h / 2 + 3, w, h, 10);
        bg.fillStyle(0x8e1414, 1); bg.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
        bg.fillStyle(0xb51c1c, 1); bg.fillRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h / 2 - 2, { tl: 8, tr: 8, bl: 0, br: 0 });
        bg.lineStyle(1.5, 0xd6a648, 1); bg.strokeRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 7);
        const t = T(this, 0, 0, label, label.length > 1 && label !== 'II' ? 16 : 18, '#ffe7a8', { stroke: '#4a0d0d', strokeThickness: 3 }).setOrigin(0.5);
        c.add([bg, t]); c.setSize(Math.max(84, w + 30), 76).setInteractive(); c.role = { type: 'btn', fn }; c.label = t;
        return c;
      };
      this.btnMute = mk(W - 92, '音', () => { Sfx.setOn(!Sfx.on); this.paintMute(); this.cb.onMute && this.cb.onMute(Sfx.on); });
      // v7.0.17：右上角「音」改成音符，樣式對齊旁邊的暫停鈕；靜音時加斜線並變暗
      this.btnMute.label.setVisible(false);
      this.btnMute.note = this.add.graphics();
      this.btnMute.add(this.btnMute.note);
      this.btnMute.name = 'sound';
      this.paintMute = () => {
        const g = this.btnMute.note; g.clear();
        const on = !!Sfx.on;
        const col = on ? 0xffe7a8 : 0x8a8a8a;
        g.fillStyle(col, 1); g.lineStyle(3, col, 1);
        g.fillEllipse(-5, 8, 13, 10);
        g.fillRect(0, -12, 3.2, 20);
        g.beginPath(); g.moveTo(3, -12); g.lineTo(12, -6); g.lineTo(12, -1); g.lineTo(3, -7); g.closePath(); g.fillPath();
        if (!on) { g.lineStyle(3.2, 0xffe7a8, 1); g.lineBetween(-13, 13, 13, -13); }
      };
      this.paintMute();
      if (this.mode !== 'day') {
        T(this, 18, L.hud / 2 - 2, this.mode === 'lesson' ? '教學' : '練習', 34, '#ffd166').setOrigin(0, 0.5).setDepth(201);
        this.hudDish = T(this, 110, L.hud / 2 - 2, '', 22, '#fff3d6').setOrigin(0, 0.5).setDepth(201);
        this.btnExit = mk(W - 42, '離開', () => this.cb.onExit && this.cb.onExit(), 64);
        if (this.mode === 'practice') this.btnMenu = mk(W - 170, '換菜', () => this.cb.onPracticeMenu && this.cb.onPracticeMenu(), 64);
        this.lessonCard = this.add.container(W / 2, L.hud + 120).setDepth(204).setVisible(false);
        this.lessonBg = this.add.graphics(); this.lessonTxt = T(this, 0, 0, '', 24, '#3a1606', { stroke: '#fff7e0', strokeThickness: 2, align: 'center', wordWrap: { width: W - 120 } }).setOrigin(0.5);
        this.lessonCard.add([this.lessonBg, this.lessonTxt]);
        this.comboTxt = T(this, W / 2, L.hud + 74, '', 34, '#ffd166').setOrigin(0.5).setDepth(205).setAlpha(0);
        this.coinTarget = { x: 200, y: 30 };
        return;
      }
      this.hudDay = T(this, 14, 30, `第${this.cfg.day}天`, 24, '#ffd166').setOrigin(0, 0.5).setDepth(201); // v7.0.20：第N天與右側 $0／金幣同一水平中線；路邊攤仍在下方
      this.hudLoc = T(this, 14, 48, this.cfg.loc.name, 16, '#fff3d6').setDepth(201);
      this.hudTime = T(this, 238, 30, '3:00', 40, '#ffffff').setOrigin(0.5).setDepth(201);
      this.add.image(352, 30, 'coin').setDisplaySize(34, 34).setDepth(201);
      this.coinTarget = { x: 352, y: 30 };
      this.hudMoney = T(this, 374, 30, '$0', 30, '#ffd166').setOrigin(0, 0.5).setDepth(201);
      this.goal = this.add.graphics().setDepth(201);
      this.hudGoal = T(this, 470, 61, '', 14, '#fff3d6').setOrigin(0.5).setDepth(202);
      this.btnPause = mk(W - 34, 'II', () => this.cb.onPause && this.cb.onPause());
      // v7.0.18：暫停符號放大，高度與垂直中心對齊左邊的音符
      this.btnPause.label.setVisible(false);
      {
        const pg = this.add.graphics();
        pg.fillStyle(0xffe7a8, 1);
        const bh = 25, bw = 5.5, gap = 5;
        pg.fillRoundedRect(-gap / 2 - bw, -bh / 2, bw, bh, 1.6);
        pg.fillRoundedRect(gap / 2, -bh / 2, bw, bh, 1.6);
        this.btnPause.add(pg);
      }
      // v6：營業中不再有「看廣告救援」按鈕
      this.comboTxt = T(this, W / 2, L.hud + 90, '', 34, '#ffd166').setOrigin(0.5).setDepth(205).setAlpha(0);
    }
    // 即時服務評價（沒有過關門檻）
    drawGoal() {
      if (this.mode !== 'day') return;
      const st = this.st, g = this.goal;
      const r = st.ordered ? D.rate(st, this.cfg.locIdx || 0) : null;
      const n = r ? r.grade.stars : 0;
      g.clear(); g.fillStyle(0x000000, 0.45); g.fillRoundedRect(322, 50, 270, 22, 11);
      for (let i = 0; i < 3; i++) { g.fillStyle(i < n ? 0xffd166 : 0x6b5a4a, 1); this.star(g, 512 + i * 26, 61, 10); }
      this.hudGoal.setText(r ? `評價 ${r.grade.g}　${r.score}分` : '評價 —').setPosition(400, 61);
    }
    star(g, x, y, r) {
      const pts = [];
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr }); }
      g.fillPoints(pts, true);
    }

    buildFx() {
      const P = (tex, o, d) => this.add.particles(0, 0, tex, Object.assign({ emitting: false }, o)).setDepth(d || 74);
      this.sparks = P('soft', { speed: { min: 120, max: 420 }, angle: { min: 200, max: 340 }, scale: { start: 0.55, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: { min: 250, max: 600 }, tint: [0xfff1a8, 0xffb02e, 0xff6a00], blendMode: 'ADD', gravityY: 300 }, 73);
      this.oil = P('dot', { speed: { min: 150, max: 380 }, angle: { min: 210, max: 330 }, scale: { start: 0.45, end: 0.15 }, alpha: { start: 1, end: 0.3 }, lifespan: 700, tint: [0xffe27a, 0xffc93c, 0xffffff], gravityY: 900 });
      this.foam = P('soft', { speed: { min: 40, max: 160 }, angle: { min: 240, max: 300 }, scale: { start: 0.35, end: 0.05 }, alpha: { start: 1, end: 0 }, lifespan: 800, tint: 0xfffdf0, gravityY: 220 });
      this.glitter = P('soft', { speed: { min: 10, max: 60 }, scale: { start: 0.3, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 700, tint: [0xffffff, 0xfff3b0, 0xffd166], blendMode: 'ADD' });
      this.hearts = P('soft', { speed: { min: 40, max: 120 }, angle: { min: 240, max: 300 }, scale: { start: 0.22, end: 0.04 }, alpha: { start: 0.28, end: 0 }, lifespan: 700, tint: [0xffd0dc, 0xfff4d2, 0xffffff], blendMode: 'ADD', gravityY: 80 });
      this.crumbs = P('dot', { speed: { min: 30, max: 90 }, angle: { min: 200, max: 340 }, scale: { start: 0.3, end: 0.1 }, lifespan: 450, tint: [0xffe0a0, 0xffffff, 0xd08040], gravityY: 300 }, 32);
      // 鑊氣：整團火焰吞沒炒鍋
      this.bigFlame = P('flame', { speed: { min: 160, max: 520 }, angle: { min: 205, max: 335 }, scale: { start: 1.6, end: 0.1 }, alpha: { start: 1, end: 0 }, rotate: { min: -30, max: 30 }, lifespan: { min: 380, max: 820 }, tint: [0xffffff, 0xfff1a8, 0xffb02e, 0xff6a00, 0xff3d00], blendMode: 'ADD', gravityY: -260 }, 75);
      this.goldDust = P('soft', { speed: { min: 80, max: 260 }, scale: { start: 0.45, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 900, tint: [0xffd166, 0xfff3b0, 0xffb52e], blendMode: 'ADD', gravityY: 120 }, 76);
    }

    // ---------- 情境提示（第一天、教學） ----------
    buildHints() {
      const L = this.L;
      this.hint = { cur: null, tween: null };
      this.hintBox = this.add.container(W / 2, L.workTop + 30).setDepth(150).setVisible(false);
      this.hintBg = this.add.graphics();
      this.hintTxt = T(this, 0, 0, '', 22, '#3a1606', { stroke: '#fff7e0', strokeThickness: 2 }).setOrigin(0.5);
      this.hintBox.add([this.hintBg, this.hintTxt]);
      this.hand = this.add.image(0, 0, 'hand').setOrigin(0.35, 0.05).setDepth(151).setVisible(false).setScale(0.95);
    }
    // 提示氣泡的 x：目前料理台裝盤區中心（涼拌＝裝盤台、炒鍋／炸鍋／蒸燉＝鍋心），不是螢幕正中。右邊調味架會把工作區往左推。
    stationCenterX() {
      const v = this.view;
      if (v === 'cold' && this.coldBoard) return this.coldBoard.x;
      const units = v === 'wok' ? this.woks : v === 'fryer' ? this.fryers : (this.pots && this.pots[v]) || [];
      if (units.length) return units.reduce((s, u) => s + u.x, 0) / units.length;
      return W / 2;
    }
    showHint(id, text, from, to) {
      this.hintBox.setPosition(this.stationCenterX(), this.L.workTop + 30);
      if (this.hint.cur === id) return;
      this.clearHint();
      this.hint.cur = id;
      this.hintBox.setPosition(this.stationCenterX(), this.L.workTop + 30);
      if (this.mode === 'lesson') this.setLessonText(text);
      else {
        this.hintTxt.setText(text);
        const w = this.hintTxt.width + 40;
        this.hintBg.clear(); this.hintBg.fillStyle(0xfff7e0, 0.96); this.hintBg.fillRoundedRect(-w / 2, -24, w, 48, 24);
        this.hintBg.lineStyle(4, 0xc1121f, 1); this.hintBg.strokeRoundedRect(-w / 2, -24, w, 48, 24);
        this.hintBox.setVisible(true).setScale(0.6); this.tweens.add({ targets: this.hintBox, scale: 1, duration: 220, ease: 'Back.out' });
      }
      if (!from) return;
      this.hand.setVisible(true).setAlpha(1).setPosition(from.x, from.y);
      if (to) this.hint.tween = this.tweens.add({ targets: this.hand, x: { from: from.x, to: to.x }, y: { from: from.y, to: to.y }, duration: 1000, ease: 'Sine.inOut', hold: 250, repeat: -1, repeatDelay: 350 });
      else this.hint.tween = this.tweens.add({ targets: this.hand, scale: { from: 0.95, to: 0.75 }, duration: 260, yoyo: true, repeat: -1 });
    }
    clearHint() {
      if (this.hint.tween) this.hint.tween.stop();
      this.hint.tween = null; this.hint.cur = null;
      this.hintBox.setVisible(false); this.hand.setVisible(false).setScale(0.95);
    }
    setLessonText(s) {
      this.lessonTxt.setText(s);
      const w = Math.min(W - 40, this.lessonTxt.width + 50), h = this.lessonTxt.height + 30;
      this.lessonBg.clear(); this.lessonBg.fillStyle(0xfff7e0, 0.97); this.lessonBg.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
      this.lessonBg.lineStyle(5, 0xc1121f, 1); this.lessonBg.strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
      this.lessonCard.setVisible(true).setScale(0.8); this.tweens.add({ targets: this.lessonCard, scale: 1, duration: 200, ease: 'Back.out' });
    }
    markHint(k) { if (this.cfg.hints && !this.cfg.hints[k]) { this.cfg.hints[k] = true; this.cb.onHint && this.cb.onHint(k); } }
    P(o) { return { x: o.x, y: o.y }; }
    updateHints() {
      const lesson = this.mode === 'lesson';
      const H_ = lesson ? {} : this.cfg.hints; if (!H_) return this.clearHint();
      const done = (k) => H_[k];
      const L = this.L, v = this.view;
      const binOf = (k, vw) => this.bins.find((s) => s.k === k && s.view === vw);
      const burntW = this.woks.find((w) => w.burnt);
      const emptyWok = this.woks.find((w) => !w.food && !w.burnt);
      const fr = this.fryer;
      const filledPlate = this.plates.find((p) => p.dish);
      const emptyPlate = this.plates.find((p) => !p.dish);
      const wanted = (key) => this.parties.find((p) => p.state === 'wait' && p.order.some((o, k) => o === key && !p.got[k]));
      const tableFor = (key) => { const p = wanted(key); return p ? this.tables[p.t] : null; };
      const beerP = wanted('beer');
      const draftP = wanted('d_draft');
      const closedB = this.beerSlots.find((b) => b.state === 'closed'), openB = this.beerSlots.find((b) => b.state === 'open');
      const openBottle = this.beerSlots.find((b) => b.state === 'open' && !b.draft);
      const openMug = this.beerSlots.find((b) => b.state === 'open' && b.draft);
      const dirty = this.tables.find((t) => t.dirty > 0);
      const nextFood = (() => { const sel = this.selDish && this.selDish(); if (sel && !sel.beer) return sel; for (const p of this.parties) if (p.state === 'wait') for (let k = 0; k < p.order.length; k++) if (!p.got[k] && !(D.DISH[p.order[k]] && D.DISH[p.order[k]].beer)) return D.DISH[p.order[k]]; return null; })();
      let h = null;
      const wok = this.woks.find((w) => w.food && !w.burnt);
      const tabOf = (id) => this.tabList.find((t) => t.id === id);
      if (burntW && v === 'wok' && !done('burn')) h = ['burn', '燒焦了！拖去垃圾桶倒掉', this.P(burntW), { x: this.tools.bin.x, y: this.tools.bin.y }];
      else if (fr && fr.burnt && v === 'fryer') h = ['fburn', '炸焦了！把炸籃拖去垃圾桶', this.P(fr.basket), { x: this.tools.bin.x, y: this.tools.bin.y }];
      else if (filledPlate && !done('serve')) { const tb = tableFor(filledPlate.dish.key); if (tb) h = ['serve', '端到點這道菜的那一桌（或拖到點單上）！', { x: filledPlate.x, y: filledPlate.y - 10 }, { x: tb.x, y: L.tableY - 40 }]; }
      if (!h && v === 'fryer' && fr && fr.food && !fr.burnt) {
        const f = fr.food, d = nextFood && nextFood.station === 'fryer' ? nextFood : null, ps = binOf('pepsalt', 'fryer');
        if (fr.state === 'loaded') h = ['f_drop', '點一下炸籃：放進油鍋！', this.P(fr.basket), null];
        else if (fr.state === 'frying' && f.p >= 1) h = ['f_lift', '金黃了！點一下炸籃起鍋', this.P(fr.basket), null];
        else if (fr.state === 'frying') h = ['f_wait', '看油溫和顏色…等它變金黃', { x: fr.potX, y: fr.potY - 40 }, null];
        else if (fr.state === 'up' && f.p < 0.8) h = ['f_drop2', '還沒熟，再點一下放回油鍋', this.P(fr.basket), null];
        else if (fr.state === 'up' && f.shakes < 3) h = ['f_shake', `連點炸籃甩油！(${f.shakes}/3)`, this.P(fr.basket), null];
        else if (fr.state === 'up' && !f.season && d && ps) h = ['f_season', '撒上胡椒鹽！', this.P(ps), this.P(fr.basket)];
        else if (fr.state === 'up' && emptyPlate) h = ['f_plate', '把炸籃拖到盤子上', this.P(fr.basket), { x: emptyPlate.x, y: emptyPlate.y }];
        if (h && !lesson && done('fry_' + h[0])) h = null;
      }
      if (!h && v === 'wok' && wok) {
        const f = wok.food, d = nextFood && nextFood.station === 'wok' && nextFood.ing === f.ing ? nextFood : null;
        const P = d ? D.dishParts(d) : { adds: [], seasons: [] }, fs = [f.season, f.season2], fa = f.adds || [];
        const needS = P.seasons.find((x) => !fs.includes(x)), needA = P.adds.find((x) => !fa.includes(x));
        if (needA) this.showBin(needA, 'wok');
        if (needS) this.showBin(needS, 'wok');
        const sb = needS ? binOf(needS, 'wok') : null, ab = needA ? binOf(needA, 'wok') : null, ob = binOf('oil', 'wok');
        // id 要帶料名：客家大鍋炒連續加中卷／韭菜、蒜頭／辣椒時，同一顆 id 會讓手指卡在第一樣
        if (d && needA && ab && (d.kungfu || lesson || !done('kf_add'))) h = ['kf_add:' + needA, `「${d.name}」還要加${D.ING[needA].name}，拖進鍋裡！`, { x: ab.x, y: ab.y - 34 }, this.P(wok)];
        else if (d && needS && sb && (!done('season') || lesson || d.kungfu)) h = ['season:' + needS, `「${d.name}」要加${D.SEASON[needS].name}，拖進鍋裡！`, this.P(sb), this.P(wok)];
        else if (f.p >= 1 && emptyPlate && (!done('plate') || lesson)) h = ['plate', '變色就熟了！拖到盤子上', this.P(wok), { x: emptyPlate.x, y: emptyPlate.y }];
        else if (!lesson && ob && !done('oil') && f.p < 0.7 && !f.oiled) h = ['oil', '加分技巧：沙拉油拖進鍋 → 火力全開、熟更快、不黏鍋（可不加）', this.P(ob), this.P(wok)];
        else if (lesson && wok.fire !== 2 && !f.wokhei && f.p < 0.9) h = ['l_fire', '點下面「大火」', { x: wok.x + wok.segW, y: wok.knob.y }, null];
        else if (lesson && !f.wokhei && f.p < 1.2) h = ['l_toss', '大火連翻 3 下 → 鑊氣！（點鍋子）', this.P(wok), null];
        else if (!done('toss') && f.p < 1) h = ['toss', '一直點鍋子翻炒！不翻會黏鍋', { x: wok.x + 10, y: wok.y - 20 }, null];
        else if (!done('wokhei') && wok.fire === 2 && !f.wokhei && this.cfg.day >= 2) h = ['wokhei', '大火連翻 3 下有「鑊氣」加價！', this.P(wok), null];
        else if (lesson && f.p < 1) h = ['l_wait', '繼續翻炒，等顏色變熟', this.P(wok), null];
      }
      if (!h && v === 'cold' && this.coldBoard && nextFood && nextFood.station === 'cold') {
        const u = this.coldBoard, f = u.food, b = binOf(nextFood.ing, 'cold');
        if (nextFood.ing) this.showBin(nextFood.ing, 'cold');
        if (nextFood.season) this.showBin(nextFood.season, 'cold');
        const sb = nextFood.season ? binOf(nextFood.season, 'cold') : null;
        if (!f && b) h = ['drag', `點一下或把${D.ING[nextFood.ing].name}放到裝盤台上`, { x: b.x, y: b.y - 34 }, this.P(u)];
        else if (f && nextFood.season && f.season !== nextFood.season && sb) h = ['season', `淋上${D.SEASON[nextFood.season].name}`, this.P(sb), this.P(u)];
        else if (f && emptyPlate && (!done('plate') || lesson)) h = ['plate', '點一下裝盤台，或拖到出菜盤', this.P(u), { x: emptyPlate.x, y: emptyPlate.y }];
      }
      if (!h && nextFood && (!done('drag') || lesson)) {
        const sv = nextFood.station || 'wok';
        const target = sv === 'fryer' ? (fr && !fr.food ? fr.basket : null) : sv === 'cold' ? (this.coldBoard && !this.coldBoard.food ? this.coldBoard : null) : (this.pots[sv] ? (this.pots[sv].find((u) => !u.food) || null) : (emptyWok && !wok ? emptyWok : null));
        if (nextFood.ing) this.showBin(nextFood.ing, sv);
        const b = binOf(nextFood.ing, sv);
        const where = sv === 'fryer' ? '炸籃' : sv === 'cold' ? '裝盤台' : sv === 'steamer' ? '蒸籠' : sv === 'stew' ? '燉鍋' : '炒鍋';
        if (v === sv && target && b) h = ['drag', `把${D.ING[nextFood.ing].name}拖進${where}`, { x: b.x, y: b.y - 34 }, this.P(target)];
      }
      if (!h && v === 'drinks' && openMug && !done('draftserve')) { const tb = tableFor('d_draft'); if (tb) h = ['draftserve', '把中間的生啤酒拖給客人', { x: openMug.x, y: openMug.y - 20 }, { x: tb.x, y: L.tableY - 40 }]; }
      if (!h && v === 'drinks' && openBottle && !done('beerserve')) { const tb = tableFor('beer'); if (tb) h = ['beerserve', '把開好的啤酒端給客人', { x: openBottle.x, y: openBottle.y - 20 }, { x: tb.x, y: L.tableY - 40 }]; }
      if (!h && v === 'drinks' && closedB && !done('open')) h = ['open', '拿開瓶器拖到瓶蓋上開瓶', this.openerHome, { x: closedB.x, y: closedB.y - 40 }];
      if (!h && v === 'drinks' && draftP && this.draft && !done('draft') && !openMug) {
        const slot = (this.draft.pouring && this.draft.slot) || this.freeBeerSlot() || this.beerSlots[0];
        h = ['draft', '按住拉霸，看中間杯子倒到綠線再放開', { x: this.draft.x, y: this.draft.y }, slot ? { x: slot.x, y: slot.y } : null];
      }
      if (!h && v === 'drinks' && beerP && !done('beer') && !closedB && !openBottle) { const s = this.beerSlots[0]; h = ['beer', this.cfg.chilled ? '客人要冰啤酒！從冰箱拖到檯子上' : '客人要啤酒！從啤酒箱拖到檯子上', { x: this.tools.beer.x, y: this.tools.beer.y }, { x: s.x, y: s.y - 10 }]; }
      // 要做的東西在別的料理台：提示切換分頁（第一次）
      if (!h && !done('tab') && !lesson) {
        const needV = (beerP || draftP) && (!nextFood) ? 'drinks' : nextFood ? (nextFood.station || 'wok') : (beerP || draftP) ? 'drinks' : null;
        const tb = needV && needV !== v ? tabOf(needV) : null;
        if (tb && tb.open) h = ['tab', `點下面的「${D.TABS.find((t) => t.id === needV).name}」切換料理台`, { x: tb.x, y: tb.y - 20 }, null];
      }
      if (!h && dirty && !done('clean')) h = ['clean', dirty.cash ? '客人把錢放桌上了！點一下收錢' : '點桌子收拾乾淨', { x: dirty.x, y: L.tableY - 20 }, null];
      if (h) this.showHint(...h); else this.clearHint();
    }

    // ---------- 輸入：拖曳 + 點擊 ----------
    setupInput() {
      this.drag = null;
      this.input.on('pointerdown', (p, over) => {
        Sfx.unlock();
        // 新的一觸：先清掉上一筆沒結束的拖曳（iPhone 有時收不到 pointerup）
        // 但第二指／手掌誤觸不能取消正在進行的拖曳，否則裝盤會「偶爾放不下去」
        if (this.drag) {
          const held = this.input.manager.pointers.some((q) => q.isDown && q.id === this.drag.id && q.id !== p.id);
          if (held) return;
          this.cancelDrag();
        }
        if (this.tkPtr) { this.tkPtr = null; this.tkDragging = false; }
        // 放大菜單開著：只處理關閉鈕／點外面關，不開始炒菜拖曳（遊戲不暫停）
        if (this.tkModal) {
          const o = over && over.find((x) => x.role && !x._pageOff);
          if (o && o.role.type === 'btn') { Sfx.click(); o.role.fn(); return; }
          if (o && o.role.type === 'tkitem') { this.tap(o.role); return; }
          this.closeTicketModal();
          return;
        }
        if (this.st.over || this.paused) return;
        const L = this.L;
        const inTk = p.y >= L.tkTop && p.y <= L.tkTop + L.tkH;
        if (inTk) {
          const o = over && over.find((x) => x.role && x.role.type === 'tkitem' && !x._pageOff);
          this.tkPtr = { x0: p.x, y0: p.y, scroll: this.tkScroll || 0, id: p.id, party: this.ticketAt(p.x, p.y), k: o ? o.role.k : -1 };
          this.tkDragging = false; this.tkScrollV = 0; this._tkLastX = p.x; this._tkLastT = p.time || this.time.now; this._tkLastV = 0;
          this.drag = { r: { type: 'tkscroll' }, x0: p.x, y0: p.y, id: p.id, moved: false, tk: true };
          return;
        }
        const o = over && over.find((x) => x.role && !x._pageOff); if (!o) return;
        const r = o.role;
        if (r.type === 'btn') { Sfx.click(); r.fn(); return; }
        if (r.type === 'hold') { r.down(p); return; }
        if (r.type === 'knob') { const w = this.woks[r.i]; w.fire = r.f !== undefined ? r.f : (w.fire + 1) % 3; this.drawKnob(w); Sfx.click(); this.tweens.add({ targets: w.knob, scale: { from: 1.25, to: 1 }, duration: 160 }); return; }
        if (r.type === 'spill') { this.cleanSpill(o); return; }
        if (r.type === 'cat') { this.petCat(); return; }
        this.drag = { r, x0: p.x, y0: p.y, id: p.id, moved: false, ghost: null, obj: o };
      });
      const holdUp = () => { if (this.holdR) { const h = this.holdR; this.holdR = null; h.up(); } };
      this.input.on('pointerup', holdUp); this.input.on('pointerupoutside', holdUp); this.input.on('gameout', holdUp);
      this.input.on('pointercancel', holdUp);
      this.input.on('pointermove', (p) => {
        if (this.tkPtr && (this.tkPtr.id === undefined || p.id === this.tkPtr.id)) {
          const now = p.time || this.time.now, dx = p.x - this.tkPtr.x0;
          const dtm = Math.max(0.008, (now - (this._tkLastT || now)) / 1000);
          this._tkLastV = -(p.x - (this._tkLastX || p.x)) / dtm;
          this._tkLastX = p.x; this._tkLastT = now;
          if (!this.tkDragging && Math.abs(dx) > 10 && (this.tkMaxScroll || 0) > 0) this.tkDragging = true;
          if (this.tkDragging) {
            this.tkScroll = clamp(this.tkPtr.scroll - dx, 0, this.tkMaxScroll || 0);
            this.applyTkScroll(false);
          }
          return;
        }
        const d = this.drag; if (!d || (d.id !== undefined && p.id !== d.id)) return;
        if (d.tk) return;
        if (!d.moved) {
          if (Math.hypot(p.x - d.x0, p.y - d.y0) < 14) return;
          // 食材欄／海鮮櫃有翻頁時：左右滑動換頁（往外滑＝馬上換頁；往中間滑仍是拖食材，放開時還在欄內才算換頁）
          const pg = d.r.type === 'src' && d.r.slot && d.r.slot.pager;
          if (pg && pg.pages > 1) {
            const dx = p.x - d.x0, dy = p.y - d.y0;
            if (Math.abs(dx) > 1.4 * Math.abs(dy)) {
              const inward = pg.col && ((d.x0 < W / 2 && dx > 0) || (d.x0 > W / 2 && dx < 0));
              if (!inward) { this.drag = null; this.restoreDrag(d); pg.set(pg.page + (dx < 0 ? 1 : -1)); Sfx.click(); return; }
              d.swipeCand = pg;
            }
          }
          if (!this.beginDrag(d)) { if (d.r.type !== 'table') this.drag = null; return; }
          d.moved = true;
        }
        if (d.ghost && d.ghost.active) d.ghost.setPosition(p.x, p.y - 50);
        this.highlight(this.dropTarget(p.x, p.y, d));
      });
      const up = (p) => this.releaseDrag(p, true);
      this.input.on('pointerup', up);
      this.input.on('pointerupoutside', up);
      this.input.on('pointercancel', () => this.cancelDrag());
      // iPhone Safari 有時只送原生 touchcancel / pointercancel，Phaser 收不到 pointerup
      const canvas = this.game.canvas;
      if (canvas && !canvas._nmDragBound) {
        canvas._nmDragBound = true;
        const go = () => { const s = (typeof NMPlay !== 'undefined' && NMPlay.scene && NMPlay.scene()) || this; if (s && s.cancelDrag) s.cancelDrag(); };
        canvas.addEventListener('pointercancel', go, { passive: true });
        canvas.addEventListener('touchcancel', go, { passive: true });
        window.addEventListener('blur', go, { passive: true });
      }
    }
    // 手指放開：有拖出去就放下去；沒拖就當點擊；一定清乾淨
    releaseDrag(p, drop) {
      if (this.tkPtr && (!p || this.tkPtr.id === undefined || p.id === this.tkPtr.id)) {
        const ptr = this.tkPtr; this.tkPtr = null;
        const dragged = this.tkDragging; this.tkDragging = false;
        this.drag = null; this.highlight(null);
        if (dragged) { this.tkScrollV = clamp(this._tkLastV || 0, -2200, 2200); return; }
        const party = (p && this.ticketAt(p.x, p.y)) || ptr.party;
        if (party) this.openTicketModal(party, ptr.k);
        return;
      }
      const d = this.drag;
      if (!d) { this.highlight(null); return; }
      if (d.id !== undefined && p && p.id !== d.id) return;
      this.drag = null;
      this.highlight(null);
      if (d.tk) return;
      if (!d.moved) { this.restoreDrag(d); return this.tap(d.r); }
      const t = drop && p ? this.dropTarget(p.x, p.y, d) : null;
      const sc = d.swipeCand;
      if (!t && sc && p && p.x >= sc.x0 - 12 && p.x <= sc.x1 + 12 && Math.abs(p.x - d.x0) > 30 && Math.abs(p.y - d.y0) < 70) {
        this.killGhost(d, true); this.restoreDrag(d); sc.set(sc.page + (p.x < d.x0 ? 1 : -1)); Sfx.click(); return;
      }
      if (t) {
        const ok = this.finishDrag(d, t);
        if (ok) this.killGhost(d, true);
        else this.snapBack(d);
      } else {
        this.snapBack(d);
        // 熟菜對準出菜檯卻沒命中盤子：不要無聲失敗
        if ((d.r.type === 'wok' || d.r.type === 'fry' || d.r.type === 'pot' || d.r.type === 'board') && p && p.y < this.L.workTop + 90) {
          this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '拖到盤子上裝盤', p.x, this.L.counterY - 40);
        }
      }
    }
    cancelDrag(instant) {
      if (this.tkPtr) { this.tkPtr = null; this.tkDragging = false; this.tkScrollV = 0; }
      const d = this.drag; if (!d) { this.highlight(null); return; }
      this.drag = null; this.highlight(null);
      if (d.tk) return;
      if (d.moved && !instant) this.snapBack(d);
      else { this.restoreDrag(d); this.killGhost(d, true); }
    }
    restoreDrag(d) {
      if (!d || !d.r) return;
      const r = d.r;
      if (r.type === 'wok' && this.woks[r.i]) this.woks[r.i].foodLayer.setVisible(true);
      const fr0 = r.type === 'fry' && (this.fryers && this.fryers[r.i || 0]); if (fr0 && fr0.food) fr0.foodL.setVisible(true);
      const pu0 = r.type === 'pot' && this.potUnit(r); if (pu0 && pu0.food) pu0.foodL.setVisible(true);
      if (r.type === 'board' && this.coldBoard && this.coldBoard.food) this.coldBoard.foodL.setVisible(true);
      if (r.type === 'plate') { const p = this.plates[r.i]; if (p && p.dish) { p.img.setAlpha(1); if (p.food) p.food.setVisible(true); if (p.broth) p.broth.setVisible(true); if (p.front) p.front.setVisible(true); if (p.sIcon) p.sIcon.setVisible(true); if (p.lbl) p.lbl.setVisible(true); } }
      if (r.type === 'beerslot' && this.beerSlots[r.i] && this.beerSlots[r.i].img) this.beerSlots[r.i].img.setVisible(true);
      if (r.type === 'src' && r.item === 'opener' && this.opener) this.opener.setVisible(true);
    }
    killGhost(d, instant) {
      if (!d || !d.ghost) return;
      const g = d.ghost; d.ghost = null;
      this.tweens.killTweensOf(g);
      if (instant || !g.active) { g.destroy(); return; }
      g.destroy();
    }
    snapBack(d) {
      this.restoreDrag(d);
      const g = d.ghost; if (!g || !g.active) { this.killGhost(d, true); return; }
      d.ghost = null;
      this.tweens.killTweensOf(g);
      const x = (d.r.slot && d.r.slot.x) || d.x0, y = (d.r.slot && d.r.slot.y) || d.y0;
      this.tweens.add({ targets: g, x, y, scale: 0.4, alpha: 0, duration: 180, ease: 'Quad.in', onComplete: () => g.destroy() });
    }
    // 安全網：指針已經放開，拖曳卻還掛著 → 彈回去
    sweepStuckDrag() {
      const d = this.drag; if (!d) return;
      const down = this.input.manager.pointers.some((p) => p.isDown && (d.id === undefined || p.id === d.id));
      if (!down) this.cancelDrag();
    }
    ghostTex(d) {
      const r = d.r;
      if (r.type === 'src' && D.ING[r.item] && D.ING[r.item].box === 'cold') return `${r.item}_ok`;
      if (r.type === 'src') return r.item === 'beer' ? 'beer' : r.item === 'opener' ? 'opener' : D.ING[r.item] ? `${r.item}_raw` : r.item;
      if (r.type === 'wok') { const w = this.woks[r.i]; return w.burnt ? `${w.food.ing}_burnt` : `${w.food.ing}_${w.food.p < 0.6 ? 'raw' : 'ok'}`; }
      if (r.type === 'fry') { const fr = (this.fryers && this.fryers[r.i || 0]), f = fr.food; return fr.burnt ? `${f.ing}_burnt` : `${f.ing}_fried`; }
      if (r.type === 'pot') { const u = this.potUnit(r); return `${u.food.ing}_${u.burnt ? 'burnt' : 'ok'}`; }
      if (r.type === 'board' && this.coldBoard && this.coldBoard.food) return `${this.coldBoard.food.ing}_ok`;
      if (r.type === 'beerslot') {
        const b = this.beerSlots[r.i];
        if (b.draft) return 'draft_mug';
        if (b.drink && b.drink !== 'beer') return b.drink;
        return b.state === 'open' ? 'beer_open' : 'beer';
      }
      return null;
    }
    beginDrag(d) {
      if (d.tk || (d.r && d.r.type === 'tkscroll')) return false;
      const r = d.r;
      if (r.type === 'table') return false;
      if (r.type === 'src' && !r.item) return false;
      if (r.type === 'wok') {
        const w = this.woks[r.i]; if (!w.food) return false;
        this.tweens.killTweensOf([w.cont, w.foodLayer]);
        w.cont.y = w.y; w.cont.angle = 0; w.foodLayer.y = -20 * w.sz; w.foodLayer.angle = 0; w.foodLayer.setScale(1);
        w.foodLayer.setVisible(false); w.glow.setAlpha(0);
      }
      if (r.type === 'pot') {
        const u = this.potUnit(r); if (!u || !u.food || (u.food.p < 0.8 && !u.burnt)) return false;
        this.tweens.killTweensOf(u.foodL); u.foodL.setVisible(false);
      }
      if (r.type === 'fry') {
        const f = (this.fryers && this.fryers[r.i || 0]); if (!f || !f.food || (f.state !== 'up' && !f.burnt)) return false;
        this.tweens.killTweensOf(f.basket); f.basket.setPosition(f.upPos.x, f.upPos.y); f.basket.setAngle(0);
        f.foodL.setVisible(false);
      }
      if (r.type === 'board') {
        const u = this.coldBoard; if (!u || !u.food) return false;
        this.tweens.killTweensOf(u.foodL); u.foodL.setVisible(false);
      }
      if (r.type === 'plate') { const p = this.plates[r.i]; if (!p.dish) return false; }
      if (r.type === 'beerslot') { const b = this.beerSlots[r.i]; if (!b.state || b.state === 'pouring' || !b.img) return false; b.img.setVisible(false); }
      if (r.type === 'src' && r.item === 'opener') this.opener.setVisible(false);
      const g = this.add.container(d.x0, d.y0 - 50).setDepth(120);
      if (r.type === 'plate') {
        const p = this.plates[r.i];
        const rec = p.dish && D.DISH[p.dish.key];
        const kind = p.vesselKind || D.vesselOf(rec) || 'plate';
        const lay = D.vesselLayout(p.pw || 130, p.ph || 82, kind);
        g.add(this.add.image(0, 0, (p.vesselKey || (p.img && p.img.texture && p.img.texture.key) || 'plate')).setDisplaySize(p.pw || 130, p.ph || 82));
        let br = null;
        if (p.broth) { br = this.add.image(0, 0, p.broth.texture.key); br.setDisplaySize(p.pw || 130, p.ph || 82); g.add(br); }
        const f = this.add.image(lay.foodDx, lay.foodDy, p.food.texture.key); f.setScale(p.food.scaleX); g.add(f);
        if (p.dish.wokhei) f.setTint(0xffe9a8);
        if (lay.front) { const fr = this.add.image(0, 0, lay.front); fr.setDisplaySize(p.pw || 130, p.ph || 82); g.add(fr); }
        p.img.setAlpha(0.35); p.food.setVisible(false); if (p.broth) p.broth.setVisible(false); if (p.front) p.front.setVisible(false); if (p.sIcon) p.sIcon.setVisible(false); if (p.lbl) p.lbl.setVisible(false);
      } else {
        const im = this.add.image(0, 0, this.ghostTex(d));
        const slot = r.type === 'beerslot' ? this.beerSlots[r.i] : null;
        // v7.0.5：調味料／沙拉油拖曳時和料理台上的圖同比例放大，且最長邊不超過 SEASON_DRAG_BOX（以前固定塞進 96×115 框，細長的麻油、沙拉油瓶拿起來比蒜頭、九層塔大一截）
        const seasonSlot = r.type === 'src' && r.slot && r.slot.img && r.slot.img.scaleX && (D.SEASON[r.item] || r.item === 'oil') ? r.slot : null;
        if (slot && slot.img && slot.img.scaleX) im.setScale(slot.img.scaleX);
        // v7.0.8：細長瓶（麻油、沙拉油、醬油…）另限高度 SEASON_DRAG_BOTTLE_H，拿起來和蒜頭碗、沙茶罐差不多大，不會蓋住炒鍋
        else if (seasonSlot) im.setScale(Math.min(seasonSlot.img.scaleX * D.SEASON_DRAG_K, D.SEASON_DRAG_BOX / Math.max(im.width, im.height), im.height > im.width * 1.5 ? D.SEASON_DRAG_BOTTLE_H / im.height : Infinity));
        else {
          const big = r.type === 'wok' || r.type === 'fry' || r.type === 'pot' || r.type === 'board' ? 150 : D.ING[r.item] ? 130 : 96;
          im.setScale(Math.min(big / im.width, (big * 1.2) / im.height));
        }
        g.add(im);
        if ((r.type === 'wok' && this.woks[r.i].burnt) || (r.type === 'fry' && (this.fryers && this.fryers[r.i || 0]).burnt) || (r.type === 'pot' && this.potUnit(r).burnt)) im.setTint(0x888888);
      }
      g.setScale(0.7); this.tweens.add({ targets: g, scale: 1.08, duration: 120, ease: 'Back.out' });
      // 從水族箱撈起來：水花＋水滴，活海鮮「變身」成料理用的部位
      if (r.type === 'src' && r.slot && r.slot.tank) this.tankSplash(r.slot, d.x0, d.y0);
      d.ghost = g;
      Sfx.click();
      return true;
    }
    // 出菜盤命中：用手指或「菜」（畫在手指上方 50px）任一點；熟菜優先空盤，避免滿盤蓋住隔壁空盤
    // 兩排時熱區收成單盤大小；熟菜以鬼影（菜）所在那一格為準，才分得出上下排
    plateAt(x, y, cooked) {
      const L = this.L, gy = y - 50, stacked = (this.plateRows || 1) > 1;
      const fingerHits = [], ghostHits = [], hits = [];
      for (const q of this.plates) {
        const hw = Math.max(36, (q.sp || 80) / 2 - 2);
        const hh = stacked ? ((q.ph || 50) / 2 + 16) : (L.passH + 20) / 2;
        if (x <= q.x - hw || x >= q.x + hw) continue;
        const finger = y > q.y - hh && y < q.y + hh;
        const ghost = gy > q.y - hh && gy < q.y + hh;
        const aim = !stacked && cooked && gy > L.passTop - 12 && gy < L.workTop + 16 && y < L.workTop + 70;
        if (finger) fingerHits.push(q);
        if (ghost) ghostHits.push(q);
        if (finger || (cooked && (ghost || aim))) hits.push(q);
      }
      const pool = (cooked && ghostHits.length) ? ghostHits : (fingerHits.length ? fingerHits : hits);
      if (!pool.length) return null;
      const emptyHit = pool.find((q) => !q.dish);
      if (emptyHit) return emptyHit;
      // 對準已有菜的盤子、旁邊還有空盤 → 落到空盤（不要用「這個盤子有菜了」卡住）
      return this.nearestPlate(x, true, cooked ? gy : y) || pool[0];
    }
    nearestPlate(x, emptyOnly, y) {
      let best = null, bd = 1e9;
      for (const q of this.plates) {
        if (emptyOnly && q.dish) continue;
        const d = (y == null) ? Math.abs(q.x - x) : Math.hypot(q.x - x, q.y - y);
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    }
    resolvePlate(p) { return (p && !p.dish) ? p : (this.plates.find((q) => !q.dish) || p); }
    dropTarget(x, y, d) {
      const r = d.r, v = this.view, L = this.L, gy = y - 50;
      const inR = (cx, cy, w, h) => x > cx - w / 2 && x < cx + w / 2 && y > cy - h / 2 && y < cy + h / 2;
      const cooked = r.type === 'wok' || r.type === 'fry' || r.type === 'pot' || r.type === 'board';
      const overBin = Phaser.Geom.Rectangle.Contains(this.binRect, x, y) && r.item !== 'opener';
      // 熟菜先判斷盤子（手指或菜在出菜檯上都算），垃圾桶不能搶走對準盤子的放開
      if (r.type !== 'src' || !D.SEASON[r.item]) {
        const hit = this.plateAt(x, y, cooked);
        if (hit) return { kind: 'plate', p: hit };
      }
      if (overBin) return { kind: 'bin' };
      // 熟菜：菜／手指掃過出菜檯整排 → 落到最近的空盤（對準時圖比熱區大，中心常常還在料理台）
      if (cooked) {
        const lo = Math.min(y, gy), hi = Math.max(y, gy);
        const xs = this.plates.map((q) => q.x), left = Math.min(...xs) - 88, right = Math.max(...xs) + 88;
        if (hi > L.passTop - 14 && lo < L.workTop + 36 && x > left && x < right) {
          const p = this.nearestPlate(x, true, gy) || this.nearestPlate(x, false, gy);
          if (p) return { kind: 'plate', p };
        }
      }
      if (y < L.workTop + 4 && y > L.passTop) return null;
      // 鍋具熱區不跨出料理台上緣，避免「對準盤子卻被鍋子吃掉」
      const inStation = (cx, cy, w, h) => {
        const top = Math.max(cy - h / 2, L.workTop + 6), hh = (cy + h / 2) - top;
        return hh > 8 && x > cx - w / 2 && x < cx + w / 2 && y > top && y < top + hh;
      };
      if (v === 'wok') for (const w of this.woks) if (inStation(w.x, w.y, 270 * w.sz, 240 * w.sz)) return { kind: 'wok', w };
      if (v === 'fryer') for (const fr of this.fryers) if (inStation(fr.x + 10 * fr.sz, fr.y - 20 * fr.sz, 340 * fr.sz, 270 * fr.sz)) return { kind: 'fry', fr };
      if (this.pots[v]) for (const u of this.pots[v]) if (inStation(u.x, u.y - 10 * u.sz, 250 * u.sz, 240 * u.sz)) return { kind: 'pot', u };
      if (v === 'cold' && this.coldBoard) { const u = this.coldBoard; if (inStation(u.x, u.y, 250 * u.sz, 210 * u.sz)) return { kind: 'board', u }; }
      const stacked = (this.plateRows || 1) > 1;
      for (const p of this.plates) if (inR(p.x, p.y, p.sp || 120, stacked ? (p.ph || 50) + 12 : L.passH)) return { kind: 'plate', p };
      if (v === 'drinks') for (const b of this.beerSlots) {
        const iw = (b.img && b.img.displayWidth) || 100, ih = (b.img && b.img.displayHeight) || 170;
        const cy = (b.img && b.img.originY === 1) ? b.img.y - ih / 2 : b.y - 10;
        if (inR(b.x, cy, Math.max(110, iw + 16), Math.max(180, ih + 20))) return { kind: 'beerslot', b };
      }
      const tp = this.ticketAt(x, y); if (tp) { const t = this.tables[tp.t]; if (t) return { kind: 'table', t }; }
      // v7.0.25：桌子整張往下移後，拖放判定也往下延伸到桌腳底部（至少維持原本的 floorY+20）
      const top = L.hud, bot = Math.max(L.floorY + 20, (L.tableBottomY != null ? L.tableBottomY : L.floorY + 8) + 12);
      for (const t of this.tables) if (!t.disabled && inR(t.x, (top + bot) / 2, 200, bot - top)) return { kind: 'table', t };
      return null;
    }
    highlight(t) {
      const key = t ? t.kind + (t.w ? t.w.i : t.fr ? t.fr.i : t.u ? t.u.kind + t.u.i : t.p ? t.p.i : t.b ? t.b.i : t.t ? t.t.i : '') : null;
      if (this._hl === key) return; this._hl = key;
      if (this._hlObj) { this._hlObj.clearTint(); this._hlObj.setScale(this._hlObj._sx, this._hlObj._sy); this._hlObj = null; }
      if (!t) return;
      const obj = t.kind === 'wok' ? t.w.wokImg : t.kind === 'fry' ? t.fr.pot : t.kind === 'pot' ? t.u.base : t.kind === 'board' ? t.u.plate : t.kind === 'plate' ? t.p.img : t.kind === 'table' ? t.t.img : t.kind === 'bin' ? this.tools.bin.img : null;
      if (obj) { obj._sx = obj.scaleX; obj._sy = obj.scaleY; obj.setTint(0xfff3a0); obj.setScale(obj.scaleX * 1.06, obj.scaleY * 1.06); this._hlObj = obj; }
    }
    tankSplash(slot, x, y) {
      Sfx.drop && Sfx.drop();
      const L = slot.c;
      const ring = this.add.ellipse(slot.x, slot.y - 20, 30, 12, 0xe8f6ff, 0.9).setDepth(121).setStrokeStyle(3, 0xffffff, 0.9);
      this.tweens.add({ targets: ring, scaleX: 4, scaleY: 3, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
      for (let i = 0; i < 12; i++) {
        const dr = this.add.circle(x + rnd(-18, 18), y - 40 + rnd(-10, 10), rnd(3, 7), 0xbfe9ff, 0.95).setDepth(122).setStrokeStyle(1.5, 0xffffff, 0.9);
        this.tweens.add({ targets: dr, x: dr.x + rnd(-70, 70), y: dr.y + rnd(30, 110), alpha: 0, duration: rnd(380, 650), ease: 'Quad.in', onComplete: () => dr.destroy() });
      }
      const puff = this.add.image(x, y - 50, 'soft').setTint(0xdff4ff).setDepth(122).setAlpha(0.9).setScale(0.8);
      this.tweens.add({ targets: puff, scale: 2.4, alpha: 0, duration: 360, onComplete: () => puff.destroy() });
      this.tweens.add({ targets: L, scaleX: { from: 1.04, to: 1 }, scaleY: { from: 0.96, to: 1 }, duration: 260, ease: 'Back.out' });
    }
    finishDrag(d, t) {
      const r = d.r;
      if (!t) return false;
      let ok = false;
      if (r.type === 'src') {
        const it = r.item;
        if (D.ING[it] && t.kind === 'wok') ok = this.addIng(t.w, it);
        else if (D.ING[it] && t.kind === 'fry') ok = this.fryLoad(it, t.fr);
        else if (D.ING[it] && t.kind === 'pot') ok = this.potLoad(t.u, it);
        else if (D.ING[it] && t.kind === 'board') ok = this.coldLoad(it);
        else if (D.SEASON[it] && t.kind === 'wok') ok = this.addSeason(t.w, it);
        else if (D.SEASON[it] && t.kind === 'fry') ok = this.frySeason(it, t.fr);
        else if (D.SEASON[it] && t.kind === 'pot') ok = this.potSeason(t.u, it);
        else if (D.SEASON[it] && t.kind === 'board') ok = this.coldSeason(it);
        else if (it === 'oil' && t.kind === 'pot') this.say('蒸、燉不用加油', t.u.x, t.u.y - 120 * t.u.sz);
        else if (it === 'oil' && t.kind === 'wok') ok = this.addOil(t.w);
        else if (it === 'oil' && t.kind === 'fry') { const F = t.fr; F.temp = Math.min(0.95, F.temp + 0.18); this.sparks.explode(30, F.potX, F.potY - 40); this.flameBurst(F.potX, F.potY - 40, F.sz * 0.75); Sfx.oilBurst ? Sfx.oilBurst() : Sfx.flare(); this.floatTxt('油溫拉高！炸更快', F.potX, F.potY - 200, '#ffb02e', 28); ok = true; }
        else if (D.DISH[it] && D.DISH[it].drink && t.kind === 'table') { if (!this.takeStock()) { this.say('補貨中…再等一下', t.t.x, this.L.tableY); } else ok = this.serve(t.t, { key: it, beer: true }, () => {}, r.slot || { x: t.t.x, y: this.L.workTop }); }
        else if (D.DISH[it] && D.DISH[it].drink) this.say('拖到點這杯飲料的客人桌上', this.input.activePointer.worldX, this.L.workTop + 40);
        else if (it === 'beer' && t.kind === 'beerslot') ok = this.placeBeer(t.b);
        else if (it === 'd_soda' && t.kind === 'beerslot') ok = this.placeSoda(t.b);
        else if (it === 'beer' && t.kind === 'table') this.say('先放到檯子上，再用開瓶器開瓶', t.t.x, this.L.tableY);
        else if (it === 'beer' && t.kind === 'plate') this.say('啤酒不用裝盤，放到檯子上再開瓶', t.p.x, t.p.y - 50);
        else if (it === 'opener' && t.kind === 'beerslot') ok = this.openBeer(t.b);
        else if (t.kind === 'bin' && it !== 'opener') { this.trashItem(it); ok = true; }
        else if (D.ING[it] && t.kind === 'plate') this.say(this.view === 'cold' ? '先放到裝盤台上' : '要先下鍋喔！', t.p.x, t.p.y - 50);
      } else if (r.type === 'wok') {
        const w = this.woks[r.i];
        if (t.kind === 'plate') ok = this.plateFood(w, t.p);
        else if (t.kind === 'bin') { this.dumpWok(w); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
        else this.say('拖到盤子上裝盤', w.x, w.y - 100);
      } else if (r.type === 'fry') {
        const fr = (this.fryers && this.fryers[r.i || 0]); if (!fr) return false;
        if (t.kind === 'plate') ok = this.plateFry(t.p, fr);
        else if (t.kind === 'bin') { this.dumpFry(fr); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
        else this.say('拖到盤子上裝盤', fr.x, fr.y - 120);
      } else if (r.type === 'pot') {
        const u = this.potUnit(r);
        if (t.kind === 'plate') ok = this.platePot(u, t.p);
        else if (t.kind === 'bin') { this.dumpPot(u); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
        else this.say('拖到盤子上裝盤', u.x, u.y - 120 * u.sz);
      } else if (r.type === 'board') {
        const u = this.coldBoard;
        if (t.kind === 'plate') ok = this.plateCold(u, t.p);
        else if (t.kind === 'bin') { this.dumpCold(u); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
        else this.say('拖到盤子上裝盤', u.x, u.y - 110 * u.sz);
      } else if (r.type === 'plate') {
        const p = this.plates[r.i];
        if (t.kind === 'table') ok = this.serve(t.t, p.dish, () => { const vk = p.vesselKind || 'plate'; this.clearPlate(p); this.plateOut(t.t, vk); }, p);
        else if (t.kind === 'bin') { this.trashPlate(p); ok = true; }
        else this.say('拖到客人桌上', p.x, p.y - 70);
      } else if (r.type === 'beerslot') {
        const b = this.beerSlots[r.i];
        if (b.state === 'pouring') { this.say('還在倒酒，先放開拉霸', b.x, b.y - 80); return false; }
        if (t.kind === 'table') {
          if (b.state !== 'open') this.say(b.draft ? '先把生啤倒好' : '先用開瓶器開瓶！', b.x, b.y - 80);
          else ok = this.serve(t.t, { key: b.draft ? 'd_draft' : (b.drink || 'beer'), beer: true, draft: b.draft }, () => this.clearBeer(b), b);
        } else if (t.kind === 'bin') { this.trashBeer(b); ok = true; }
        else this.say('飲料不用裝盤，直接拖到客人桌上', b.x, b.y - 80);
      }
      if (ok && r.type === 'src' && r.item === 'opener') this.opener.setVisible(true);
      return ok;
    }
    tap(r) {
      if (r.type === 'wok') return this.toss(this.woks[r.i]);
      if (r.type === 'fry') return this.fryTap((this.fryers && this.fryers[r.i || 0]));
      if (r.type === 'pot') return this.potTap(this.potUnit(r));
      if (r.type === 'board') return this.coldTap();
      if (r.type === 'table') return this.cleanTable(this.tables[r.i]);
      if (r.type === 'tkitem') { if (r.p.got[r.k]) return; this.sel = { p: r.p, k: r.k }; this.rcSig = ''; this.dirtyRecipe = true; Sfx.click(); const d = D.DISH[r.p.order[r.k]]; const st = d.beer ? 'drinks' : d.station || 'wok'; if (this.views[st] && this.view !== st) this.switchView(st); return; }
      if (r.type === 'src') {
        const it = r.item; if (!it) return;
        if (this.view === 'cold' && D.ING[it] && D.ING[it].box === 'cold') return this.coldLoad(it);
        if (this.view === 'cold' && D.SEASON[it]) return this.coldSeason(it);
        const pos = r.slot || this.tools[it] || this.openerHome || { x: W / 2, y: H / 2 };
        const tip = D.ING[it] ? (this.pots[this.view] ? `拖進${this.view === 'steamer' ? '蒸籠' : '燉鍋'}！` : this.view === 'fryer' ? '拖進炸籃！' : '拖進炒鍋！') : it === 'beer' ? '拖到檯子上' : it === 'opener' ? '拖到啤酒瓶上' : '拖進鍋裡';
        this.say(tip, pos.x, pos.y - 80);
      }
      if (r.type === 'plate' && this.plates[r.i].dish) this.say('拖到客人桌上', this.plates[r.i].x, this.plates[r.i].y - 70);
      if (r.type === 'beerslot') {
        const b = this.beerSlots[r.i];
        if (b.state === 'pouring') this.say('看中間杯子倒到綠線再放開', b.x, b.y - 80);
        else if (b.state === 'closed') this.say('用開瓶器開瓶', b.x, b.y - 80);
        else if (b.state === 'open') this.say('拖到客人桌上', b.x, b.y - 80);
      }
    }

    // ---------- 炒鍋 ----------
    winMul() { return (this.cfg.winMul || 1) * (1 + 0.15 * (this.cfg.stability || 0)); }
    addIng(w, k) {
      if (w.npc) { this.say('這口鍋交給二廚了', w.x, w.y - 100); return false; }
      if (w.burnt) { this.say('先把燒焦的倒掉！', w.x, w.y - 90); return false; }
      const have = w.food ? w.food.adds || [] : [];
      // v5 炒飯：白飯在鍋裡 → 加料；v6 功夫菜：主料在鍋裡 → 再加 1～3 樣料
      if (w.food && ((w.food.ing === 'rice' && !have.length && D.RICE_ADD.includes(k)) || D.isAddFor(this.cfg.menu, w.food.ing, have, k))) {
        have.push(k); w.food.adds = have; w.food.add = have[0];
        if (have.length > 1 || w.food.ing !== 'rice') { const k2 = w.food.ing === 'rice' && have.length === 2 ? 2 : 1; w.food.p = Math.max(0, w.food.p - 0.14); w.food.pEnd += 0.32 * k2; w.food.pBurn += 0.5 * k2; }   // 炒飯第一樣料當時不知道是功夫菜，第二樣料時補回   // v6 功夫菜：加料鍋溫降一點、完美區間拉長
        const n = have.length - 1, ic = this.add.image((26 - 34 * n) * w.sz, (-18 + 10 * n) * w.sz, `${k}_ok`); ic.setScale((70 * w.sz) / ic.width); w.foodLayer.add(ic); w.food.addImg = ic;
        Sfx.drop(); this.oil.explode(8, w.x, w.y - 10); this.markHint('drag');
        this.dirtyRecipe = true;
        return true;
      }
      if (w.food) { this.say(have.length ? '這道菜不用再加這個' : '這鍋還在炒', w.x, w.y - 90); return false; }
      const ing = D.ING[k], wm = this.winMul();
      w.food = { ing: k, season: null, p: 0, stick: 0, tosses: 0, bigTosses: 0, oilT: 0, pEnd: 1 + (ing.wp * wm) / ing.t, wokhei: false };
      w.food.pBurn = w.food.pEnd + (ing.wo * Math.max(0.85, wm)) / ing.t;
      const fl = w.foodLayer; fl.removeAll(true); fl.setVisible(true);
      const mk = (s) => { const im = this.add.image(0, 0, `${k}_${s}`); im.setScale((140 * w.sz) / im.width); fl.add(im); return im; };
      w.imgs = { raw: mk('raw'), ok: mk('ok'), burnt: mk('burnt') };
      w.imgs.ok.setAlpha(0); w.imgs.burnt.setAlpha(0);
      fl.y = -20 * w.sz - 60; this.tweens.add({ targets: fl, y: -20 * w.sz, duration: 260, ease: 'Bounce.out' });
      Sfx.drop(); Sfx.clang();
      this.oil.explode(10, w.x, w.y - 10);
      this.drawKnob(w);
      this.markHint('drag');
      this.lessonEvent('ing');
      return true;
    }
    addSeason(w, s) {
      if (w.npc) { this.say('這口鍋交給二廚了', w.x, w.y - 100); return false; }
      if (!w.food || w.burnt) { this.say(w.burnt ? '燒焦了，倒掉吧' : '先放食材再調味', w.x, w.y - 90); return false; }
      if (w.food.season && (w.food.season2 || w.food.season === s || !D.canSeason2(this.cfg.menu, w.food.ing, [w.food.season], s))) { this.say('已經調味過了', w.x, w.y - 90); return false; }
      const second = !!w.food.season;
      if (second) {
        w.food.season2 = s;
        w.food.p = Math.max(0, w.food.p - 0.12);
        w.food.pEnd += 0.28; w.food.pBurn += 0.45;
      } else {
        w.food.season = s;
        // 已加配料的功夫菜另給調味時間，單一配料的普通炒飯維持原判定。
        if ((w.food.adds || []).length > (w.food.ing === 'rice' ? 1 : 0)) {
          w.food.p = Math.max(0, w.food.p - 0.08);
          w.food.pEnd += 0.18; w.food.pBurn += 0.3;
        }
      }
      const ic = this.add.image((second ? -30 : 32) * w.sz, (second ? 16 : -10) * w.sz, s);
      ic.setScale(Math.min(58 / ic.width, 64 / ic.height) * w.sz); w.foodLayer.add(ic);   // v7.0.8：細長的麻油瓶以前照寬度放到 58px 寬、兩百多 px 高，蓋住整鍋；碗裝的蒜頭、沙茶不變
      w.sIcons = (w.sIcons || []).concat(ic); w.sIcon = ic;
      this.dirtyRecipe = true;
      Sfx.season(); this.glitter.explode(14, w.x, w.y - 30); this.sparks.explode(8, w.x, w.y);
      this.markHint('season');
      this.lessonEvent('season');
      return true;
    }
    addOil(w) {
      if (w.npc) { this.say('這口鍋交給二廚了', w.x, w.y - 100); return false; }
      // 沙拉油＝加分步驟：火力全開（3 秒加快 25%）＋不黏鍋。不加也能做菜，加了也不會變「亂炒」
      Sfx.oilBurst ? Sfx.oilBurst() : Sfx.flare();
      this.cameras.main.shake(220, 0.01);
      this.flameBurst(w.x, w.y - 18 * w.sz, w.sz);
      this.bigFlame.explode(34, w.x, w.y - 30 * w.sz);
      this.sparks.explode(40, w.x, w.y - 10); this.oil.explode(16, w.x, w.y - 20);
      if (w.food && !w.burnt) { w.food.oilT = 3; w.food.stick = 0; w.food.oiled = true; }
      else if (w.food && w.burnt) { /* 焦了也照樣噴火，但不救回來 */ }
      this.floatTxt(w.food && !w.burnt ? '火力全開！加快熟・不黏鍋' : '熱油下鍋！放食材會熟更快', w.x, w.y - 150 * w.sz - 60, '#ffb02e', 30);
      this.st.oils = (this.st.oils || 0) + 1;
      this.markHint('oil'); this.dirtyRecipe = true;
      return true;
    }
    // 一道高高竄起、蓋過一切的火柱（約 0.8 秒）
    flameBurst(x, y, s) {
      const c = this.add.container(x, y).setDepth(140);
      const layers = [[0xd62300, 1.0], [0xff6a00, 0.82], [0xffb02e, 0.62], [0xfff1a8, 0.4]];
      layers.forEach(([tint, k], i) => {
        const im = this.add.image((i % 2 ? 1 : -1) * 6 * k, 0, 'flame').setOrigin(0.5, 1).setTint(tint);
        im.setDisplaySize(230 * s * k, 430 * s * k); c.add(im);
        this.tweens.add({ targets: im, scaleX: { from: im.scaleX * 0.85, to: im.scaleX * 1.12 }, duration: 90 + i * 20, yoyo: true, repeat: 3 });
      });
      for (let k = 0; k < 4; k++) { const t = this.add.image(rnd(-70, 70) * s, -rnd(40, 120) * s, 'flame').setOrigin(0.5, 1).setTint(0xff8a00).setAngle(rnd(-25, 25)); t.setDisplaySize(90 * s, 210 * s); c.add(t); }
      const glow = this.add.image(x, y - 140 * s, 'soft').setTint(0xffa040).setBlendMode('ADD').setDepth(139).setAlpha(0.95).setScale(2);
      c.scaleY = 0.15; c.scaleX = 0.7;
      this.tweens.add({ targets: c, scaleY: 1, scaleX: 1, duration: 170, ease: 'Back.out' });
      this.tweens.add({ targets: c, alpha: 0, scaleY: 1.25, y: y - 40 * s, delay: 560, duration: 280, onComplete: () => c.destroy() });
      this.tweens.add({ targets: glow, scale: 9 * s, alpha: 0, duration: 820, onComplete: () => glow.destroy() });
      this.flareRing({ x, y: y + 8, sz: s }, 5);
    }
    flareRing(w, s) {
      const f = this.add.image(w.x, w.y - 10, 'soft').setTint(0xff8a00).setBlendMode('ADD').setDepth(72).setScale(1).setAlpha(0.9);
      this.tweens.add({ targets: f, scale: (s || 4) * w.sz, alpha: 0, duration: 420, onComplete: () => f.destroy() });
    }
    toss(w) {
      if (w.npc) { this.say('這口鍋交給二廚了', w.x, w.y - 100); return false; }
      if (!w.food) { Sfx.whoosh(); this.tweens.add({ targets: w.cont, angle: { from: -6, to: 0 }, duration: 160 }); return; }
      if (w.burnt) { this.say('燒焦了！拖去垃圾桶', w.x, w.y - 100); Sfx.bad(); return; }
      const f = w.food;
      f.stick = 0; f.tosses++; f.p += 0.02; this.st.tosses++;
      const big = w.fire === 2;
      if (big && f.p >= 0.2 && f.p <= f.pEnd) { f.bigTosses++; this.drawPips(w); }
      if (f.tosses >= 2) this.markHint('toss');
      Sfx.whoosh(); if (Math.random() < 0.6) Sfx.clang();
      this.tweens.killTweensOf([w.cont, w.foodLayer]);
      w.cont.y = w.y; w.cont.angle = 0;
      this.tweens.add({ targets: w.cont, y: w.y - 22 * w.sz, angle: -9, duration: 110, yoyo: true, ease: 'Quad.out' });
      const fy = -20 * w.sz;
      w.foodLayer.y = fy; w.foodLayer.angle = 0;
      this.tweens.add({ targets: w.foodLayer, y: fy - 88 * w.sz, angle: rnd(-25, 25), scaleX: 0.9, scaleY: 1.12, duration: 170, yoyo: true, ease: 'Quad.out', onComplete: () => { w.foodLayer.angle = 0; w.foodLayer.setScale(1); } });
      this.sparks.explode(big ? 24 : 10, w.x, w.y - 5);
      this.oil.explode(6, w.x, w.y - 30);
      if (big) { this.bigFlame.explode(10, w.x + rnd(-40, 40), w.y - 10); this.cameras.main.shake(70, 0.003); }
      this.flareRing(w, big ? 5.5 : 4);
      if (big && !f.wokhei && f.bigTosses >= 3) this.wokhei(w);
      this.lessonEvent('toss');
    }
    // 鑊氣時刻：火焰吞鍋＋金光＋印章＋專屬音效
    wokhei(w) {
      const f = w.food; f.wokhei = true; this.st.wokhei++;
      Sfx.wokhei(); this.time.delayedCall(260, () => Sfx.stamp());
      this.bigFlame.explode(90, w.x, w.y - 10);
      this.time.delayedCall(90, () => this.bigFlame.explode(50, w.x, w.y - 40));
      const engulf = this.add.image(w.x, w.y - 30, 'soft').setTint(0xff7a00).setBlendMode('ADD').setDepth(76).setScale(0.6).setAlpha(1);
      this.tweens.add({ targets: engulf, scale: 9 * w.sz, alpha: 0, duration: 650, ease: 'Cubic.out', onComplete: () => engulf.destroy() });
      const core = this.add.image(w.x, w.y - 20, 'soft').setTint(0xfff3b0).setBlendMode('ADD').setDepth(77).setScale(0.4);
      this.tweens.add({ targets: core, scale: 5 * w.sz, alpha: { from: 1, to: 0 }, duration: 420, onComplete: () => core.destroy() });
      this.cameras.main.shake(320, 0.012);
      this.cameras.main.flash(180, 255, 170, 60, false);
      this.goldDust.explode(40, w.x, w.y - 40);
      // 印章
      const sx = clamp(w.x, 170, W - 170), sy = w.y - 150 * w.sz;
      const stamp = this.add.container(sx, sy).setDepth(240);
      const sg = this.add.graphics(); sg.fillStyle(0xc1121f, 0.95); sg.fillRoundedRect(-120, -56, 240, 112, 16); sg.lineStyle(6, 0xffd166, 1); sg.strokeRoundedRect(-120, -56, 240, 112, 16);
      const stx = TB(this, 0, 2, '鑊氣！', 78, '#fff3d6', { stroke: '#5a0a0a', strokeThickness: 8 }).setOrigin(0.5);
      stamp.add([sg, stx]); stamp.setAngle(-12).setScale(3).setAlpha(0);
      this.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 220, ease: 'Back.out' });
      this.tweens.add({ targets: stamp, alpha: 0, y: sy - 40, delay: 1100, duration: 400, onComplete: () => stamp.destroy() });
      this.floatTxt('鑊氣加成 +25%', w.x, w.y - 60 * w.sz, '#ffd166', 28);
      w.glow.setAlpha(0.8);
      this.drawPips(w);
      this.lessonEvent('wokhei');
    }
    plateFood(w, p) {
      if (w.burnt) { this.say('燒焦了，倒進垃圾桶！', w.x, w.y - 100); return false; }
      p = this.resolvePlate(p);
      if (!p || p.dish) { this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '這個盤子有菜了', (p || this.plates[0]).x, (p || this.plates[0]).y - 60); return false; }
      const f = w.food;
      if (!f) return false;
      if (f.p < 0.8) { this.say('還沒熟！再炒一下', w.x, w.y - 100); return false; }
      if (!this.havePlate()) return false;
      const q = f.p < 1 ? '半熟' : f.p <= f.pEnd ? '完美' : '過熟';
      const key = D.matchDish('wok', f.ing, [f.season, f.season2], f.adds || (f.add ? [f.add] : [])) || D.dishKey('wok', f.ing, f.season, f.add);
      const dish = D.DISH[key] ? key : D.DISH[D.dishKey('wok', f.ing, null, f.add)] && !f.season2 && !(f.adds && f.adds.length > 1) ? D.dishKey('wok', f.ing, null, f.add) : key;
      if ((D.ING[f.ing].toss || 2) > f.tosses) this.say(`炒飯要翻 ${D.ING[f.ing].toss} 下才會粒粒分明`, w.x, w.y - 100);
      this.putOnPlate(p, { key: dish, ing: f.ing, season: f.season, q, tosses: f.tosses, wokhei: f.wokhei, img: D.DISH[dish] ? D.dishImg(D.DISH[dish]) : `${f.ing}_ok`, unknown: !D.DISH[dish] });
      this.clearWok(w);
      return true;
    }
    putOnPlate(p, dish) {
      // 舊銘牌／食物不先銷毀的話，再次裝盤會疊出第二塊菜名（T() 描邊在縮小後也會看起來像兩塊牌子）
      if (p.food) p.food.destroy(); if (p.sIcon) p.sIcon.destroy(); if (p.lbl) p.lbl.destroy(); if (p.front) p.front.destroy(); if (p.broth) p.broth.destroy(); if (p.wellGfx) p.wellGfx.destroy(); if (p.foodGfx) p.foodGfx.destroy();
      p.food = p.sIcon = p.lbl = p.front = p.broth = p.wellGfx = p.foodGfx = null;
      p.dish = dish;
      const pw = p.pw || 100, ph = p.ph || 62, stacked = (this.plateRows || 1) > 1;
      const rec = D.DISH[dish.key];
      const kind = D.vesselOf(rec) || 'plate';
      const tex = D.vesselTex(kind, this.cfg.porcelain);
      const lay = D.vesselLayout(pw, ph, kind);
      if (p.img && p.img.scene && p.img.scene.sys) { p.img.setTexture(tex); p.img.setDisplaySize(pw, ph); p.img.setAlpha(1); }
      p.vesselKey = tex; p.vesselKind = kind;
      // 熱炒／炒飯／涼拌：食物置中佔 inset 0.70。蒸籠／湯／砂鍋：坐在內緣井，前緣 overlay 擋住食物下緣。
      const brTex = D.brothTex(rec) || D.brothTex(dish);
      if (brTex) {
        const br = this.add.image(p.x, p.y, brTex).setDepth(40.5);
        br.setDisplaySize(pw, ph);
        p.broth = br;
      }
      const im = this.add.image(p.x + lay.foodDx, p.y + lay.foodDy, dish.img).setDepth(41);
      im.setScale(lay.wellRx ? wellFoodScale(im, lay) : foodScale(im, lay.foodW, lay.foodH, 1));
      if (dish.q === '半熟') im.setTint(0xd8e0d0); if (dish.q === '過熟') im.setTint(0xb07a55);
      p.food = im;
      if (lay.wellRx) {
        const c = clipWellLayers(this, p.x, p.y, lay, p.broth, im);
        p.wellGfx = c.wellGfx; p.foodGfx = c.foodGfx;
      }
      if (lay.front) {
        const fr = this.add.image(p.x, p.y, lay.front).setDepth(42);
        fr.setDisplaySize(pw, ph);
        p.front = fr;
      }
      p.sIcon = null;
      const nm = rec ? rec.name : '亂炒一通';
      if (!stacked) {
        const col = dish.wokhei ? '#ffb02e' : dish.q === '完美' ? '#ffd166' : '#fff3d6';
        const maxW = (p.sp || pw) - 6;
        p.lbl = nameBar(this, p.x, this.L.passTop + 12, nm, 16, { depth: 44, color: col, h: 22, padX: 10, maxW });
      }
      this.tweens.add({ targets: im, scale: { from: im.scale * 0.85, to: im.scale }, duration: 200, ease: 'Back.out' });
      if (dish.q === '完美') { this.glitter.explode(16, p.x, p.y - 10); this.floatTxt('完美！', p.x, Math.min(p.y - 20, this.L.passTop + 18), '#4ade80'); }
      if (dish.wokhei) { this.goldDust.explode(18, p.x, p.y - 10); p.food.setTint(0xffe9a8); }
      Sfx.plate();
      this.markHint('plate');
      this.lessonEvent('plate');
    }
    clearPlate(p) {
      p.dish = null; if (p.food) p.food.destroy(); if (p.sIcon) p.sIcon.destroy(); if (p.lbl) p.lbl.destroy(); if (p.front) p.front.destroy(); if (p.broth) p.broth.destroy(); if (p.wellGfx) p.wellGfx.destroy(); if (p.foodGfx) p.foodGfx.destroy();
      p.food = p.sIcon = p.lbl = p.front = p.broth = p.wellGfx = p.foodGfx = null; p.vesselKind = null;
      if (p.img && p.img.scene && p.img.scene.sys) { p.img.setTexture('plate'); p.img.setDisplaySize(p.pw || 100, p.ph || 62); p.img.setAlpha(1); }
      p.vesselKey = 'plate';
    }
    clearWok(w) {
      this.tweens.killTweensOf([w.cont, w.foodLayer]);
      w.cont.y = w.y; w.cont.angle = 0;
      w.food = null; w.burnt = false; w.foodLayer.removeAll(true); w.foodLayer.setVisible(true); w.foodLayer.setScale(1); w.foodLayer.angle = 0; w.imgs = null; w.sIcon = null; w.sIcons = [];
      w.wokImg.clearTint(); w.warn.setVisible(false); w.bar.clear(); w.smoke.stop(); w.steam.stop(); w.glow.setAlpha(0); this.drawKnob(w);
    }
    dumpWok(w) {
      const food = w.food, burnt = w.burnt, key = food ? (D.dishKey('wok', food.ing, food.season) || food.ing) : null;
      this.clearWok(w); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (burnt) this.markHint('burn');
      if (food) { if (!burnt) this.mistake(key, 'waste'); this.chargeWaste(D.WASTE.ofDish(key, burnt, !D.DISH[key]), burnt ? D.WASTE.scoreBurnt : D.WASTE.scoreDish); }
      this.lessonEvent('dump');
    }

    // ---------- 炸鍋 ----------
    fryLoad(k, fr0) {
      const fr = fr0 || this.fryer;
      if (!D.ING[k].fry) { this.say(`${D.ING[k].name}不適合油炸`, fr.x, fr.y - 120); return false; }
      if (fr.food) { this.say(fr.burnt ? '先把焦掉的倒掉' : '炸籃裡已經有東西了', fr.x, fr.y - 120); return false; }
      const ing = D.ING[k], wm = this.winMul() * (1 + 0.2 * (this.cfg.fryTemp || 0)), t = ing.t * 1.15;
      fr.food = { ing: k, p: 0, season: null, shakes: 0, t, pEnd: 1 + (5.5 * wm) / t };
      fr.food.pBurn = fr.food.pEnd + 3.6 / t;
      fr.foodL.removeAll(true);
      const mk = (s) => { const im = this.add.image(0, 0, s); im.setScale((128 * fr.sz) / im.width); fr.foodL.add(im); return im; };
      fr.imgs = { raw: mk(`${k}_raw`), ok: mk(`${k}_fried`), burnt: mk(`${k}_burnt`) };
      fr.imgs.ok.setAlpha(0); fr.imgs.burnt.setAlpha(0);
      fr.foodL.setVisible(true);
      fr.state = 'loaded'; Sfx.drop();
      this.markHint('drag');
      this.lessonEvent('ing');
      return true;
    }
    fryTap(fr0) {
      const fr = fr0 || this.fryer, f = fr.food;
      if (!f) { this.say('先把食材拖進炸籃', fr.x, fr.y - 120); return; }
      if (fr.burnt) { this.say('炸焦了！拖去垃圾桶', fr.x, fr.y - 120); Sfx.bad(); return; }
      if (fr.state === 'loaded' || (fr.state === 'up' && f.p < 0.8)) return this.fryDown(fr);
      if (fr.state === 'frying') return this.fryUp(fr);
      if (fr.state === 'up' && f.shakes >= 3 && f.p >= 0.8) {
        // v6：甩完油後「點一下」不再自動裝盤（常常誤觸）→ 要自己拖到盤子上；買了「自動裝盤」才會點一下就裝
        if (!this.cfg.autoPlate) { this.say('拖到盤子上裝盤', fr.x, fr.y - 120); return; }
        const pl = this.resolvePlate();
        if (pl && !pl.dish) { this.plateFry(pl, fr); return; }
        this.say('出菜盤滿了', fr.x, fr.y - 120); return;
      }
      if (fr.state === 'up') { // 甩油
        f.shakes++;
        this.tweens.killTweensOf(fr.basket);
        fr.basket.setPosition(fr.upPos.x, fr.upPos.y);
        this.tweens.add({ targets: fr.basket, x: fr.upPos.x + 16, angle: { from: -6, to: 6 }, duration: 70, yoyo: true, repeat: 1, onComplete: () => fr.basket.setAngle(0) });
        fr.drips.explode(10, fr.upPos.x - 10 * fr.sz, fr.upPos.y + 40 * fr.sz);
        Sfx.drip(); this.time.delayedCall(60, () => Sfx.drip());
        if (f.shakes === 3) { this.floatTxt('瀝乾了！酥脆！', fr.x, fr.y - 130, '#4ade80'); this.markHint('fry_f_shake'); this.lessonEvent('shake'); }
      }
    }
    fryDown(fr0) {
      const fr = fr0 || this.fryer; fr.state = 'frying';
      this.tweens.killTweensOf(fr.basket);
      fr.basket.setDepth(45); fr.oilFront.setVisible(true);
      this.tweens.add({ targets: fr.basket, x: fr.downPos.x, y: fr.downPos.y, duration: 220, ease: 'Quad.in' });
      fr.temp = Math.max(0.2, fr.temp - 0.18);
      Sfx.fryDrop(); this.oil.explode(18, fr.potX, fr.potY - 50); this.foam.explode(16, fr.potX, fr.potY - 50);
      fr.bubbles.start();
      this.markHint('fry_f_drop'); this.markHint('fry_f_drop2');
      this.lessonEvent('fdown');
    }
    fryUp(fr0) {
      const fr = fr0 || this.fryer; fr.state = 'up';
      this.tweens.killTweensOf(fr.basket);
      fr.basket.setDepth(73); fr.oilFront.setVisible(false);
      this.tweens.add({ targets: fr.basket, x: fr.upPos.x, y: fr.upPos.y, duration: 220, ease: 'Back.out' });
      fr.bubbles.stop(); Sfx.fryLift();
      fr.drips.explode(14, fr.upPos.x - 10 * fr.sz, fr.upPos.y + 40 * fr.sz);
      if (fr.food.p >= 1 && fr.food.p <= fr.food.pEnd) { this.floatTxt('金黃酥脆！', fr.x, fr.y - 130, '#ffd166'); this.glitter.explode(16, fr.upPos.x, fr.upPos.y); }
      this.markHint('fry_f_lift'); this.markHint('fry_f_wait');
      this.lessonEvent('fup');
    }
    frySeason(s, fr0) {
      const fr = fr0 || this.fryer, f = fr.food;
      if (!f || fr.burnt) { this.say('先炸好再調味', fr.x, fr.y - 120); return false; }
      if (fr.state !== 'up') { this.say('起鍋後再撒！', fr.x, fr.y - 120); return false; }
      if (f.season) { this.say('已經調味過了', fr.x, fr.y - 120); return false; }
      f.season = s;
      const ic = this.add.image(36 * fr.sz, -20 * fr.sz, s); ic.setScale((40 * fr.sz) / ic.width); fr.foodL.add(ic);
      Sfx.season(); this.glitter.explode(20, fr.upPos.x, fr.upPos.y);
      this.markHint('fry_f_season');
      this.lessonEvent('season');
      return true;
    }
    plateFry(p, fr0) {
      const fr = fr0 || this.fryer, f = fr && fr.food;
      if (!fr || !f) return false;
      if (fr.burnt) { this.say('焦掉了，倒進垃圾桶', fr.x, fr.y - 120); return false; }
      p = this.resolvePlate(p);
      if (!p || p.dish) { this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '這個盤子有菜了', (p || this.plates[0]).x, (p || this.plates[0]).y - 60); return false; }
      if (f.p < 0.8) { this.say('還沒炸熟！', fr.x, fr.y - 120); return false; }
      if (!this.havePlate()) return false;
      const q = f.p < 1 ? '半熟' : f.p <= f.pEnd ? '完美' : '過熟';
      const key = D.dishKey('fryer', f.ing, f.season);
      this.putOnPlate(p, { key, ing: f.ing, season: f.season, q, tosses: 3, wokhei: false, greasy: f.shakes < 3, img: `${f.ing}_fried`, unknown: !D.DISH[key], fried: true });
      this.clearFry(fr);
      this.markHint('fry_f_plate');
      return true;
    }
    clearFry(fr0) {
      const fr = fr0 || this.fryer;
      this.tweens.killTweensOf(fr.basket); fr.basket.setPosition(fr.upPos.x, fr.upPos.y); fr.basket.setAngle(0);
      fr.food = null; fr.burnt = false; fr.state = 'empty'; fr.foodL.removeAll(true); fr.foodL.setVisible(true); fr.imgs = null;
      fr.bubbles.stop(); fr.bar.clear(); fr.tip.setText(''); fr.bImg.clearTint();
      fr.basket.setDepth(73); fr.oilFront.setVisible(false);
    }
    dumpFry(fr0) {
      const fr = fr0 || this.fryer, food = fr && fr.food, burnt = fr && fr.burnt, key = food ? (D.dishKey('fryer', food.ing, food.season) || food.ing) : null;
      this.clearFry(fr); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (food) { if (!burnt) this.mistake(key, 'waste'); this.chargeWaste(D.WASTE.ofDish(key, burnt, !D.DISH[key]), burnt ? D.WASTE.scoreBurnt : D.WASTE.scoreDish); }
      this.lessonEvent('dump');
    }
    trashPlate(p) {
      const dish = p.dish, vk = p.vesselKind || 'plate'; this.clearPlate(p); Sfx.trash(); if (dish) this.plateDirty(vk);
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (dish) this.mistake(dish.key, 'waste');
      if (dish) this.chargeWaste(D.WASTE.ofDish(dish.key, false, dish.unknown), dish.unknown ? D.WASTE.scoreDish : D.WASTE.scoreDish);
    }
    trashBeer(b) {
      const key = b.draft ? 'd_draft' : 'beer';
      this.clearBeer(b); Sfx.trash();
      this.chargeWaste(D.WASTE.ofDrink(key), D.WASTE.scoreIng);
    }
    trashItem(it) {
      Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      let amt = D.WASTE.ofIng(it), sc = D.WASTE.scoreIng;
      if (it === 'oil') amt = D.WASTE.ofOil();
      else if (D.SEASON[it]) amt = D.WASTE.ofSeason();
      else if (D.DISH[it] && D.DISH[it].drink) amt = D.WASTE.ofDrink(it);
      else if (it === 'beer') amt = D.WASTE.ofDrink('beer');
      this.chargeWaste(amt, sc);
    }

    // ---------- 啤酒 ----------
    takeStock() {
      if (this.drinkStock === undefined) this.drinkStock = this.cfg.drinkStock || 8;
      if (this.drinkStock <= 0) {
        if (!this.restockT) this.restockT = this.cfg.restock || 5;
        this.say('補貨中…再等一下', W / 2, this.L.workTop + 80);
        this.refreshStockLbl();
        return false;
      }
      this.drinkStock--;
      if (this.drinkStock <= 0) this.restockT = this.cfg.restock || 5;
      this.refreshStockLbl();
      return true;
    }
    refreshStockLbl() {
      const n = this.drinkStock, wait = this.restockT > 0 && n <= 0;
      const t = wait ? '補貨中…' : `庫存 ${n}`;
      if (this.stockLbl) this.stockLbl.setText(t);
      const crate = this.fridgeArt && this.fridgeArt.lv < 1;
      if (this.tools && this.tools.beer && this.tools.beer.lbl) this.tools.beer.lbl.setText(wait ? '補貨中' : (crate ? '啤酒箱' : '啤酒'));
      if (this.tools && this.tools.d_soda && this.tools.d_soda.lbl) this.tools.d_soda.lbl.setText(wait ? '補貨中' : (crate ? '汽水箱' : (D.DISH.d_soda && D.DISH.d_soda.name) || '汽水'));
    }
    placeBeer(b) {
      if (b.state === 'pouring') { this.say('這裡正在倒生啤', b.x, b.y - 80); return false; }
      if (b.state) { this.say('這裡已經有啤酒了', b.x, b.y - 80); return false; }
      if (!this.takeStock()) return false;
      b.state = 'closed'; b.drink = 'beer'; b.draft = null;
      b.img = this.add.image(b.x, b.y, 'beer').setDepth(44);
      this.fitSlotDrink(b.img, b); this.addToView('drinks', b.img); this.syncSlotZone(b);
      const destY = b.img.y;
      this.tweens.add({ targets: b.img, y: { from: destY - 40, to: destY }, duration: 220, ease: 'Bounce.out' });
      Sfx.clang(); this.markHint('beer');
      if (this.cfg.beertower) this.time.delayedCall(350, () => b.state === 'closed' && this.openBeer(b));
      return true;
    }
    placeSoda(b) {
      if (b.state === 'pouring') { this.say('這裡正在倒生啤', b.x, b.y - 80); return false; }
      if (b.state) { this.say('這裡已經有飲料了', b.x, b.y - 80); return false; }
      if (!this.takeStock()) return false;
      b.state = 'open'; b.drink = 'd_soda'; b.draft = null;
      b.img = this.add.image(b.x, b.y, 'd_soda').setDepth(44);
      this.fitSlotDrink(b.img, b); this.addToView('drinks', b.img); this.syncSlotZone(b);
      const destY = b.img.y;
      this.tweens.add({ targets: b.img, y: { from: destY - 40, to: destY }, duration: 220, ease: 'Bounce.out' });
      Sfx.clang(); this.markHint('beer');
      return true;
    }
    openBeer(b) {
      if (b.state === 'pouring') { this.say('還在倒生啤', b.x, b.y - 80); return false; }
      if (b.drink === 'd_soda') { this.say('汽水不用開瓶', b.x, b.y - 80); return false; }
      if (b.state !== 'closed') { this.say(b.state ? '已經開了' : '先拿啤酒過來', b.x, b.y - 80); return false; }
      b.state = 'open'; b.img.setTexture('beer_open');
      this.fitSlotDrink(b.img, b); this.syncSlotZone(b);
      const top = b.img.y - b.img.displayHeight;
      Sfx.pop(); this.foam.explode(26, b.x, top + 24);
      const cap = this.add.circle(b.x, top + 18, 7, 0xd4a017).setDepth(80).setStrokeStyle(2, 0x3a1606);
      this.tweens.add({ targets: cap, x: b.x + rnd(-80, 80), y: top - 110, angle: 720, duration: 380, ease: 'Quad.out', onComplete: () => this.tweens.add({ targets: cap, y: b.y + 30, alpha: 0, duration: 300, onComplete: () => cap.destroy() }) });
      this.floatTxt('啵！', b.x, top - 20, '#fffdf0');
      this.markHint('open');
      return true;
    }
    clearBeer(b) {
      if (this.draft && (this.draft.slot === b || b.state === 'pouring')) {
        const t = this.draft;
        t.pouring = false; t.f = 0;
        this.draftClearRefs();
        if (t.tap) t.tap.clearTint();
      }
      b.state = null; b.draft = null; b.drink = null;
      if (b.img) { b.img.destroy(); b.img = null; }
      if (b.zone && b.zoneW) { b.zone.setSize(b.zoneW, b.zoneH); b.zone.setPosition(b.x, b.y); }
    }

    // ---------- 上菜 ----------
    serve(table, dish, onOk, src) {
      const party = table.party;
      if (!party || party.state !== 'wait') { this.say(table.dirty ? '這桌還沒收拾' : '這桌沒有客人', table.x, this.L.tableY - 40); return false; }
      const key = dish.key;
      const k = party.order.findIndex((o, i) => o === key && !party.got[i]);
      if (this.cfg.banquet && k !== party.got.indexOf(false)) {
        this.say('辦桌先上' + D.DISH[party.order[party.got.indexOf(false)]].name, table.x, this.L.tableY - 40);
        return false;
      }
      if (k < 0) {
        const wantSameIng = !dish.beer && party.order.some((o, i) => !party.got[i] && D.DISH[o].ing === dish.ing);
        const wantTap = party.order.some((o, i) => o === 'd_draft' && !party.got[i]);
        const wantBot = party.order.some((o, i) => o === 'beer' && !party.got[i]);
        const served = D.DISH[key];
        const msg = dish.unknown ? '這道菜不在菜單上！' : wantSameIng ? '調味不對！看清楚點菜單'
          : (key === 'beer' && wantTap && !wantBot) ? '這桌點的是生啤酒，請用拉霸倒'
          : (served && served.tap && wantBot && !wantTap) ? '這桌點的是瓶裝啤酒'
          : '這桌沒點這個';
        this.say(msg, table.x, this.L.tableY - 40);
        this.wrongDish(party, table, dish);
        return false;
      }
      const next = this.nextParty(), inOrder = next === party;
      party.got[k] = true;
      const st = this.st, d = D.DISH[key];
      let mult = (this.cfg.priceMul || 1) * (1 - (party.tipCut || 0));
      const tags = [];
      if (!dish.beer) {
        if (dish.q === '完美') { st.perfect++; } else if (dish.q === '半熟') mult *= 0.7; else mult *= 0.75;
        if (dish.station !== 'fryer' && dish.station !== 'cold' && dish.tosses < ((D.ING[dish.ing] || {}).toss || 2) && !dish.fried) mult *= 0.85;
        if (dish.greasy) { mult *= 0.85; tags.push('油膩'); }
        if (dish.fried) st.fried++;
        if (dish.season) st.season++;
      } else {
        st.beer++;
        if (d && !d.tap && this.cfg.cold) { mult *= 1 + this.cfg.cold; tags.push('冰鎮'); }
        if (dish.draft === 'perfect') { mult *= 1 + D.DRAFT.tip; tags.push('生啤'); } else if (dish.draft === 'low') mult *= 0.85;
      }
      if (party.pat / party.patMax > 0.6) mult *= 1.1;
      if (this.mode === 'day' && this.cfg.event && this.cfg.event.tipAdd) mult *= 1 + this.cfg.event.tipAdd;
      // 照點單順序：最早入座、還沒上齊的那一桌是「下一桌」
      if (inOrder && this.mode === 'day') { mult *= 1.1; st.inOrder++; tags.push('照順序'); }
      const wait = st.time - Math.max(party.seatT, party.lastServeT || 0);
      if (D.technique(dish, wait)) st.technique = (st.technique || 0) + 1;
      st.waitSum += st.time - Math.max(party.seatT, party.lastServeT || 0); st.waitN++; party.lastServeT = st.time;
      if (!dish.beer) st.food++;
      // 每上一道菜，這桌耐心回補 35%
      if (this.mode === 'day' && !this.cfg.banquet) party.pat = Math.min(party.patMax, party.pat + party.patMax * 0.35);
      if (st.time - st.lastServe < 8) st.combo++; else st.combo = 1;
      st.lastServe = st.time; st.maxCombo = Math.max(st.maxCombo, st.combo);
      mult *= 1 + 0.08 * Math.min(10, st.combo - 1);
      const dp = this.mode === 'day' ? (d.beer ? D.drinkPrice(key, this.cfg.chilled, this.cfg.mastery) : D.priceOf(key, this.cfg.mastery)) : d.price;   // v6：步驟計價 × 熟練度；飲料常溫 8 折
      const base = Math.round((dp * mult) / 5) * 5;
      const bonus = dish.wokhei ? Math.round((dp * 0.25 * (this.cfg.priceMul || 1)) / 5) * 5 : 0;
      st.served++; st.xp += dish.q === '完美' ? 4 : 3; if (dish.wokhei) st.xp += 1;
      onOk();
      // 菜裝在盤子上飛到桌上，留在桌上給客人吃
      const pw0 = 60, ph0 = 44;
      const topY = this.L.tableTopY != null ? this.L.tableTopY : this.L.tableY - 16;
      const lipY = this.L.tableLipY != null ? this.L.tableLipY : this.L.tableY + 16;
      const surf = Math.max(18, lipY - topY);
      const tx = table.x, ty = topY + surf * 0.55;
      const fly = this.add.container(src.x, src.y - 20).setDepth(24);
      if (dish.beer) { const tex = (d && d.tap) || dish.draft ? 'draft_mug' : (d && d.drink ? dish.key : 'beer_open'); const b = this.add.image(0, -14, tex); b.setScale(Math.min(58, ph0 + 14) / b.height); fly.add(b); }
      else {
        const plated = addPlated(this, 0, 0, d, { w: pw0, h: ph0, img: dish.img });
        fly.add(plated);
      }
      this.tweens.add({ targets: fly, x: tx, y: ty, duration: 260, ease: 'Quad.out' });
      fly.beer = !!(d && d.beer);
      table.food.push(fly);
      this.layoutTableFood(table, fly);
      if (this.mode === 'day') {
        // 錢先記在這桌的帳上，客人吃完會把錢留在桌上（點一下收錢）
        const regB = party.reg ? 1 + D.regularBonus(party.reg.aff) : 1;
        const amt = Math.round(((base + bonus) * regB) / 5) * 5;
        party.bill = (party.bill || 0) + amt;
        this.floatTxt(`+$${base}${dish.q === '完美' ? ' 完美' : ''}${inOrder ? ' 照順序' : ''}${tags.includes('冰鎮') ? ' 冰鎮' : ''}`, table.x, this.L.tableY - 150, '#ffd166', 28);
        if (bonus) this.time.delayedCall(260, () => { this.floatTxt(`鑊氣 +$${bonus}`, table.x, this.L.tableY - 200, '#ff9a1f', 34); this.goldDust.explode(24, table.x, this.L.tableY - 120); });
        if (party.perfectAll !== false && dish.q !== '完美' && !dish.beer) party.perfectAll = false;
        if (!dish.beer) { party.nServed = (party.nServed || 0) + 1; if (dish.q === '完美') party.nPerf = (party.nPerf || 0) + 1; }
        (party.srv = party.srv || []).push({ k: key, q: dish.q, beer: !!dish.beer, wok: !!bonus });   // 結算「客人留言」用
        if (party.chal && party.chal.type === 'fire' && !dish.beer && (d.station || 'wok') === 'wok') { if (bonus) party.chal.ok = true; else if (!party.chal.ok) party.chal.miss = true; }
        if (!dish.beer && dish.q !== '完美') this.mistake(key, 'meh');
        if (bonus) st.tipIn = (st.tipIn || 0) + bonus;
        if (!dish.beer) { const ds = (st.dishStats = st.dishStats || {}); ds[key] = ds[key] || { n: 0, perfect: 0 }; ds[key].n++; if (dish.q === '完美') ds[key].perfect++; }
      } else this.practiceReport(dish);
      if (st.combo >= 2) { this.comboTxt.setText(`連擊 x${st.combo}`).setAlpha(1).setScale(1.4); this.tweens.add({ targets: this.comboTxt, scale: 1, duration: 200, ease: 'Back.out' }); this.tweens.add({ targets: this.comboTxt, alpha: 0, delay: 1300, duration: 400 }); Sfx.combo(st.combo); }
      if (dish.beer) { Sfx.cheers(); this.floatTxt(dish.draft === 'perfect' ? '生啤讚！' : '乾杯！', table.x, this.L.tableY - 190, '#ffd166'); this.foam.explode(12, tx, ty - 20); this.drinkServed(party, table); }
      this.hearts.explode(12, table.x, this.L.seatY - 90);
      this.markHint(dish.beer ? (dish.draft ? 'draftserve' : 'beerserve') : 'serve');
      this.refreshTicket(party);
      if (party.got.every(Boolean)) this.startEating(party);
      this.refreshOrderMarks();
      this.lessonEvent('serve');
      return true;
    }
    // v7.0.24：每個角色吃姿圖上「眼睛到下巴」的範圍（原圖 px：左、右、上、下），用來避免桌上的菜蓋住臉
    faceBoxRows(c) {
      const F = {
        office: [118, 196, 150, 206], auntie: [120, 200, 160, 224], taike: [112, 196, 150, 212], student: [112, 190, 160, 232],
        grandpa: [104, 196, 140, 226], worker: [110, 196, 140, 214], lady: [112, 196, 150, 214], uncle: [110, 200, 146, 214],
        granny: [112, 196, 150, 232], tourist: [110, 196, 146, 214], kid: [112, 200, 156, 228], lizhang: [104, 196, 136, 222],
        coach: [112, 196, 146, 214], engineer: [112, 196, 150, 214], newres: [116, 196, 160, 236], jptour: [112, 196, 150, 220],
        exch: [112, 196, 150, 220],
      };
      return F[c] || [104, 204, 140, 236];
    }
    textureContour(q) {
      const cache = (this._contour728 = this._contour728 || new WeakMap());
      const src = q.texture && q.texture.getSourceImage && q.texture.getSourceImage();
      if (!src || !src.width || !src.height) return null;
      if (cache.has(src)) return cache.get(src);
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const rows = [];
      for (let y = 0; y < c.height; y++) {
        let a = -1, b = -1;
        for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 16) { if (a < 0) a = x; b = x; }
        if (a >= 0) rows.push([y, a, b + 1]);
      }
      cache.set(src, rows);
      return rows;
    }
    foodContour(f) {
      const ck = f.scaleX + ',' + f.scaleY;
      if (f._contour728 && f._contour728Key === ck) return f._contour728;
      const spans = [];
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const walk = (q, root) => {
        if (!root && !q.visible) return;
        if (q.list) { q.list.forEach((ch) => walk(ch, false)); return; }
        if (!q.texture || q.type === 'Graphics') return;
        let rows = null;
        try { rows = this.textureContour(q); } catch (e) { rows = null; }
        if (!rows) return;
        const m = q.getWorldTransformMatrix();
        for (const [y, a, b] of rows) {
          const ax = m.getX(a - q.displayOriginX, y - q.displayOriginY) - f.x;
          const ay = m.getY(a - q.displayOriginX, y - q.displayOriginY) - f.y;
          const bx = m.getX(b - q.displayOriginX, y + 1 - q.displayOriginY) - f.x;
          const by = m.getY(b - q.displayOriginX, y + 1 - q.displayOriginY) - f.y;
          const sp = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)];
          spans.push(sp);
          x0 = Math.min(x0, sp[0]); x1 = Math.max(x1, sp[1]); y0 = Math.min(y0, sp[2]); y1 = Math.max(y1, sp[3]);
        }
      };
      walk(f, true);
      if (!spans.length) {
        const b = f.getBounds();
        x0 = b.left - f.x; x1 = b.right - f.x; y0 = b.top - f.y; y1 = b.bottom - f.y;
        spans.push([x0, x1, y0, y1]);
      }
      // 合併到 2px 的橫條，保留外輪廓
      const merged = new Map();
      for (const sp of spans) {
        const k0 = Math.floor((sp[2] - y0) / 2), k1 = Math.floor((sp[3] - y0 - 0.001) / 2);
        for (let k = k0; k <= k1; k++) {
          const yy0 = y0 + k * 2, yy1 = Math.min(y1, yy0 + 2);
          const z = merged.get(k);
          if (z) { z[0] = Math.min(z[0], sp[0]); z[1] = Math.max(z[1], sp[1]); }
          else merged.set(k, [sp[0], sp[1], yy0, yy1]);
        }
      }
      const out = { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, spans: [...merged.values()] };
      // 只有載入完成的圖才快取
      f._contour728 = out; f._contour728Key = ck;
      return out;
    }
    layoutTableFood(table, flying) {
      // v7.0.28：菜和飲料維持原尺寸，整樣都放在自己的桌面上，分前後排、交錯排滿整桌。
      // 放不下的才隱藏；有上菜就至少顯示一道菜（只有飲料時顯示一杯）。
      const foods = (table.food || []).filter((f) => f && f.active);
      const L = this.L;
      const topY = L.tableTopY != null ? L.tableTopY : L.tableY - 16;
      const lipY = L.tableLipY != null ? L.tableLipY : L.tableY + 16;
      const tw = L.tableW || 160;
      foods.forEach((f) => {
        if (f.baseSX == null) { f.baseSX = f.scaleX; f.baseSY = f.scaleY; }
        f.setScale(f.baseSX, f.baseSY);
        f.setVisible(true);
      });
      if (!foods.length) return;

      // 實際桌面每一列的左右範圍
      const img = table.img;
      let tableRows = new Map();
      let imgW = tw, imgH = L.tableH || 120, imgLeft = table.x - tw / 2, imgBottom = L.tableBottomY || 425;
      if (img && img.texture) {
        imgW = img.displayWidth; imgH = img.displayHeight;
        imgLeft = img.x - img.originX * imgW; imgBottom = img.y;
        try { (this.textureContour(img) || []).forEach((r) => tableRows.set(r[0], r)); } catch (e) { tableRows = new Map(); }
      }
      const src = img && img.texture && img.texture.getSourceImage();
      const sh = src && src.height || 1, sw = src && src.width || 1;
      const imgTop = imgBottom - imgH;
      const edges = new Map();
      const edgeAt = (y) => {
        const row = Math.floor((y - imgTop) / imgH * sh);
        if (edges.has(row)) return edges.get(row);
        const r = tableRows.get(row);
        let v;
        if (r) v = [imgLeft + r[1] / sw * imgW + 1, imgLeft + r[2] / sw * imgW - 1];
        else if (tableRows.size) v = [table.x + 999, table.x - 999];
        else v = [table.x - tw * 0.34, table.x + tw * 0.34];
        edges.set(row, v);
        return v;
      };

      const faces = [];
      ((table.party && table.party.members) || []).forEach((m) => {
        if (!m || !m.active || !m.texture) return;
        const sc = m.scaleY, H = m.height || 480;
        const fx = (c) => m.x + (c - m.width * m.originX) * m.scaleX;
        const fy = (r) => m.y + (r - H * m.originY) * sc;
        const fb = this.faceBoxRows(m.charId);
        faces.push([fx(fb[0]), fx(fb[1]), fy(fb[2]), fy(fb[3])]);
        if (m.charId === 'kid') faces.push([fx(132), fx(180), fy(194), fy(222)]);
      });

      const items = foods.map((f, i) => {
        const c = this.foodContour(f);
        return { f, i, c, w: c.w, h: c.h };
      });
      const placeCache = new Map();
      const slot = (o, row) => {
        const key = o.i + ':' + row;
        if (placeCache.has(key)) return placeCache.get(key);
        const c = o.c;
        const top = row === 'back' ? topY + 2 : lipY - 1.5 - c.h;
        let lo = -Infinity, hi = Infinity;
        if (top < topY + 0.5 || top + c.h > lipY - 0.5) { placeCache.set(key, null); return null; }
        for (const sp of c.spans) {
          // 桌面越往前越寬，取這一條最上緣
          const yy = top + (sp[2] - c.y0);
          const e = edgeAt(yy);
          lo = Math.max(lo, e[0] - (sp[0] - c.x0));
          hi = Math.min(hi, e[1] - (sp[1] - c.x0));
        }
        const v = lo <= hi ? { o, row, top, lo, hi } : null;
        placeCache.set(key, v);
        return v;
      };

      const pack = (slots, gap) => {
        const ps = [];
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          let x = s.lo;
          if (i > 0) x = Math.max(x, ps[i - 1] + slots[i - 1].o.w + gap);
          if (x > s.hi + 0.001) return null;
          ps.push(x);
        }
        return ps;
      };
      const hitFace = (s, x) => faces.some((q) => x < q[1] && x + s.o.w > q[0] && s.top < q[3] && s.top + s.o.h > q[2]);
      const arrange = (seq, required) => {
        let best = null;
        const patterns = seq.length === 1 ? [1] : [0, 1, 2, 3];
        for (const pat of patterns) {
          let rows = seq.map((o, j) => {
            if (pat < 2) return ((j + pat) % 2 === 0) ? 'back' : 'front';
            if (pat === 2) return o.f.beer ? 'back' : 'front';
            return o.f.beer ? 'front' : 'back';
          });
          const slots = seq.map((o, j) => slot(o, rows[j]));
          if (slots.some((s) => !s)) continue;
          // 先試不重疊，再允許前後排少量交疊
          let gap = null, ps = null;
          for (const g of [3, 0, -4, -8, -12]) {
            ps = pack(slots, g);
            if (ps) { gap = g; break; }
          }
          if (!ps) continue;
          if (slots.length > 1) {
            for (let g = Math.max(gap, 3) + 2; g <= 15 && gap >= 3; g += 2) {
              const trial = pack(slots, g);
              if (!trial) break;
              ps = trial; gap = g;
            }
          }
          // 整組盡量置中
          let shift = Infinity;
          slots.forEach((s, j) => { shift = Math.min(shift, s.hi - ps[j]); });
          const left = ps[0], right = ps[ps.length - 1] + slots[slots.length - 1].o.w;
          let move = Math.max(0, Math.min(shift, table.x - (left + right) / 2));
          let cand = ps.map((x) => x + move);
          if (slots.some((s, j) => hitFace(s, cand[j]))) {
            let found = null;
            for (let k = 0; k <= 20; k++) {
              const tr = ps.map((x) => x + shift * k / 20);
              if (!slots.some((s, j) => hitFace(s, tr[j]))) { found = tr; break; }
            }
            if (found) cand = found;
            else if (!required) continue;
          }
          let overlap = 0;
          const covered = slots.map(() => 0);
          for (let a = 0; a < slots.length; a++) for (let b = a + 1; b < slots.length; b++) {
            const ox = Math.max(0, Math.min(cand[a] + slots[a].o.w, cand[b] + slots[b].o.w) - Math.max(cand[a], cand[b]));
            const oy = Math.max(0, Math.min(slots[a].top + slots[a].o.h, slots[b].top + slots[b].o.h) - Math.max(slots[a].top, slots[b].top));
            overlap += ox * oy;
            // 後排在後面；同一排時右邊的畫在上面
            const behind = slots[a].row === 'front' && slots[b].row === 'back' ? b : a;
            covered[behind] += ox * oy;
          }
          if (slots.some((s, j) => covered[j] > s.o.w * s.o.h * (s.o.f.beer ? 0.28 : 0.25))) continue;
          const rowTypes = new Set(slots.map((s) => s.row)).size;
          const score = overlap * 3 + (slots.length > 1 && rowTypes < 2 ? 120 : 0);
          if (!best || score < best.score) best = { slots, ps: cand, score, overlap };
        }
        return best;
      };

      const dishes = items.filter((o) => !o.f.beer), drinks = items.filter((o) => o.f.beer);
      const priority = [];
      const addP = (o) => { if (o && !priority.includes(o)) priority.push(o); };
      addP(dishes[0]); addP(drinks[0]);
      items.forEach(addP);

      let chosen = [], plan = null;
      const trySet = (set, required) => {
        // 嘗試數種左右順序，選重疊最少的排列
        const base = set.slice().sort((a, b) => a.i - b.i);
        const orders = [base];
        const pushOrder = (arr) => {
          if (!orders.some((o) => o.length === arr.length && o.every((v, j) => v === arr[j]))) orders.push(arr);
        };
        if (base.length <= 4) {
          const perm = (a, rest) => {
            if (!rest.length) { pushOrder(a); return; }
            rest.forEach((v, j) => perm(a.concat([v]), rest.slice(0, j).concat(rest.slice(j + 1))));
          };
          perm([], base);
        } else {
          for (let j = 1; j < base.length; j++) pushOrder(base.slice(j).concat(base.slice(0, j)));
          pushOrder(base.slice().reverse());
          const ds = base.filter((o) => !o.f.beer), dr = base.filter((o) => o.f.beer);
          pushOrder(dr.concat(ds)); pushOrder(ds.concat(dr));
          if (dr.length) {
            const mid = Math.floor(ds.length / 2);
            pushOrder(ds.slice(0, mid).concat(dr, ds.slice(mid)));
          }
        }
        let best = null;
        for (const order of orders) {
          const p = arrange(order, required);
          if (p && (!best || p.score < best.score)) best = p;
          if (best && best.score === 0) break;
        }
        return best;
      };

      priority.forEach((o) => {
        if (chosen.length >= 6) return;
        const next = chosen.concat([o]);
        const p = trySet(next, chosen.length === 0);
        if (p) { chosen = next; plan = p; }
      });

      const put = (f, x, y, depth) => {
        f.setDepth(depth);
        this.tweens.killTweensOf(f);
        if (f === flying) this.tweens.add({ targets: f, x, y, duration: 260, ease: 'Quad.out' });
        else { f.x = x; f.y = y; }
      };
      const keep = new Set();
      if (plan) {
        plan.slots.forEach((s, j) => {
          const c = s.o.c, f = s.o.f;
          put(f, plan.ps[j] - c.x0, s.top - c.y0, s.row === 'back' ? 24 : 24.2 + j * 0.01);
          f.foodBase = s.top + c.h;
          f.foodRow = s.row;
          keep.add(f);
        });
      } else {
        // 保底：任何情況下都顯示一樣，優先顯示菜
        const o = priority[0], c = o.c;
        put(o.f, table.x - (c.x0 + c.x1) / 2, Math.max(topY + 1, lipY - 1.5 - c.h) - c.y0, 24);
        o.f.foodBase = lipY - 1.5;
        keep.add(o.f);
      }
      // 重新排列時，前一次仍在飛行的其他菜已由 put 放到最終位置
      foods.forEach((f) => f.setVisible(keep.has(f)));
      table.foodScale = 1;
      table.foodShown = keep.size;
    }
    chargeWaste(amt, scorePts) {
      // 教學／練習不扣；營業日扣錢（不會變成負的）並扣評分
      if (this.mode !== 'day') return;
      amt = Math.max(0, Math.round(amt || 0));
      const pts = (scorePts || D.WASTE.scoreIng) * ((this.cfg.event && this.cfg.event.mistakeMul) || 1);
      const pay = Math.min(amt, Math.max(0, this.st.earned));
      this.st.wasteN = (this.st.wasteN || 0) + 1;
      this.st.wasteScore = (this.st.wasteScore || 0) + pts;
      this.st.waste = (this.st.waste || 0) + pay;
      if (pay) { this.st.earned = Math.max(0, this.st.earned - pay); this.dirtyHud = true; Sfx.bad(); }
      const label = (pay ? `-$${pay} 食材損耗` : '食材損耗') + `  −${pts} 分`;
      const x = W / 2, y = this.L.workTop + 80;
      const t = T(this, x, y, label, 32, '#ff5a4f', { stroke: '#3a1606', strokeThickness: 7 }).setOrigin(0.5).setDepth(220);
      this.tweens.add({ targets: t, y: y - 50, alpha: { from: 1, to: 0 }, duration: 2000, delay: 250, ease: 'Cubic.out', onComplete: () => t.destroy() });
      if (!pay) Sfx.bad && Sfx.bad();
    }
    addMoney(v, x, y, label, color, size) {
      this.st.earned = Math.max(0, this.st.earned + v);
      this.floatTxt(label, x, y, color || (v >= 0 ? '#ffd166' : '#ff5a4f'), size || 30);
      if (v > 0) {
        Sfx.coin();
        const n = Math.min(7, 2 + Math.floor(v / 80));
        for (let i = 0; i < n; i++) {
          const c = this.add.image(x + rnd(-30, 30), y + 40 + rnd(-20, 20), 'coin').setDisplaySize(32, 32).setDepth(210);
          this.tweens.add({ targets: c, x: this.coinTarget.x, y: this.coinTarget.y, duration: 450 + i * 60, ease: 'Cubic.in', onComplete: () => { c.destroy(); if (this.hudMoney) this.tweens.add({ targets: this.hudMoney, scale: { from: 1.25, to: 1 }, duration: 120 }); } });
        }
      } else if (v < 0) Sfx.bad();
      this.dirtyHud = true;
    }
    practiceReport(dish) {
      const stars = dish.q === '完美' ? (dish.wokhei || dish.fried ? 3 : 2) : 1;
      const msg = `${dish.q}${dish.wokhei ? '＋鑊氣' : ''}${dish.greasy ? '（有點油）' : ''}　${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
      this.floatTxt(msg, W / 2, this.L.tableY - 230, '#ffd166', 32);
      this.lastGrade = { q: dish.q, wokhei: !!dish.wokhei, stars };
    }

    // ---------- 客人：排隊 → 入座 → 點餐 → 吃 → 離開 ----------
    setupSchedule() {
      this.schedule = [];
      if (this.mode !== 'day') return;
      const cfg = this.cfg;
      if (cfg.banquet) {
        const {tables,interval} = cfg.banquet;
        this.schedule = Array.from({length:tables}, (_,i) => .4 + i * interval);
        this.arrivalGap = interval;
        this.st.totalParties = tables;
        return;
      }
      const plan = D.arrivalPlan(cfg.day, cfg.rateMul || cfg.loc.rate || 1, this.st.len);
      this.schedule = plan.times;
      this.arrivalGap = plan.gap;
      this.st.totalParties = this.schedule.length;
    }
    // v6：客人比較常點你拿手的菜（熟練度星星越多越常點）；功夫菜少一點
    pickFood(foods) {
      const M = this.cfg.mastery || {}, w = foods.map((k) => (1 + D.MASTERY.orderW * (M[k] || 0)) * (D.DISH[k].kungfu ? 0.7 : 1) * (this.cfg.featured?.includes(k) ? 2 : 1));
      let r = Math.random() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < foods.length; i++) { r -= w[i]; if (r <= 0) return foods[i]; }
      return foods[foods.length - 1];
    }
    tableCap() { return D.TABLES[this.cfg.tableLv || 0].cap; }
    makeParty() {
      const cfg = this.cfg, C = D.curve, day = cfg.day || 1, cap = this.tableCap();
      const invite = !this.st.parties && cfg.invite;
      if (cfg.banquet || invite) {
        const order = (cfg.banquet || invite).menu.slice();
        const chars = invite ? invite.pair.map(id => D.REGULARS.find(g => g.id === id).char) :
          Array.from({length:cap}, (_,i) => D.CHARS[(i + this.st.parties * 2) % D.CHARS.length]);
        const pat = cfg.banquet ? cfg.banquet.limit : 80 * cfg.patMul;
        this.st.parties++;
        if (invite) this.regSeen = invite.pair.slice();
        return {size:chars.length, chars, order, got:order.map(() => false), pat, patMax:pat,
          qPat:C.queuePatience, state:'queue', members:[], t:-1, face:'w', bill:0, story:!!invite};
      }
      let size = cap === 1 ? 1 : clamp(1 + Math.floor(Math.pow(Math.random(), 0.8) * cap), 1, cap);
      const foods = cfg.menu.filter((k) => !D.DISH[k].beer);
      // 常客回訪（具名、記得最愛的菜）
      let reg = null;
      if (this.mode === 'day' && this.st.parties >= 1 && cfg.regulars && cfg.regulars.length) {
        const cand = cfg.regulars.filter((r) => !(this.regSeen || []).includes(r.id));
        const boost = cand.find((r) => r.boost);   // 評論家門檻卡關時，評論家比較常來
        const crit = cfg.event && cfg.event.forceCritic ? cand.find((r) => r.critic) : null;   // v6 評論家突擊
        if (crit && this.st.parties >= 3 && Math.random() < 0.5) reg = crit;
        else if (boost && Math.random() < 0.45) reg = boost;
        else if (cand.length && Math.random() < 0.3) reg = pick(cand);
        if (reg) {
          (this.regSeen = this.regSeen || []).push(reg.id); size = 1;
          // 好感夠高：帶朋友來（一桌坐得下才帶）
          if ((reg.aff || 0) >= D.FRIEND_AFF && cap >= 2 && Math.random() < 0.4) { size = Math.min(cap, 2 + (Math.random() < 0.4 ? 1 : 0)); reg.withFriends = true; } else reg.withFriends = false;
        }
      }
      const ev0 = this.mode === 'day' ? cfg.event : null;
      const big = !!(ev0 && ev0.bigGroups && !reg && (this.st.bigN || 0) < ev0.bigGroups && this.st.parties >= 3 && Math.random() < 0.35 && cap >= 2);
      if (big) { this.st.bigN = (this.st.bigN || 0) + 1; size = cap; }
      const used = [];
      const grp = !reg && size >= 2 && Math.random() < 0.45 ? pick(D.GROUPS.filter((g) => g.chars.length <= size)) : null;
      if (grp) used.push(...grp.chars.slice(0, size));
      const chars = grp ? grp.chars.slice(0, size).concat(Array.from({ length: size - grp.chars.length }, () => { const pool = D.CHARS.filter((x) => !used.includes(x)); const c = pick(pool.length ? pool : D.CHARS); used.push(c); return c; })) : Array.from({ length: size }, (_, i) => {
        if (i === 0 && reg) { used.push(reg.char); return reg.char; }
        if (reg && reg.friends) { const fp = reg.friends.filter((x) => !used.includes(x)); if (fp.length) { const c = pick(fp); used.push(c); return c; } }
        const pool = D.CHARS.filter((x) => !used.includes(x));
        const c = pick(pool.length ? pool : D.CHARS); used.push(c); return c;
      });
      const info = chars.map((c) => D.CHAR_INFO[c] || {});
      const adults = info.filter((x) => !x.minor);
      const beerW = adults.length ? adults.reduce((a, x) => a + (x.beer || 1), 0) / adults.length : 0;
      let items = 1;
      if (Math.random() < C.multiChance(day)) items = 1 + Math.ceil(Math.random() * (C.itemsMax(day) - 1));
      items = Math.min(5, items + Math.floor((size - 1) / 2));
      const ev = this.mode === 'day' ? cfg.event : null;
      if (ev && ev.itemsAdd) items = Math.min(6, items + ev.itemsAdd);
      // 廟會：中段來 2 團坐滿的大桌客
      if (big) items = Math.min(6, items + 2);
      const favs = [].concat(...info.map((x) => x.fav || [])).filter((k) => foods.includes(k));
      const order = [];
      let beers = 0;
      for (let i = 0; i < items; i++) {
        // 未成年不點酒：啤酒數量最多＝成年人數
        const drinks = (cfg.drinks || []).filter((k) => !D.DISH[k].alcohol || !info.some((x) => x.minor));
        if (drinks.length && Math.random() < (info.some((x) => x.minor) ? 0.3 : 0.14)) { order.push(pick(drinks)); continue; }
        const canBot = cfg.menu.includes('beer'), canTap = cfg.draftTap && cfg.menu.includes('d_draft');
        if ((canBot || canTap) && beers < Math.min(adults.length, Math.ceil(size / 2)) && Math.random() < C.beerChance(day) * beerW) {
          order.push(canTap && (!canBot || Math.random() < 0.45) ? 'd_draft' : 'beer');
          beers++;
        }
        else {
          let k = favs.length && Math.random() < 0.35 ? pick(favs) : this.pickFood(foods);
          if (order.includes(k) && foods.length > 2) k = this.pickFood(foods);
          order.push(k);
        }
      }
      let chal = null;
      if (reg) {
        const fav = [reg.fav].concat(reg.favs || []).find((k) => foods.includes(k));
        if (fav) { const fi = order.findIndex((o) => !(D.DISH[o] && D.DISH[o].beer)); if (fi >= 0) order[fi] = fav; else order.unshift(fav); }
        chal = this.pickChallenge(reg, order, foods, day);
      }
      if (this.st.parties === 0 && day === 1) order[0] = foods[0];
      // 熱炒配小菜：有主菜時約四成機會再點一道涼拌（便宜、快、補空檔）
      const colds = foods.filter((k) => D.DISH[k] && D.DISH[k].station === 'cold');
      const hasMain = order.some((k) => { const d = D.DISH[k]; return d && !d.beer && !d.drink && d.station !== 'cold'; });
      if (colds.length && hasMain && order.length < 6 && Math.random() < 0.42) {
        const extra = this.pickFood(colds.filter((k) => !order.includes(k)).concat(colds));
        if (extra && !order.includes(extra)) order.push(extra);
      }
      order.sort((a, b) => !!(D.DISH[a] && D.DISH[a].beer) - !!(D.DISH[b] && D.DISH[b].beer));
      const patW = info.reduce((a, x) => a + (x.pat || 1), 0) / info.length;
      let pat = C.patience(day, order.length) * (cfg.patMul || 1) * patW * rnd(0.94, 1.06);
      if (day === 1 && this.st.parties < 2) pat *= 1.3;
      this.st.parties++;
      if (chal && chal.type === 'combo') pat *= 1.15;
      return { size, chars, order, got: order.map(() => false), pat, patMax: pat, qPat: D.curve.queuePatience, state: 'queue', members: [], t: -1, face: 'w', reg, bill: 0, chal };
    }
    // 常客特別點單挑戰：依常客個性挑一種；天數越多、店面越大越難
    pickChallenge(reg, order, foods, day) {
      const RC = D.REG_CHALLENGE, loc = this.cfg.locIdx || 0;
      if ((reg.aff || 0) < RC.minAff || day < 5 || Math.random() > RC.chance || !(reg.ch || []).length) return null;
      const opts = reg.ch.slice().sort(() => Math.random() - 0.5);
      for (const type of opts) {
        if (type === 'fast') return { type, limit: RC.fast.limit(day, loc), label: `${RC.fast.limit(day, loc)}秒內上菜` };
        if (type === 'fire') {
          const wk = order.findIndex((k) => D.DISH[k] && !D.DISH[k].beer && (D.DISH[k].station || 'wok') === 'wok');
          const alt = foods.filter((k) => (D.DISH[k].station || 'wok') === 'wok');
          if (wk < 0 && !alt.length) continue;
          if (wk < 0) order.unshift(pick(alt));
          return { type, label: '要大火！' };
        }
        if (type === 'nobasil') {
          // 找一道「有九層塔版本」的菜，點沒有九層塔的那一道
          const plain = foods.filter((k) => { const d = D.DISH[k]; return !d.beer && d.season !== 'basil' && foods.some((b) => D.DISH[b].season === 'basil' && D.DISH[b].ing === d.ing && (D.DISH[b].station || 'wok') === (d.station || 'wok')); });
          if (!plain.length) continue;
          const k = pick(plain), fi = order.findIndex((o) => !D.DISH[o].beer);
          if (fi >= 0) order[fi] = k; else order.unshift(k);
          return { type, key: k, label: '不要九層塔' };
        }
        if (type === 'combo') {
          const n = RC.combo.n(day), pool = foods.filter((k) => !order.includes(k));
          let food = order.filter((k) => !D.DISH[k].beer);
          while (food.length < n && pool.length) { const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; order.push(k); food.push(k); }
          if (food.length < n) continue;
          return { type, n, label: `${n}道一起上` };
        }
      }
      return null;
    }
    // ---------- 客人立繪：全身、走路有步伐彈跳、坐在板凳上 ----------
    standH() { return Math.round(this.L.seatH * 1.1); }
    // 可見身高：以走姿（或已正規化的 CHAR_BODY_H）為準，坐／吃用同一個倍率；未成年約 90%。
    texBodyH(key) {
      const cache = (this._bodyH = this._bodyH || {});
      if (cache[key]) return cache[key];
      const target = D.CHAR_BODY_H || 380;
      const tex = this.textures.get(key);
      if (!tex || tex.key === '__MISSING') return target;
      const img = tex.getSourceImage && tex.getSourceImage();
      if (img && img.height === (D.CHAR_CANVAS_H || 480)) return (cache[key] = target);
      if (!img || !img.width) return target;
      try {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let y0 = c.height, y1 = 0;
        for (let y = 0; y < c.height; y++) {
          for (let i = 0; i < c.width; i++) { if (d[(y * c.width + i) * 4 + 3] >= 16) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); break; } }
        }
        cache[key] = y1 >= y0 ? y1 - y0 + 1 : target;
      } catch (e) { cache[key] = target; }
      return cache[key];
    }
    charScale(c, pose) {
      const fs = D.figScale && D.figScale(c, pose || 'walk', this.L.seatH);
      if (fs) return fs;
      if (D.CHAR_HEAD && D.CHAR_HEAD[c]) return (this.L.seatH * D.headStd(c)) / D.CHAR_HEAD[c];
      const h = this.texBodyH(`c_${c}_walk`);
      return (this.L.seatH / h) * ((D.CHAR_INFO[c] || {}).minor ? 0.9 : 1);
    }
    fitChar(img, key) {
      const h = this.texBodyH(key || img.texture.key);
      img.setOrigin(0.5, 1);
      // v7.0.8：幫手／二廚改用身高縮放，和客人同一套 FIG_BASE.walk（以前照頭高放大，比客人大一圈）
      if (D.FIG_BASE && key && D.CHAR_HEAD && D.CHAR_HEAD[key]) return img.setScale((this.L.seatH * D.FIG_BASE.walk) / h);
      img.setScale(this.L.seatH / h);
      return img;
    }
    mkPerson(c, x) {
      const k = `c_${c}_walk`;
      const has = window.NMPlay && NMPlay.hasTex && NMPlay.hasTex(k);
      const s = this.add.image(x, this.L.floorY + 12, has ? k : 'soft').setOrigin(0.5, 1).setDepth(30);
      s.charId = c; s.setScale(this.charScale(c, 'walk'));
      const apply = () => { if (!s.scene || !s.texture) return; if (NMPlay.hasTex(k)) { s.setTexture(k); s.setOrigin(0.5, 1); s.setScale(this.charScale(c, 'walk')); } };
      if (has) apply(); else if (window.NMPlay && NMPlay.ensure) NMPlay.ensure(k).then(apply);
      return s;
    }
    // v7.0.8：坐姿／吃姿在最左邊座位時，靴子或板凳腳可能超出畫面左緣（遊戲內縮小 1/3 後仍有幾位超出 1～9px）。
    // 只把這位客人往右移到剛好不超出左緣（最多幾 px），其他座位不動；站起來走路時回到原本位置。
    texLeft(key) {
      const cache = (this._texLeft = this._texLeft || {});
      if (cache[key] !== undefined) return cache[key];
      const tex = this.textures.get(key);
      const img = tex && tex.getSourceImage && tex.getSourceImage();
      if (!img || !img.width) return 0;
      try {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let x0 = c.width;
        for (let y = 0; y < c.height && x0 > 0; y++) for (let x = 0; x < x0; x++) if (d[(y * c.width + x) * 4 + 3] >= 16) { x0 = x; break; }
        return (cache[key] = x0);
      } catch (e) { return 0; }
    }
    // v7.0.28：逐張圖記錄鞋底到畫布底部的距離（鞋底＝最低的不透明像素，alpha > 128）。
    // 人物大小不變，只調整每張貼圖的腳底偏移。
    footPad(key) {
      this._footPad = this._footPad || {};
      const measured = { c_auntie_eat: 8, c_auntie_sit: 8, c_coach_eat: 12, c_coach_sit: 12, c_engineer_eat: 12, c_engineer_sit: 12, c_exch_eat: 12, c_exch_sit: 12, c_grandpa_eat: 8, c_grandpa_sit: 8, c_granny_eat: 12, c_granny_sit: 12, c_jptour_eat: 12, c_jptour_sit: 12, c_kid_eat: 12, c_kid_sit: 12, c_lady_eat: 12, c_lady_sit: 12, c_lizhang_eat: 8, c_lizhang_sit: 8, c_newres_eat: 8, c_newres_sit: 8, c_office_eat: 12, c_office_sit: 12, c_rama_eat: 8, c_rama_sit: 8, c_rcritic_eat: 12, c_rcritic_sit: 12, c_rfisher_eat: 12, c_rfisher_sit: 12, c_rguard_eat: 12, c_rguard_sit: 12, c_rnurse_eat: 12, c_rnurse_sit: 13, c_rrider_eat: 12, c_rrider_sit: 12, c_rschoolgirl_eat: 13, c_rschoolgirl_sit: 13, c_rstudent_eat: 12, c_rstudent_sit: 12, c_rtaxi_eat: 12, c_rtaxi_sit: 12, c_student_eat: 12, c_student_sit: 13, c_taike_eat: 12, c_taike_sit: 12, c_tourist_eat: 8, c_tourist_sit: 8, c_uncle_eat: 12, c_uncle_sit: 12, c_worker_eat: 13, c_worker_sit: 13 };
      if (measured[key] !== undefined) return measured[key];
      if (this._footPad[key] !== undefined) return this._footPad[key];
      let pad = 0;
      try {
        const src = this.textures.get(key).getSourceImage();
        const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let bot = -1;
        for (let y = c.height - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 128) { bot = y; break; }
        pad = bot >= 0 ? c.height - 1 - bot : 0;
        if (bot < 0) return pad;
      } catch (e) { return 0; }
      this._footPad[key] = pad;
      return pad;
    }
    alignSeatFeet(m) {
      if (!m || !m.texture || !/_sit$|_eat$/.test(m.texture.key) || m.seatRank === undefined) return;
      // v7.0.28：可見鞋底的下緣對齊咖啡色橫條上緣（stallBot - counterH）
      const ledgeTop = this.L.stallBot - this.L.counterH;
      m.y = ledgeTop + this.footPad(m.texture.key) * m.scaleY;
    }
    keepSeatInside(m, pose) {
      if (m.seatShift) { m.x -= m.seatShift; m.seatShift = 0; }   // 先還原上一次的位移
      if (pose !== 'sit' && pose !== 'eat') return;
      const left = m.x + (this.texLeft(m.texture.key) - m.originX * m.width) * m.scaleX;
      if (left < 1) { m.seatShift = 1 - left; m.x += m.seatShift; }
    }
    setPose(m, pose) {
      const k = `c_${m.charId}_${pose}`;
      const apply = () => { if (!m.scene || !m.texture) return; if (NMPlay.hasTex(k)) { m.setTexture(k); m.setOrigin(D.figOriginX ? D.figOriginX(m.charId, pose) : 0.5, 1); m.setScale(this.charScale(m.charId, pose)); this.keepSeatInside(m, pose); this.alignSeatFeet(m); } };
      if (window.NMPlay && NMPlay.hasTex && NMPlay.hasTex(k)) apply();
      else if (window.NMPlay && NMPlay.ensure) NMPlay.ensure(k).then(apply);
    }
    spawnParty(party) {
      party = party || this.makeParty();
      // v7.0.22（擁有者 12/28）：一桌只畫 2–3 位人物。1 位→1、2 位→2、3 位以上→3；實際人數寫在點菜單上。
      const vis = this.shownCount(party);
      party.members = this.shownChars(party).map((c, i) => this.mkPerson(c, W + 70 + i * 60));
      this.queue.push(party);
      party.qRing = this.add.graphics().setDepth(36);
      this.layoutQueue();
      this.trySeat();
    }
    shownCount(party) {
      const n = Math.max(party.size || 0, (party.chars || []).length);
      // 加開桌數：4 張桌間距 170、5 張桌間距 128，3 位並排會疊到隔壁桌，所以 4–5 張桌最多畫 2 位。
      const nT = (this.tables && this.tables.length) || 3;
      // 5 張桌間距只有 128，2 位並排會和隔壁桌連成一片，所以 5 張桌每桌只畫 1 位。
      const cap = nT >= 5 ? 1 : nT === 4 ? 2 : 3;
      return Math.max(1, Math.min(cap, n));
    }
    shownChars(party) {
      // 畫出來的人物：第 1 位（常客／帶頭的）一定在；其餘挑最矮和最高的，畫面有高有矮。
      const all = (party.chars || []).slice(0, Math.max(party.size || 0, (party.chars || []).length));
      const k = this.shownCount(party);
      if (all.length <= k) return all;
      const ht = (c) => (D.charHt ? D.charHt(c) : 1);
      const rest = all.slice(1);
      const out = [all[0]];
      const tall = rest.reduce((a, c) => (ht(c) > ht(a) ? c : a), rest[0]);
      const short = rest.reduce((a, c) => (ht(c) < ht(a) ? c : a), rest[0]);
      [short, tall].forEach((c) => { if (out.length < k && !out.includes(c)) out.push(c); });
      rest.forEach((c) => { if (out.length < k && !out.includes(c)) out.push(c); });
      return all.filter((c) => out.includes(c));
    }
    layoutQueue() {
      const L = this.L;
      if (!this.qBadge) { this.qBadge = T(this, L.queueX, L.hud + 20, '', 18, '#ffd166').setOrigin(0.5).setDepth(37); }
      this.queue.forEach((p, qi) => {
        p.qx = L.queueX; p.qy = L.floorY + 12;
        p.members.forEach((m, mi) => {
          // 排在最前面那組的第一個人站在入口；其他人在店外排隊（不疊在一起）
          const front = qi === 0 && mi === 0;
          const tx = front ? L.queueX : W + 70 + mi * 60;
          if (Math.abs(m.x - tx) > 2) { this.tweens.killTweensOf(m); this.walk(m, tx, m.y, Math.abs(m.x - tx) * 3 + 200); }
        });
      });
      const others = this.queue.length - 1;
      const p0 = this.queue[0];
      this.qBadge.setText(p0 ? `${p0.size > 1 ? p0.size + '位' : ''}${others > 0 ? (p0.size > 1 ? '・' : '') + '+' + others + '組' : ''}` : '');
      this.qBadge.setPosition(L.queueX, L.floorY - this.standH() - 30);
    }
    // 走路：左右移動＋上下彈跳＋身體微晃（不滑、不飄、不淡出）
    walk(spr, x, y, dur, done) {
      if (Math.abs(spr.x - x) > 1) spr.setFlipX(x > spr.x);
      const y0 = y;
      this.tweens.add({ targets: spr, x, duration: dur, ease: 'Linear', onComplete: () => { spr.y = y0; spr.setAngle(0); done && done(); } });
      const steps = Math.max(1, Math.round(dur / 260));
      this.tweens.add({ targets: spr, y: { from: y0, to: y0 - 7 }, duration: 130, yoyo: true, repeat: steps - 1, ease: 'Sine.out' });
      this.tweens.add({ targets: spr, angle: { from: -3, to: 3 }, duration: 260, yoyo: true, repeat: Math.max(0, Math.round(steps / 2) - 1), onComplete: () => spr.setAngle(0) });
    }
    freeTable() { return this.tables.find((t) => !t.disabled && !t.party && !t.reserved && t.dirty <= 0); }
    trySeat() {
      while (this.queue.length) {
        const t = this.freeTable(); if (!t) break;
        const p = this.queue.shift();
        this.seatParty(p, t);
      }
      this.layoutQueue();
    }
    seatPositions(n, tx) {
      // v7.0.18：依實際人數排座位。1 人坐中間；2 人左右；3–4 人左右各一、其餘坐後排；5–6 人左右與後排一起坐。
      if (n <= 1) return [tx];
      const span = Math.min(78, Math.max(52, (this.L.tableW || 160) * 0.42));
      if (n === 2) return [tx - span, tx + span];
      const xs = [];
      for (let i = 0; i < n; i++) xs.push(tx);
      return xs;
    }
    seatDepth(m, p) {
      // v7.0.21：坐著的客人都在桌子（depth 22）後面，桌子擋住下半身；後排比前排再後面一點。
      if (m.seatBack) return 19.6 + (m.seatRank || 0) * 0.01;
      return 20.2 + (m.seatRank || 0) * 0.01;
    }
    seatLayout(n, tx) {
      // v7.0.20：回傳依身高由矮到高的座位。4 人以上：矮的坐前排並往前坐一點，
      // 頭高過桌面的菜；高的坐後排、同一排同一個高度。前排畫在菜前面，臉不會被菜蓋住。
      const y = this.L.floorY + 8; // v7.0.23：客人往下坐；實際腳底由 alignSeatFeet 對齊桌腳底部（桌子圖底部在 floorY+8）
      const slot = Math.min(196, Math.max(120, (this.tables && this.tables.length > 1) ? Math.abs(this.tables[1].x - this.tables[0].x) - 8 : 190));
      if (n <= 3) {
        // v7.0.22：一桌最多 3 位，坐近一點（原本 slot/2-22）。
        const span = n === 2 ? Math.min(50, slot / 2 - 22) : Math.min(58, slot / 2 - 22);
        const out = [];
        for (let i = 0; i < n; i++) {
          const x = n === 1 ? tx : tx - span + (2 * span) * (i / (n - 1));
          out.push({ x, y, back: false });
        }
        return out;
      }
      const nf = n >= 5 ? 3 : 2;
      const nb = n - nf;
      const drop = 0;
      const frontX = nf === 2 ? [-52, 52] : [-74, 0, 74];
      const backX = nb === 1 ? [0] : nb === 2 ? [-66, 64] : [-112, -37, 38];
      const out = [];
      for (let k = 0; k < nf; k++) out.push({ x: tx + frontX[k], y: y + drop, back: false });
      for (let k = 0; k < nb; k++) out.push({ x: tx + backX[k], y, back: true });
      // 靠螢幕邊的桌子整組往內移，人物不被切掉
      const half = 78;
      const W = (this.scale && this.scale.width) || 720;
      let dx = 0;
      const lo = Math.min(...out.map((o) => o.x)) - half;
      const hi = Math.max(...out.map((o) => o.x)) + half;
      if (lo < 2) dx = 2 - lo;
      if (hi + dx > W - 2) dx -= (hi + dx) - (W - 2);
      if (dx) out.forEach((o) => { o.x += dx; });
      return out;
    }
    syncLegClone(m) {
      const c = m.legClone;
      if (!c || !c.scene) return;
      if (!m.active || !m.seatBack || (m.texture && !/_sit$|_eat$/.test(m.texture.key))) { c.setVisible(false); return; }
      c.setVisible(true);
      c.setTexture(m.texture.key);
      c.setOrigin(m.originX, 1);
      c.setScale(m.scaleX, m.scaleY);
      c.setPosition(m.x, m.y);
      const lip = this.L.tableLipY != null ? this.L.tableLipY : this.L.tableY + 16;
      const cut = (lip - (m.y - m.displayHeight)) / m.scaleY;
      c.setCrop(0, Math.max(0, cut), m.width, Math.max(1, m.height - Math.max(0, cut)));
    }
    ensureLegClone(m) {
      // v7.0.21：客人在桌子後面，腳和板凳從桌腳之間的空隙露出來，不再另外複製一份畫在桌子前面。
      if (m.legClone) { m.legClone.destroy(); m.legClone = null; }
      return;
      if (!m.seatBack) { if (m.legClone) m.legClone.setVisible(false); return; }
      if (!m.legClone || !m.legClone.scene) {
        m.legClone = this.add.image(m.x, m.y, m.texture.key).setOrigin(m.originX, 1).setDepth(25.2);
      }
      this.syncLegClone(m);
    }
    seatParty(p, t) {
      t.reserved = true; p.t = t.i; p.state = 'walking';
      p.qRing.clear();
      const seats = this.seatLayout(p.members.length, t.x);
      let arrived = 0;
      p.members.forEach((m, i) => {
        const ht = (o) => (D.charHt ? D.charHt(o.charId) : 1);
        const order = p.members.map((o, j) => j).sort((a, b) => ht(p.members[a]) - ht(p.members[b]) || a - b);
        const rank = order.indexOf(i);
        const seat = seats[rank] || { x: t.x, y: this.L.floorY, back: false };
        m.seatBack = !!seat.back; m.seatRank = rank;
        this.tweens.killTweensOf(m); m.setAngle(0); m.y = this.L.floorY + 12;
        const dur = 260 + Math.abs(m.x - seat.x) * 2.6;
        // 從入口沿著走道走到空板凳旁 → 坐下（換成坐姿立繪，桌子擋住腿上方）
        this.walk(m, seat.x, m.y, dur, () => {
          this.setPose(m, 'sit'); m.setFlipX(false); m.y = seat.y; this.alignSeatFeet(m); m.setDepth(this.seatDepth(m, p)); this.ensureLegClone(m);
          this.tweens.add({ targets: m, scaleY: { from: m.scaleY * 0.94, to: m.scaleY }, duration: 160, ease: 'Back.out' });
          if (++arrived === p.members.length) this.partySeated(p);
        });
      });
    }
    // 頭上的氣泡／號碼牌：一般在 seatH 上方；戴安全帽、帽子比較高的客人再往上移，不壓到頭（v7.0.5）
    headY(p) {
      let y = this.L.floorY - this.L.seatH - 6;
      ((p && p.members) || []).forEach((m) => { const f = D.CHAR_FIG && D.CHAR_FIG[m.charId]; if (f && f[4] !== undefined) y = Math.min(y, this.L.floorY - ((D.CHAR_CANVAS_H || 480) - f[4]) * this.charScale(m.charId, 'sit') - 6); });
      return y;
    }
    partySeated(p) {
      const t = this.tables[p.t]; t.reserved = false; t.party = p;
      this.parties.push(p);
      if (p.size >= 6) this.st.group6++;
      // 人數多於畫面上坐得下的：桌邊顯示「4位」
      // v7.0.22：人數改寫在點菜單「桌N · M位客人」，桌上不再放「N位」牌子（會蓋住桌上的菜）。
      if (false && p.size > p.members.length) p.sizeTag = T(this, t.x, this.L.tableY + 26, `${p.size}位`, 18, '#ffffff', { backgroundColor: '#3a1606', padding: { x: 6, y: 2 }, strokeThickness: 0 }).setOrigin(0.5).setDepth(26);
      if (p.story) this.banner(this.cfg.invite.name + ' · 常客來訪', '#ffd166');
      if (p.reg) {
        // v7.0.5（擁有者 12/17）：頭上不再寫「常客 OOO」；只有特別點單挑戰時顯示挑戰內容
        if (p.chal) p.regTag = T(this, t.x, this.headY(p) - 6, `挑戰 ${p.chal.label}`, 17, '#3a1606', { backgroundColor: p.chal ? '#ffb347' : '#ffd166', padding: { x: 6, y: 2 }, strokeThickness: 0, align: 'center' }).setOrigin(0.5, 1).setDepth(31);
        this.floatTxt(pick(p.reg.lines), t.x, this.headY(p) - 40, '#fff3b0', 22);
      }
      const day = this.cfg.day || 1;
      p.state = 'browse';
      p.browseT = this.mode === 'day' ? rnd(3, 4.5) + (day <= 3 ? 2 : day <= 6 ? 1 : 0) : 0.8;
      // v7.0.16：看菜單改放到桌面上。PR #32 正面桌若有 tableTopY／tableLipY，取桌面上緣與前緣中點；舊斜角桌用桌面高度 tableY。
      const mx = t.x;
      let my = (this.L.tableTopY != null && this.L.tableLipY != null)
        ? (this.L.tableTopY + this.L.tableLipY) / 2
        : this.L.tableY;
      // v7.0.20：4 人以上前排往前坐，菜單改靠桌面上緣，露在前排頭頂上方，不蓋臉。
      if (p.members.length >= 4 && this.L.tableLipY != null) my = this.L.tableLipY + 4;
      // v7.0.20：1–3 人同一排，菜單往桌面前緣放低，不蓋到坐著的客人（尤其阿嬤、小孩）的臉。
      else if (this.L.tableLipY != null) my = this.L.tableLipY + 8;
      p.menuIcon = this.add.container(mx, my).setDepth(23.6);
      const mg = this.add.graphics(); mg.fillStyle(0xfff3d6, 1); mg.lineStyle(3, 0x3a1606, 1);
      mg.fillRoundedRect(-30, -24, 60, 48, 8); mg.strokeRoundedRect(-30, -24, 60, 48, 8); mg.lineBetween(0, -22, 0, 22);
      mg.lineStyle(2, 0xc1121f, 1); for (let k = 0; k < 3; k++) { mg.lineBetween(-24, -12 + k * 10, -6, -12 + k * 10); mg.lineBetween(6, -12 + k * 10, 24, -12 + k * 10); }
      const dots = T(this, 0, 0, '看菜單…', 15, '#fff').setOrigin(0.5);
      p.menuIcon.add([mg, dots]);
      this.tweens.add({ targets: p.menuIcon, angle: { from: -6, to: 6 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    placeOrder(p) {
      p.state = 'wait'; p.seatT = this.st.time; p.no = ++this.st.ticketNo;
      this.st.ordered += p.order.length; this.st.lastOrderT = this.st.time;
      if (p.menuIcon) { p.menuIcon.destroy(); p.menuIcon = null; }
      // 頭上：號碼牌＋耐心圈
      const t = this.tables[p.t];
      p.head = this.add.container(t.x, this.headY(p) - (p.regTag ? 44 : 20)).setDepth(31);
      p.ring = this.add.graphics();
      const nb = this.add.circle(0, 0, 20, 0x3a1606).setStrokeStyle(3, 0xffd166);
      const nt = T(this, 0, 0, String(p.no), 20, '#ffd166', { strokeThickness: 0 }).setOrigin(0.5);
      p.head.add([p.ring, nb, nt]);
      this.makeTicket(p);
      this.layoutTickets();
      this.refreshOrderMarks();
      this.dirtyRecipe = true;
      Sfx.bell();
    }
    // ---------- 點單列：一組客人一張，照號碼由左到右，大圖示 ----------
    makeTicket(p) {
      // 菜永遠橫排一行（名稱不藏）；插圖與字放大、內距收緊；寬度隨菜數變，超出由整列左右滑動
      const n = p.order.length, h = this.L.tkH - 10, headerH = 22, nameH = 18;
      const sz = Math.min(74, h - headerH - nameH - 12);
      const cellW = Math.max(sz + 6, 82);
      const w = Math.max(200, 10 + n * cellW);
      const b = this.add.container(W + 200, this.L.tkTop + 5 + h / 2).setDepth(50);
      if (this.tkLayer) this.tkLayer.add(b);
      const glow = this.add.graphics(); glow.lineStyle(7, 0xffd166, 1); glow.strokeRoundedRect(-w / 2 - 4, -h / 2 - 3, w + 8, h + 6, 16); glow.setVisible(false);
      const g = this.add.graphics();
      g.fillStyle(0xfffdf3, 1); g.lineStyle(4, 0x3a1606, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 12); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
      g.fillStyle(0xc1121f, 1); g.fillRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, headerH, { tl: 10, tr: 10, bl: 0, br: 0 });
      b.add([glow, g]);
      const nb = this.add.circle(-w / 2 + 16, -h / 2 + headerH / 2 + 1, 13, 0x3a1606).setStrokeStyle(2, 0xffd166);
      const nt = T(this, -w / 2 + 16, -h / 2 + headerH / 2 + 1, String(p.no), 16, '#ffd166', { strokeThickness: 0 }).setOrigin(0.5);
      // v7.0.22：點菜單標題寫「桌N · M位客人」，M 是實際人數；置中在號碼圓圈右邊到右緣之間，太長就縮小字級。
      const tt = T(this, 0, -h / 2 + headerH / 2 + 1, `桌${p.t + 1} · ${p.size}位客人`, 16, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5);
      p.ticketTitle = tt;
      this.fitTicketTitle(p, w, !!this.cfg.banquet);
      const nextTag = T(this, w / 2 - 5, -h / 2 + headerH / 2 + 1, '先上這桌', 13, '#3a1606', { backgroundColor: '#ffd166', padding: { x: 3, y: 0 }, strokeThickness: 0 }).setOrigin(1, 0.5).setVisible(false);
      b.add([nb, nt, tt, nextTag]);
      if (this.cfg.banquet) {
        p.courseTag = T(this, 0, tt.y, '', 16, '#ffffff', { strokeThickness: 0 }).setOrigin(.5);
        b.add(p.courseTag);
      }
      p.icons = p.order.map((o, k) => {
        const ix = -w / 2 + 5 + cellW * (k + 0.5), iy = -h / 2 + headerH + 2 + sz / 2;
        const d = D.DISH[o], parts = [];
        const plated = addPlated(this, ix, iy, d, { w: sz, h: sz * 0.72, beerH: sz * 0.95 });
        const im = plated.food;
        parts.push(plated);
        const stB = { fryer: '炸', steamer: '蒸', stew: '燉', cold: '小' }[d.station]; if (stB) parts.push(T(this, ix - sz / 2 + 6, iy - sz / 2 + 7, stB, 14, '#fff', { backgroundColor: '#c1121f', padding: { x: 2, y: 0 }, strokeThickness: 0 }).setOrigin(0.5));
        const nm = d.beer ? D.drinkName(o, this.cfg.chilled) : d.name;
        parts.push(T(this, ix, iy + sz / 2 + 7, nm, nm.length > 4 ? 14 : 16, '#3a1606', { stroke: '#ffffff', strokeThickness: 3 }).setOrigin(0.5));
        b.add(parts);
        const check = T(this, ix, iy, '✓', 56, '#22c55e', { stroke: '#ffffff', strokeThickness: 5 }).setOrigin(0.5).setVisible(false); b.add(check);
        const z = this.add.zone(ix, iy, cellW, sz + 16).setInteractive(); z.role = { type: 'tkitem', p, k }; b.add(z);
        return { parts, check, im };
      });
      const barBg = this.add.rectangle(0, h / 2 - 7, w - 16, 7, 0x000000, 0.25).setOrigin(0.5);
      const bar = this.add.rectangle(-(w - 16) / 2, h / 2 - 7, w - 16, 7, 0x4ade80).setOrigin(0, 0.5);
      b.add([barBg, bar]);
      p.glow = glow; p.nextTag = nextTag;
      p.ticket = b; p.bar = bar; p.barW = w - 16; p.tw = w; p.th = h;
    }
    fitTicketTitle(p, w, banquet) {
      const tt = p.ticketTitle; if (!tt) return;
      w = w || p.tw || 200;
      const left = -w / 2 + 32;
      const tagOn = p.nextTag && p.nextTag.visible;
      const right = w / 2 - (tagOn ? 5 + p.nextTag.width + 4 : 6);
      let size = 16;
      tt.setFontSize(size);
      while (tt.width > right - left && size > 10) { size -= 1; tt.setFontSize(size); }
      if (banquet) { tt.setOrigin(0, 0.5); tt.x = left; }   // 辦桌：右邊留給「第N道 · N秒」
      else { tt.setOrigin(0.5); tt.x = (left + right) / 2; }
    }
    layoutTickets() {
      const list = this.parties.filter((p) => p.ticket && p.ticket.active && p.state === 'wait').sort((a, b) => a.no - b.no);
      const gap = 8, pad = 10;
      let x = pad, contentW = pad;
      list.forEach((p) => {
        const tw = p.tw || 226;
        p.tkBase = x + tw / 2;
        x += tw + gap;
        contentW = x - gap + pad;
      });
      this.tkContentW = contentW;
      if (contentW <= W) {
        const shift = (W - contentW) / 2;
        list.forEach((p) => { p.tkBase += shift; });
        this.tkMaxScroll = 0; this.tkScroll = 0; this.tkScrollV = 0;
      } else {
        this.tkMaxScroll = contentW - W;
        this.tkScroll = clamp(this.tkScroll || 0, 0, this.tkMaxScroll);
      }
      this.applyTkScroll(true);
    }
    applyTkScroll(animate) {
      const list = this.parties.filter((p) => p.ticket && p.ticket.active && p.state === 'wait');
      list.forEach((p) => {
        const x = (p.tkBase || 0) - (this.tkScroll || 0);
        p.tkX = x;
        if (!p.ticket) return;
        this.tweens.killTweensOf(p.ticket);
        if (animate && p.ticket.x > W - 20) { p.ticket.x = W + 130; this.tweens.add({ targets: p.ticket, x, duration: 260, ease: 'Cubic.out' }); }
        else p.ticket.x = x;
      });
      if (this.tkFadeL) this.tkFadeL.draw((this.tkScroll || 0) > 1);
      if (this.tkFadeR) this.tkFadeR.draw((this.tkMaxScroll || 0) > 1 && (this.tkScroll || 0) < this.tkMaxScroll - 1);
    }
    openTicketModal(p, k) {
      this.closeTicketModal();
      if (!p || !p.order) return;
      const ki = (k >= 0 && !p.got[k]) ? k : Math.max(0, p.got.findIndex((g) => !g));
      if (p.order[ki] && !p.got[ki]) {
        this.sel = { p, k: ki }; this.rcSig = ''; this.dirtyRecipe = true; this.drawRecipe();
        const d0 = D.DISH[p.order[ki]]; const st = d0 && (d0.beer ? 'drinks' : d0.station || 'wok');
        if (st && this.views[st] && this.view !== st) this.switchView(st);
      }
      const overlay = this.add.rectangle(W / 2, H / 2, W + 8, H + 8, 0x000000, 0.48).setDepth(280).setInteractive();
      overlay.role = { type: 'btn', fn: () => this.closeTicketModal() };
      const n = p.order.length, cell = Math.min(148, (W - 76) / n), cardW = Math.min(W - 36, Math.max(440, 40 + n * cell)), cardH = 360;
      const card = this.add.container(W / 2, H / 2).setDepth(281);
      const bg = this.add.graphics();
      bg.fillStyle(0xfffdf3, 1); bg.lineStyle(5, 0x3a1606, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22); bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
      bg.fillStyle(0xc1121f, 1); bg.fillRoundedRect(-cardW / 2 + 3, -cardH / 2 + 3, cardW - 6, 56, { tl: 19, tr: 19, bl: 0, br: 0 });
      card.add(bg);
      const title = `桌${p.t + 1}　#${p.no}`;
      card.add(T(this, 0, -cardH / 2 + 30, title, 26, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5));
      const timeTxt = T(this, 0, -cardH / 2 + 78, `剩餘 ${Math.max(0, Math.ceil(p.pat || 0))} 秒`, 20, '#3a1606', { strokeThickness: 0 }).setOrigin(0.5);
      card.add(timeTxt);
      p.order.forEach((o, i) => {
        const d = D.DISH[o], ix = (i - (n - 1) / 2) * cell, iy = 20, sz = Math.min(118, cell - 10);
        const plated = addPlated(this, ix, iy - 10, d, { w: sz, h: sz * 0.72, beerH: sz * 0.95 });
        const im = plated.food;
        card.add(plated);
        card.add(T(this, ix, iy + sz / 2 + 8, d.beer ? D.drinkName(o, this.cfg.chilled) : d.name, 20, '#3a1606', { stroke: '#ffffff', strokeThickness: 3 }).setOrigin(0.5));
        if (p.got[i]) {
          plated.setAlpha(0.35);
          card.add(T(this, ix, iy - 10, '✓', 72, '#22c55e', { stroke: '#ffffff', strokeThickness: 6 }).setOrigin(0.5));
        }
        const z = this.add.zone(ix, iy, cell - 8, 180).setInteractive(); z.role = { type: 'tkitem', p, k: i }; card.add(z);
      });
      const xbtn = this.add.container(cardW / 2 - 28, -cardH / 2 + 28);
      const xg = this.add.graphics(); xg.fillStyle(0x3a1606, 1); xg.fillCircle(0, 0, 22); xg.lineStyle(3, 0xffd166, 1); xg.strokeCircle(0, 0, 22);
      const xt = T(this, 0, -1, '×', 32, '#ffd166', { strokeThickness: 0 }).setOrigin(0.5);
      const xz = this.add.zone(0, 0, 52, 52).setInteractive(); xz.role = { type: 'btn', fn: () => this.closeTicketModal() };
      xbtn.add([xg, xt, xz]); card.add(xbtn);
      this.tkModal = { overlay, card, p, timeTxt };
      Sfx.click();
    }
    closeTicketModal() {
      if (!this.tkModal) return;
      const m = this.tkModal; this.tkModal = null;
      if (m.overlay && m.overlay.active) m.overlay.destroy();
      if (m.card && m.card.active) m.card.destroy();
    }
    ticketAt(x, y) {
      const L = this.L; if (y < L.tkTop || y > L.tkTop + L.tkH) return null;
      return this.parties.find((p) => p.state === 'wait' && p.ticket && p.ticket.active && Math.abs(x - p.ticket.x) < p.tw / 2) || null;
    }
    nextParty() {
      let best = null;
      this.parties.forEach((p) => { if (p.state === 'wait' && p.got.some((g) => !g) && (!best || p.no < best.no)) best = p; });
      return best;
    }
    refreshOrderMarks() {
      if (this.mode !== 'day') return;
      const nx = this.nextParty();
      this.parties.forEach((p) => {
        if (!p.glow || !p.ticket || !p.ticket.active) return;
        const on = p === nx; p.glow.setVisible(on); p.nextTag.setVisible(on); this.fitTicketTitle(p, p.tw, !!this.cfg.banquet);
        if (on && !p.glowTw) p.glowTw = this.tweens.add({ targets: p.glow, alpha: { from: 1, to: 0.35 }, duration: 450, yoyo: true, repeat: -1 });
      });
    }
    refreshTicket(p) { p.icons.forEach((ic, k) => { ic.check.setVisible(p.got[k]); ic.parts.forEach((x) => x.setAlpha(p.got[k] ? 0.3 : 1)); }); this.dirtyRecipe = true; }
    // v5 送錯菜：評分 −5、客人擺臭臉（頭上冒生氣立繪）、耐心下降、這桌之後的菜少給一點；菜退回盤子，不另外扣錢
    wrongDish(party, table, dish) {
      if (this.mode !== 'day' || !party) return;
      const st = this.st, now = st.time;
      if (party._wrongT !== undefined && now - party._wrongT < 1.2) return; // 同一次拖放只算一次
      party._wrongT = now;
      if (dish && dish.key) this.mistake(dish.key, 'wrong');
      const mm = (this.cfg.event && this.cfg.event.mistakeMul) || 1;
      st.wrongN = (st.wrongN || 0) + 1; st.wrongScore = Math.min(D.WRONG.cap * mm, (st.wrongScore || 0) + D.WRONG.score * mm);
      party.pat = Math.max(1, party.pat - party.patMax * D.WRONG.pat);
      party.tipCut = Math.min(D.WRONG.tipCutMax, (party.tipCut || 0) + D.WRONG.tipCut);
      Sfx.angry();
      this.setFace(party, 'a');
      party.members.forEach((m) => m.active && this.tweens.add({ targets: m, x: m.x + 5, duration: 60, yoyo: true, repeat: 3 }));
      const y = this.headY(party) - 10;
      const em = this.add.container(table.x, y + 20).setDepth(90);
      const bg = this.add.graphics(); bg.fillStyle(0xffffff, 1); bg.fillRoundedRect(-70, -32, 140, 56, 18); bg.lineStyle(3, 0xc1121f, 1); bg.strokeRoundedRect(-70, -32, 140, 56, 18);
      bg.fillStyle(0xffffff, 1); bg.fillTriangle(-8, 22, 8, 22, 0, 36);
      const face = this.add.image(-32, -4, 'c_uncle_a'); face.setDisplaySize(48, 52);
      em.add([bg, face, T(this, 24, -4, '臭臉', 22, '#c1121f', { strokeThickness: 0 }).setOrigin(0.5)]);
      this.tweens.add({ targets: em, y, duration: 220, ease: 'Back.out' });
      this.tweens.add({ targets: em, alpha: 0, delay: 1500, duration: 300, onComplete: () => em.destroy() });
      this.floatTxt(`送錯菜 −${D.WRONG.score} 分`, table.x, this.L.tableY - 110, '#ff5a4f', 24);
      this.time.delayedCall(1800, () => { if (party.state === 'wait' && party.pat / party.patMax > 0.25) this.setFace(party, 'w'); });
    }
    // v5 每道菜的失誤紀錄（結算頁「哪道菜出錯」＋小提示用）：burnt 燒焦、wrong 送錯桌、meh 沒做到完美、waste 倒掉
    mistake(key, kind) {
      if (this.mode !== 'day' || !key) return;
      const M = (this.st.mist = this.st.mist || {}); const o = (M[key] = M[key] || { burnt: 0, wrong: 0, meh: 0, waste: 0 }); o[kind]++;
    }
    mistakeFood(station, f, kind) {
      if (!f) return; let key = D.dishKey(station, f.ing, f.season);
      if (!D.DISH[key] && D.DISH[D.dishKey(station, f.ing, null)]) key = D.dishKey(station, f.ing, null);
      this.mistake(key, kind);
    }
    setFace(p, f) {
      if (p.face === f) return; p.face = f;
      p.members.forEach((m) => { if (f === 'a') m.setTint(0xffb3a8); else m.clearTint(); });
    }
    dropTicket(p) {
      if (this.tkModal && this.tkModal.p === p) this.closeTicketModal();
      if (p.head) { p.head.destroy(); p.head = null; }
      if (p.ticket && p.ticket.active) { const tk = p.ticket; this.tweens.add({ targets: tk, scale: 0, duration: 200, onComplete: () => tk.destroy() }); }
      this.time.delayedCall(210, () => this.layoutTickets());
    }
    startEating(p) {
      if (p.story) this.st.storyDone = true;
      this.st.completed = (this.st.completed || 0) + 1;
      p.state = 'eat'; this.setFace(p, 'h');
      if (this.mode === 'day') (this.st.guests = this.st.guests || []).push(this.guestRec(p, false));
      this.dropTicket(p);
      const dur = this.mode === 'day' ? 2200 + 350 * p.order.length : 1300;
      p.eatT = dur / 1000;
      p.members.forEach((m, i) => { this.setPose(m, 'eat'); /* v7.0.28：吃東西時腳底維持在咖啡色橫條上緣，不再往上跳動 */ this.alignSeatFeet(m); });
      this.floatTxt(pick(['好吃！', '讚啦！', '夠味！', '再來一盤！', '好呷！']), this.tables[p.t].x, this.headY(p) - 20, '#ffffff', 26);
      if (p.reg) {
        let good = p.pat / p.patMax > 0.35;
        // 評論家比較嚴格：沒送錯、至少一半的菜是完美火候
        if (p.reg.critic) good = good && p._wrongT === undefined && (p.nPerf || 0) * 2 >= (p.nServed || 1);
        const ch = p.chal, chOk = ch ? this.chalResult(p) : null;
        (this.st.regVisits = this.st.regVisits || []).push({ id: p.reg.id, good, ch: ch ? ch.type : null, chOk, friends: !!p.reg.withFriends, critic: !!p.reg.critic });
        const tx = this.tables[p.t].x;
        if (ch) {
          if (chOk) {
            const add = Math.round(((p.bill || 0) * D.REG_CHALLENGE.reward.tip) / 5) * 5;
            if (add > 0) { this.addMoney(add, tx, this.headY(p) - 90, `挑戰成功 +$${add}`); this.st.tipIn = (this.st.tipIn || 0) + add; }
            else this.floatTxt('挑戰成功！', tx, this.headY(p) - 90, '#ffd166', 26);
            this.goldDust.explode(30, tx, this.headY(p) - 40);
          } else this.floatTxt('挑戰失敗…', tx, this.headY(p) - 90, '#ffb3a8', 24);
        }
        if (good) this.floatTxt(`${p.reg.name}好感 +${1 + (chOk ? D.REG_CHALLENGE.reward.aff : 0)}`, tx, this.headY(p) - 60, '#ffd166', 22);
        const ev = this.cfg.event;
        if (good && p.reg.critic && ev && ev.criticTip) { const add = Math.round(((p.bill || 0) * ev.criticTip) / 5) * 5; if (add > 0) { p.bill += add; this.st.tipIn = (this.st.tipIn || 0) + add; this.time.delayedCall(500, () => this.floatTxt(`評論家大推！+$${add}`, tx, this.headY(p) - 120, '#ffd166', 28)); } }
      }
    }
    chalResult(p) {
      const ch = p.chal, el = this.st.time - (p.seatT || 0);
      if (ch.type === 'fast') return el <= ch.limit;
      if (ch.type === 'fire') return !!ch.ok && !ch.miss;
      if (ch.type === 'nobasil') return p._wrongT === undefined;
      if (ch.type === 'combo') return p.pat / p.patMax > 0.3;
      return false;
    }
    // 常客頭上的挑戰標籤（60 秒挑戰顯示倒數）
    chalTick() {
      if (this.mode !== 'day') return;
      this._chalT = (this._chalT || 0) + 1; if (this._chalT % 15) return;
      this.parties.forEach((p) => {
        if (!p.chal || !p.regTag || !p.regTag.active || p.state === 'eat') return;
        let t = `挑戰 ${p.chal.label}`;
        if (p.chal.type === 'fast') { const left = Math.max(0, Math.ceil(p.chal.limit - (this.st.time - (p.seatT || 0)))); t = `挑戰 ${left > 0 ? left + '秒內上菜' : '超時了…'}`; }
        if (p.regTag.text !== t) p.regTag.setText(t);
      });
    }
    // 結算「客人留言」：記下今天每組客人是誰、等多久、吃了什麼（留言用他們的頭像，不再每句都同一張臉）
    guestRec(p, angry) {
      const m = (p.members || [])[0];
      return { c: (m && m.charId) || (p.chars || [])[0], reg: p.reg ? p.reg.id : null, angry: !!angry, wait: Math.round(this.st.time - (p.seatT === undefined ? this.st.time : p.seatT)),
        patR: p.patMax ? p.pat / p.patMax : 1, srv: (p.srv || []).slice(), wrong: p._wrongT !== undefined, order: (p.order || []).slice() };
    }
    partyLeave(p, angry) {
      if (angry && this.mode === 'day' && p.state !== 'angry' && p.state !== 'leaving') (this.st.guests = this.st.guests || []).push(this.guestRec(p, true));
      const t = p.t >= 0 ? this.tables[p.t] : null;
      const seated = t && t.party === p;
      p.state = angry ? 'angry' : 'leaving';
      if (p.menuIcon) { p.menuIcon.destroy(); p.menuIcon = null; }
      if (p.sizeTag) { p.sizeTag.destroy(); p.sizeTag = null; }
      if (p.regTag) { p.regTag.destroy(); p.regTag = null; }
      this.parties = this.parties.filter((x) => x !== p);
      this.dropTicket(p);
      if (seated) {
        t.party = null;
        t.food.forEach((f) => f.destroy()); t.food = [];
        if (this.mode === 'day') this.makeMess(t, p.bill || 0);
        else this.time.delayedCall(900, () => this.startPracticeOrder());
      }
      this.refreshOrderMarks();
      if (angry) { this.setFace(p, 'a'); Sfx.angry(); this.floatTxt('氣死了！不吃了！', t ? t.x : this.L.queueX, this.headY(p), '#ff5a4f', 26); }
      // 站起來 → 沿著走道走出店（左邊出口）
      p.members.forEach((m, i) => {
        this.tweens.killTweensOf(m); m.setAngle(0);
        if (m.legClone) { m.legClone.destroy(); m.legClone = null; }
        if (angry) this.tweens.add({ targets: m, x: m.x + 5, duration: 45, yoyo: true, repeat: 4 });
        this.time.delayedCall(angry ? 260 : 120 + i * 120, () => {
          if (!m.active) return;
          this.setPose(m, 'walk'); m.y = this.L.floorY + 12; m.setDepth(30);
          const speed = angry ? 1.1 : 2.1;
          this.walk(m, -80 - i * 60, m.y, (m.x + 80) * speed + 100, () => m.destroy());
        });
      });
      if (p.qRing) p.qRing.destroy();
      this.time.delayedCall(400, () => this.trySeat());
      this.dirtyRecipe = true;
    }
    // 客人走後：桌上留下錢（點一下收錢＋收拾）
    makeMess(t, bill) {
      t.dirty = 1; this.st.messes++;
      const tw = D.TABLES[this.cfg.tableLv || 0].w;
      t.mess = this.add.container(t.x, this.L.tableY).setDepth(23);
      const m = this.add.image(-tw * 0.18, 2, 'mess'); m.setScale(Math.min(80, tw * 0.5) / m.width); t.mess.add(m);
      if (bill > 0) {
        for (let k = 0; k < 3; k++) { const c = this.add.image(tw * 0.18 + k * 8, -6 - k * 6, 'coin').setDisplaySize(34, 34); t.mess.add(c); }
        t.mess.add(T(this, tw * 0.2, -46, `$${bill}`, 22, '#ffd166').setOrigin(0.5));
        t.cash = bill;
        this.tweens.add({ targets: t.mess, scale: { from: 0.96, to: 1.06 }, duration: 500, yoyo: true, repeat: -1 });
      }
      t.mess.setAlpha(0); this.tweens.add({ targets: t.mess, alpha: 1, duration: 250 });
      if (this.cfg.helper) this.helperQueue();
    }
    // v5 收桌和收錢分開：who＝undefined（玩家自己點）／'end'（打烊）／'waiter'（外場）會收錢；
    // 'lady'（清潔阿姨）2 級以上才收錢；'auto'（洗碗機）只收碗盤。沒收的錢留在桌角，點一下或幫手經過就收
    collectCash(t, label) {
      if (!t.cash) return; const v = t.cash; t.cash = null;
      this.addMoney(v, t.x, this.L.tableY - 40, `${label || '收錢'} +$${v}`);
      if (t.coinObj) { const c = t.coinObj; t.coinObj = null; this.tweens.killTweensOf(c); this.tweens.add({ targets: c, y: c.y - 30, alpha: 0, duration: 260, onComplete: () => c.destroy() }); }
      if (t.mess) t.mess.list.filter((o) => (o.texture && o.texture.key === 'coin') || o.text).forEach((o) => o.setVisible(false));
    }
    leaveCoins(t) {
      if (!t.cash || t.coinObj) return;
      const tw = Math.min(D.TABLES[this.cfg.tableLv || 0].w, this.L.tableW);
      const c = this.add.container(t.x + tw * 0.32, this.L.tableY - 4).setDepth(24);
      for (let k = 0; k < 2; k++) c.add(this.add.image(k * 7, -k * 6, 'coin').setDisplaySize(28, 28));
      c.add(T(this, 4, -34, `$${t.cash}`, 18, '#ffd166').setOrigin(0.5));
      t.coinObj = c; this.tweens.add({ targets: c, scale: { from: 0.95, to: 1.08 }, duration: 520, yoyo: true, repeat: -1 });
    }
    cleanTable(t, who) {
      if (who === undefined && t.cash && t.dirty <= 0) { this.collectCash(t); Sfx.coin && Sfx.coin(); return; }
      if (t.dirty <= 0) { if (t.party && t.party.state === 'wait') this.say('把菜拖到這桌就好', t.x, this.L.tableY - 40); return; }
      t.dirty = 0; this.platesBack(t);
      Sfx.wipe(); this.glitter.explode(10, t.x + rnd(-40, 40), this.L.tableY - 10);
      const takes = who === undefined || who === 'end' || who === 'waiter' || (who === 'lady' && (this.cfg.helper || 0) >= 2);
      if (t.cash) { if (takes) this.collectCash(t, who === 'lady' ? '阿姨收錢' : who === 'waiter' ? '外場收錢' : '收錢'); else this.leaveCoins(t); }
      this.st.clean++; Sfx.sparkle();
      if (t.mess) { const m = t.mess; t.mess = null; this.tweens.killTweensOf(m); this.tweens.add({ targets: m, alpha: 0, scale: 0.6, duration: 220, onComplete: () => m.destroy() }); }
      this.markHint('clean');
      this.trySeat();
    }
    collectAll() { this.tables.forEach((t) => { if (t.dirty > 0) this.cleanTable(t, 'end'); else if (t.cash) this.collectCash(t); }); }
    helperQueue() {
      if (!this.helper || this.helperBusy) return;
      const t = this.tables.find((x) => x.dirty > 0) || null;
      const sp = this.spills && this.spills.find((s) => s.active && !s.dead);
      if (!t && !sp) { this.walk(this.helper, -60, this.helper.y, 800); return; }
      this.helperBusy = true;
      const tx = t ? t.x + 70 : sp.x;
      this.walk(this.helper, tx, this.helper.y, 300 + Math.abs(this.helper.x - tx) * 2, () => {
        this.tweens.add({ targets: this.helper, angle: { from: -10, to: 10 }, duration: 150, yoyo: true, repeat: 3 });
        this.time.delayedCall(t && this.cfg.specialties?.helper === 2 ? 500 : 1000, () => { if (t) this.cleanTable(t, 'lady'); else this.cleanSpill(sp, true); this.helperBusy = false; this.helperQueue(); });
      });
    }
    spawnSpill() {
      const cands = this.tables.filter((t) => t.party && t.party.state === 'wait' && !t.spill);
      if (!cands.length) return;
      const t = pick(cands);
      const s = this.add.image(t.x + rnd(-30, 30), this.L.tableY + 50, 'spill').setDepth(27).setInteractive();
      s.setScale(120 / s.width); s.role = { type: 'spill' }; s.table = t; s.left = this.cfg.rag ? 1 : 2;
      t.spill = s; (this.spills = this.spills || []).push(s);
      Sfx.splat(); this.floatTxt('打翻了！好髒…', t.x, this.L.tableY + 10, '#ffb4a8', 22);
      if (this.cfg.helper) this.helperQueue();
    }
    cleanSpill(s, byHelper) {
      if (!s || s.dead) return;
      s.left = byHelper ? 0 : s.left - 1;
      Sfx.wipe(); this.glitter.explode(8, s.x, s.y);
      if (s.left > 0) { this.tweens.add({ targets: s, scale: s.scale * 0.8, duration: 120 }); return; }
      s.dead = true; s.disableInteractive(); this.st.clean++; Sfx.sparkle();
      if (s.table) s.table.spill = null;
      this.tweens.add({ targets: s, alpha: 0, duration: 200, onComplete: () => s.destroy() });
      this.markHint('clean');
    }

    // ---------- 店貓：每天（第 2 天起）晃進來一次，摸一下有小獎勵 ----------
    spawnCat() {
      const L = this.L, xs = [(this.tables[0].x + this.tables[1].x) / 2, (this.tables[1].x + this.tables[2].x) / 2];
      const tx = pick(xs), ty = L.tableY + 46;
      const c = this.add.image(W + 60, ty, 'cat_sit').setDepth(26).setFlipX(true);
      c.setScale(84 / c.height); c.role = { type: 'cat' }; c.setInteractive();
      this.cat = c; c.petted = false;
      this.tweens.add({ targets: c, x: tx, duration: 3200, ease: 'Sine.inOut', onComplete: () => {
        if (!c.active) return; c.setFlipX(false);
        this.floatTxt('喵～ 摸摸我', tx, ty - 70, '#ffe8b8', 22); Sfx.meow();
      } });
      this.tweens.add({ targets: c, y: ty - 4, duration: 260, yoyo: true, repeat: 11 });
      this.time.delayedCall(28000, () => this.catLeave());
    }
    petCat() {
      const c = this.cat; if (!c || c.petted) return;
      c.petted = true; this.st.pets++;
      c.setTexture('cat_purr'); c.setScale(84 / c.height);
      Sfx.meow(); this.hearts.explode(16, c.x, c.y - 40);
      // 小小的好運：所有客人心情 +10%、$20 招財
      if (!this.cfg.banquet) this.parties.forEach((p) => { if (p.state === 'wait') p.pat = Math.min(p.patMax, p.pat + p.patMax * 0.1); });
      if (this.mode === 'day') this.addMoney(20, c.x, c.y - 90, '店貓招財 +$20', '#ffd166', 26);
      this.time.delayedCall(4000, () => this.catLeave());
    }
    catLeave() {
      const c = this.cat; if (!c || !c.active || c.leaving) return;
      c.leaving = true; c.disableInteractive(); c.setTexture('cat_sit'); c.setScale(84 / c.height); c.setFlipX(true);
      this.tweens.add({ targets: c, x: -80, duration: 3000, ease: 'Sine.in', onComplete: () => { c.destroy(); if (this.cat === c) this.cat = null; } });
    }

    // ---------- 練習 / 教學 ----------
    startPracticeOrder() {
      if (this.st.over) return;
      const key = this.cfg.dish;
      this.practiceKey = key;
      if (this.hudDish) this.hudDish.setText(D.DISH[key].beer ? D.drinkName(key, this.cfg.chilled) : D.DISH[key].name);
      const p = { size: 1, chars: [this.mode === 'lesson' ? 'grandpa' : pick(D.CHARS)], order: [key], got: [false], pat: 1e9, patMax: 1e9, qPat: 1e9, state: 'queue', members: [], t: -1, face: 'w' };
      this.spawnParty(p);
      const d = D.DISH[key]; const sv = d.station || 'wok'; if (this.views[sv]) this.switchView(sv, true);
    }
    lessonEvent(e) {
      (this.lessonLog = this.lessonLog || []).push(e);
      if (this.mode === 'lesson' && e === 'serve' && !this.lessonDone) {
        const g = this.lastGrade || {};
        this.lessonDone = true;
        this.clearHint();
        const cold = D.DISH[this.cfg.dish] && D.DISH[this.cfg.dish].station === 'cold';
        this.setLessonText(g.q === '完美' ? `學會了！做得很完美${g.wokhei ? '，還有鑊氣' : ''}！` : cold ? '學會了！下次記得淋對醬再裝盤。' : '學會了！下次試著在綠色區間起鍋。');
        this.time.delayedCall(1700, () => this.cb.onLessonDone && this.cb.onLessonDone(this.cfg.dish, g));
      }
    }

    // ---------- 做法列：現在要做哪道菜、每一步打勾 ----------
    selDish() {
      let s = this.sel;
      if (s && (!s.p || s.p.state !== 'wait' || s.p.got[s.k])) s = this.sel = null;
      if (!s) {
        const p = this.nextParty() || this.parties.find((x) => x.state === 'wait');
        if (!p) return null;
        // 優先挑目前料理台能做的那一道
        const ks = p.order.map((o, k) => k).filter((k) => !p.got[k]);
        const vOf = (o) => (D.DISH[o].beer ? 'drinks' : D.DISH[o].station || 'wok');
        const k = ks.find((k) => vOf(p.order[k]) === this.view);
        s = { p, k: k === undefined ? ks[0] : k, auto: true };
        if (s.k === undefined) return null;
      }
      this.curSel = s;
      return D.DISH[s.p.order[s.k]];
    }
    buildRecipe() {
      const L = this.L;
      this.rc = this.add.container(0, L.rcTop + L.rcH / 2).setDepth(52);
      this.rcSig = '';
    }
    drawRecipe() {
      const d = this.selDish(), L = this.L;
      const chips = [];
      let title = '', sub = '';
      if (!d) {
        title = this.mode === 'day' ? (this.queue.length || this.parties.length ? '等客人點菜…' : '等客人上門…') : '';
      } else {
        const s = this.curSel, vOf = d.beer ? 'drinks' : d.station || 'wok';
        title = `#${s.p.no || ''} ${d.beer ? D.drinkName(d.id, this.cfg.chilled) : d.name}`;
        if (d.tap) {
          const pouring = this.draft && this.draft.pouring;
          const mug = this.beerSlots.some((b) => b.state === 'open' && b.draft);
          chips.push({ tex: 'draft_tap', t: '按住拉霸', ok: pouring || mug }, { t: '倒到綠線', ok: mug }, { t: '上桌', ok: false });
        } else if (d.drink) chips.push({ tex: d.id, t: this.cfg.chilled ? '從冰箱拿' : '從箱子拿', ok: false }, { t: '拖到客人桌上', ok: false });
        else if (d.beer) {
          const c = this.beerSlots.some((b) => b.state), o = this.beerSlots.some((b) => b.state === 'open');
          chips.push({ tex: 'beer', t: '放上檯', ok: c }, { tex: 'opener', t: '開瓶', ok: o }, { t: '上桌', ok: false });
        } else if (vOf === 'fryer') {
          const fr = this.fryers.find((x) => x.food && x.food.ing === d.ing) || this.fryer, f = fr && fr.food && fr.food.ing === d.ing ? fr.food : null;
          chips.push({ tex: `${d.ing}_raw`, t: D.ING[d.ing].name, ok: !!f }, { t: '下鍋炸', ok: !!(f && f.p >= 1) }, { t: '甩油3下', ok: !!(f && f.shakes >= 3) });
          if (d.season) chips.push({ tex: d.season, t: D.SEASON[d.season].name, ok: !!(f && f.season === d.season) });
        } else if (vOf === 'steamer' || vOf === 'stew') {
          const u = this.pots[vOf].find((x) => x.food && x.food.ing === d.ing), f = u ? u.food : null;
          chips.push({ tex: `${d.ing}_raw`, t: D.ING[d.ing].name, ok: !!f });
          if (d.season) chips.push({ tex: d.season, t: D.SEASON[d.season].name, ok: !!(f && f.season === d.season) });
          chips.push({ t: vOf === 'steamer' ? '蒸到綠色' : '燉到綠色', ok: !!(f && f.p >= 1) }, { t: '點一下裝盤', ok: false });
        } else if (vOf === 'cold') {
          const u = this.coldBoard, f = u && u.food && u.food.ing === d.ing ? u.food : null;
          chips.push({ tex: `${d.ing}_ok`, t: D.ING[d.ing].name, ok: !!f });
          if (d.season) chips.push({ tex: d.season, t: '淋' + D.SEASON[d.season].name, ok: !!(f && f.season === d.season) });
          chips.push({ t: '點一下裝盤', ok: false });
        } else {
          const P = D.dishParts(d);
          const w = this.woks.find((x) => {
            if (!x.food || x.burnt || x.food.ing !== d.ing) return false;
            const fs = [x.food.season, x.food.season2].filter(Boolean);
            return fs.every((s) => P.seasons.includes(s));
          }) || this.woks.find((x) => x.food && x.food.ing === d.ing);
          const f = w ? w.food : null, need = D.ING[d.ing].toss || 2;
          chips.push({ opt: true, tex: 'oil', t: '+沙拉油', ok: !!(f && f.oiled) });
          chips.push({ tex: `${d.ing}_raw`, t: D.ING[d.ing].name, ok: !!f });
          const fa = (f && f.adds) || [], fs = f ? [f.season, f.season2] : [];
          P.adds.forEach((a) => chips.push({ tex: `${a}_raw`, t: '+' + D.ING[a].name, ok: fa.includes(a) }));
          P.seasons.forEach((s) => chips.push({ tex: s, t: D.SEASON[s].name, ok: fs.includes(s) }));
          chips.push({ t: `翻炒${f ? ' ' + Math.min(f.tosses, need) + '/' + need : need > 2 ? ' ' + need + '下' : ''}`, ok: !!(f && f.tosses >= need) }, { t: '熟了裝盤', ok: !!(f && f.p >= 1) });
        }
        if (vOf !== this.view && this.views[vOf]) sub = `→ 切到「${D.TABS.find((t) => t.id === vOf).name}」`;
      }
      const sig = title + '|' + sub + '|' + chips.map((c) => c.t + (c.ok ? 1 : 0)).join(',');
      if (sig === this.rcSig) return;
      this.rcSig = sig;
      const rc = this.rc; rc.removeAll(true);
      const tt = T(this, 16, 0, title, title.length > 8 ? 17 : 20, '#c1121f', { stroke: '#fff3d6', strokeThickness: 2 }).setOrigin(0, 0.5);
      rc.add(tt);
      const left = 16 + Math.max(130, tt.width + 10);
      const maxX = W - 18;
      const avail = Math.max(80, maxX - left);
      const specs = chips.map((c) => {
        const lbl = T(this, 0, 0, (c.ok ? '✓' : '') + c.t, 14, c.ok ? '#15803d' : c.opt ? '#8a6a3a' : '#3a1606', { strokeThickness: 0 }).setOrigin(0, 0.5);
        const iw = c.tex ? 22 : 0;
        return { c, lbl, iw, cw: Math.min(avail, iw + lbl.width + 12) };
      });
      const rows = [];
      let row = [], rw = 0;
      specs.forEach((s) => {
        if (row.length && rw + s.cw > avail) { rows.push(row); row = []; rw = 0; }
        row.push(s); rw += s.cw + 4;
      });
      if (row.length) rows.push(row);
      const nR = Math.max(1, rows.length);
      const chipH = Math.min(34, Math.max(22, (L.rcH - 8) / nR - 2));
      const half = chipH / 2;
      const totalH = nR * chipH + (nR - 1) * 3;
      rows.forEach((items, ri) => {
        let x = left;
        const y = -totalH / 2 + ri * (chipH + 3) + chipH / 2;
        items.forEach((s) => {
          const { c, lbl, iw, cw } = s;
          const g = this.add.graphics();
          g.fillStyle(c.ok ? 0xdcfce7 : c.opt ? 0xfff7e6 : 0xffffff, 1); g.fillRoundedRect(x, y - half, cw, chipH, 9);
          g.lineStyle(2, c.ok ? 0x16a34a : c.opt ? 0xc9a46a : 0x3a1606, 1);
          if (c.opt) { for (let k = 0; k < cw; k += 10) { g.lineBetween(x + k, y - half, x + Math.min(cw, k + 5), y - half); g.lineBetween(x + k, y + half, x + Math.min(cw, k + 5), y + half); } }
          else g.strokeRoundedRect(x, y - half, cw, chipH, 9);
          rc.add(g);
          if (c.tex) {
            const im = this.add.image(x + 5 + 9, y, c.tex);
            im.setScale(Math.min(20 / im.width, 20 / im.height, 0.36));
            rc.add(im);
          }
          lbl.setPosition(x + 6 + iw, y); rc.add(lbl);
          x += cw + 4;
        });
      });
      if (sub) rc.add(T(this, W - 18, 0, sub, 16, '#ffffff', { backgroundColor: '#c1121f', padding: { x: 6, y: 4 }, strokeThickness: 0 }).setOrigin(1, 0.5));
    }

    // ---------- 雜項特效 ----------
    floatTxt(s, x, y, color, size) {
      const t = T(this, clamp(x, 100, W - 100), y, s, size || 26, color || '#fff').setOrigin(0.5).setDepth(220);
      this.tweens.add({ targets: t, y: y - 60, alpha: { from: 1, to: 0 }, duration: 1200, ease: 'Cubic.out', onComplete: () => t.destroy() });
    }
    say(s, x, y) { this.lastSay = s; this.floatTxt(s, x, y, '#fff7e0', 22); Sfx.bad(); }
    banner(s, color) {
      // 座位區橫幅：系統黑體，中文逐字換行、優先在標點處斷行；太高再縮小字級。
      const padX = 28, pop = 1.08;
      const maxW = Math.floor((W - padX * 2) / pop);
      const topLimit = (this.L.hud || 76) + 8;
      const botLimit = this.L.kTop - 8;
      const maxH = Math.max(72, botLimit - topLimit);
      const brk = /[：:，,、。；;！!？?\s]/;
      const wrapCjk = (text, obj) => {
        const ctx = obj.context;
        const limit = Math.max(40, (obj.style && obj.style.wordWrapWidth) || maxW);
        const lines = [];
        String(text).split(/\n/).forEach((para) => {
          let line = '';
          for (let i = 0; i < para.length; i++) {
            const ch = para[i];
            const trial = line + ch;
            if (line && ctx.measureText(trial).width > limit) {
              let cut = -1;
              for (let j = line.length - 1; j > Math.floor(line.length * 0.35); j--) {
                if (brk.test(line[j])) { cut = j + 1; break; }
              }
              if (cut > 0) { lines.push(line.slice(0, cut).trimEnd()); line = line.slice(cut) + ch; }
              else { lines.push(line); line = ch; }
            } else line = trial;
          }
          if (line) lines.push(line);
        });
        return lines;
      };
      const mk = (sz) => {
        const stroke = Math.max(6, Math.round(sz / 6));
        return T(this, W / 2, this.L.kTop - 170, s, sz, color || '#fff', {
          stroke: '#3a1606', strokeThickness: stroke, align: 'center',
          wordWrap: { width: Math.max(80, maxW - stroke), useAdvancedWrap: true, callback: wrapCjk },
        }).setOrigin(0.5).setDepth(230);
      };
      let size = 60, t = mk(size);
      t.setName('nmBanner');
      const tooTall = () => t.height > maxH + 2 || t.height > size * 2.85;
      while (size > 28 && (t.width > maxW + 2 || tooTall())) {
        t.destroy();
        size -= 2;
        t = mk(size);
        t.setName('nmBanner');
      }
      let y = this.L.kTop - 170;
      const hh = t.height;
      if (y - hh / 2 < topLimit) y = topLimit + hh / 2;
      if (y + hh / 2 > botLimit) y = Math.max(topLimit + hh / 2, botLimit - hh / 2);
      t.setPosition(W / 2, y);
      this._banner = t;
      t.setScale(0.3);
      const backOut = (v) => { v = v - 1; const o = 0.7; return v * v * ((o + 1) * v + o) + 1; };
      this.tweens.add({ targets: t, scale: 1, duration: 300, ease: backOut });
      this.tweens.add({ targets: t, alpha: 0, delay: 1300, duration: 400, onComplete: () => { if (this._banner === t) this._banner = null; t.destroy(); } });
    }

    // ---------- 主迴圈 ----------
    update(time, delta) {
      (this.parties || []).forEach((pt) => (pt.members || []).forEach((m) => { if (m.legClone) this.syncLegClone(m); }));
      if (this.st.over && this.st.closed) return;
      const dt = Math.min(0.05, delta / 1000) * this.timeScale;
      // v5 全域防護：單一幀出錯不會讓整個遊戲卡死（記錄下來、放掉拖曳、下一幀繼續）
      try { this.step(dt); this.chalTick(); } catch (e) { NMPlay.logError(e, 'update'); try { this.cancelDrag && this.cancelDrag(true); } catch (e2) {} }
      if (NMPlay.debug) NMPlay.debugTick(this, delta);
    }
    step(dt) {
      const st = this.st, cfg = this.cfg, day = this.mode === 'day';
      if (!st.over) {
        st.time += dt;
        if (day) {
          if (st.time < st.len && this.queue.length < 4 && st.time >= this.schedule[0] && st.time >= (st.nextArrival || 0)) {
            this.schedule.shift();
            this.spawnParty();
            st.nextArrival = st.time + this.arrivalGap;
          }
          if (cfg.day >= 2 && !st.catDone) { st.catT -= dt; if (st.catT <= 0) { st.catDone = true; this.spawnCat(); } }
          if (cfg.day >= 2) { st.spillT -= dt; if (st.spillT <= 0) { this.spawnSpill(); st.spillT = rnd(30, 50); } }
          // 排隊耐心
          this.queue.forEach((p, qi) => {
            p.qPat -= dt;
            const r = clamp(p.qPat / D.curve.queuePatience, 0, 1), g = p.qRing; g.clear();
            if (qi === 0) { g.lineStyle(7, r > 0.5 ? 0x4ade80 : r > 0.25 ? 0xfacc15 : 0xef4444, 1); g.beginPath(); g.arc(p.qx, this.L.floorY - this.standH() - 6, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r); g.strokePath(); }
          });
          const gone = this.queue.filter((p) => p.qPat <= 0);
          gone.forEach((p) => { this.queue = this.queue.filter((x) => x !== p); st.lost++; this.partyLeave(p, true); });
          if (gone.length) this.layoutQueue();
        }
        this.sweepStuckDrag && this.sweepStuckDrag();
        // 點單列慣性
        if (!this.tkDragging && (this.tkMaxScroll || 0) > 0 && this.tkScrollV) {
          this.tkScroll = clamp((this.tkScroll || 0) + this.tkScrollV * dt, 0, this.tkMaxScroll);
          this.tkScrollV *= Math.exp(-5.5 * dt);
          if (this.tkScroll <= 0 || this.tkScroll >= this.tkMaxScroll) this.tkScrollV = 0;
          if (Math.abs(this.tkScrollV) < 14) this.tkScrollV = 0;
          this.applyTkScroll(false);
        }
        if (this.tkModal && this.tkModal.timeTxt && this.tkModal.p) {
          const sec = Math.max(0, Math.ceil(this.tkModal.p.pat || 0));
          const label = this.mode === 'day' ? `剩餘 ${sec} 秒` : '練習中';
          if (this.tkModal.timeTxt.text !== label) this.tkModal.timeTxt.setText(label);
        }
        if (day) this.stepUpgrades(dt);
        if (day) this.stepV6(dt);
        this.stepDraft(dt);
        // 桌上客人耐心
        this.parties.forEach((p) => {
          if (p.state === 'eat') { p.eatT -= dt; if (Math.random() < dt * 6) this.crumbs.explode(3, this.tables[p.t].x + rnd(-50, 50), this.L.floorY - this.L.seatH * 0.55); if (p.eatT <= 0) this.partyLeave(p, false); return; }
          if (p.state === 'browse') {
            p.browseT -= dt;
            const orderGap = day ? Math.max(2.5, 9 - 0.7 * cfg.day) : 0;
            if (p.browseT <= 0 && st.time - st.lastOrderT >= orderGap) this.placeOrder(p);
            return;
          }
          if (p.state !== 'wait' || !day) return;
          const t = this.tables[p.t];
          p.pat -= cfg.banquet ? dt : dt * (cfg.patDrain || 1) * (t.spill ? 1.5 : 1);
          if (p.courseTag) {
            const label = '第' + (p.got.indexOf(false) + 1) + '道 · ' + Math.max(0, Math.ceil(p.pat)) + '秒';
            if (p.courseTag.text !== label) p.courseTag.setText(label);
          }
          const r = p.pat / p.patMax;
          p.bar.width = Math.max(0, p.barW * r);
          p.bar.fillColor = r > 0.5 ? 0x4ade80 : r > 0.25 ? 0xfacc15 : 0xef4444;
          this.setFace(p, r < 0.3 ? 'a' : 'w');
          if (r < 0.25) p.ticket.x = (p.tkX || p.ticket.x) + Math.sin(st.time * 40) * 3;
          if (p.pat <= 0) { st.lost++; st.combo = 0; this.partyLeave(p, true); }
        });
        if (day) {
          const empty = !this.schedule.length && !this.queue.length && !this.parties.length && !this.tables.some((t) => t.reserved);
          if (st.time >= st.len) this.closeDay('打烊囉！');
          else if (empty && st.time > 30) this.closeDay('客人都招呼完了！');
        }
        if (day) st.dirtySec += dt * this.tables.filter((t) => t.dirty > 0).length;
        st.slotT -= dt; if (st.slotT <= 0) { st.slotT = 0.4; this.refreshTabBadges(); }
      }
      const sdt = this.outage > 0 ? 0 : dt;   // v6 停電：工作站全停
      this.woks.forEach((w) => this.stepWok(w, sdt));
      for (const fr of this.fryers) this.stepFryer(fr, sdt);
      for (const u of this.pots.steamer) this.stepPot(u, sdt);
      for (const u of this.pots.stew) this.stepPot(u, sdt);
      st.hintT -= dt;
      if (st.hintT <= 0 && !st.over) {
        st.hintT = 0.25;
        this.drawRecipe();
        if (!this.lessonDone) this.updateHints();
        if (day) {
          // v6：營業中沒有救援廣告
        }
      }
      if (day) {
        const left = Math.max(0, Math.ceil(st.len - st.time));
        if (left !== this._left) { this._left = left; this.hudTime.setText(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`).setColor(left <= 15 ? '#ff5a4f' : '#ffffff'); if (left <= 5 && left > 0) Sfx.click(); }
        if (this.dirtyHud) { this.dirtyHud = false; this.hudMoney.setText('$' + fmt(st.earned)); }
        st.goalT = (st.goalT || 0) - dt; if (st.goalT <= 0) { st.goalT = 1; this.drawGoal(); }
      }
    }
    drawBar(g, x, y, bw, p, pEnd, pBurn) {
      const z = (v) => clamp(v / pBurn, 0, 1) * bw;
      g.clear();
      g.fillStyle(0x000000, 0.6); g.fillRoundedRect(x - 4, y - 4, bw + 8, 18, 8);
      g.fillStyle(0x9ca3af, 1); g.fillRect(x, y, z(0.8), 10);
      g.fillStyle(0xfacc15, 1); g.fillRect(x + z(0.8), y, z(1) - z(0.8), 10);
      g.fillStyle(0x22c55e, 1); g.fillRect(x + z(1), y, z(pEnd) - z(1), 10);
      g.fillStyle(0xf97316, 1); g.fillRect(x + z(pEnd), y, bw - z(pEnd), 10);
      g.fillStyle(0xffffff, 1); g.fillRect(x + z(p) - 2, y - 6, 5, 22);
    }
    stepWok(w, dt) {
      const f = w.food;
      if (!f) { w.snd.set(0); return; }
      const fire = FIRE[w.fire].m;
      if (!w.burnt) {
        const scorch = f.stick >= 1;
        f.p += (dt / D.ING[f.ing].t) * fire * (this.cfg.cookMul || 1) * (scorch ? 1.4 : 1) * (f.oilT > 0 ? 1.25 : 1);
        f.stick += dt * 0.26 * fire;
        if (f.oilT > 0) f.oilT -= dt;
        if (f.p >= f.pBurn) {
          w.burnt = true; this.st.burnt++; this.mistakeFood('wok', f, 'burnt'); Sfx.burnt();
          this.floatTxt('燒焦了！', w.x, w.y - 100, '#ff5a4f'); this.vis(w).sparks.explode(30, w.x, w.y);
          w.warn.setVisible(false); w.glow.setAlpha(0); this.drawPips(w);
        }
        const p = f.p, im = w.imgs;
        const rawA = 1 - clamp((p - 0.2) / 0.8, 0, 1);
        const burnA = clamp((p - f.pEnd) / (f.pBurn - f.pEnd), 0, 1);
        im.raw.setAlpha(rawA); im.ok.setAlpha((1 - rawA) * (1 - burnA)); im.burnt.setAlpha(burnA);
        if (p >= 1 && p <= f.pEnd && Math.random() < dt * 5) this.vis(w).glitter.explode(2, w.x + rnd(-50, 50), w.y - 30 + rnd(-15, 15));
        if (f.wokhei) { w.glow.setAlpha(0.45 + 0.3 * Math.sin(this.st.time * 8)); if (Math.random() < dt * 8) this.vis(w).goldDust.explode(1, w.x + rnd(-50, 50), w.y - 40); }
        const stf = p < 0.5 ? 280 : p < 1 ? 140 : 70;
        if (!w.steam.emitting) w.steam.start(); w.steam.setFrequency(stf);
        const smoky = scorch || p > f.pEnd + (f.pBurn - f.pEnd) * 0.3;
        if (smoky && !w.smoke.emitting) w.smoke.start(); if (!smoky && w.smoke.emitting) w.smoke.stop();
        if (smoky) w.smoke.setFrequency(scorch ? 120 : 90);
        const warnOn = f.stick >= 0.75 || p > f.pEnd;
        w.warn.setText(p > f.pEnd ? '快起鍋！' : '快翻鍋！');
        w.warn.setVisible(warnOn && this.view === 'wok'); if (warnOn) w.warn.setAlpha(0.5 + 0.5 * Math.sin(this.st.time * 18));
        w._bt = (w._bt || 0) - dt;
        if (this.view === 'wok' && w._bt <= 0) { w._bt = 0.08; const bw = 160 * w.sz; this.drawBar(w.bar, w.x - bw / 2, w.y + 84 * w.sz, bw, p, f.pEnd, f.pBurn); }
        w.snd.set(clamp(0.35 + 0.35 * fire + (scorch ? 0.3 : 0), 0, 1));
      } else {
        w.flashT += dt;
        const on = Math.floor(w.flashT * 6) % 2 === 0;
        w.wokImg.setTint(on ? 0xff4d4d : 0xffffff); if (w.imgs) w.imgs.burnt.setAlpha(1);
        if (!w.smoke.emitting) w.smoke.start(); w.smoke.setFrequency(45);
        if (Math.random() < dt * 1.5) this.vis(w).sparks.explode(12, w.x, w.y);
        w.snd.set(0.25);
      }
    }
    stepFryer(fr, dt) {
      const f = fr.food, ft = this.cfg.fryTemp || 0;
      const target = 0.7;
      if (fr.state === 'frying') fr.temp += (target - fr.temp) * dt * (0.22 + 0.2 * ft);
      else fr.temp += (0.74 - fr.temp) * dt * 0.5;
      // 油溫計
      // v5：油溫計貼著鍋子左邊（不擠到左邊食材欄）；只有看得到、而且溫度有變時才重畫（省電）
      const g = fr.gauge, gx = fr.potX - 102 * fr.sz, gy = fr.potY - 60 * fr.sz, gh = 112 * fr.sz, shown = this.view === 'fryer', tq = Math.round(fr.temp * 100);
      if (shown && tq !== fr._tq) { fr._tq = tq;
      g.clear(); g.fillStyle(0x000000, 0.55); g.fillRoundedRect(gx - 9, gy - 6, 18, gh + 12, 9);
      g.fillStyle(0x3b82f6, 1); g.fillRect(gx - 5, gy + gh * 0.45, 10, gh * 0.55);
      g.fillStyle(0x22c55e, 1); g.fillRect(gx - 5, gy + gh * 0.15, 10, gh * 0.3);
      g.fillStyle(0xef4444, 1); g.fillRect(gx - 5, gy, 10, gh * 0.15);
      g.fillStyle(0xffffff, 1); g.fillRect(gx - 12, gy + gh * (1 - fr.temp) - 2, 24, 5); }
      if (!f) { fr.snd.set(0); return; }
      const im = fr.imgs;
      if (fr.state === 'frying' && !fr.burnt) {
        const speed = 0.55 + 0.9 * fr.temp;
        f.p += (dt / f.t) * speed * (this.cfg.cookMul || 1);
        fr.bubbles.setFrequency(Math.round(120 - 90 * fr.temp), 2);
        if (this.view === 'fryer' && Math.random() < dt * 3) this.oil.explode(2, fr.potX + rnd(-50, 50), fr.potY - 50);
        if (f.p >= f.pBurn) { fr.burnt = true; this.st.burnt++; this.mistakeFood('fryer', f, 'burnt'); Sfx.burnt(); this.floatTxt('炸焦了！', fr.x, fr.y - 120, '#ff5a4f'); fr.bImg.setTint(0x777777); this.fryUp(fr); }
        fr.snd.set(0.6 + 0.4 * fr.temp);
      } else fr.snd.set(0);
      const p = f.p, rawA = 1 - clamp((p - 0.2) / 0.8, 0, 1), burnA = fr.burnt ? 1 : clamp((p - f.pEnd) / (f.pBurn - f.pEnd), 0, 1);
      im.raw.setAlpha(rawA); im.ok.setAlpha((1 - rawA) * (1 - burnA)); im.burnt.setAlpha(burnA);
      fr._bt = (fr._bt || 0) - dt;
      if (shown && fr._bt <= 0) { fr._bt = 0.08; const bw = 150 * fr.sz; this.drawBar(fr.bar, fr.potX - bw / 2, fr.potY + 66 * fr.sz, bw, p, f.pEnd, f.pBurn); }
      fr.tip.setText(fr.state === 'up' && p >= 0.8 && !fr.burnt ? (f.shakes < 3 ? `甩油 ${f.shakes}/3` : '可以裝盤') : fr.state === 'frying' && p >= 1 && p <= f.pEnd ? '起鍋！' : '');
    }
    // 隱藏中的工作站不要在畫面上噴粒子
    vis(w) { const v = w && w.view ? w.view : 'wok'; return this.view === v ? this : this.nullFx || (this.nullFx = { glitter: { explode() {} }, goldDust: { explode() {} }, sparks: { explode() {} }, oilPop: { explode() {} }, steamPuff: { explode() {} }, foam: { explode() {} } }); }
    closeDay(msg) {
      const st = this.st; if (st.over) return; st.over = true; this.clearHint();
      Sfx.bell(); this.banner(msg, '#ffd166');
      // 打烊後不再倒數用餐時間，先把已上齊但未離席的帳單移到桌上。
      [...this.parties].forEach(p => {
        if (['wait','browse','eat'].includes(p.state)) this.partyLeave(p, false);
      });
      [...this.queue].forEach((p) => this.partyLeave(p, false)); this.queue = [];
      this.time.delayedCall(900, () => this.collectAll());
      this.time.delayedCall(1700, () => {
        st.closed = true;
        this.allUnits().forEach((u) => u.snd.set(0));
        Sfx.ambience(false);
        const rating = D.rate(st, this.cfg.locIdx || 0);
        this.cb.onEnd && this.cb.onEnd({ rating, storyDone: !!st.storyDone, seconds: Math.min(st.time, st.len), flow: D.flow(st), technique: st.technique || 0, ordered: st.ordered, food: st.food, inOrder: st.inOrder, pets: st.pets, avgWait: rating.avgWait, earned: st.earned, served: st.served, perfect: st.perfect, burnt: st.burnt, lost: st.lost, xp: st.xp, maxCombo: st.maxCombo, beer: st.beer, season: st.season, tosses: st.tosses, wokhei: st.wokhei, clean: st.clean, fried: st.fried, group6: st.group6, parties: st.totalParties, early: st.time < st.len, dishStats: st.dishStats || {}, mist: st.mist || {}, tipIn: st.tipIn || 0, wrongN: st.wrongN || 0, regVisits: st.regVisits || [], waste: st.waste || 0, wasteN: st.wasteN || 0, wasteScore: st.wasteScore || 0, toasts: st.toasts || 0, draftPerfect: st.draftPerfect || 0, washed: st.washed || 0, noPlate: st.noPlate || 0 });
      });
    }
    refillPatience() { if (this.cfg.banquet) return; this.parties.forEach((p) => { if (p.state === 'wait') p.pat = p.patMax; }); this.queue.forEach((p) => (p.qPat = D.curve.queuePatience)); this.floatTxt('客人耐心回滿！', W / 2, this.L.stallBot - 120, '#4ade80', 32); Sfx.cheers(); }
  }


  // ===================== v4b 升級：幫手、裝飾、飲料、付款（資料在 data.js 的 NM.UPGRADES） =====================
  Object.assign(Play.prototype, {
    // v5：飯鍋、電扇、電視、招財貓都放在櫃檯左側（刷卡機在右側），有買才出現；櫃檯在客人腳下，不會擋到人、盤子或點單
    buildCounterDecor() {
      const cfg = this.cfg, L = this.L, base = L.stallBot - 3, h = L.counterH - 4;
      const list = [cfg.rice && 'ricecooker', cfg.fan && 'fan', cfg.tv && 'tv', cfg.luckycat && 'luckycat'].filter(Boolean);
      let x = 14;
      this.counterDecor = list.map((k) => {
        const im = fitTo(this.add.image(0, base, k).setOrigin(0.5, 1), k === 'tv' ? 56 : 44, h).setDepth(24);
        im.x = x + im.displayWidth / 2; x += im.displayWidth + 10;
        if (k === 'fan') this.tweens.add({ targets: im, angle: { from: -4, to: 4 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        if (k === 'luckycat') this.tweens.add({ targets: im, angle: { from: -4, to: 4 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        if (k === 'ricecooker') { const st = this.add.image(im.x, base - im.displayHeight, 'soft').setDepth(24).setAlpha(0.35).setScale(0.25); this.tweens.add({ targets: st, y: st.y - 14, alpha: 0, scale: 0.5, duration: 1500, repeat: -1 }); }
        return { k, im };
      });
    },
    buildUpgrades() {
      const cfg = this.cfg, L = this.L;
      this.U = { npcs: [], cook: null, mach: null, waiterT: 2, busyPlates: new Set() };
      if (this.mode !== 'day') return;
      // 招財貓（裝飾：揮手）
      if (cfg.luckycat) {
      }
      this.buildCounterDecor();
      // 幸運紅燈籠：背景燈籠發出暖光
      if (cfg.lantern) { const g = this.add.rectangle(W / 2, L.hud + 60, W, 90, 0xff6a3d, 0.08 * cfg.lantern).setDepth(2).setBlendMode('ADD'); this.tweens.add({ targets: g, alpha: { from: 0.6, to: 1 }, duration: 1400, yoyo: true, repeat: -1 }); }
      if (cfg.cardpay) fitTo(this.add.image(W - 34, L.stallBot - 3, 'cardpay').setOrigin(0.5, 1), 54, L.counterH - 4).setDepth(24);
      if (cfg.waiter) { this.U.waiter = this.fitChar(this.add.image(-60, L.floorY + 12, 'h_waiter'), 'h_waiter').setDepth(33); }
      // 二廚：接手最後一口炒鍋
      if (cfg.cook2 && this.woks.length >= 2) {
        const w = this.woks[this.woks.length - 1]; w.npc = true;
        const allow = D.COOK2_DISHES[Math.min(cfg.cook2, D.COOK2_DISHES.length) - 1].filter((k) => cfg.menu.includes(k));
        const im = this.fitChar(this.add.image(w.x + 70, w.y + 40, 'h_cook2'), 'h_cook2').setDepth(48); im.setScale(im.scaleX * 0.72);
        const lb = T(this, w.x, w.y - 110, '二廚', 18, '#ffffff', { backgroundColor: '#3a1606', padding: { x: 6, y: 2 }, strokeThickness: 0 }).setOrigin(0.5).setDepth(72);
        const food = this.add.image(w.x, w.y - 6, 'plate').setDepth(47).setVisible(false);
        const bar = this.add.rectangle(w.x - 50, w.y - 86, 0, 8, 0x4ade80).setOrigin(0, 0.5).setDepth(72);
        [im, lb, food, bar].forEach((o) => this.addToView('wok', o));
        this.U.cook = { kind: 'cook', w, allow, im, food, bar, key: null, t: 0, T: 0 };
      }
      // 自動料理機：放在出菜檯左邊
      if (cfg.automachine) {
        const allow = (cfg.autoDishes && cfg.autoDishes.length ? cfg.autoDishes : cfg.menu.filter((k) => D.DISH[k].station === 'wok').sort((a, b) => D.DISH[a].price - D.DISH[b].price)).slice(0, cfg.automachine);
        const x = W - 150 - 48, y = L.counterY - 4;
        const im = fitTo(this.add.image(x, y, 'automachine'), 86, 86).setDepth(41);
        const bar = this.add.rectangle(x - 36, y + 46, 0, 7, 0x60a5fa).setOrigin(0, 0.5).setDepth(42);
        const lb = T(this, x, y - 50, '自動料理機', 13, '#ffffff', { backgroundColor: '#1e3a5f', padding: { x: 4, y: 1 }, strokeThickness: 0 }).setOrigin(0.5).setDepth(42);
        this.U.mach = { kind: 'mach', allow, im, bar, lb, key: null, t: 0, T: 0, x, y };
      }
    },
    // 還沒上、也還沒人在做的菜
    pendingDish(allow) {
      const want = {};
      this.parties.forEach(p => {
        if (p.state !== 'wait') return;
        // 辦桌只做每桌下一道，避免後續菜色先占滿盤位。
        const next = p.got.indexOf(false);
        p.order.forEach((o,i) => {
          if ((!this.cfg.banquet || i === next) && !p.got[i] && allow.includes(o)) want[o] = (want[o] || 0) + 1;
        });
      });
      this.plates.forEach((q) => { if (q.dish && want[q.dish.key]) want[q.dish.key]--; });
      [this.U.cook, this.U.mach].forEach((c) => { if (c && c.key && want[c.key]) want[c.key]--; });
      this.woks.forEach((w) => { if (!w.npc && w.food) { const k = D.dishKey('wok', w.food.ing, w.food.season); if (want[k]) want[k]--; } });
      return Object.keys(want).find((k) => want[k] > 0) || null;
    },
    stepWorker(c, dt) {
      if (!c) return;
      if (!c.key) {
        const k = this.pendingDish(c.allow); if (!k) { c.bar.width = 0; return; }
        const d = D.DISH[k], ing = D.ING[d.ing];
        c.key = k; c.t = 0; c.T = (ing.t + ing.wp * 0.5) * (c.kind === 'mach' ? 1.7 : 1.35) / (this.cfg.cookMul || 1) + 1.5;
        if (c.kind === 'cook') { c.food.setTexture(`${d.ing}_raw`).setVisible(true); c.food.setScale(90 / c.food.width); this.tweens.add({ targets: c.im, angle: { from: -6, to: 6 }, duration: 260, yoyo: true, repeat: -1 }); }
        else this.tweens.add({ targets: c.im, scaleX: c.im.scaleX * 1.03, duration: 300, yoyo: true, repeat: -1 });
        return;
      }
      c.t += dt * (c.kind === 'cook' && this.cfg.specialties?.cook2 === 1 ? 1.2 : 1); c.bar.width = 100 * Math.min(1, c.t / c.T) * (c.kind === 'mach' ? 0.72 : 1);
      if (c.kind === 'cook' && c.t > c.T * 0.5) c.food.setTexture(`${D.DISH[c.key].ing}_ok`);
      if (c.t < c.T) return;
      const p = this.resolvePlate(); if (!p || p.dish) return; // 等空盤
      if (!this.havePlate(true)) return;   // v6：沒有乾淨餐具就等
      const d = D.DISH[c.key], r = Math.random();
      // 二廚：偶爾失手；料理機：穩定但普通。都沒有鍋氣
      const q = c.kind === 'mach' ? '普通' : r < (this.cfg.specialties?.cook2 === 2 ? .7 : .5) ? '完美' : r < 0.8 ? '過熟' : '半熟';
      this.putOnPlate(p, { key: c.key, ing: d.ing, season: d.season, q, tosses: 2, wokhei: false, img: D.dishImg(d), by: c.kind });
      this.floatTxt(c.kind === 'mach' ? '機器出菜' : q === '完美' ? '二廚出菜' : '二廚手滑…', p.x, p.y - 70, c.kind === 'mach' ? '#93c5fd' : '#fde68a', 22);
      c.key = null; this.tweens.killTweensOf(c.im); c.im.setAngle(0); if (c.food) c.food.setVisible(false); c.bar.width = 0;
    },
    stepUpgrades(dt) {
      const cfg = this.cfg, U = this.U; if (!U || this.mode !== 'day') return;
      this.stepWorker(U.cook, dt); this.stepWorker(U.mach, dt);
      // 收錢／收桌
      // v5：會收錢的有「清潔阿姨 2 級以上」「外場幫手」「刷卡機」；兩位幫手都有時收得更快
      const ladyCash = (cfg.helper || 0) >= 2, waiterCash = (cfg.waiter || 0) >= 1;
      const cashLim = ladyCash && waiterCash ? 0.6 : waiterCash ? 1.2 : ladyCash ? 1.8 : cfg.cardpay ? 3 : 1e9;
      const cashWho = waiterCash ? '外場收錢' : ladyCash ? '阿姨收錢' : '刷卡';
      this.tables.forEach((t) => {
        if (t.cash) { t.cashT = (t.cashT || 0) + dt; if (t.cashT >= cashLim) { t.cashT = 0; this.collectCash(t, cashWho); } } else t.cashT = 0;
        if (t.dirty <= 0) { t.upT = 0; return; }
        t.upT = (t.upT || 0) + dt;
        const clr = cfg.platesOn ? 1e9 : cfg.dishwasher >= 2 ? 2 : cfg.dishwasher ? 5 : 1e9;   // v6：洗碗機改成洗盤子，收桌交給清潔阿姨
        if (t.upT >= clr) this.cleanTable(t, 'auto');
      });
      // 外場工讀生：把裝好盤的菜送到對的那桌
      if (U.waiter && !U.waiterBusy) {
        U.waiterT -= dt;
        if (U.waiterT <= 0) {
          U.waiterT = [4, 3.6, 3, 2.4][Math.min(3, cfg.waiter || 1)] / (cfg.specialties?.waiter === 1 ? 1.25 : 1);
          for (const p of this.plates) {
            if (!p.dish || p.dish.unknown) continue;
            const candidates = this.parties.filter(x => x.state === 'wait' && (cfg.banquet
              ? x.order[x.got.indexOf(false)] === p.dish.key
              : x.order.some((o,i) => o === p.dish.key && !x.got[i])));
            if (cfg.specialties?.waiter === 2) candidates.sort((a,b) => a.pat-b.pat);
            const party = candidates[0];
            if (!party) continue;
            const t = this.tables[party.t]; U.waiterBusy = true; const wt = U.waiter;
            this.tweens.add({ targets: wt, x: t.x + 60, duration: 600, ease: 'Sine.inOut', onComplete: () => {
              if (p.dish && t.party === party && party.state === 'wait') this.serve(t, p.dish, () => { const vk = p.vesselKind || 'plate'; this.clearPlate(p); this.plateOut(t, vk); }, p);
              this.tweens.add({ targets: wt, x: -60, duration: 700, delay: 200, onComplete: () => (U.waiterBusy = false) });
            } });
            break;
          }
        }
      }
      // 冰箱補貨
      if (this.restockT > 0) {
        this.restockT -= dt;
        if (this.restockT <= 0) { this.drinkStock = cfg.drinkStock || 8; this.restockT = 0; this.refreshStockLbl && this.refreshStockLbl(); this.floatTxt('補貨完成！', W / 2, this.L.workBot - 90, '#4ade80', 22); }
      }
      // 精釀生啤機：自動把開好的酒端給點了對應品項的客人（瓶裝對瓶裝、生啤對生啤）
      if (cfg.autoBeer && this.beerSlots) {
        this._autoBeerT = (this._autoBeerT || 0.8) - dt;
        if (this._autoBeerT <= 0) {
          this._autoBeerT = 1.2;
          const open = this.beerSlots.find((b) => b.state === 'open');
          if (open) {
            const key = open.draft ? 'd_draft' : (open.drink || 'beer');
            const party = this.parties.find((x) => x.state === 'wait' && x.order.some((o, i) => o === key && !x.got[i]));
            if (party) this.serve(this.tables[party.t], { key, beer: true, draft: open.draft }, () => this.clearBeer(open), open);
          }
        }
      }
    },
  });

  Object.assign(Play.prototype, {
    // ===================== v5 蒸籠／燉鍋（同一套「鍋位」邏輯，最多 4 口，2×2 排列） =====================
    // 食材拖進鍋 → 自動開始蒸／燉（不用翻）→ 中途可以加調味 → 綠色區間點一下或拖到盤子 → 過頭會乾掉
    potSpec(kind) {
      return kind === 'steamer'
        ? { name: '蒸籠', base: 'steamer', lid: 'steamer_lid', tMul: 2.2, wpMul: 1.7, woMul: 1.6, burnTxt: '蒸過頭了！', steamTint: 0xffffff, dry: 0xe8e1cf }
        : { name: '燉鍋', base: 'stewpot', lid: 'stewpot_lid', tMul: 3.4, wpMul: 2.2, woMul: 2.0, burnTxt: '燉乾了！', steamTint: 0xfff3dc, dry: 0x6b4a2a };
    },
    buildPotView(kind, n) {
      const items = D.trayFor(this.cfg.menu, kind);
      const A = this.stationLayout(items, kind);
      const kinds = Array.from({ length: Math.max(1, Math.min(D.POT_MAX, n || 1)) }, () => kind);
      const S = this.layoutStationsIn(kinds, A.left, A.right, A.top, A.bot, 'pot');
      this.pots[kind] = kinds.map((_, i) => this.makePot(kind, i, S.pos[i].x, S.pos[i].y, S.sz));
    },
    makePot(kind, i, x, y, sz) {
      const sp = this.potSpec(kind);
      const base = this.add.image(x, y + 10 * sz, sp.base).setDepth(44); base.setScale((210 * sz) / base.width);
      // 食物在鍋口前面（看得到熟度）；蓋子掀開斜放在後上方
      const foodL = this.add.container(x, y - base.displayHeight * (kind === 'steamer' ? 0.12 : 0.18)).setDepth(45);
      const lid = this.add.image(x, y - 4 * sz, sp.lid).setDepth(46); lid.setScale((kind === 'steamer' ? 212 : 196) * sz / lid.width);
      const lidHome = { x, y: kind === 'steamer' ? y - 22 * sz : y - 34 * sz, a: 0 }, lidOpen = { x: x + 70 * sz, y: y - 92 * sz, a: 22 };
      lid.setPosition(lidHome.x, lidHome.y);
      const steam = this.add.particles(x, y - 40 * sz, 'soft', {
        speedY: { min: -90, max: -40 }, speedX: { min: -20, max: 20 }, scale: { start: 0.35 * sz, end: 1.4 * sz },
        alpha: { start: 0.35, end: 0 }, lifespan: 1300, tint: sp.steamTint, frequency: -1,
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 120 * sz, 16 * sz) },
      }).setDepth(70);
      const bar = this.add.graphics().setDepth(47);
      const label = T(this, x, y + 120 * sz, `${sp.name} ${i + 1}`, 15, '#fff3d6').setOrigin(0.5).setDepth(47);
      const warn = T(this, x, y - 120 * sz, '', 22, '#ff5a4f').setOrigin(0.5).setDepth(72);
      const zone = this.add.zone(x, y - 6 * sz, 236 * sz, 210 * sz).setInteractive().setDepth(61);
      zone.role = { type: 'pot', st: kind, i };
      const u = { kind, i, x, y, sz, sp, base, foodL, lid, lidHome, lidOpen, steam, bar, label, warn, zone, food: null, burnt: false, imgs: null, snd: Sfx.fryLoop(), _bt: 0 };
      this.sounds.push(u.snd);
      return u;
    },
    allUnits() { return [...(this.woks || []), ...(this.fryers || []), ...((this.pots && this.pots.steamer) || []), ...((this.pots && this.pots.stew) || [])]; },
    potUnit(r) { return r && this.pots && this.pots[r.st] ? this.pots[r.st][r.i] : null; },
    potLid(u, open) {
      this.tweens.killTweensOf(u.lid);
      const p = open ? u.lidOpen : u.lidHome;
      this.tweens.add({ targets: u.lid, x: p.x, y: p.y, angle: p.a, duration: 220, ease: open ? 'Back.out' : 'Quad.in' });
    },
    potLoad(u, k) {
      const ing = D.ING[k];
      if (!ing || !ing[u.kind === 'steamer' ? 'steam' : 'stew']) { this.say(`${ing ? ing.name : '這個'}不適合放進${u.sp.name}`, u.x, u.y - 120 * u.sz); return false; }
      if (u.food) { this.say(u.burnt ? '先把乾掉的倒掉' : `${u.sp.name}裡已經有東西了`, u.x, u.y - 120 * u.sz); return false; }
      const wm = this.winMul(), t = ing.t * u.sp.tMul;
      u.food = { ing: k, season: null, p: 0, t, pEnd: 1 + (ing.wp * u.sp.wpMul * wm) / t, tosses: 3 };
      u.food.pBurn = u.food.pEnd + (ing.wo * u.sp.woMul) / t;
      u.foodL.removeAll(true);
      const mk = (s) => { const im = this.add.image(0, 0, `${k}_${s}`); im.setScale((120 * u.sz) / im.width); u.foodL.add(im); return im; };
      u.imgs = { raw: mk('raw'), ok: mk('ok'), burnt: mk('burnt') };
      u.imgs.ok.setAlpha(0); u.imgs.burnt.setAlpha(0);
      u.foodL.setVisible(true);
      u.foodL.y = u.y - 90 * u.sz; this.tweens.add({ targets: u.foodL, y: u.y - u.base.displayHeight * (u.kind === 'steamer' ? 0.12 : 0.18), duration: 260, ease: 'Bounce.out' });
      this.potLid(u, true);
      u.steam.start(); Sfx.drop();
      this.markHint('drag'); this.lessonEvent('ing');
      return true;
    },
    potSeason(u, s) {
      if (!u.food || u.burnt) { this.say(u.burnt ? '乾掉了，倒掉吧' : `先把食材放進${u.sp.name}`, u.x, u.y - 120 * u.sz); return false; }
      if (u.food.season) { this.say('已經調味過了', u.x, u.y - 120 * u.sz); return false; }
      u.food.season = s;
      const ic = this.add.image(44 * u.sz, -16 * u.sz, s); ic.setScale((44 * u.sz) / ic.width); u.foodL.add(ic);
      Sfx.season(); this.glitter.explode(12, u.x, u.y - 30);
      this.markHint('season'); this.lessonEvent('season');
      return true;
    },
    potTap(u) {
      if (!u.food) { this.say(`把食材拖進${u.sp.name}`, u.x, u.y - 120 * u.sz); return; }
      if (u.burnt) { this.say(`${u.sp.burnTxt}拖去垃圾桶`, u.x, u.y - 120 * u.sz); Sfx.bad(); return; }
      if (u.food.p < 0.8) { this.say('還沒好，再等一下', u.x, u.y - 120 * u.sz); return; }
      const p = this.resolvePlate();
      if (!p || p.dish) { this.say('出菜盤滿了', u.x, u.y - 120 * u.sz); return; }
      this.platePot(u, p);
    },
    platePot(u, p) {
      if (u.burnt) { this.say(`${u.sp.burnTxt}倒進垃圾桶`, u.x, u.y - 120 * u.sz); return false; }
      p = this.resolvePlate(p);
      if (!p || p.dish) { this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '這個盤子有菜了', (p || this.plates[0]).x, (p || this.plates[0]).y - 60); return false; }
      const f = u.food; if (!f) return false;
      if (f.p < 0.8) { this.say('還沒好！再等一下', u.x, u.y - 120 * u.sz); return false; }
      if (!this.havePlate()) return false;
      const q = f.p < 1 ? '半熟' : f.p <= f.pEnd ? '完美' : '過熟';
      let key = D.dishKey(u.kind, f.ing, f.season);
      if (!D.DISH[key] && D.DISH[D.dishKey(u.kind, f.ing, null)]) key = D.dishKey(u.kind, f.ing, null);
      const d = D.DISH[key];
      this.putOnPlate(p, { key, ing: f.ing, season: f.season, q, tosses: 3, wokhei: false, img: d ? D.dishImg(d) : `${f.ing}_ok`, unknown: !d, station: u.kind });
      if (q === '完美') this.glitter.explode(16, p.x, p.y - 10);
      Sfx.plate && Sfx.plate();
      this.clearPot(u);
      this.lessonEvent('plate');
      return true;
    },
    clearPot(u) {
      this.tweens.killTweensOf(u.foodL);
      u.food = null; u.burnt = false; u.imgs = null; u.foodL.removeAll(true); u.foodL.setVisible(true);
      u.steam.stop(); u.bar.clear(); u.warn.setText(''); u.base.clearTint(); u._bt = 0;
      this.potLid(u, false);
    },
    dumpPot(u) {
      const food = u.food, burnt = u.burnt; let key = food ? D.dishKey(u.kind, food.ing, food.season) : null;
      this.clearPot(u); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (food) { if (!burnt) this.mistake(key, 'waste'); this.chargeWaste(D.WASTE.ofDish(key, burnt, !D.DISH[key]), burnt ? D.WASTE.scoreBurnt : D.WASTE.scoreDish); }
      this.lessonEvent('dump');
    },
    stepPot(u, dt) {
      const f = u.food;
      if (!f) { u.snd.set(0); return; }
      const shown = this.view === u.kind;
      if (!u.burnt) {
        f.p += (dt / f.t) * (this.cfg.cookMul || 1);
        if (f.p >= f.pBurn) {
          u.burnt = true; this.st.burnt++; this.mistakeFood(u.kind, f, 'burnt'); Sfx.burnt(); this.floatTxt(u.sp.burnTxt, u.x, u.y - 110 * u.sz, '#ff5a4f');
          u.base.setTint(0x9a8a7a); u.imgs.burnt.setAlpha(1); u.imgs.ok.setAlpha(0); u.imgs.raw.setAlpha(0);
        } else {
          const rawA = 1 - clamp((f.p - 0.2) / 0.8, 0, 1), burnA = clamp((f.p - f.pEnd) / (f.pBurn - f.pEnd), 0, 1);
          u.imgs.raw.setAlpha(rawA); u.imgs.ok.setAlpha((1 - rawA) * (1 - burnA)); u.imgs.burnt.setAlpha(burnA);
        }
        u.steam.setFrequency(f.p < 0.5 ? 260 : f.p < 1 ? 130 : 70);
        u.snd.set(shown ? 0.22 : 0);
      } else { u.steam.setFrequency(320); u.snd.set(0); }
      // 進度條、提示：只有看得到的時候才重畫（省電）
      u._bt -= dt;
      if (shown && u._bt <= 0) {
        u._bt = 0.1;
        const bw = 150 * u.sz; this.drawBar(u.bar, u.x - bw / 2, u.y + 100 * u.sz, bw, Math.min(f.p, f.pBurn), f.pEnd, f.pBurn);
        u.warn.setText(u.burnt ? '倒掉重來' : f.p > f.pEnd ? '快起鍋！' : f.p >= 1 ? '好了！點一下裝盤' : '');
      }
    },

    // ===================== 涼拌小菜：冷藏櫃拿現成 → 淋醬 → 裝盤（沒有火候） =====================
    buildColdView() {
      const items = D.trayFor(this.cfg.menu, 'cold');
      const A = this.stationLayout(items, 'cold');
      const x = (A.left + A.right) / 2, y = (A.top + A.bot) / 2 - 6;
      const sz = Math.min(1.2, Math.max(0.72, (A.right - A.left) / 300, (A.bot - A.top) / 260));
      this.coldBoard = this.makeColdBoard(x, y, sz);
    },
    makeColdBoard(x, y, sz) {
      const base = this.add.graphics().setDepth(44);
      const bw = 220 * sz, bh = 168 * sz;
      base.fillStyle(0x4b5560, 1); base.fillRoundedRect(x - bw / 2, y - bh / 2 + 18 * sz, bw, bh - 8 * sz, 16);
      base.fillStyle(0x9aa5b1, 1); base.fillRoundedRect(x - bw / 2 + 8, y - bh / 2 + 24 * sz, bw - 16, bh - 28 * sz, 12);
      const plate = this.add.image(x, y + 8 * sz, 'plate').setDepth(45);
      plate.setDisplaySize(176 * sz, 110 * sz);
      const foodL = this.add.container(x, y - 6 * sz).setDepth(46);
      const tip = T(this, x, y + 86 * sz, '裝盤台・點一下或拖到盤子', 15, '#fff3d6').setOrigin(0.5).setDepth(47);
      const warn = T(this, x, y - 92 * sz, '', 20, '#fff7e0').setOrigin(0.5).setDepth(72);
      const zone = this.add.zone(x, y, 236 * sz, 200 * sz).setInteractive().setDepth(61);
      zone.role = { type: 'board' };
      const u = { kind: 'cold', x, y, sz, base, plate, foodL, tip, warn, zone, food: null, imgs: null };
      return u;
    },
    coldNeed(ing) {
      const d = (this.cfg.menu || []).map((k) => D.DISH[k]).find((q) => q && q.station === 'cold' && q.ing === ing);
      return d ? d.season : null;
    },
    coldLoad(k) {
      const u = this.coldBoard; if (!u) return false;
      if (!D.ING[k] || D.ING[k].box !== 'cold') { this.say('這不是小菜', u.x, u.y - 110 * u.sz); return false; }
      if (u.food) { this.say('先把這盤裝好或倒掉', u.x, u.y - 110 * u.sz); return false; }
      u.food = { ing: k, season: null, p: 1, pEnd: 1, tosses: 3 };
      u.foodL.removeAll(true);
      const im = this.add.image(0, 0, `${k}_ok`); im.setScale((130 * u.sz) / im.width); u.foodL.add(im);
      u.foodL.setVisible(true);
      u.foodL.y = u.y - 40 * u.sz; this.tweens.add({ targets: u.foodL, y: u.y - 6 * u.sz, duration: 220, ease: 'Back.out' });
      const need = this.coldNeed(k);
      u.warn.setText(need ? `再淋${D.SEASON[need].name}` : '點一下裝盤');
      Sfx.drop(); this.markHint('drag'); this.lessonEvent('ing'); this.dirtyRecipe = true;
      return true;
    },
    coldSeason(s) {
      const u = this.coldBoard; if (!u) return false;
      if (!u.food) { this.say('先從冷藏櫃拿出小菜', u.x, u.y - 110 * u.sz); return false; }
      if (u.food.season) { this.say('已經淋過醬了', u.x, u.y - 110 * u.sz); return false; }
      u.food.season = s;
      const ic = this.add.image(48 * u.sz, -10 * u.sz, s); ic.setScale((40 * u.sz) / ic.width); u.foodL.add(ic);
      u.warn.setText('點一下裝盤');
      Sfx.season(); this.glitter.explode(12, u.x, u.y - 20);
      this.markHint('season'); this.lessonEvent('season'); this.dirtyRecipe = true;
      return true;
    },
    coldTap() {
      const u = this.coldBoard; if (!u) return;
      if (!u.food) { this.say('從冷藏櫃拿出小菜', u.x, u.y - 110 * u.sz); return; }
      const p = this.resolvePlate();
      if (!p || p.dish) { this.say('出菜盤滿了', u.x, u.y - 110 * u.sz); return; }
      this.plateCold(u, p);
    },
    plateCold(u, p) {
      if (!u || !u.food) return false;
      p = this.resolvePlate(p);
      if (!p || p.dish) { this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '這個盤子有菜了', (p || this.plates[0]).x, (p || this.plates[0]).y - 60); return false; }
      if (!this.havePlate()) return false;
      const f = u.food, need = this.coldNeed(f.ing);
      const key = D.matchDish('cold', f.ing, [f.season], []) || D.dishKey('cold', f.ing, f.season);
      const d = D.DISH[key];
      const q = (need && f.season !== need) ? '半熟' : d ? '完美' : '過熟';
      this.putOnPlate(p, { key, ing: f.ing, season: f.season, q, tosses: 3, wokhei: false, img: d ? D.dishImg(d) : `${f.ing}_ok`, unknown: !d, station: 'cold' });
      this.clearCold(u);
      return true;
    },
    clearCold(u) {
      u = u || this.coldBoard; if (!u) return;
      this.tweens.killTweensOf(u.foodL);
      u.food = null; u.imgs = null; u.foodL.removeAll(true); u.foodL.setVisible(true);
      u.warn.setText('');
    },
    dumpCold(u) {
      u = u || this.coldBoard; if (!u || !u.food) return;
      const key = D.dishKey('cold', u.food.ing, u.food.season);
      this.clearCold(u); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      this.mistake(key, 'waste'); this.chargeWaste(D.WASTE.ofDish(key, false, !D.DISH[key]), D.WASTE.scoreDish);
      this.lessonEvent('dump');
    },
  });

  // ===================== v6：洗碗（乾淨餐具共用一池）、特殊日事件（停電）、生啤拉霸、整桌乾杯 =====================
  Object.assign(Play.prototype, {
    // ---------- 洗碗 ----------
    // 洗碗槽排版：換 sink.webp 後這裡依圖片長寬比自動走直式水桶／橫式流理台。
    // 流理台 knobs：basinX/Y（髒餐具進水槽）、plateW/Y（乾淨餐具銘牌）、artW/H（貼圖大小）。
    sinkLayout(img) {
      const L = this.L;
      const tw = (img && img.width) || 84, th = (img && img.height) || 100;
      const ar = tw / Math.max(1, th);
      const landscape = ar >= 1.12;
      // 390 寬螢幕上約 100×74 CSS px → 遊戲座標 185×137；錨底部讓流理台邊貼出菜檯
      const css = 720 / 390;
      const wantW = landscape ? 100 * css : 84, wantH = landscape ? 74 * css : 100;
      const sc = Math.min(wantW / tw, wantH / th);
      const artW = tw * sc, artH = th * sc;
      // 垃圾桶 fitTo(62×70) 後的實際寬，流理台貼近它（小縫、熱區不重疊）
      const binSrc = this.textures.exists('bin') ? this.textures.get('bin').getSourceImage() : { width: 80, height: 100 };
      const trashW = binSrc.width * Math.min(62 / binSrc.width, 70 / binSrc.height);
      const trashLeft = (W - 38) - trashW / 2;
      const sinkTrashGap = 8;
      const artY = landscape ? (L.passH - artH) / 2 : -6;   // 圖底 = 出菜檯底
      return {
        landscape,
        artW, artH,
        artY,
        sx: landscape ? Math.round(trashLeft - sinkTrashGap - artW / 2) : W - 110,
        sy: L.counterY,
        basinX: landscape ? (0.48 - 0.5) * artW : -2,        // 髒盤堆在盆中央，避開右後水龍頭
        basinY: landscape ? artY + (0.55 - 0.5) * artH : -10,
        stackW: landscape ? 52 : 36,
        stackH: landscape ? 32 : 22,
        plateW: Math.round(landscape ? Math.max(118, artW * 0.72) : 120),
        plateH: 26,
        plateY: landscape ? Math.round(artY + (0.82 - 0.5) * artH - 13) : 16,  // 乾淨餐具銘牌在流理台前緣
        badgeX: Math.round(artW / 2) - 4,
        // 橫式流理台：紅標貼在槽頂上方（約 20px 空隙），不要蓋住龍頭／盆
        badgeY: landscape ? Math.round(artY - artH / 2) - 36 : -46,
        zoneW: Math.max(88, artW),          // 不要比圖更寬，否則會吃到最右出菜盤的點擊／拖放
        zoneH: Math.max(L.passH, artH),
      };
    },
    // 出菜盤右側要空給流理台：用實際 sink 左緣，而不是寫死 278
    passRightKeep() {
      const src = this.textures.exists('sink') ? this.textures.get('sink').getSourceImage() : { width: 376, height: 277 };
      const lay = this.sinkLayout(src);
      return Math.round(W - (lay.sx - lay.artW / 2) + 4);
    },
    applySinkArt() {
      const s = this.sink; if (!s || !s.img) return;
      const lay = this.sinkLayout(s.img);
      s.lay = lay;
      s.x = lay.sx; s.y = lay.sy;
      s.c.setPosition(lay.sx, lay.sy);
      s.img.setPosition(0, lay.artY);
      fitTo(s.img, lay.artW, lay.artH);
      s.stack.setPosition(lay.basinX, lay.basinY);
      s.sign.clear();
      s.dirtyBadge.setPosition(lay.badgeX, lay.badgeY);
      s.zone.setPosition(lay.sx, lay.sy - 4);
      s.zone.setSize(lay.zoneW, lay.zoneH);
    },
    buildV6() {
      const cfg = this.cfg, L = this.L, day = this.mode === 'day';
      this.dishes = null; this.outage = 0; this.outageDone = false;
      if (day && cfg.platesOn) {
        const P = D.PLATES, cap = P.base + this.tables.length + P.perDw * (cfg.dishwasher || 0);
        this.dishes = { clean: cap, cap, dirty: 0, washT: 0, ladyWashT: 0, dirtyKinds: [] };
        // 垃圾桶往右縮，空出位置放洗碗槽
        const b = this.tools.bin; b.x = W - 38; b.img.setPosition(b.x, L.counterY); fitTo(b.img, 62, 70);
        const c = this.add.container(0, 0).setDepth(41);
        const img = this.add.image(0, 0, this.textures.exists('sink') ? 'sink' : 'bin');
        const stack = this.add.container(0, 0);
        const sign = this.add.graphics();
        const labelRow = this.add.container(0, 0);
        const cleanLbl = T(this, 0, 0, '乾淨餐具', 14, '#fff3d6', { strokeThickness: 0 }).setOrigin(0, 0.5);
        const cleanN = T(this, 0, 0, '', 16, '#ffd166', { strokeThickness: 0 }).setOrigin(0, 0.5);
        labelRow.add([cleanLbl, cleanN]);
        const dirtyBadge = T(this, 0, 0, '', 11, '#ffffff', { backgroundColor: '#c1121f', padding: { x: 4, y: 2 }, strokeThickness: 0 }).setOrigin(1, 0);
        c.add([img, stack, sign, labelRow, dirtyBadge]);
        const zone = this.add.zone(0, 0, 88, L.passH).setInteractive().setDepth(61);
        zone.role = { type: 'btn', fn: () => this.washPlate() };
        this.sink = { c, img, stack, sign, labelRow, cleanLbl, cleanN, dirtyBadge, zone, x: 0, y: 0 };
        this.applySinkArt();
        const sinkRight = Math.round(this.sink.x + this.sink.lay.zoneW / 2);
        this.binRect = new Phaser.Geom.Rectangle(sinkRight + 2, L.passTop, W - sinkRight - 2, L.passH);
        this.refreshSink();
      }
      if (day && cfg.event) this.time.delayedCall(900, () => this.banner(`${cfg.event.name}：${cfg.event.fx}`, '#fff7e0'));
    },
    refreshSink() {
      const s = this.sink, d = this.dishes; if (!s || !d) return;
      const lay = s.lay || this.sinkLayout(s.img);
      s.cleanN.setText(String(d.clean));
      s.cleanN.setColor(d.clean <= 1 ? '#ef4444' : '#ffd166');
      const gap = 6, padX = 12, h = 22;
      s.cleanN.setPosition(s.cleanLbl.width + gap, 0);
      const tw = s.cleanLbl.width + gap + s.cleanN.width;
      const bw = Math.max(h, tw + padX * 2);
      s.sign.clear();
      pill(s.sign, -bw / 2, lay.plateY, bw, h);
      // +2：字視覺偏上，往下挪一點才像在銘牌正中
      s.labelRow.setPosition(-tw / 2, lay.plateY + h / 2 + 2);
      if (d.dirty > 0) {
        // 自動洗碗中：紅標寫「清潔中」，並掛在槽頂上方以免蓋住龍頭
        s.dirtyBadge.setText(this.cfg.dishwasher ? '清潔中' : this.cfg.helper ? '阿姨洗碗' : `髒 ${d.dirty}`);
        s.dirtyBadge.setVisible(true);
      } else s.dirtyBadge.setVisible(false);
      s.stack.removeAll(true);
      const n = Math.min(5, d.dirty);
      const kinds = d.dirtyKinds || [];
      for (let i = 0; i < n; i++) {
        const kind = kinds[i] || 'plate';
        const p = this.add.image((i % 2) * 6, 6 - i * 4, D.vesselTex(kind, 0));
        p.setDisplaySize(lay.stackW, lay.stackH);
        s.stack.add(p);
      }
    },
    washPlate(auto) {
      const d = this.dishes; if (!d) return;
      if (d.dirty <= 0) { if (!auto) this.say('沒有髒餐具', this.sink.x, this.sink.y - 60); return; }
      d.dirty--; d.clean++; if (d.dirtyKinds && d.dirtyKinds.length) d.dirtyKinds.shift();
      if (!d.dirty) d.washT = d.ladyWashT = 0;
      this.st.washed = (this.st.washed || 0) + 1;
      if (!auto) { Sfx.wipe && Sfx.wipe(); this.tweens.add({ targets: this.sink.c, scale: { from: 1.1, to: 1 }, duration: 140 }); }
      this.glitter.explode(auto ? 3 : 8, this.sink.x, this.sink.y - 4);
      this.markHint('wash'); this.refreshSink();
    },
    // 裝盤前：要有乾淨餐具（盤／碗／蒸籠／砂鍋共用；二廚／機器 silent）
    havePlate(silent) {
      const d = this.dishes; if (!d) return true;
      if (d.clean > 0) { d.clean--; this.refreshSink(); return true; }
      if (!silent) {
        this.say('沒有乾淨的餐具！點洗碗槽洗碗', this.sink.x - 60, this.sink.y - 70);
        this.tweens.add({ targets: this.sink.c, x: { from: this.sink.x - 6, to: this.sink.x }, duration: 60, repeat: 3 });
        this.st.noPlate = (this.st.noPlate || 0) + 1;
      }
      return false;
    },
    plateOut(table, vessel) {
      if (!this.dishes || !table) return;
      table.plates = (table.plates || 0) + 1;
      table.dirtyKinds = table.dirtyKinds || [];
      table.dirtyKinds.push(vessel || 'plate');
    },
    platesBack(table) {
      if (!this.dishes || !table || !table.plates) return;
      this.dishes.dirty += table.plates;
      this.dishes.dirtyKinds = this.dishes.dirtyKinds || [];
      const kinds = table.dirtyKinds || [];
      for (let i = 0; i < table.plates; i++) this.dishes.dirtyKinds.push(kinds[i] || 'plate');
      table.plates = 0; table.dirtyKinds = [];
      this.refreshSink();
    },
    plateDirty(vessel) {
      if (!this.dishes) return;
      this.dishes.dirty++;
      this.dishes.dirtyKinds = this.dishes.dirtyKinds || [];
      this.dishes.dirtyKinds.push(vessel || 'plate');
      this.refreshSink();
    },
    stepV6(dt) {
      const cfg = this.cfg, st = this.st, d = this.dishes;
      // 阿姨和洗碗機各自計時，共用手洗的器皿佇列。最後一件洗完即清空兩個計時器。
      if (d && d.dirty && cfg.dishwasher) {
        const per = D.PLATES.autoSec[cfg.dishwasher];
        d.washT += dt;
        while (d.dirty && d.washT >= per) { d.washT -= per; this.washPlate(true); }
      }
      if (d && d.dirty && cfg.helper) {
        const per = D.PLATES.ladySec[cfg.helper] / (cfg.specialties?.helper === 1 ? 1.25 : 1);
        d.ladyWashT += dt;
        while (d.dirty && d.ladyWashT >= per) { d.ladyWashT -= per; this.washPlate(true); }
      }
      // 停電：爐火、炸鍋、蒸籠、燉鍋全部停住；客人一樣會等
      const ev = cfg.event;
      if (ev && ev.outageAt && !this.outageDone && !this.outage && st.time >= ev.outageAt && !st.over) {
        this.outage = ev.outageLen; this.woks.forEach((w) => { w.fire = 0; this.drawKnob && this.drawKnob(w); });
        this.darkOv = this.add.rectangle(W / 2, H / 2, W, H, 0x000814, 0.5).setDepth(190);
        this.banner('停電了！爐火全熄，爐具暫停 15 秒', '#ffd166'); Sfx.bad();
      }
      if (this.outage > 0) {
        this.outage -= dt;
        if (this.darkOv) this.darkOv.setAlpha(0.42 + 0.08 * Math.sin(st.time * 9));
        if (this.outage <= 0) { this.outage = 0; this.outageDone = true; if (this.darkOv) { this.darkOv.destroy(); this.darkOv = null; } this.banner('💡 來電了！趕快開火', '#4ade80'); }
      }
    },

    // ---------- 生啤拉霸：左上小卡按住；中間出餐位出現大杯子，手繪酒液由下往上揭開 ----------
    // 杯內液面跟完美線同一套座標（brim+span），所以「泡沫頂碰到線」＝完美。
    freeBeerSlot() { return (this.beerSlots || []).find((b) => !b.state); },
    draftMugH() {
      const L = this.L, n = (this.beerSlots || []).length || 1;
      const trayTop = (this.drinkTray && this.drinkTray.fy) || (L.workBot - this.drinkPanelH());
      const room = Math.max(160, trayTop - (L.workTop + 40));
      return n <= 1 ? Math.min(260, room) : n === 2 ? Math.min(200, room) : Math.min(156, room);
    },
    slotShadowY(slot) { return slot.y + 60; },
    slotShadowX(slot) { return slot.x; },
    // 貼圖不透明 bbox（杯子含把手）。著地中心用底部那一截，生啤杯才能坐在影子正中。
    texOpaqueBox(key) {
      this._obox = this._obox || {};
      if (this._obox[key]) return this._obox[key];
      const fallback = {
        draft_fill_0: { x0: 8, y0: 10, x1: 207, y1: 247, footX0: 8, footX1: 159 },
        draft_fill_1: { x0: 8, y0: 8, x1: 207, y1: 247, footX0: 8, footX1: 159 },
        draft_fill_2: { x0: 8, y0: 8, x1: 207, y1: 247, footX0: 8, footX1: 159 },
        draft_fill_3: { x0: 8, y0: 8, x1: 207, y1: 247, footX0: 8, footX1: 159 },
        draft_mug: { x0: 8, y0: 8, x1: 194, y1: 247, footX0: 8, footX1: 162 },
        beer: { x0: 0, y0: 0, x1: 69, y1: 199, footX0: 0, footX1: 69 },
        beer_open: { x0: 0, y0: 0, x1: 68, y1: 199, footX0: 0, footX1: 66 },
        d_soda: { x0: 8, y0: 8, x1: 110, y1: 307, footX0: 8, footX1: 110 },
      };
      let box = fallback[key] ? { ...fallback[key] } : null;
      try {
        const src = this.textures.exists(key) && this.textures.get(key).getSourceImage();
        if (src && src.width) {
          const w = src.width, h = src.height;
          const c = (this._padScan = this._padScan || document.createElement('canvas'));
          c.width = w; c.height = h;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.clearRect(0, 0, w, h); ctx.drawImage(src, 0, 0);
          const data = ctx.getImageData(0, 0, w, h).data;
          let x0 = w, y0 = h, x1 = -1, y1 = -1;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] < 24) continue;
              if (x < x0) x0 = x; if (x > x1) x1 = x;
              if (y < y0) y0 = y; if (y > y1) y1 = y;
            }
          }
          if (x1 >= x0 && y1 >= y0) {
            const footTop = y0 + Math.floor((y1 - y0 + 1) * 0.82);
            let fx0 = w, fx1 = -1;
            for (let y = footTop; y <= y1; y++) {
              for (let x = 0; x < w; x++) {
                if (data[(y * w + x) * 4 + 3] < 24) continue;
                if (x < fx0) fx0 = x; if (x > fx1) fx1 = x;
              }
            }
            if (fx1 < fx0) { fx0 = x0; fx1 = x1; }
            box = { x0, y0, x1, y1, footX0: fx0, footX1: fx1, tw: w, th: h };
          }
        }
      } catch (e) { /* keep fallback */ }
      if (!box) box = { x0: 0, y0: 0, x1: 0, y1: 0, footX0: 0, footX1: 0, tw: 1, th: 1 };
      if (box.tw == null && this.textures.exists(key)) {
        const src = this.textures.get(key).getSourceImage();
        if (src && src.width) { box.tw = src.width; box.th = src.height; }
      }
      if (box.tw == null) { box.tw = box.x1 + 1; box.th = box.y1 + 1; }
      box.cx = (box.x0 + box.x1) / 2;
      box.footCx = (box.footX0 + box.footX1) / 2;
      box.padL = box.x0;
      box.padR = box.tw - 1 - box.x1;
      box.padT = box.y0;
      box.padB = Math.max(0, box.th - 1 - box.y1);
      this._obox[key] = box;
      return box;
    },
    texPadBottom(key) { return this.texOpaqueBox(key).padB; },
    slotImgWorld(img) {
      if (!img) return { x: 0, y: 0 };
      if (img.parentContainer) return { x: img.parentContainer.x + img.x, y: img.parentContainer.y + img.y };
      return { x: img.x, y: img.y };
    },
    slotArtBottomY(img) {
      if (!img) return 0;
      const pad = this.texPadBottom(img.texture.key) * img.scaleY;
      const wy = this.slotImgWorld(img).y;
      return wy + img.displayHeight * (1 - img.originY) - pad;
    },
    // 著地那一截不透明 bbox 的中心（杯子含把手量整張，對影子用杯底／瓶底）
    slotArtFootX(img) {
      if (!img) return 0;
      const box = this.texOpaqueBox(img.texture.key);
      const wx = this.slotImgWorld(img).x;
      const texCx = img.width * img.originX;
      return wx + (box.footCx - texCx) * img.scaleX;
    },
    slotArtBoxCenterX(img) {
      if (!img) return 0;
      const box = this.texOpaqueBox(img.texture.key);
      const wx = this.slotImgWorld(img).x;
      const texCx = img.width * img.originX;
      return wx + (box.cx - texCx) * img.scaleX;
    },
    slotArtAlignX(img) {
      const box = this.texOpaqueBox(img.texture.key);
      return (img.width * 0.5 - box.footCx) * img.scaleX;
    },
    slotMugStageY(slot, mug) {
      const pad = this.texPadBottom(mug.texture.key) * mug.scaleY;
      return this.slotShadowY(slot) - mug.displayHeight / 2 + pad;
    },
    // 中間瓶裝要比生啤杯高；等比縮放，兩格並排不重疊；可見瓶底對準影子，水平置中影子。
    slotDrinkH() { return this.draftMugH() + 40; },
    fitSlotDrink(img, slot) {
      const n = (this.beerSlots || []).length || 1;
      const mugH = this.draftMugH(), shadowY = this.slotShadowY(slot), L = this.L;
      const maxH = Math.max(mugH + 28, shadowY - (L.workTop + 8));
      const wantH = Math.min(this.slotDrinkH(), maxH);
      const sp = n >= 2 ? Math.abs(this.beerSlots[1].x - this.beerSlots[0].x) : 240;
      const maxW = Math.max(64, sp - 24);
      img.setOrigin(0.5, 1);
      img.setScale(Math.min(wantH / img.height, maxW / img.width));
      const box = this.texOpaqueBox(img.texture.key);
      const pad = box.padB * img.scaleY;
      img.setPosition(this.slotShadowX(slot) + this.slotArtAlignX(img), shadowY + pad);
      return img;
    },
    syncSlotZone(slot) {
      if (!slot || !slot.zone) return;
      if (slot.img && slot.img.displayHeight) {
        const w = Math.max(slot.zoneW || 0, slot.img.displayWidth + 20);
        const h = Math.max(slot.zoneH || 0, slot.img.displayHeight + 24);
        const cy = slot.img.originY === 1 ? slot.img.y - slot.img.displayHeight / 2 : slot.img.y;
        slot.zone.setSize(w, h);
        slot.zone.setPosition(slot.x, cy);
      } else {
        slot.zone.setSize(slot.zoneW, slot.zoneH);
        slot.zone.setPosition(slot.x, slot.y);
      }
    },
    draftFillTex(f) {
      if (f > 1 && this.textures.exists('draft_mug')) return 'draft_mug';
      if (this.textures.exists('draft_fill_3')) return 'draft_fill_3';
      return this.textures.exists('draft_mug') ? 'draft_mug' : 'draft_fill_0';
    },
    draftBody() {
      const t = this.draft, mug = t && t.mug, P = D.DRAFT;
      if (!mug) return null;
      const mw = mug.displayWidth, mh = mug.displayHeight;
      const brim = 0.12, span = 0.62;
      const bodyW = mw * 0.62, bodyX = mug.x - mw / 2 + mw * 0.04;
      const bodyH = mh * span, brimY = mug.y - mh / 2 + mh * brim, bottomY = brimY + bodyH;
      const y0 = brimY + (1 - P.perfect[1]) * bodyH;
      const bh = Math.max(7, (P.perfect[1] - P.perfect[0]) * bodyH);
      return { mw, mh, bodyW, bodyX, bodyH, brimY, bottomY, y0, bh };
    },
    draftGrade(f) {
      const P = D.DRAFT;
      if (f < 0.35) return null;
      if (f > P.ok[1]) return 'overflow';
      if (f >= P.perfect[0] && f <= P.perfect[1]) return 'perfect';
      if (f >= P.ok[0]) return 'ok';
      return 'low';
    },
    draftClearRefs() {
      const t = this.draft; if (!t) return;
      t.stage = t.mug = t.filled = t.clip = t.marks = t.liq = t.band = t.slot = null;
      t.mugTop = 0;
    },
    draftShowStage(slot) {
      const t = this.draft; if (!t || !slot) return;
      this.draftHideStage();
      const mugH = this.draftMugH();
      const emptyTex = this.textures.exists('draft_fill_0') ? 'draft_fill_0' : 'beer';
      const mug = this.add.image(0, 0, emptyTex);
      mug.setScale(mugH / mug.height);
      const filled = this.add.image(0, 0, this.draftFillTex(0));
      filled.setScale(mug.scaleX, mug.scaleY);
      const ax = this.slotArtAlignX(mug);
      mug.x = ax; filled.x = ax;
      const marks = this.add.graphics();
      const stage = this.add.container(this.slotShadowX(slot), this.slotMugStageY(slot, mug)).setDepth(50);
      stage.add([mug, filled, marks]);
      this.addToView('drinks', stage);
      t.stage = stage; t.mug = mug; t.filled = filled; t.clip = null; t.marks = marks;
      t.liq = null; t.band = marks;
      t.mugTop = stage.y - mug.displayHeight / 2;
      t.slot = slot;
      slot.state = 'pouring';
      slot.img = stage;
      const box = this.texOpaqueBox(mug.texture.key);
      const artW = (box.x1 - box.x0 + 1) * mug.scaleX;
      slot.zone.setSize(Math.max(slot.zoneW || slot.zone.width, artW + 12), Math.max(slot.zoneH || slot.zone.height, mug.displayHeight + 16));
      slot.zone.setPosition(this.slotShadowX(slot), stage.y);
    },
    draftHideStage() {
      const t = this.draft; if (!t) return;
      const slot = t.slot, stage = t.stage;
      if (stage && stage.active) stage.destroy();
      this.draftClearRefs();
      if (slot && slot.state === 'pouring') {
        slot.state = null;
        if (slot.img === stage || (slot.img && !slot.img.active)) slot.img = null;
        if (slot.zone && slot.zoneW) slot.zone.setSize(slot.zoneW, slot.zoneH);
      }
    },
    buildDraft(pos) {
      if (!pos || this.mode !== 'day' && !this.cfg.menu.includes('beer') && !this.cfg.menu.includes('d_draft')) return;
      const x = pos.x, y = pos.y, w = pos.w, h = pos.h;
      const c = this.add.container(x, y).setDepth(40);
      const bg = this.add.graphics();
      bg.fillStyle(0xfff3d6, 1); bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
      bg.fillStyle(0xe9dcc0, 1); bg.fillRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 9);
      bg.lineStyle(3, 0x3a1606, 1); bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
      const pl = this.add.graphics();
      pl.fillStyle(0x3a1606, 0.88); pl.fillRoundedRect(-w / 2 + 4, h / 2 - 22, w - 8, 18, { tl: 6, tr: 6, bl: 9, br: 9 });
      const name = '拉霸 按住倒';
      const lfs = Math.max(11, Math.min(14, Math.floor((w - 14) / Math.max(2, name.length))));
      const lbl = T(this, 0, h / 2 - 13, name, lfs, '#fff3d6', { strokeThickness: 0 }).setOrigin(0.5);
      const artW = w - 10, artH = h - 28;
      const tapTex = this.textures.exists('draft_tap') ? 'draft_tap' : 'opener';
      const tap = this.add.image(artW * 0.28, -6, tapTex);
      tap.setScale(Math.min((artW * 0.42) / tap.width, artH / tap.height));
      const mugTex = this.textures.exists('draft_fill_0') ? 'draft_fill_0' : 'beer';
      const mini = this.add.image(-artW * 0.18, -4, mugTex);
      mini.setScale(Math.min((artW * 0.58) / mini.width, (artH - 4) / mini.height));
      c.add([bg, tap, mini, pl, lbl]);
      const zone = this.add.zone(x, y, w, h).setInteractive().setDepth(61);
      zone.role = { type: 'hold', down: () => this.pourStart(), up: () => this.pourEnd() };
      this.draft = { x, y, w, h, c, tap, mini, lbl, f: 0, pouring: false, mug: null, filled: null, clip: null, marks: null, liq: null, band: null, stage: null, slot: null, mugTop: 0 };
    },
    drawDraft() {
      const t = this.draft; if (!t) return;
      if (t.tap) { if (t.pouring) t.tap.setTint(0xffe08a); else t.tap.clearTint(); }
      if (!t.mug) return;
      const P = D.DRAFT, B = this.draftBody(); if (!B) return;
      const f = Math.max(0, t.f);
      const inP = t.pouring && f >= P.perfect[0] && f <= P.perfect[1];
      const ff = Math.min(1.16, f);
      const fillTop = B.bottomY - ff * B.bodyH;
      if (t.filled) {
        const want = this.draftFillTex(ff);
        if (t.filled.texture.key !== want) {
          t.filled.setTexture(want);
          t.filled.setScale(t.mug.scaleX, t.mug.scaleY);
        }
        const src = t.filled.texture.getSourceImage();
        const texW = src.width, texH = src.height;
        const mugTop = t.mug.y - B.mh / 2;
        const frac = (fillTop - mugTop) / Math.max(1, B.mh);
        const cropY = Math.max(0, Math.min(texH - 1, Math.round(frac * texH)));
        if (ff > 0.012) t.filled.setCrop(0, cropY, texW, Math.max(1, texH - cropY));
        else t.filled.setCrop();
      }
      if (t.marks) {
        const m = t.marks; m.clear();
        const lineY = B.y0 + B.bh * 0.5;
        const left = B.bodyX, right = B.bodyX + B.bodyW, tick = 11;
        const pulse = inP ? 0.55 + 0.35 * Math.sin((this.st.time || 0) * 12) : 0;
        m.lineStyle(inP ? 2.4 : 1.6, inP ? 0x86efac : 0xb45309, inP ? 0.55 + pulse * 0.4 : 0.72);
        m.lineBetween(left + 10, lineY, right - 10, lineY);
        m.lineStyle(inP ? 3.2 : 2.4, inP ? 0x4ade80 : 0x92400e, inP ? 0.95 : 0.88);
        m.lineBetween(left - 3, lineY - 7, left + tick, lineY);
        m.lineBetween(left - 3, lineY + 7, left + tick, lineY);
        m.lineBetween(right + 3, lineY - 7, right - tick, lineY);
        m.lineBetween(right + 3, lineY + 7, right - tick, lineY);
      }
      if (inP) {
        t.mug.setTint(0xd4ffd4);
        if (t.filled) t.filled.setTint(0xb8ffb8);
      } else {
        t.mug.clearTint();
        if (t.filled) t.filled.clearTint();
      }
    },
    pourStart() {
      const t = this.draft; if (!t || this.st.over || t.pouring) return;
      const slot = this.freeBeerSlot();
      if (!slot) { this.say('出餐位滿了，先端啤酒', W / 2, this.L.workTop + 80); return; }
      t.pouring = true; t.f = 0;
      this.draftShowStage(slot);
      this.holdR = { up: () => this.pourEnd() };
      Sfx.pop && Sfx.pop();
      this.drawDraft();
    },
    toastWork(s, x, y, color, size) {
      const t = T(this, clamp(x, 100, W - 100), y, s, size || 26, color || '#fff', { strokeThickness: 6 }).setOrigin(0.5).setDepth(220);
      this.tweens.add({ targets: t, y: y - 32, alpha: { from: 1, to: 0 }, duration: 1300, delay: 280, ease: 'Sine.in', onComplete: () => t.destroy() });
    },
    pourEnd() {
      const t = this.draft; if (!t || !t.pouring) return;
      t.pouring = false;
      if (t.tap) t.tap.clearTint();
      const f = t.f, slot = t.slot, q = this.draftGrade(f);
      const fx = slot ? slot.x : W / 2, fy = slot ? Math.max(this.L.workTop + 56, slot.y - 120) : this.L.workTop + 80;
      if (f < 0.35 || !q || q === 'overflow' || !slot) {
        if (q === 'overflow') { this.toastWork('滿出來了！', fx, fy, '#ffb3a8', 24); this.mistake && this.mistake('beer', 'waste'); }
        this.draftHideStage();
        t.f = 0;
        return;
      }
      slot.state = 'open'; slot.draft = q;
      this.drawDraft();
      if (t.mug) t.mug.clearTint();
      if (t.filled) t.filled.clearTint();
      // 大杯子留在出餐位當可拖的酒；切斷 draft 對它的引用，下一杯另外建
      this.draftClearRefs();
      t.f = 0;
      this.foam.explode(q === 'perfect' ? 30 : 10, fx, fy + 40);
      this.toastWork(q === 'perfect' ? '完美泡沫線！' : q === 'ok' ? '還可以' : '泡沫太少…', fx, fy, q === 'perfect' ? '#4ade80' : '#fff7e0', 26);
      if (q === 'perfect') this.st.draftPerfect = (this.st.draftPerfect || 0) + 1;
      this.markHint('draft');
    },
    stepDraft(dt) {
      const t = this.draft; if (!t || !t.pouring) return;
      const P = D.DRAFT;
      const mul = t.f >= P.perfect[0] ? (P.slowMul || 1) : 1;
      t.f += dt / P.fillSec * mul;
      this.drawDraft();
      if (t.f > P.ok[1] + 0.08) this.pourEnd();
    },

    // ---------- 整桌乾杯：一桌的飲料在幾秒內送齊 ----------
    drinkServed(party, table) {
      if (this.mode !== 'day') return;
      const drinksIdx = party.order.map((o, i) => ((D.DISH[o] && D.DISH[o].beer) ? i : -1)).filter((i) => i >= 0);
      if (drinksIdx.length < D.TOAST.minDrinks) return;
      party.drinkT = party.drinkT || []; party.drinkT.push(this.st.time);
      if (party.toasted || !drinksIdx.every((i) => party.got[i])) return;
      const span = party.drinkT[party.drinkT.length - 1] - party.drinkT[0];
      if (span > D.TOAST.window) return;
      party.toasted = true;
      const add = Math.max(10, Math.round(((party.bill || 0) * D.TOAST.tip) / 5) * 5);
      party.bill = (party.bill || 0) + add; this.st.tipIn = (this.st.tipIn || 0) + add; this.st.toasts = (this.st.toasts || 0) + 1;
      this.time.delayedCall(300, () => {
        this.floatTxt(`整桌乾杯！小費 +$${add}`, table.x, this.L.tableY - 230, '#ffd166', 30);
        this.foam.explode(30, table.x, this.L.tableY - 60); Sfx.cheers && Sfx.cheers();
        party.members.forEach((m, i) => (m.seatRank !== undefined && (m.texture.key.endsWith('_sit') || m.texture.key.endsWith('_eat')) ? this.alignSeatFeet(m) : this.tweens.add({ targets: m, y: m.y - 10, duration: 160, yoyo: true, repeat: 1, delay: i * 60 })));
      });
    },
  });
  // ===================== 對外介面 =====================
  const NMPlay = (window.NMPlay = {
    ready: false, game: null, bgLoaded: false, deferred: [], missing: [],
    hasTex(k) {
      const t = NMPlay.game && NMPlay.game.textures;
      return !!(k && t && t.exists(k) && t.get(k) && t.get(k).key !== '__MISSING');
    },
    assetFailure(missing, retry) {
      console.warn('[nm] 缺少必要貼圖', missing);
      if (window.NMGame) NMGame.renderHome();
      window.nmResourceError(retry);
    },
    ensure(keys) {
      const list = [...new Set([].concat(keys || []).filter((k) => k && !NMPlay.hasTex(k)))];
      if (!list.length) return Promise.resolve();
      if (NMPlay._ensuring) return NMPlay._ensuring.then(() => NMPlay.ensure(list));
      const scene = (NMPlay.game && (NMPlay.game.scene.getScene('Boot') || NMPlay.scene() || (NMPlay.game.scene.getScenes(true) || [])[0]));
      if (!scene || !scene.load) return Promise.resolve();
      NMPlay._ensuring = new Promise((res) => {
        const load = scene.load;
        load.setPath('assets/');
        list.forEach((n) => load.image(n, (/^c_/.test(n) ? n + '_v727_clean' : n) + '.webp?v=' + (D.ASSET_V || '')));
        const finish = () => { try { load.off('complete', finish); } catch (e) {} NMPlay._ensuring = null; res(); };
        load.once('complete', finish);
        if (!load.isLoading()) load.start();
      });
      return NMPlay._ensuring;
    },
    startBgLoad(already) {
      if (NMPlay._bgStarted) return;
      NMPlay._bgStarted = true;
      const waves = [];
      const rest = restKeys(already || []);
      for (let i = 0; i < rest.length; i += 10) waves.push(rest.slice(i, i + 10));
      let i = 0;
      const tick = () => {
        if (i >= waves.length) { NMPlay.bgLoaded = true; return; }
        NMPlay.ensure(waves[i++]).then(() => setTimeout(tick, 30));
      };
      setTimeout(tick, 80);
    },
    keysForCfg, firstWaveKeys,
    boot(parent) {
      const r = window.innerHeight / Math.max(1, window.innerWidth);
      H = Math.round(clamp(W * r, 1240, 1600));
      NMPlay.H = H;
      NMPlay.game = new Phaser.Game({
        type: Phaser.AUTO, parent, width: W, height: H, backgroundColor: '#1a0d08',
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        render: { antialias: true, powerPreference: 'high-performance' },
        input: { activePointers: 2 }, banner: false, scene: [Boot, Play],
      });
      // 安全網：畫面要用的遊戲素材還沒載入時，記錄下來並立刻補載（測試會檢查 NMPlay.missing 必須是空的）。
      const tm = NMPlay.game.textures, get = tm.get.bind(tm), known = new Set(ASSETS);
      tm.get = (key) => {
        if (typeof key === 'string' && key && known.has(key) && !tm.exists(key) && NMPlay.ready) {
          if (NMPlay.missing.length < 50 && !NMPlay.missing.includes(key)) NMPlay.missing.push(key);
          NMPlay.ensure([key]);
        }
        return get(key);
      };
    },
    scene() { return NMPlay.game && NMPlay.game.scene.getScene('Play'); },
    start(cfg, cb) {
      const go = () => {
        const g = NMPlay.game; NMPlay.wake();
        if (g.scene.isActive('Play') || g.scene.isPaused('Play')) g.scene.stop('Play');
        g.scene.start('Play', { cfg, cb });
      };
      const S = window.NMGame && NMGame.S;
      const need = keysForCfg(cfg, S, { lean: false });
      const attempt = () => {
        NMPlay.wake();
        NMPlay.ensure(need).then(() => {
          const missing = need.filter(k => !NMPlay.hasTex(k));
          if (missing.length) return NMPlay.assetFailure(missing, retry);
          go();
        }).catch(e => { console.warn(e); NMPlay.assetFailure(need, retry); });
      };
      const retry = () => { NMGame.showPlay(); attempt(); };
      attempt();
    },
    pause() { const s = NMPlay.scene(); if (s && s.cancelDrag) s.cancelDrag(true); if (s && s.sys.isActive()) { s.paused = true; NMPlay.game.scene.pause('Play'); s.allUnits && s.allUnits().forEach((u) => u.snd.set(0)); } NMPlay.sleep(); },
    resume() { NMPlay.wake(); const s = NMPlay.scene(); if (s) { s.paused = false; NMPlay.game.scene.resume('Play'); } },
    // v5：不在遊戲畫面（結算、商店、首頁、暫停、彈窗）時讓 Phaser 整個睡覺，不再背景重畫畫布
    // Phaser 3.90 的 TimeStep 用 running（沒有 sleeping 屬性）判斷是否在跑
    sleep() { const g = NMPlay.game; if (!g || !NMPlay.ready || !g.loop || !g.loop.running) return; try { g.loop.sleep(); NMPlay.slept = (NMPlay.slept || 0) + 1; } catch (e) {} },
    wake() { const g = NMPlay.game; if (!g || !g.loop || g.loop.running) return; try { g.loop.wake(); } catch (e) {} },
    errors: [],
    logError(e, where) {
      const msg = `${where || ''} ${(e && (e.stack || e.message)) || e}`.slice(0, 400);
      const E = (window.__nmErrors = window.__nmErrors || []);
      const last = E[E.length - 1];
      if (last && last.msg === msg) { last.n++; return; }
      if (E.length < 60) E.push({ msg, n: 1, t: Date.now() });
      if (E.length <= 3) console.warn('[nm] recovered from error:', msg);
    },
    debug: /[?&]debug=1/.test(location.search),
    debugTick(s, delta) {
      const d = (NMPlay._dbg = NMPlay._dbg || { el: null, f: [], t: 0 });
      d.f.push(delta); if (d.f.length > 60) d.f.shift();
      d.t += delta; if (d.t < 500) return; d.t = 0;
      if (!d.el) { d.el = document.createElement('div'); d.el.id = 'nm-debug'; d.el.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99;background:rgba(0,0,0,.7);color:#7CFC00;font:11px/1.3 monospace;padding:4px 6px;border-radius:6px;pointer-events:none;white-space:pre'; document.body.appendChild(d.el); }
      const avg = d.f.reduce((a, b) => a + b, 0) / d.f.length, worst = Math.max(...d.f);
      const mem = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) + 'MB' : '-';
      const au = window.Sfx && Sfx.stats ? Sfx.stats() : {};
      d.el.textContent = `FPS ${(1000 / avg).toFixed(0)}  ${avg.toFixed(1)}ms (max ${worst.toFixed(0)})\nheap ${mem}  obj ${s.children.list.length}\ntweens ${s.tweens.getTweens ? s.tweens.getTweens().length : '?'}  timers ${s.time._active ? s.time._active.length : '?'}\naudio live ${au.live ?? '-'} drop ${au.dropped ?? '-'}  err ${(window.__nmErrors || []).length}`;
    },
    stop() { const g = NMPlay.game; if (g && (g.scene.isActive('Play') || g.scene.isPaused('Play'))) g.scene.stop('Play'); },
    setSpeed(x) { const s = NMPlay.scene(); if (s) { s.timeScale = x; s.time.timeScale = x; s.tweens.timeScale = x; } },
  });
})();
