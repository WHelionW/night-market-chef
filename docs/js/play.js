/* 夜市熱炒王 v2 — Phaser 3 遊戲核心（拖曳、翻鍋、火焰粒子、客人、啤酒、小強） */
(function () {
  'use strict';
  const D = window.NM;
  const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei","Heiti TC",sans-serif';
  const W = 720;
  let H = 1280;
  const FIRE = [{ n: '小火', m: 0.6, c: 0x3b82f6 }, { n: '中火', m: 1.0, c: 0xf59e0b }, { n: '大火', m: 1.5, c: 0xef4444 }];
  const ASSETS = ['bg_street', 'bg_kitchen', 'wok', 'stove', 'spatula', 'plate', 'bin', 'crate', 'beer', 'beer_open', 'opener', 'oil', 'garlic', 'basil', 'chili', 'coin', 'table', 'tank', 'basket', 'roach', 'chef'];
  Object.keys(D.ING).forEach((k) => ['raw', 'ok', 'burnt'].forEach((s) => ASSETS.push(`${k}_${s}`)));
  D.CHARS.forEach((c) => ['h', 'w', 'a'].forEach((e) => ASSETS.push(`c_${c}_${e}`)));

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function T(sc, x, y, s, size, color, extra) {
    return sc.add.text(x, y, s, Object.assign({
      fontFamily: FONT, fontSize: size + 'px', fontStyle: '900', color: color || '#ffffff',
      stroke: '#3a1606', strokeThickness: Math.max(3, Math.round(size / 5)), resolution: 2,
    }, extra || {}));
  }
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  // ===================== Boot：載入素材、做粒子貼圖 =====================
  class Boot extends Phaser.Scene {
    constructor() { super('Boot'); }
    preload() {
      this.load.setPath('assets/');
      ASSETS.forEach((n) => this.load.image(n, n + '.webp'));
      this.load.on('progress', (p) => NMPlay.onProgress && NMPlay.onProgress(p));
    }
    create() {
      const c = this.textures.createCanvas('soft', 64, 64), x = c.getContext();
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); c.refresh();
      const gr = this.make.graphics({ x: 0, y: 0, add: false });
      gr.fillStyle(0xffffff, 1); gr.fillCircle(8, 8, 8); gr.generateTexture('dot', 16, 16); gr.clear();
      // 提示用的手指
      gr.lineStyle(5, 0x3a1606, 1); gr.fillStyle(0xffffff, 1);
      gr.fillRoundedRect(22, 4, 18, 46, 9); gr.strokeRoundedRect(22, 4, 18, 46, 9);
      gr.fillRoundedRect(8, 36, 50, 44, 16); gr.strokeRoundedRect(8, 36, 50, 44, 16);
      gr.fillRoundedRect(22, 4, 18, 40, 9);
      gr.generateTexture('hand', 66, 86); gr.destroy();
      NMPlay.ready = true;
      NMPlay.onReady && NMPlay.onReady();
    }
  }

  // ===================== Play：營業一天 =====================
  class Play extends Phaser.Scene {
    constructor() { super('Play'); }
    init(data) { this.cfg = data.cfg; this.cb = data.cb || {}; }

    create() {
      const cfg = this.cfg;
      this.timeScale = 1;
      const st = (this.st = {
        time: 0, len: cfg.dayLen, earned: 0, served: 0, perfect: 0, burnt: 0, lost: 0, xp: 0,
        combo: 0, lastServe: -99, maxCombo: 0, beer: 0, season: 0, tosses: 0, wokhei: 0, roach: 0,
        spawnT: 0.25, spawned: 0, roachT: cfg.day === 1 ? 32 : rnd(14, 26), over: false, hintT: 0, closed: false,
      });
      this.sounds = [];
      this.buildLayout();
      this.buildDining();
      this.buildKitchen();
      this.buildHud();
      this.buildFx();
      this.buildHints();
      this.setupInput();
      Sfx.ambience(true);
      this.events.once('shutdown', () => this.cleanup());
      this.banner(`第 ${cfg.day} 天　開店囉！`, '#ffd166');
      this.dirtyHud = true;
    }
    cleanup() { this.sounds.forEach((s) => s.stop()); this.sounds = []; Sfx.ambience(false); }

    // ---------- 版面 ----------
    buildLayout() {
      const L = (this.L = {});
      L.hud = 76;
      L.kTop = Math.round(Math.max(650, H * 0.51));
      L.K = H - L.kTop;
      L.tableY = L.kTop - 92;
      L.seatY = L.tableY - 38;
      L.counterY = L.kTop + 72;
      L.wokY = L.kTop + Math.round(L.K * 0.40);
      L.boxY = L.kTop + Math.round(L.K * 0.665);
      L.toolY = L.kTop + Math.round(L.K * 0.875);
    }

    buildDining() {
      const L = this.L, cfg = this.cfg;
      const sc = Math.max(W / 1024, (L.kTop + 30) / 1024);
      this.add.image(W / 2, L.kTop + 30, 'bg_street').setOrigin(0.5, 1).setScale(sc).setTint(cfg.loc.tint).setDepth(0);
      const bx = (x) => W / 2 + (x - 512) * sc, by = (y) => L.kTop + 30 - (1024 - y) * sc;
      // 霓虹燈閃爍光暈
      const glow = this.add.image(bx(530), by(320), 'soft').setScale(4.2 * sc, 2.6 * sc).setTint(0xff3fa4).setBlendMode('ADD').setAlpha(0.35).setDepth(1);
      this.tweens.add({ targets: glow, alpha: { from: 0.2, to: 0.45 }, duration: 160, yoyo: true, repeat: -1, repeatDelay: 2400, hold: 60 });
      // 手寫紅色菜單板
      const boards = [[410, 475, '一盤100'], [596, 475, '海鮮現炒'], [410, 570, '現撈'], [596, 570, '冰啤酒']];
      boards.forEach(([x, y, s], i) => T(this, bx(x), by(y), s, Math.round(30 * sc / 0.7), '#c1121f', { stroke: '#fff3d6', strokeThickness: 2 }).setOrigin(0.5).setAngle(i % 2 ? 2 : -2).setDepth(1));
      // 桌子與座位
      const n = cfg.loc.tables;
      const xs = n === 2 ? [205, 515] : [125, 360, 595];
      this.tables = xs.map((x, i) => {
        const img = this.add.image(x, L.tableY, 'table').setDisplaySize(226, 226 * 332 / 406).setDepth(20);
        return { i, x, img, seats: [{ x: x - 54, c: null }, { x: x + 54, c: null }] };
      });
      this.customers = [];
    }

    buildKitchen() {
      const L = this.L, cfg = this.cfg;
      const ks = Math.max(W / 1024, (L.K + 10) / 768);
      this.add.image(W / 2, L.kTop - 4, 'bg_kitchen').setOrigin(0.5, 0).setScale(ks).setDepth(5);
      const g = this.add.graphics().setDepth(6);
      g.fillStyle(0x000000, 0.25); g.fillRect(0, L.kTop - 4, W, L.K + 4);
      g.fillStyle(0x6b3a1f, 1); g.fillRect(0, L.kTop - 14, W, 16); // 出菜口木板
      g.fillStyle(0x8f5530, 1); g.fillRect(0, L.kTop - 14, W, 5);
      g.fillStyle(0x000000, 0.3); g.fillRect(0, L.kTop + 2, W, 6);

      // 出菜盤
      this.plates = [75, 195, 315].map((x, i) => {
        const y = L.counterY;
        const img = this.add.image(x, y, 'plate').setDisplaySize(122, 76).setDepth(40);
        const zone = this.add.zone(x, y - 10, 130, 110).setInteractive().setDepth(60);
        zone.role = { type: 'plate', i };
        return { i, x, y, img, zone, dish: null, food: null, lbl: null };
      });
      // 啤酒出餐位 + 開瓶器
      this.beerSlots = [462, 556].map((x, i) => {
        const y = L.counterY;
        const ring = this.add.ellipse(x, y + 26, 70, 20, 0x000000, 0.25).setDepth(40);
        const zone = this.add.zone(x, y - 6, 86, 124).setInteractive().setDepth(60);
        zone.role = { type: 'beerslot', i };
        return { i, x, y, ring, zone, state: null, img: null };
      });
      this.openerHome = { x: W - 62, y: L.counterY };
      this.opener = this.add.image(this.openerHome.x, this.openerHome.y, 'opener').setDisplaySize(52, 92).setAngle(-15).setDepth(45).setInteractive();
      this.opener.role = { type: 'src', item: 'opener' };
      T(this, W - 62, L.counterY + 52, '開瓶器', 16, '#fff').setOrigin(0.5).setDepth(45);

      // 爐灶 + 炒鍋
      const n = cfg.nWoks;
      const xs = n === 2 ? [205, 515] : n === 3 ? [125, 360, 595] : [92, 272, 452, 632];
      const sz = n === 4 ? 0.82 : 1;
      this.woks = xs.map((x, i) => this.makeWok(i, x, L.wokY, sz));

      // 海鮮池 / 竹籃
      const ings = Object.keys(D.ING).filter((k) => cfg.ingOk(k));
      const slotW = W / ings.length;
      this.boxes = ings.map((k, i) => {
        const x = slotW * (i + 0.5), y = L.boxY, ing = D.ING[k];
        const bw = Math.min(150, slotW - 12);
        let box;
        if (ing.box === 'tank') {
          box = this.add.image(x, y, 'tank').setDisplaySize(bw, bw * 267 / 388).setDepth(40);
          const raw = this.add.image(x, y + bw * 0.08, `${k}_raw`).setDepth(41);
          raw.setScale((bw * 0.55) / raw.width);
          this.tweens.add({ targets: raw, y: raw.y - 3, duration: rnd(700, 1100), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          const front = this.add.image(x, y, 'tank').setDisplaySize(bw, bw * 267 / 388).setDepth(42).setAlpha(0.28);
          void front;
        } else {
          box = this.add.image(x, y + 8, 'basket').setDisplaySize(bw, bw * 236 / 348).setDepth(40);
          const raw = this.add.image(x, y - 4, `${k}_raw`).setDepth(41);
          raw.setScale((bw * 0.62) / raw.width);
        }
        T(this, x, y + bw * 0.36 + 6, ing.name, 18, '#fff3d6').setOrigin(0.5, 0).setDepth(43);
        box.setInteractive(); box.role = { type: 'src', item: k };
        return { k, x, y, box };
      });

      // 工具列：啤酒箱、油、調味料、垃圾桶
      const tools = [{ k: 'beer', tex: 'crate', w: 104, name: '啤酒' }, { k: 'oil', tex: 'oil', h: 84, name: '沙拉油' }];
      Object.keys(D.SEASON).filter((s) => cfg.seasonOk(s)).forEach((s) => tools.push({ k: s, tex: s, w: 74, name: D.SEASON[s].name }));
      tools.push({ k: 'bin', tex: 'bin', h: 96, name: '垃圾桶' });
      const tw = W / tools.length;
      this.tools = {};
      tools.forEach((t, i) => {
        const x = tw * (i + 0.5), y = L.toolY;
        const img = this.add.image(x, y, t.tex).setDepth(40);
        if (t.w) img.setScale(t.w / img.width); else img.setScale(t.h / img.height);
        T(this, x, y + 48, t.name, 16, '#fff3d6').setOrigin(0.5, 0).setDepth(43);
        if (t.k !== 'bin') { img.setInteractive(); img.role = { type: 'src', item: t.k }; }
        this.tools[t.k] = { x, y, img };
      });
      const b = this.tools.bin;
      this.binRect = new Phaser.Geom.Rectangle(b.x - 60, b.y - 70, 120, 140);
    }

    makeWok(i, x, y, sz) {
      const stove = this.add.image(x, y + 40 * sz, 'stove').setDepth(40);
      stove.setScale((170 * sz) / stove.width);
      const flame = this.add.particles(x, y + 26 * sz, 'soft', {
        speedY: { min: -260, max: -120 }, speedX: { min: -40, max: 40 },
        scale: { start: 0.75 * sz, end: 0 }, alpha: { start: 0.95, end: 0 },
        lifespan: { min: 220, max: 420 }, tint: [0xfff1a8, 0xffb02e, 0xff6a00, 0xff3d00],
        blendMode: 'ADD', frequency: 90, quantity: 1,
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 150 * sz, 26 * sz) },
      }).setDepth(41);
      const cont = this.add.container(x, y).setDepth(43);
      const wokImg = this.add.image(0, 0, 'wok'); wokImg.setScale((210 * sz) / wokImg.width);
      const foodLayer = this.add.container(0, -18 * sz);
      cont.add([wokImg, foodLayer]);
      const steam = this.add.particles(x, y - 30 * sz, 'soft', {
        speedY: { min: -90, max: -40 }, speedX: { min: -25, max: 25 }, scale: { start: 0.4, end: 1.6 },
        alpha: { start: 0.32, end: 0 }, lifespan: 1300, tint: 0xffffff, frequency: -1,
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 110 * sz, 20 * sz) },
      }).setDepth(70);
      const smoke = this.add.particles(x, y - 30 * sz, 'soft', {
        speedY: { min: -120, max: -60 }, speedX: { min: -30, max: 30 }, scale: { start: 0.6, end: 2.2 },
        alpha: { start: 0.55, end: 0 }, lifespan: 1500, tint: [0x2b2b2b, 0x444444, 0x1a1a1a], frequency: -1,
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 110 * sz, 20 * sz) },
      }).setDepth(71);
      const bar = this.add.graphics().setDepth(46);
      const warn = T(this, x, y - 92 * sz, '快翻鍋！', 22, '#ff5a4f').setOrigin(0.5).setDepth(72).setVisible(false);
      // 火力旋鈕
      const knob = this.add.container(x + 86 * sz, y + 58 * sz).setDepth(47);
      const kg = this.add.graphics();
      const kt = T(this, 0, 0, '中', 18, '#fff').setOrigin(0.5);
      knob.add([kg, kt]);
      const kz = this.add.zone(x + 86 * sz, y + 58 * sz, 56, 56).setInteractive().setDepth(62);
      kz.role = { type: 'knob', i };
      const zone = this.add.zone(x, y - 6, 200 * sz, 150 * sz).setInteractive().setDepth(61);
      zone.role = { type: 'wok', i };
      const w = { i, x, y, sz, fire: 1, food: null, burnt: false, stove, flame, cont, wokImg, foodLayer, steam, smoke, bar, warn, knob, kg, kt, zone, snd: Sfx.sizzle(), flashT: 0 };
      this.sounds.push(w.snd);
      this.drawKnob(w);
      return w;
    }
    drawKnob(w) {
      const f = FIRE[w.fire];
      w.kg.clear(); w.kg.fillStyle(0x222222, 1); w.kg.fillCircle(0, 0, 24); w.kg.fillStyle(f.c, 1); w.kg.fillCircle(0, 0, 19);
      w.kg.lineStyle(3, 0xffffff, 0.9); w.kg.strokeCircle(0, 0, 19);
      w.kt.setText(f.n[0]);
      w.flame.setFrequency(w.food ? [55, 28, 12][w.fire] : 110, w.food && w.fire === 2 ? 2 : 1);
    }

    buildHud() {
      const L = this.L;
      const g = this.add.graphics().setDepth(200);
      g.fillStyle(0x2a130b, 0.94); g.fillRect(0, 0, W, L.hud);
      g.fillStyle(0xc1121f, 1); g.fillRect(0, L.hud - 6, W, 6);
      g.fillStyle(0xffd166, 1); for (let x = 8; x < W; x += 28) g.fillCircle(x, L.hud - 3, 2);
      this.hudDay = T(this, 14, 20, `第${this.cfg.day}天`, 24, '#ffd166').setDepth(201);
      this.hudLoc = T(this, 14, 48, this.cfg.loc.name, 16, '#fff3d6').setDepth(201);
      this.hudTime = T(this, 300, L.hud / 2 - 3, '60', 44, '#ffffff').setOrigin(0.5).setDepth(201);
      this.add.image(420, 30, 'coin').setDisplaySize(34, 34).setDepth(201);
      this.coinTarget = { x: 420, y: 30 };
      this.hudMoney = T(this, 442, 30, '$0', 30, '#ffd166').setOrigin(0, 0.5).setDepth(201);
      // 目標進度
      this.goal = this.add.graphics().setDepth(201);
      this.hudGoal = T(this, 520, 62, '', 14, '#fff3d6').setOrigin(0.5).setDepth(202);
      // 暫停 / 音效 按鈕
      const mk = (x, label, fn) => {
        const c = this.add.container(x, 38).setDepth(203);
        const bg = this.add.graphics(); bg.fillStyle(0x000000, 0.35); bg.fillCircle(0, 0, 24); bg.lineStyle(3, 0xffd166, 1); bg.strokeCircle(0, 0, 24);
        const t = T(this, 0, 0, label, 18, '#ffd166').setOrigin(0.5);
        c.add([bg, t]); c.setSize(52, 52).setInteractive(); c.role = { type: 'btn', fn }; c.label = t;
        return c;
      };
      this.btnPause = mk(W - 34, 'II', () => this.cb.onPause && this.cb.onPause());
      this.btnMute = mk(W - 94, '音', () => { Sfx.setOn(!Sfx.on); this.btnMute.label.setColor(Sfx.on ? '#ffd166' : '#777'); this.cb.onMute && this.cb.onMute(Sfx.on); });
      this.btnMute.label.setColor(Sfx.on ? '#ffd166' : '#777');
      // 獎勵廣告（自願）
      this.adBtn = this.add.container(W - 92, L.hud + 30).setDepth(203);
      const ab = this.add.graphics(); ab.fillStyle(0xffd166, 1); ab.fillRoundedRect(-84, -18, 168, 36, 18); ab.lineStyle(3, 0x3a1606, 1); ab.strokeRoundedRect(-84, -18, 168, 36, 18);
      this.adBtn.add([ab, T(this, 0, 0, '看廣告 耐心回滿', 16, '#3a1606', { stroke: '#ffd166', strokeThickness: 1 }).setOrigin(0.5)]);
      this.adBtn.setSize(168, 36).setInteractive(); this.adBtn.role = { type: 'btn', fn: () => this.cb.onAdPatience && this.cb.onAdPatience() };
      this.adBtn.setVisible(false);
      this.comboTxt = T(this, W / 2, L.hud + 74, '', 34, '#ffd166').setOrigin(0.5).setDepth(205).setAlpha(0);
    }
    drawGoal() {
      const st = this.st, t = this.cfg.target, g = this.goal, x0 = 110, w = W - 220, y = 0;
      void y;
      const max = t * 1.8, r = clamp(st.earned / max, 0, 1);
      g.clear(); g.fillStyle(0x000000, 0.5); g.fillRoundedRect(370, 54, 300, 14, 7);
      g.fillStyle(0x4ade80, 1); if (r > 0) g.fillRoundedRect(370, 54, Math.max(14, 300 * r), 14, 7);
      [1, 1.4, 1.8].forEach((m) => {
        const sx = 370 + 300 * (m / 1.8) - (m === 1.8 ? 8 : 0), on = st.earned >= t * m;
        g.fillStyle(on ? 0xffd166 : 0x6b5a4a, 1); this.star(g, sx, 61, 9);
      });
      this.hudGoal.setText(`目標 $${fmt(t)}`).setPosition(470, 61);
      void x0; void w;
    }
    star(g, x, y, r) {
      const pts = [];
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr }); }
      g.fillPoints(pts, true);
    }

    buildFx() {
      this.sparks = this.add.particles(0, 0, 'soft', {
        speed: { min: 120, max: 420 }, angle: { min: 200, max: 340 }, scale: { start: 0.55, end: 0 }, alpha: { start: 1, end: 0 },
        lifespan: { min: 250, max: 600 }, tint: [0xfff1a8, 0xffb02e, 0xff6a00], blendMode: 'ADD', gravityY: 300, emitting: false,
      }).setDepth(73);
      this.oil = this.add.particles(0, 0, 'dot', {
        speed: { min: 150, max: 380 }, angle: { min: 210, max: 330 }, scale: { start: 0.45, end: 0.15 }, alpha: { start: 1, end: 0.3 },
        lifespan: 700, tint: [0xffe27a, 0xffc93c, 0xffffff], gravityY: 900, emitting: false,
      }).setDepth(74);
      this.foam = this.add.particles(0, 0, 'soft', {
        speed: { min: 40, max: 160 }, angle: { min: 240, max: 300 }, scale: { start: 0.35, end: 0.05 }, alpha: { start: 1, end: 0 },
        lifespan: 800, tint: 0xfffdf0, gravityY: 220, emitting: false,
      }).setDepth(74);
      this.glitter = this.add.particles(0, 0, 'soft', {
        speed: { min: 10, max: 50 }, scale: { start: 0.25, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 600,
        tint: [0xffffff, 0xfff3b0], blendMode: 'ADD', emitting: false,
      }).setDepth(74);
      this.hearts = this.add.particles(0, 0, 'soft', {
        speed: { min: 60, max: 200 }, angle: { min: 220, max: 320 }, scale: { start: 0.45, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 700,
        tint: [0xff6b9a, 0xffd166, 0xffffff], blendMode: 'ADD', gravityY: 200, emitting: false,
      }).setDepth(74);
    }

    // ---------- 第一天的情境提示（不擋畫面） ----------
    buildHints() {
      const L = this.L;
      this.hint = { cur: null, tween: null };
      this.hintBox = this.add.container(W / 2, L.kTop - 40).setDepth(150).setVisible(false);
      this.hintBg = this.add.graphics();
      this.hintTxt = T(this, 0, 0, '', 22, '#3a1606', { stroke: '#fff7e0', strokeThickness: 2 }).setOrigin(0.5);
      this.hintBox.add([this.hintBg, this.hintTxt]);
      this.hand = this.add.image(0, 0, 'hand').setOrigin(0.35, 0.05).setDepth(151).setVisible(false).setScale(0.9);
    }
    showHint(id, text, from, to) {
      if (this.hint.cur === id) return;
      this.clearHint();
      this.hint.cur = id;
      this.hintTxt.setText(text);
      const w = this.hintTxt.width + 40;
      this.hintBg.clear(); this.hintBg.fillStyle(0xfff7e0, 0.96); this.hintBg.fillRoundedRect(-w / 2, -24, w, 48, 24);
      this.hintBg.lineStyle(4, 0xc1121f, 1); this.hintBg.strokeRoundedRect(-w / 2, -24, w, 48, 24);
      this.hintBox.setVisible(true).setScale(0.6); this.tweens.add({ targets: this.hintBox, scale: 1, duration: 220, ease: 'Back.out' });
      this.hand.setVisible(true).setAlpha(1).setPosition(from.x, from.y);
      if (to) {
        this.hint.tween = this.tweens.add({ targets: this.hand, x: { from: from.x, to: to.x }, y: { from: from.y, to: to.y }, duration: 1000, ease: 'Sine.inOut', hold: 250, repeat: -1, repeatDelay: 350 });
      } else {
        this.hint.tween = this.tweens.add({ targets: this.hand, scale: { from: 0.9, to: 0.72 }, duration: 260, yoyo: true, repeat: -1 });
      }
    }
    clearHint() {
      if (this.hint.tween) this.hint.tween.stop();
      this.hint.tween = null; this.hint.cur = null;
      this.hintBox.setVisible(false); this.hand.setVisible(false).setScale(0.9);
    }
    updateHints() {
      const H_ = this.cfg.hints; if (!H_) return this.clearHint();
      const done = (k) => H_[k];
      const burntW = this.woks.find((w) => w.burnt);
      const firstBox = this.boxes[0];
      const emptyWok = this.woks.find((w) => !w.food && !w.burnt);
      const ready = this.woks.find((w) => w.food && !w.burnt && w.food.p >= 1);
      const cooking = this.woks.find((w) => w.food && !w.burnt && w.food.p < 1);
      const filledPlate = this.plates.find((p) => p.dish);
      const emptyPlate = this.plates.find((p) => !p.dish);
      const beerCust = this.customers.find((c) => c.state === 'wait' && c.order.some((o, k) => o === 'beer' && !c.got[k]));
      const closedB = this.beerSlots.find((b) => b.state === 'closed'), openB = this.beerSlots.find((b) => b.state === 'open');
      const seasonCust = this.customers.find((c) => c.state === 'wait' && c.order.some((o, k) => !c.got[k] && D.DISH[o].season));
      const tableFor = (key) => { const c = this.customers.find((cc) => cc.state === 'wait' && cc.order.some((o, k) => o === key && !cc.got[k])); return c ? this.tables[c.t] : null; };
      let h = null;
      if (burntW && !done('burn')) h = ['burn', '燒焦了！拖去垃圾桶倒掉', { x: burntW.x, y: burntW.y - 10 }, { x: this.tools.bin.x, y: this.tools.bin.y - 20 }];
      else if (filledPlate && !done('serve')) { const tb = tableFor(filledPlate.dish.key); if (tb) h = ['serve', '端到點這道菜的那一桌！', { x: filledPlate.x, y: filledPlate.y - 20 }, { x: tb.x, y: this.L.tableY - 30 }]; }
      if (!h && ready && emptyPlate && !done('plate')) h = ['plate', '變色就熟了！拖到盤子上', { x: ready.x, y: ready.y - 10 }, { x: emptyPlate.x, y: emptyPlate.y - 10 }];
      if (!h && cooking && !done('toss')) h = ['toss', '一直點鍋子翻炒！不翻會燒焦', { x: cooking.x + 10, y: cooking.y - 20 }, null];
      if (!h && emptyWok && !done('drag') && this.customers.length) h = ['drag', `把${D.ING[firstBox.k].name}拖進炒鍋`, { x: firstBox.x, y: firstBox.y - 10 }, { x: emptyWok.x, y: emptyWok.y - 10 }];
      if (!h && openB && !done('beerserve')) { const tb = tableFor('beer'); if (tb) h = ['beerserve', '把開好的啤酒端給客人', { x: openB.x, y: openB.y - 20 }, { x: tb.x, y: this.L.tableY - 30 }]; }
      if (!h && closedB && !done('open')) h = ['open', '拿開瓶器拖到瓶蓋上開瓶', { x: this.openerHome.x, y: this.openerHome.y }, { x: closedB.x, y: closedB.y - 40 }];
      if (!h && beerCust && !done('beer') && !closedB && !openB) { const s = this.beerSlots[0]; h = ['beer', '客人要啤酒！從啤酒箱拖到出餐口', { x: this.tools.beer.x, y: this.tools.beer.y - 10 }, { x: s.x, y: s.y - 10 }]; }
      if (!h && seasonCust && !done('season')) {
        const o = seasonCust.order.find((oo, k) => !seasonCust.got[k] && D.DISH[oo].season), d = D.DISH[o];
        const w = this.woks.find((ww) => ww.food && !ww.burnt && ww.food.ing === d.ing && !ww.food.season) || emptyWok;
        if (w && this.tools[d.season]) h = ['season', `「${d.name}」要加${D.SEASON[d.season].name}，丟進鍋裡！`, { x: this.tools[d.season].x, y: this.tools[d.season].y - 10 }, { x: w.x, y: w.y - 10 }];
      }
      if (h) this.showHint(...h); else this.clearHint();
    }
    markHint(k) { if (this.cfg.hints && !this.cfg.hints[k]) { this.cfg.hints[k] = true; this.cb.onHint && this.cb.onHint(k); } }

    // ---------- 輸入：拖曳 + 點擊 ----------
    setupInput() {
      this.drag = null;
      this.input.on('pointerdown', (p, over) => {
        Sfx.unlock();
        if (this.st.over || this.paused) return;
        const o = over && over[0]; if (!o || !o.role) return;
        const r = o.role;
        if (r.type === 'btn') { Sfx.click(); r.fn(); return; }
        if (r.type === 'knob') { const w = this.woks[r.i]; w.fire = (w.fire + 1) % 3; this.drawKnob(w); Sfx.click(); this.tweens.add({ targets: w.knob, scale: { from: 1.25, to: 1 }, duration: 160 }); return; }
        if (r.type === 'roach') { this.squash(o); return; }
        this.drag = { r, x0: p.x, y0: p.y, moved: false, ghost: null, obj: o };
      });
      this.input.on('pointermove', (p) => {
        const d = this.drag; if (!d) return;
        if (!d.moved) {
          if (Math.hypot(p.x - d.x0, p.y - d.y0) < 12) return;
          if (!this.beginDrag(d)) { this.drag = null; return; }
          d.moved = true;
        }
        d.ghost.setPosition(p.x, p.y - 46);
        const t = this.dropTarget(p.x, p.y, d);
        this.highlight(t);
      });
      this.input.on('pointerup', (p) => {
        const d = this.drag; this.drag = null; this.highlight(null);
        if (!d) return;
        if (!d.moved) return this.tap(d.r);
        const t = this.dropTarget(p.x, p.y, d);
        d.ghost.destroy();
        this.finishDrag(d, t);
      });
    }
    ghostTex(d) {
      const r = d.r;
      if (r.type === 'src') return r.item === 'beer' ? 'beer' : r.item === 'opener' ? 'opener' : D.ING[r.item] ? `${r.item}_raw` : r.item;
      if (r.type === 'wok') { const w = this.woks[r.i]; return w.burnt ? `${w.food.ing}_burnt` : `${w.food.ing}_${w.food.p < 0.6 ? 'raw' : 'ok'}`; }
      if (r.type === 'plate') return 'plate';
      if (r.type === 'beerslot') return this.beerSlots[r.i].state === 'open' ? 'beer_open' : 'beer';
      return null;
    }
    beginDrag(d) {
      const r = d.r;
      if (r.type === 'wok') { const w = this.woks[r.i]; if (!w.food) return false; w.foodLayer.setVisible(false); }
      if (r.type === 'plate') { const p = this.plates[r.i]; if (!p.dish) return false; }
      if (r.type === 'beerslot') { const b = this.beerSlots[r.i]; if (!b.state) return false; b.img.setVisible(false); }
      if (r.type === 'src' && r.item === 'opener') this.opener.setVisible(false);
      const tex = this.ghostTex(d);
      const g = this.add.container(d.x0, d.y0 - 46).setDepth(120);
      if (r.type === 'plate') {
        const p = this.plates[r.i];
        g.add(this.add.image(0, 0, 'plate').setDisplaySize(122, 76));
        const f = this.add.image(0, -8, p.food.texture.key); f.setScale(p.food.scaleX); f.setTint(p.food.tintTopLeft); g.add(f);
        p.img.setAlpha(0.35); p.food.setVisible(false); if (p.sIcon) p.sIcon.setVisible(false);
      } else {
        const im = this.add.image(0, 0, tex);
        const big = r.type === 'wok' ? 130 : D.ING[r.item] ? 110 : 80;
        im.setScale(Math.min(big / im.width, (big * 1.2) / im.height));
        g.add(im);
        if (r.type === 'wok' && this.woks[r.i].burnt) im.setTint(0x888888);
      }
      g.setScale(0.7); this.tweens.add({ targets: g, scale: 1.08, duration: 120, ease: 'Back.out' });
      d.ghost = g;
      Sfx.click();
      return true;
    }
    dropTarget(x, y, d) {
      const r = d.r, inR = (cx, cy, w, h) => x > cx - w / 2 && x < cx + w / 2 && y > cy - h / 2 && y < cy + h / 2;
      if (Phaser.Geom.Rectangle.Contains(this.binRect, x, y) && (r.type !== 'src')) return { kind: 'bin' };
      for (const w of this.woks) if (inR(w.x, w.y, 220 * w.sz, 180 * w.sz)) return { kind: 'wok', w };
      for (const p of this.plates) if (inR(p.x, p.y - 10, 130, 120)) return { kind: 'plate', p };
      for (const b of this.beerSlots) if (inR(b.x, b.y - 10, 96, 140)) return { kind: 'beerslot', b };
      const top = this.L.seatY - 215, bot = this.L.tableY + 85;
      for (const t of this.tables) if (inR(t.x, (top + bot) / 2, 236, bot - top)) return { kind: 'table', t };
      return null;
    }
    highlight(t) {
      const key = t ? (t.kind + (t.w ? t.w.i : t.p ? t.p.i : t.b ? t.b.i : t.t ? t.t.i : '')) : null;
      if (this._hl === key) return; this._hl = key;
      if (this._hlObj) { this._hlObj.clearTint && this._hlObj.clearTint(); this._hlObj.setScale && this._hlObj._s0 && this._hlObj.setScale(this._hlObj._s0); this._hlObj = null; }
      if (!t) return;
      const obj = t.kind === 'wok' ? t.w.wokImg : t.kind === 'plate' ? t.p.img : t.kind === 'table' ? t.t.img : t.kind === 'bin' ? this.tools.bin.img : null;
      if (obj) { obj._s0 = obj.scaleX; obj.setTint(0xfff3a0); obj.setScale(obj.scaleX * 1.06, obj.scaleY * 1.06); this._hlObj = obj; }
    }
    finishDrag(d, t) {
      const r = d.r;
      const restore = () => {
        if (r.type === 'wok') this.woks[r.i].foodLayer.setVisible(true);
        if (r.type === 'plate') { const p = this.plates[r.i]; if (p.dish) { p.img.setAlpha(1); p.food.setVisible(true); if (p.sIcon) p.sIcon.setVisible(true); } }
        if (r.type === 'beerslot') { const b = this.beerSlots[r.i]; if (b.img) b.img.setVisible(true); }
        if (r.type === 'src' && r.item === 'opener') this.opener.setVisible(true);
      };
      if (!t) { restore(); return; }
      let ok = false;
      if (r.type === 'src') {
        const it = r.item;
        if (D.ING[it] && t.kind === 'wok') ok = this.addIng(t.w, it);
        else if (D.SEASON[it] && t.kind === 'wok') ok = this.addSeason(t.w, it);
        else if (it === 'oil' && t.kind === 'wok') ok = this.addOil(t.w);
        else if (it === 'beer' && t.kind === 'beerslot') ok = this.placeBeer(t.b);
        else if (it === 'beer' && t.kind === 'table') this.say('先放到出餐口，再用開瓶器開瓶', t.t.x, this.L.tableY);
        else if (it === 'opener' && t.kind === 'beerslot') ok = this.openBeer(t.b);
        else if (D.ING[it] && t.kind === 'plate') this.say('要先下鍋炒喔！', t.p.x, t.p.y - 50);
      } else if (r.type === 'wok') {
        const w = this.woks[r.i];
        if (t.kind === 'plate') ok = this.plateFood(w, t.p);
        else if (t.kind === 'bin') { this.dumpWok(w); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
      } else if (r.type === 'plate') {
        const p = this.plates[r.i];
        if (t.kind === 'table') ok = this.serve(t.t, p.dish, () => this.clearPlate(p), p);
        else if (t.kind === 'bin') { this.clearPlate(p); Sfx.trash(); ok = true; }
      } else if (r.type === 'beerslot') {
        const b = this.beerSlots[r.i];
        if (t.kind === 'table') {
          if (b.state !== 'open') this.say('先用開瓶器開瓶！', b.x, b.y - 80);
          else ok = this.serve(t.t, { key: 'beer', beer: true }, () => this.clearBeer(b), b);
        } else if (t.kind === 'bin') { this.clearBeer(b); Sfx.trash(); ok = true; }
      }
      if (!ok) { restore(); if (t) Sfx.bad(); }
      else if (r.type === 'src' && r.item === 'opener') this.opener.setVisible(true);
    }
    tap(r) {
      if (r.type === 'wok') return this.toss(this.woks[r.i]);
      if (r.type === 'src') {
        const it = r.item;
        if (D.ING[it]) this.say(`拖進炒鍋！`, this.boxes.find((b) => b.k === it).x, this.L.boxY - 70);
        else if (it === 'beer') this.say('拖到出餐口', this.tools.beer.x, this.L.toolY - 70);
        else if (it === 'opener') this.say('拖到啤酒瓶上', this.openerHome.x - 40, this.openerHome.y - 70);
        else this.say('拖進炒鍋', this.tools[it].x, this.L.toolY - 70);
      }
      if (r.type === 'plate' && this.plates[r.i].dish) this.say('拖到客人桌上', this.plates[r.i].x, this.plates[r.i].y - 70);
      if (r.type === 'beerslot') {
        const b = this.beerSlots[r.i];
        if (b.state === 'closed') this.say('用開瓶器開瓶', b.x, b.y - 80); else if (b.state === 'open') this.say('拖到客人桌上', b.x, b.y - 80);
      }
    }

    // ---------- 烹飪 ----------
    addIng(w, k) {
      if (w.burnt) { this.say('先把燒焦的倒掉！', w.x, w.y - 90); return false; }
      if (w.food) { this.say('這鍋還在炒', w.x, w.y - 90); return false; }
      const ing = D.ING[k];
      w.food = { ing: k, season: null, p: 0, stick: 0, tosses: 0, oilT: 0, pPerfect: 1, pBurn: ing.b / ing.t, pOver: (ing.b / ing.t) * 0.82, wokhei: false };
      const fl = w.foodLayer; fl.removeAll(true); fl.setVisible(true);
      const mk = (s) => { const im = this.add.image(0, 0, `${k}_${s}`); im.setScale((122 * w.sz) / im.width); fl.add(im); return im; };
      w.imgs = { raw: mk('raw'), ok: mk('ok'), burnt: mk('burnt') };
      w.imgs.ok.setAlpha(0); w.imgs.burnt.setAlpha(0);
      fl.y = -18 * w.sz - 60; this.tweens.add({ targets: fl, y: -18 * w.sz, duration: 260, ease: 'Bounce.out' });
      Sfx.drop(); Sfx.clang();
      this.oil.explode(10, w.x, w.y - 10);
      this.drawKnob(w);
      this.markHint('drag');
      return true;
    }
    addSeason(w, s) {
      if (!w.food || w.burnt) { this.say(w.burnt ? '燒焦了，倒掉吧' : '先放海鮮再調味', w.x, w.y - 90); return false; }
      if (w.food.season) { this.say('已經調味過了', w.x, w.y - 90); return false; }
      w.food.season = s;
      const ic = this.add.image(40 * w.sz, -14 * w.sz, s); ic.setScale((44 * w.sz) / ic.width); w.foodLayer.add(ic); w.sIcon = ic;
      Sfx.season(); this.glitter.explode(14, w.x, w.y - 30); this.sparks.explode(8, w.x, w.y);
      this.markHint('season');
      return true;
    }
    addOil(w) {
      Sfx.flare(); this.cameras.main.shake(180, 0.008);
      this.sparks.explode(40, w.x, w.y - 10); this.oil.explode(16, w.x, w.y - 20);
      this.flareRing(w);
      if (w.food && !w.burnt) { w.food.oilT = 3; w.food.stick = 0; this.floatTxt('火力全開！', w.x, w.y - 100, '#ffb02e'); }
      return true;
    }
    flareRing(w) {
      const f = this.add.image(w.x, w.y - 10, 'soft').setTint(0xff8a00).setBlendMode('ADD').setDepth(72).setScale(1).setAlpha(0.9);
      this.tweens.add({ targets: f, scale: 5 * w.sz, alpha: 0, duration: 420, onComplete: () => f.destroy() });
    }
    toss(w) {
      if (!w.food) { Sfx.whoosh(); this.tweens.add({ targets: w.cont, angle: { from: -6, to: 0 }, duration: 160 }); return; }
      if (w.burnt) { this.say('燒焦了！拖去垃圾桶', w.x, w.y - 100); Sfx.bad(); return; }
      const f = w.food;
      f.stick = 0; f.tosses++; f.p += 0.03; this.st.tosses++;
      if (w.fire === 2 && f.tosses >= 3 && !f.wokhei) { f.wokhei = true; this.floatTxt('鑊氣！', w.x, w.y - 110, '#ff6a00'); }
      if (f.tosses >= 2) this.markHint('toss');
      Sfx.whoosh(); if (Math.random() < 0.6) Sfx.clang();
      this.tweens.killTweensOf([w.cont, w.foodLayer]);
      w.cont.y = w.y; w.cont.angle = 0;
      this.tweens.add({ targets: w.cont, y: w.y - 20 * w.sz, angle: -8, duration: 110, yoyo: true, ease: 'Quad.out' });
      const fy = -18 * w.sz;
      w.foodLayer.y = fy; w.foodLayer.angle = 0;
      this.tweens.add({ targets: w.foodLayer, y: fy - 78 * w.sz, angle: rnd(-25, 25), scaleX: 0.9, scaleY: 1.12, duration: 170, yoyo: true, ease: 'Quad.out', onComplete: () => { w.foodLayer.angle = 0; w.foodLayer.setScale(1); } });
      this.sparks.explode(w.fire === 2 ? 20 : 10, w.x, w.y - 5);
      this.oil.explode(6, w.x, w.y - 30);
      this.flareRing(w);
      if (w.fire === 2) this.cameras.main.shake(70, 0.003);
    }
    plateFood(w, p) {
      if (w.burnt) { this.say('燒焦了，倒進垃圾桶！', w.x, w.y - 100); return false; }
      if (p.dish) { this.say('這個盤子有菜了', p.x, p.y - 60); return false; }
      const f = w.food;
      if (f.p < 0.75) { this.say('還沒熟！再炒一下', w.x, w.y - 100); return false; }
      const q = f.p < 1 ? '半熟' : f.p <= f.pOver ? '完美' : '過熟';
      const key = D.dishKey(f.ing, f.season);
      const dish = D.DISH[key] ? key : D.dishKey(f.ing, null); // 調味沒對上就算一般菜
      p.dish = { key: dish, ing: f.ing, season: f.season, q, tosses: f.tosses, wokhei: f.wokhei, wrongSeason: !D.DISH[key] };
      const im = this.add.image(p.x, p.y - 10, `${f.ing}_ok`).setDepth(41);
      im.setScale(84 / im.width);
      if (q === '半熟') im.setTint(0xd8e0d0); if (q === '過熟') im.setTint(0xb07a55);
      p.food = im;
      if (f.season) { p.sIcon = this.add.image(p.x + 36, p.y - 18, f.season).setDepth(42); p.sIcon.setScale(28 / p.sIcon.width); }
      p.lbl = T(this, p.x, p.y - 60, D.DISH[dish].name, 16, q === '完美' ? '#ffd166' : '#fff').setOrigin(0.5).setDepth(44);
      p.img.setAlpha(1);
      this.tweens.add({ targets: im, scale: { from: im.scale * 1.3, to: im.scale }, duration: 200, ease: 'Back.out' });
      if (q === '完美') { this.glitter.explode(16, p.x, p.y - 10); this.floatTxt('完美！', p.x, p.y - 90, '#4ade80'); }
      this.clearWok(w);
      Sfx.plate();
      this.markHint('plate');
      return true;
    }
    clearPlate(p) {
      p.dish = null; if (p.food) p.food.destroy(); if (p.sIcon) p.sIcon.destroy(); if (p.lbl) p.lbl.destroy();
      p.food = p.sIcon = p.lbl = null; p.img.setAlpha(1);
    }
    clearWok(w) {
      w.food = null; w.burnt = false; w.foodLayer.removeAll(true); w.foodLayer.setVisible(true); w.imgs = null; w.sIcon = null;
      w.wokImg.clearTint(); w.warn.setVisible(false); w.bar.clear(); w.smoke.stop(); w.steam.stop(); this.drawKnob(w);
    }
    dumpWok(w) {
      const wasBurnt = w.burnt;
      this.clearWok(w); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (wasBurnt) {
        this.markHint('burn');
        if (this.cfg.day > 1) { this.addMoney(-30, this.tools.bin.x, this.tools.bin.y - 80, '浪費 -$30'); }
      }
    }
    placeBeer(b) {
      if (b.state) { this.say('這裡已經有啤酒了', b.x, b.y - 80); return false; }
      b.state = 'closed';
      b.img = this.add.image(b.x, b.y - 8, 'beer').setDepth(44); b.img.setScale(96 / b.img.height);
      this.tweens.add({ targets: b.img, y: { from: b.y - 40, to: b.y - 8 }, duration: 220, ease: 'Bounce.out' });
      Sfx.clang(); this.markHint('beer');
      return true;
    }
    openBeer(b) {
      if (b.state !== 'closed') { this.say(b.state ? '已經開了' : '先拿啤酒過來', b.x, b.y - 80); return false; }
      b.state = 'open'; b.img.setTexture('beer_open'); b.img.setScale(96 / b.img.height);
      Sfx.pop(); this.foam.explode(26, b.x, b.y - 52);
      const cap = this.add.circle(b.x, b.y - 54, 7, 0xd4a017).setDepth(80).setStrokeStyle(2, 0x3a1606);
      this.tweens.add({ targets: cap, x: b.x + rnd(-80, 80), y: b.y - 170, angle: 720, duration: 380, ease: 'Quad.out', onComplete: () => this.tweens.add({ targets: cap, y: b.y + 30, alpha: 0, duration: 300, onComplete: () => cap.destroy() }) });
      this.floatTxt('啵！', b.x, b.y - 100, '#fffdf0');
      this.markHint('open');
      return true;
    }
    clearBeer(b) { b.state = null; if (b.img) b.img.destroy(); b.img = null; }

    // ---------- 上菜 / 客人 ----------
    serve(table, dish, onOk, src) {
      const key = dish.key;
      const cands = [];
      table.seats.forEach((s) => { const c = s.c; if (c && c.state === 'wait') c.order.forEach((o, k) => { if (o === key && !c.got[k]) cands.push({ c, k }); }); });
      if (!cands.length) {
        const any = table.seats.map((s) => s.c).filter((c) => c && c.state === 'wait');
        const wantSameIng = !dish.beer && any.some((c) => c.order.some((o, k) => !c.got[k] && D.DISH[o].ing === dish.ing));
        this.say(wantSameIng ? '調味不對！看清楚訂單' : '這桌沒點這個', table.x, this.L.tableY - 20);
        return false;
      }
      cands.sort((a, b) => a.c.pat / a.c.patMax - b.c.pat / b.c.patMax);
      const { c, k } = cands[0];
      c.got[k] = true;
      const st = this.st, d = D.DISH[key];
      // 計價
      let mult = this.cfg.priceMul, tags = [];
      if (!dish.beer) {
        if (dish.q === '完美') { st.perfect++; } else if (dish.q === '半熟') { mult *= 0.6; tags.push('半熟'); } else { mult *= 0.7; tags.push('過熟'); }
        if (dish.tosses < 2) { mult *= 0.85; tags.push('沒翻炒'); }
        if (dish.wokhei) { mult *= 1.1; tags.push('鑊氣'); st.wokhei++; }
        if (dish.season) st.season++;
      } else st.beer++;
      if (c.pat / c.patMax > 0.6) { mult *= 1.1; tags.push('快'); }
      if (st.time - st.lastServe < 6) st.combo++; else st.combo = 1;
      st.lastServe = st.time; st.maxCombo = Math.max(st.maxCombo, st.combo);
      const cm = 1 + 0.1 * Math.min(10, st.combo - 1);
      mult *= cm;
      const val = Math.round((d.price * mult) / 5) * 5;
      st.served++; st.xp += dish.q === '完美' ? 4 : 3;
      onOk();
      // 動畫：菜飛到桌上
      const tx = c.spr.x, ty = this.L.tableY - 22;
      const fly = this.add.image(src.x, src.y - 20, dish.beer ? 'beer_open' : `${dish.ing}_ok`).setDepth(90);
      fly.setScale(dish.beer ? 70 / fly.height : 70 / fly.width);
      this.tweens.add({ targets: fly, x: tx, y: ty, duration: 260, ease: 'Quad.out', onComplete: () => {
        this.tweens.add({ targets: fly, alpha: 0, delay: 700, duration: 300, onComplete: () => fly.destroy() });
      } });
      this.addMoney(val, tx, ty - 120, `+$${val}${tags.includes('鑊氣') ? ' 鑊氣' : dish.q === '完美' ? ' 完美' : ''}`);
      if (st.combo >= 2) { this.comboTxt.setText(`連擊 x${st.combo}`).setAlpha(1).setScale(1.4); this.tweens.add({ targets: this.comboTxt, scale: 1, duration: 200, ease: 'Back.out' }); this.tweens.add({ targets: this.comboTxt, alpha: 0, delay: 1300, duration: 400 }); Sfx.combo(st.combo); }
      if (dish.beer) { Sfx.cheers(); this.floatTxt('乾杯！', tx, ty - 160, '#ffd166'); this.foam.explode(12, tx, ty - 30); }
      this.hearts.explode(12, c.spr.x, c.spr.y - 90);
      this.markHint(dish.beer ? 'beerserve' : 'serve');
      this.refreshBubble(c);
      if (c.got.every(Boolean)) this.custHappyLeave(c);
      return true;
    }
    addMoney(v, x, y, label) {
      this.st.earned += v;
      this.floatTxt(label, x, y, v >= 0 ? '#ffd166' : '#ff5a4f', 30);
      if (v > 0) {
        Sfx.coin();
        const n = Math.min(6, 2 + Math.floor(v / 80));
        for (let i = 0; i < n; i++) {
          const c = this.add.image(x + rnd(-30, 30), y + 40 + rnd(-20, 20), 'coin').setDisplaySize(30, 30).setDepth(210);
          this.tweens.add({ targets: c, x: this.coinTarget.x, y: this.coinTarget.y, duration: 450 + i * 60, ease: 'Cubic.in', onComplete: () => { c.destroy(); this.tweens.add({ targets: this.hudMoney, scale: { from: 1.25, to: 1 }, duration: 120 }); } });
        }
      } else Sfx.bad();
      this.dirtyHud = true;
    }
    unlockedItems() { return D.DISHES.filter((d) => this.cfg.dishOk(d)).map((d) => d.id); }
    spawnCustomer() {
      const free = [];
      this.tables.forEach((t) => t.seats.forEach((s, si) => { if (!s.c) free.push({ t, si }); }));
      if (!free.length) return false;
      // 優先坐已經有人的桌（更像熱炒店）＋隨機
      const { t, si } = pick(free);
      const seat = t.seats[si];
      const used = this.customers.map((c) => c.char);
      const char = pick(D.CHARS.filter((c) => !used.includes(c)).concat(used.length >= D.CHARS.length ? D.CHARS : []));
      const items = this.unlockedItems();
      const day = this.cfg.day;
      const pickItem = () => (Math.random() < 0.24 ? 'beer' : pick(items.filter((i) => i !== 'beer')));
      const order = [pickItem()];
      if (day >= 3 && Math.random() < Math.min(0.35, (day - 2) * 0.08)) { let o2 = pickItem(); if (o2 === order[0]) o2 = order[0] === 'beer' ? pick(items.filter((i) => i !== 'beer')) : 'beer'; order.push(o2); }
      // 有新調味菜時，第一天出現提示（第一位客人點最簡單的）
      if (this.st.spawned === 0) order[0] = this.boxes[0].k;
      let pat = Math.max(16, 30 - 1.1 * (day - 1)) * this.cfg.patMul * (order.length > 1 ? 1.35 : 1) * rnd(0.9, 1.1);
      if (day === 1 && this.st.spawned < 2) pat *= 1.7;
      const x = seat.x, y = this.L.seatY;
      const spr = this.add.image(x, y + 30, `c_${char}_w`).setOrigin(0.5, 1).setDepth(15).setAlpha(0);
      spr.setScale(116 / spr.width);
      this.tweens.add({ targets: spr, y, alpha: 1, duration: 260, ease: 'Back.out' });
      const c = { char, t: t.i, si, order, got: order.map(() => false), pat, patMax: pat, spr, state: 'wait', face: 'w', x };
      this.makeBubble(c);
      seat.c = c; this.customers.push(c); this.st.spawned++;
      return true;
    }
    makeBubble(c) {
      const n = c.order.length, w = 92 * n + 8, h = 92;
      const bx = c.x, by = this.L.seatY - 168;
      const b = this.add.container(bx, by).setDepth(30);
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1); g.lineStyle(4, 0x3a1606, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 18); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
      g.fillTriangle(-10, h / 2 - 2, 10, h / 2 - 2, 0, h / 2 + 16); g.lineBetween(-10, h / 2, 0, h / 2 + 16); g.lineBetween(10, h / 2, 0, h / 2 + 16);
      b.add(g);
      c.icons = c.order.map((o, k) => {
        const ix = -w / 2 + 50 + k * 92, d = D.DISH[o];
        const parts = [];
        if (d.beer) { const im = this.add.image(ix, -6, 'beer_open'); im.setScale(62 / im.height); parts.push(im); }
        else {
          const im = this.add.image(ix, -8, `${d.ing}_ok`); im.setScale(70 / im.width); parts.push(im);
          if (d.season) { const s = this.add.image(ix + 26, 10, d.season); s.setScale(32 / s.width); parts.push(s); }
        }
        const lbl = T(this, ix, 30, d.name, 13, '#3a1606', { stroke: '#ffffff', strokeThickness: 2 }).setOrigin(0.5);
        parts.push(lbl);
        b.add(parts);
        const check = T(this, ix, -8, '✓', 48, '#22c55e', { stroke: '#ffffff', strokeThickness: 4 }).setOrigin(0.5).setVisible(false); b.add(check);
        return { parts, check };
      });
      const barBg = this.add.rectangle(0, h / 2 - 9, w - 24, 8, 0x000000, 0.25).setOrigin(0.5);
      const bar = this.add.rectangle(-(w - 24) / 2, h / 2 - 9, w - 24, 8, 0x4ade80).setOrigin(0, 0.5);
      b.add([barBg, bar]);
      c.bub = b; c.bar = bar; c.barW = w - 24;
      b.setScale(0.2); this.tweens.add({ targets: b, scale: 1, duration: 260, ease: 'Back.out', delay: 120 });
    }
    refreshBubble(c) { c.icons.forEach((ic, k) => { ic.check.setVisible(c.got[k]); ic.parts.forEach((p) => p.setAlpha(c.got[k] ? 0.35 : 1)); }); }
    setFace(c, f) { if (c.face !== f) { c.face = f; c.spr.setTexture(`c_${c.char}_${f}`); } }
    custHappyLeave(c) {
      c.state = 'happy'; this.setFace(c, 'h');
      this.tweens.add({ targets: c.bub, scale: 0, duration: 200, onComplete: () => c.bub.destroy() });
      this.tweens.add({ targets: c.spr, y: c.spr.y - 10, duration: 160, yoyo: true, repeat: 3 });
      this.time.delayedCall(1300, () => this.removeCust(c));
    }
    custAngryLeave(c) {
      c.state = 'angry'; this.setFace(c, 'a'); this.st.lost++; this.st.combo = 0;
      Sfx.angry();
      this.floatTxt('氣死了！', c.x, this.L.seatY - 150, '#ff5a4f', 26);
      this.tweens.add({ targets: c.bub, scale: 0, duration: 200, onComplete: () => c.bub.destroy() });
      this.tweens.add({ targets: c.spr, x: c.x + 6, duration: 50, yoyo: true, repeat: 5 });
      if (this.cfg.day > 1) this.time.delayedCall(250, () => this.addMoney(-50, c.x, this.L.seatY - 110, '客人氣走 -$50'));
      this.time.delayedCall(800, () => this.removeCust(c, true));
    }
    removeCust(c, angry) {
      const t = this.tables[c.t]; t.seats[c.si].c = null;
      this.customers = this.customers.filter((x) => x !== c);
      this.tweens.add({ targets: c.spr, x: c.x + (angry ? (c.x > W / 2 ? 200 : -200) : 0), y: c.spr.y + 30, alpha: 0, duration: 380, onComplete: () => c.spr.destroy() });
    }

    // ---------- 雜項特效 ----------
    floatTxt(s, x, y, color, size) {
      const t = T(this, x, y, s, size || 26, color || '#fff').setOrigin(0.5).setDepth(220);
      this.tweens.add({ targets: t, y: y - 60, alpha: { from: 1, to: 0 }, duration: 1100, ease: 'Cubic.out', onComplete: () => t.destroy() });
    }
    say(s, x, y) { this.floatTxt(s, clamp(x, 120, W - 120), y, '#fff7e0', 22); Sfx.bad(); }
    banner(s, color) {
      const t = T(this, W / 2, this.L.kTop - 140, s, 46, color || '#fff').setOrigin(0.5).setDepth(230).setScale(0.3);
      this.tweens.add({ targets: t, scale: 1, duration: 300, ease: 'Back.out' });
      this.tweens.add({ targets: t, alpha: 0, delay: 1100, duration: 400, onComplete: () => t.destroy() });
    }
    spawnRoach() {
      const L = this.L, fromLeft = Math.random() < 0.5;
      const y = rnd(L.wokY + 70, L.boxY - 40);
      const r = this.add.image(fromLeft ? -40 : W + 40, y, 'roach').setDepth(95).setInteractive();
      r.setScale(70 / r.width); r.setAngle(fromLeft ? 90 : -90); r.role = { type: 'roach' };
      this.tweens.add({ targets: r, x: fromLeft ? W + 50 : -50, duration: rnd(2600, 3400), onComplete: () => r.destroy() });
      this.tweens.add({ targets: r, y: y + 14, duration: 140, yoyo: true, repeat: -1 });
      r.wiggle = this.tweens.add({ targets: r, angle: r.angle + 12, duration: 90, yoyo: true, repeat: -1 });
    }
    squash(r) {
      if (r.dead) return; r.dead = true; r.disableInteractive();
      this.tweens.killTweensOf(r);
      Sfx.splat(); this.cameras.main.shake(90, 0.004);
      r.setTint(0x553322); this.tweens.add({ targets: r, scaleY: r.scaleY * 0.3, scaleX: r.scaleX * 1.3, duration: 90 });
      this.tweens.add({ targets: r, alpha: 0, delay: 700, duration: 300, onComplete: () => r.destroy() });
      this.st.roach++;
      this.addMoney(50, r.x, r.y - 40, '打到小強 +$50');
    }

    // ---------- 主迴圈 ----------
    update(time, delta) {
      if (this.st.over && this.st.closed) return;
      const dt = Math.min(0.05, delta / 1000) * this.timeScale;
      this.step(dt);
    }
    step(dt) {
      const st = this.st, cfg = this.cfg;
      if (!st.over) {
        st.time += dt;
        // 生客人
        st.spawnT -= dt;
        if (st.spawnT <= 0 && st.time < st.len - 4) {
          const base = Math.max(1.6, (5 - 0.32 * (cfg.day - 1)) / cfg.loc.rate);
          const ramp = 1 - 0.35 * (st.time / st.len);
          const first = st.spawned < 2 ? (cfg.day === 1 ? 2.2 : 1.2) : 0;
          st.spawnT = this.spawnCustomer() ? (first || base * ramp * rnd(0.75, 1.25)) : 0.6;
        }
        // 小強
        st.roachT -= dt; if (st.roachT <= 0) { this.spawnRoach(); st.roachT = rnd(18, 34); }
        // 客人耐心
        this.customers.forEach((c) => {
          if (c.state !== 'wait') return;
          c.pat -= dt;
          const r = c.pat / c.patMax;
          c.bar.width = Math.max(0, c.barW * r);
          c.bar.fillColor = r > 0.5 ? 0x4ade80 : r > 0.25 ? 0xfacc15 : 0xef4444;
          this.setFace(c, r < 0.3 ? 'a' : 'w');
          if (r < 0.25) c.bub.x = c.x + Math.sin(st.time * 40) * 2;
          if (c.pat <= 0) this.custAngryLeave(c);
        });
        if (st.time >= st.len) this.closeDay();
      }
      // 炒鍋
      this.woks.forEach((w) => this.stepWok(w, dt));
      // 提示
      st.hintT -= dt; if (st.hintT <= 0 && !st.over) { st.hintT = 0.25; this.updateHints();
        const need = cfg.adPatienceLeft > 0 && this.customers.some((c) => c.state === 'wait' && c.pat / c.patMax < 0.45);
        if (need !== this.adBtn.visible) { this.adBtn.setVisible(need); if (need) this.tweens.add({ targets: this.adBtn, scale: { from: 0.6, to: 1 }, duration: 220, ease: 'Back.out' }); } }
      // HUD
      const left = Math.max(0, Math.ceil(st.len - st.time));
      if (left !== this._left) { this._left = left; this.hudTime.setText(left).setColor(left <= 10 ? '#ff5a4f' : '#ffffff'); if (left <= 5 && left > 0) Sfx.click(); }
      if (this.dirtyHud) { this.dirtyHud = false; this.hudMoney.setText('$' + fmt(st.earned)); this.drawGoal(); }
    }
    stepWok(w, dt) {
      const f = w.food;
      if (!f) { w.snd.set(0); return; }
      const fire = FIRE[w.fire].m;
      if (!w.burnt) {
        const scorch = f.stick >= 1;
        f.p += (dt / D.ING[f.ing].t) * fire * this.cfg.cookMul * (scorch ? 2 : 1) * (f.oilT > 0 ? 1.35 : 1);
        f.stick += dt * 0.42 * fire;
        if (f.oilT > 0) f.oilT -= dt;
        if (f.p >= f.pBurn) {
          w.burnt = true; this.st.burnt++; Sfx.burnt();
          this.floatTxt('燒焦了！', w.x, w.y - 100, '#ff5a4f'); this.sparks.explode(30, w.x, w.y);
          w.warn.setVisible(false);
        }
        // 外觀：生 → 熟 → 焦
        const p = f.p, im = w.imgs;
        const rawA = 1 - clamp((p - 0.25) / 0.75, 0, 1);
        const burnA = clamp((p - f.pOver) / (f.pBurn - f.pOver), 0, 1);
        im.raw.setAlpha(rawA); im.ok.setAlpha((1 - rawA) * (1 - burnA)); im.burnt.setAlpha(burnA);
        if (p >= 1 && p <= f.pOver && Math.random() < dt * 5) this.glitter.explode(2, w.x + rnd(-40, 40), w.y - 30 + rnd(-15, 15));
        // 蒸氣 / 油煙
        const stf = p < 0.5 ? 280 : p < 1 ? 140 : 70;
        if (!w.steam.emitting) w.steam.start(); w.steam.setFrequency(stf);
        const smoky = scorch || p > f.pOver * 0.95;
        if (smoky && !w.smoke.emitting) w.smoke.start(); if (!smoky && w.smoke.emitting) w.smoke.stop();
        if (smoky) w.smoke.setFrequency(scorch ? 120 : 90);
        // 黏鍋警告
        const warnOn = f.stick >= 0.7;
        w.warn.setVisible(warnOn); if (warnOn) w.warn.setAlpha(0.5 + 0.5 * Math.sin(this.st.time * 18));
        // 熟度條
        const g = w.bar, bw = 150 * w.sz, bx = w.x - bw / 2, by = w.y + 88 * w.sz, z1 = (0.75 / f.pBurn) * bw, z2 = (1 / f.pBurn) * bw, z3 = (f.pOver / f.pBurn) * bw;
        g.clear();
        g.fillStyle(0x000000, 0.55); g.fillRoundedRect(bx - 3, by - 3, bw + 6, 14, 6);
        g.fillStyle(0x9ca3af, 1); g.fillRect(bx, by, z1, 8);
        g.fillStyle(0xfacc15, 1); g.fillRect(bx + z1, by, z2 - z1, 8);
        g.fillStyle(0x22c55e, 1); g.fillRect(bx + z2, by, z3 - z2, 8);
        g.fillStyle(0xf97316, 1); g.fillRect(bx + z3, by, bw - z3, 8);
        g.fillStyle(0xffffff, 1); g.fillRect(bx + clamp(p / f.pBurn, 0, 1) * bw - 2, by - 5, 4, 18);
        w.snd.set(clamp(0.35 + 0.35 * fire + (scorch ? 0.3 : 0), 0, 1));
      } else {
        w.flashT += dt;
        const on = Math.floor(w.flashT * 6) % 2 === 0;
        w.wokImg.setTint(on ? 0xff4d4d : 0xffffff); if (w.imgs) w.imgs.burnt.setAlpha(1);
        if (!w.smoke.emitting) w.smoke.start(); w.smoke.setFrequency(45);
        if (Math.random() < dt * 1.5) { this.sparks.explode(12, w.x, w.y); }
        w.snd.set(0.25);
      }
    }
    closeDay() {
      const st = this.st; st.over = true; this.clearHint();
      Sfx.bell(); this.banner('打烊囉！', '#ffd166');
      this.customers.forEach((c) => { if (c.state === 'wait') { c.state = 'leave'; this.tweens.add({ targets: c.bub, alpha: 0, duration: 200 }); this.removeCust(c); } });
      this.time.delayedCall(1500, () => {
        st.closed = true;
        this.woks.forEach((w) => w.snd.set(0));
        Sfx.ambience(false);
        this.cb.onEnd && this.cb.onEnd({ earned: st.earned, served: st.served, perfect: st.perfect, burnt: st.burnt, lost: st.lost, xp: st.xp, maxCombo: st.maxCombo, beer: st.beer, season: st.season, tosses: st.tosses, wokhei: st.wokhei, roach: st.roach });
      });
    }
    refillPatience() { this.customers.forEach((c) => { if (c.state === 'wait') c.pat = c.patMax; }); this.floatTxt('客人耐心回滿！', W / 2, this.L.kTop - 200, '#4ade80', 32); Sfx.cheers(); }
  }

  // ===================== 對外介面 =====================
  const NMPlay = (window.NMPlay = {
    ready: false, game: null,
    boot(parent) {
      const r = window.innerHeight / Math.max(1, window.innerWidth);
      H = Math.round(clamp(W * r, 1180, 1560));
      NMPlay.H = H;
      NMPlay.game = new Phaser.Game({
        type: Phaser.AUTO, parent, width: W, height: H, backgroundColor: '#1a0d08',
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        render: { antialias: true, powerPreference: 'high-performance' },
        input: { activePointers: 2 }, banner: false, scene: [Boot, Play],
      });
    },
    scene() { return NMPlay.game && NMPlay.game.scene.getScene('Play'); },
    start(cfg, cb) {
      const g = NMPlay.game;
      if (g.scene.isActive('Play') || g.scene.isPaused('Play')) g.scene.stop('Play');
      g.scene.start('Play', { cfg, cb });
    },
    pause() { const s = NMPlay.scene(); if (s && s.sys.isActive()) { s.paused = true; NMPlay.game.scene.pause('Play'); s.woks && s.woks.forEach((w) => w.snd.set(0)); } },
    resume() { const s = NMPlay.scene(); if (s) { s.paused = false; NMPlay.game.scene.resume('Play'); } },
    stop() { const g = NMPlay.game; if (g && (g.scene.isActive('Play') || g.scene.isPaused('Play'))) g.scene.stop('Play'); },
    // 自動測試用
    setSpeed(x) { const s = NMPlay.scene(); if (s) { s.timeScale = x; s.time.timeScale = x; s.tweens.timeScale = x; } },
  });
})();
