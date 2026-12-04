/* 夜市熱炒王 v3 — Phaser 3 遊戲核心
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
  const ASSETS = ['bg_street', 'bg_kitchen', 'wok', 'stove', 'plate', 'bin', 'crate', 'beer', 'beer_open', 'opener', 'oil', 'coin', 'tank', 'basket',
    'table1', 'table2', 'table4', 'table6', 'mess', 'spill', 'rag', 'fan', 'tea', 'tv', 'fryer', 'fbasket', 'helper', 'chef', 'cat_sit', 'cat_purr'];
  Object.keys(D.SEASON).forEach((s) => ASSETS.push(s));
  Object.keys(D.ING).forEach((k) => { ['raw', 'ok', 'burnt'].forEach((s) => ASSETS.push(`${k}_${s}`)); if (D.ING[k].fry) ASSETS.push(`${k}_fried`); });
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
  const TB = (sc, x, y, s, size, color, extra) => T(sc, x, y, s, size, color, Object.assign({ fontFamily: BRUSH, fontStyle: 'normal' }, extra || {}));
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const fitTo = (img, w, h) => { img.setScale(Math.min(w / img.width, (h || 1e9) / img.height)); return img; };

  // ===================== Boot =====================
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
      const done = () => { NMPlay.ready = true; NMPlay.onReady && NMPlay.onReady(); };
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
      this.spills = []; this.cat = null; this.helper = null; this.helperBusy = false; this.fryer = null; this._left = -1; this.drag = null;
      this.st = {
        time: 0, len: this.mode === 'day' ? cfg.dayLen : 1e9, earned: 0, served: 0, perfect: 0, burnt: 0, lost: 0, xp: 0,
        combo: 0, lastServe: -99, maxCombo: 0, beer: 0, season: 0, tosses: 0, wokhei: 0, clean: 0, fried: 0, group6: 0, parties: 0,
        lastOrderT: -99, catT: rnd(35, 70), catDone: false, pets: 0, ticketNo: 0, ordered: 0, food: 0, inOrder: 0, waitSum: 0, waitN: 0, messes: 0, dirtySec: 0, spillT: rnd(35, 55), over: false, hintT: 0, closed: false, slotT: 0, queueT: 0,
      };
      this.sounds = [];
      this.parties = [];
      this.queue = [];
      this.buildLayout();
      this.buildDining();
      this.buildKitchen();
      this.buildHud();
      this.buildFx();
      this.buildHints();
      this.setupInput();
      this.setupSchedule();
      Sfx.ambience(this.mode === 'day');
      this.events.once('shutdown', () => this.cleanup());
      if (this.mode === 'day') this.banner(`第 ${cfg.day} 天　開店囉！`, '#ffd166');
      if (this.mode !== 'day') this.startPracticeOrder();
      this.dirtyHud = true;
    }
    cleanup() { this.sounds.forEach((s) => s.stop()); this.sounds = []; Sfx.ambience(false); }

    // ---------- 版面 ----------
    buildLayout() {
      const L = (this.L = {});
      L.hud = 76;
      L.K = clamp(Math.round(H * 0.62), 740, 920);
      L.kTop = H - L.K;
      L.tableY = L.kTop - 64;                 // 桌子中心
      L.counterY = L.kTop + 74;               // 出菜口
      L.boxY = H - 212;                       // 備料區（水族箱/竹籃）
      L.toolY = H - 72;                       // 工具列
      L.stTop = L.kTop + 150; L.stBot = L.boxY - 82; // 設備區
      L.tableXs = [112, 328, 544];
      L.seatY = L.tableY - 40;
      L.queueX = 672;
    }

    buildDining() {
      const L = this.L, cfg = this.cfg;
      const sc = Math.max(W / 1024, (L.kTop + 30) / 1024);
      const tint = cfg.decorTint || cfg.loc.tint;
      this.add.image(W / 2, L.kTop + 30, 'bg_street').setOrigin(0.5, 1).setScale(sc).setTint(tint).setDepth(0);
      const bx = (x) => W / 2 + (x - 512) * sc, by = (y) => L.kTop + 30 - (1024 - y) * sc;
      const glow = this.add.image(bx(530), by(320), 'soft').setScale(4.2 * sc, 2.6 * sc).setTint(cfg.decor === 'neon' ? 0x7c3aed : 0xff3fa4).setBlendMode('ADD').setAlpha(0.35).setDepth(1);
      this.tweens.add({ targets: glow, alpha: { from: 0.2, to: 0.45 }, duration: 160, yoyo: true, repeat: -1, repeatDelay: 2400, hold: 60 });
      const boards = [[410, 475, '一盤一百'], [596, 475, '海鮮現炒'], [410, 570, '現撈'], [596, 570, '冰啤酒']];
      boards.forEach(([x, y, s], i) => TB(this, bx(x), by(y), s, Math.round(34 * sc / 0.7), '#c1121f', { stroke: '#fff3d6', strokeThickness: 3 }).setOrigin(0.5).setAngle(i % 2 ? 2 : -2).setDepth(1));
      // 地面陰影帶
      const g = this.add.graphics().setDepth(2); g.fillStyle(0x000000, 0.18); g.fillRect(0, L.tableY - 10, W, L.kTop - L.tableY + 10);
      // 設備：電風扇 / 電視 / 奉茶桶
      if (cfg.fan) { const fan = fitTo(this.add.image(30, L.tableY - 120, 'fan'), 70, 110).setDepth(3); this.tweens.add({ targets: fan, angle: { from: -6, to: 6 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
      if (cfg.tv) fitTo(this.add.image(W / 2 - 40, L.hud + 70, 'tv'), 96, 80).setDepth(3);
      if (cfg.tea) fitTo(this.add.image(L.queueX + 20, L.tableY + 6, 'tea'), 54, 76).setDepth(4);
      // 排隊區
      const qg = this.add.graphics().setDepth(3); qg.lineStyle(4, 0xffd166, 0.5);
      for (let y = L.tableY - 210; y < L.tableY + 30; y += 18) qg.lineBetween(L.queueX - 52, y, L.queueX - 52, y + 9);
      T(this, L.queueX + 6, L.tableY + 46, '候位區', 15, '#ffd166').setOrigin(0.5).setDepth(4);
      // 桌子
      const tl = D.TABLES[cfg.tableLv || 0];
      this.tables = L.tableXs.map((x, i) => {
        const img = fitTo(this.add.image(x, L.tableY, tl.tex), tl.w, 150).setDepth(20);
        const zone = this.add.zone(x, L.tableY - 120, 212, 340).setInteractive().setDepth(25);
        zone.role = { type: 'table', i };
        return { i, x, img, zone, party: null, reserved: false, dirty: 0, mess: null, spill: null, food: [] };
      });
      if (this.mode !== 'day') {
        this.tables.forEach((t, i) => { if (i !== 1) { t.img.setAlpha(0.25); t.disabled = true; } });
        TB(this, W / 2, L.hud + 60, this.mode === 'lesson' ? '新菜教學' : '練習廚房', 44, '#ffd166').setOrigin(0.5).setDepth(5);
      }
      if (cfg.helper) {
        this.helper = fitTo(this.add.image(-60, L.tableY + 10, 'helper'), 70, 120).setOrigin(0.5, 0.9).setDepth(31);
        this.helperBusy = false;
      }
    }
