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

    buildKitchen() {
      const L = this.L, cfg = this.cfg;
      const ks = Math.max(W / 1024, (L.K + 10) / 768);
      this.add.image(W / 2, L.kTop - 4, 'bg_kitchen').setOrigin(0.5, 0).setScale(ks).setDepth(5);
      const g = this.add.graphics().setDepth(6);
      g.fillStyle(0x000000, 0.25); g.fillRect(0, L.kTop - 4, W, L.K + 4);
      g.fillStyle(0x6b3a1f, 1); g.fillRect(0, L.kTop - 14, W, 16);
      g.fillStyle(0x8f5530, 1); g.fillRect(0, L.kTop - 14, W, 5);
      g.fillStyle(0x000000, 0.3); g.fillRect(0, L.kTop + 2, W, 6);
      // 廚台：出菜盤、啤酒、開瓶器、爐具、調味料、蔬菜備料 → 同一個大檯面
      const cTop = L.kTop + 14, cBot = L.boxY + 74;
      g.fillStyle(0x24160e, 0.62); g.fillRoundedRect(6, cTop, W - 12, cBot - cTop, 20);
      g.lineStyle(6, 0x8f5530, 1); g.strokeRoundedRect(6, cTop, W - 12, cBot - cTop, 20);
      g.fillStyle(0xd7dde2, 0.22); g.fillRoundedRect(16, L.counterY - 62, W - 32, 128, 14);   // 不鏽鋼出菜檯
      g.fillStyle(0xd7dde2, 0.16); g.fillRoundedRect(16, L.boxY - 74, W - 32, 142, 14);       // 備料檯
      g.lineStyle(2, 0xffffff, 0.18); g.lineBetween(20, L.counterY + 66, W - 20, L.counterY + 66); g.lineBetween(20, L.boxY - 74, W - 20, L.boxY - 74);
      T(this, 20, cTop + 2, '廚台', 15, '#ffd166').setDepth(7);
      // 水族箱區（活海鮮）
      g.fillStyle(0x0b3d5c, 0.55); g.fillRoundedRect(6, L.toolY - 70, W - 12, 136, 18);
      g.lineStyle(4, 0x5fb4e0, 0.8); g.strokeRoundedRect(6, L.toolY - 70, W - 12, 136, 18);

      // 出菜盤
      const np = cfg.plates || 2;
      this.plates = Array.from({ length: np }, (_, i) => {
        const x = 72 + i * 118, y = L.counterY;
        const img = this.add.image(x, y, 'plate').setDisplaySize(118, 74).setDepth(40);
        const zone = this.add.zone(x, y - 8, 116, 136).setInteractive().setDepth(60);
        zone.role = { type: 'plate', i };
        return { i, x, y, img, zone, dish: null, food: null, lbl: null };
      });
      // 啤酒出餐位 + 開瓶器
      const nb = cfg.beerSlots || 1;
      this.beerSlots = Array.from({ length: nb }, (_, i) => {
        const x = 524 + i * 76, y = L.counterY;
        const ring = this.add.ellipse(x, y + 30, 70, 20, 0x000000, 0.25).setDepth(40);
        const zone = this.add.zone(x, y - 4, 76, 140).setInteractive().setDepth(60);
        zone.role = { type: 'beerslot', i };
        return { i, x, y, ring, zone, state: null, img: null };
      });
      this.openerHome = { x: W - 40, y: L.counterY - 4 };
      this.opener = this.add.image(this.openerHome.x, this.openerHome.y, 'opener').setDisplaySize(52, 92).setAngle(-15).setDepth(45);
      const oz = this.add.zone(this.openerHome.x, this.openerHome.y, 76, 130).setInteractive().setDepth(61);
      oz.role = { type: 'src', item: 'opener' };
      T(this, W - 40, L.counterY + 56, '開瓶器', 15, '#fff').setOrigin(0.5).setDepth(45);

      // 設備：炒鍋 ×n ＋ 炸鍋
      const kinds = [];
      for (let i = 0; i < (cfg.nWoks === undefined ? 1 : cfg.nWoks); i++) kinds.push('wok');
      if (cfg.fryer) kinds.push('fryer');
      const n = kinds.length;
      const rows = n <= 2 ? [n] : n === 3 ? [2, 1] : n === 4 ? [2, 2] : [3, 2];
      const areaH = L.stBot - L.stTop;
      const rowH = areaH / rows.length;
      const pos = [];
      let sz;
      if (rows.length === 1) sz = Math.min(n === 1 ? 1.3 : 1.12, rowH / 200);
      else sz = Math.min(rows[0] === 3 ? 0.8 : 0.9, rowH / 230);
      rows.forEach((cnt, r) => {
        const y = L.stTop + rowH * (r + 0.5) + 10;
        const sp = cnt === 1 ? 0 : cnt === 2 ? 340 : 236;
        for (let k = 0; k < cnt; k++) pos.push({ x: W / 2 + (k - (cnt - 1) / 2) * sp, y });
      });
      this.woks = []; this.fryer = null;
      kinds.forEach((kd, i) => {
        if (kd === 'wok') this.woks.push(this.makeWok(this.woks.length, pos[i].x, pos[i].y, sz));
        else this.fryer = this.makeFryer(pos[i].x, pos[i].y, sz);
      });

      // 備料：蔬菜/肉類竹籃 + 調味料 + 油 放在廚台；海鮮留在下方水族箱（保持新鮮感）
      this.menuIngs = [...new Set(cfg.menu.map((k) => D.DISH[k].ing).filter(Boolean))];
      this.menuBaskets = this.menuIngs.filter((k) => D.ING[k].box !== 'tank');
      this.menuTanks = this.menuIngs.filter((k) => D.ING[k].box === 'tank');
      this.menuSeasons = [...new Set(cfg.menu.map((k) => D.DISH[k].season).filter(Boolean))];
      const nBasket = Math.min(3, this.menuBaskets.length);
      const nSeason = Math.min(3, this.menuSeasons.length, 5 - nBasket);
      const nTank = Math.min(3, this.menuTanks.length);
      this.tools = {}; this.seasonSlots = []; this.boxSlots = []; this.basketSlots = []; this.tankSlots = [];
      const mkRow = (keys, y, tall) => {
        const sw = W / keys.length;
        keys.forEach((k, i) => {
          const x = sw * (i + 0.5), w = Math.min(132, sw - 4);
          const zone = this.add.zone(x, y - 4, w, tall).setInteractive().setDepth(62);
          if (k === 'basket' || k === 'tank') {
            const slot = { i: this.boxSlots.length, x, y, w, zone, k: null, parts: [], kind: k };
            zone.role = { type: 'src', item: null, slot };
            this.boxSlots.push(slot); (k === 'tank' ? this.tankSlots : this.basketSlots).push(slot);
            const list = k === 'tank' ? this.menuTanks : this.menuBaskets, arr = k === 'tank' ? this.tankSlots : this.basketSlots;
            this.setBox(slot, list[arr.length - 1]);
            return;
          }
          const t = { k, x, y, zone, img: null, lbl: null };
          if (k.startsWith('season')) { t.item = null; zone.role = { type: 'src', item: null, slot: t }; this.seasonSlots.push(t); this.setSeasonSlot(t, this.menuSeasons[this.seasonSlots.length - 1]); }
          else {
            const tex = { beer: 'crate', oil: 'oil', bin: 'bin' }[k];
            t.img = this.add.image(x, y - 8, tex).setDepth(40);
            fitTo(t.img, k === 'beer' ? 112 : 92, k === 'oil' ? 92 : 100);
            t.lbl = T(this, x, y + 44, { beer: '啤酒箱', oil: '沙拉油', bin: '垃圾桶' }[k], 16, '#fff3d6').setOrigin(0.5, 0).setDepth(43);
            if (k !== 'bin') zone.role = { type: 'src', item: k };
            else zone.disableInteractive();
          }
          this.tools[k] = t;
        });
      };
      const rowB = ['oil'];
      for (let i = 0; i < nSeason; i++) rowB.push('season' + i);
      for (let i = 0; i < nBasket; i++) rowB.push('basket');
      mkRow(rowB, L.boxY, 136);
      const rowC = ['beer'];
      for (let i = 0; i < nTank; i++) rowC.push('tank');
      rowC.push('bin');
      mkRow(rowC, L.toolY, 128);
      const b = this.tools.bin;
      this.binRect = new Phaser.Geom.Rectangle(b.x - 66, b.y - 76, 132, 150);
    }
    setBox(slot, k) {
      if (slot.k === k) return;
      slot.parts.forEach((p) => p.destroy()); slot.parts = [];
      slot.k = k || null; slot.zone.role.item = slot.k;
      if (!k) return;
      const ing = D.ING[k], x = slot.x, y = slot.y, bw = Math.min(128, slot.w - 6);
      if (ing.box === 'tank') {
        const box = this.add.image(x, y, 'tank').setDisplaySize(bw, bw * 267 / 388).setDepth(40);
        const raw = this.add.image(x, y + bw * 0.06, `${k}_raw`).setDepth(41); raw.setScale((bw * 0.6) / raw.width);
        this.tweens.add({ targets: raw, y: raw.y - 3, duration: rnd(700, 1100), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        const front = this.add.image(x, y, 'tank').setDisplaySize(bw, bw * 267 / 388).setDepth(42).setAlpha(0.26);
        slot.parts.push(box, raw, front);
      } else {
        const box = this.add.image(x, y + 10, 'basket').setDisplaySize(bw, bw * 236 / 348).setDepth(40);
        const raw = this.add.image(x, y - 4, `${k}_raw`).setDepth(41); raw.setScale((bw * 0.66) / raw.width);
        slot.parts.push(box, raw);
      }
      const lbl = T(this, x, y + bw * 0.34 + 6, ing.name, 17, '#fff3d6').setOrigin(0.5, 0).setDepth(43);
      slot.parts.push(lbl);
      if (this.st && this.st.time > 0.5) slot.parts.forEach((p) => { const a = p.alpha; p.setAlpha(0); this.tweens.add({ targets: p, alpha: a, duration: 250 }); });
    }
    setSeasonSlot(t, s) {
      if (t.item === s) return;
      if (t.img) t.img.destroy(); if (t.lbl) t.lbl.destroy(); t.img = t.lbl = null;
      t.item = s || null; t.zone.role.item = t.item;
      if (!s) return;
      t.img = fitTo(this.add.image(t.x, t.y - 8, s), 80, 92).setDepth(40);
      t.lbl = T(this, t.x, t.y + 44, D.SEASON[s].name, 16, '#fff3d6').setOrigin(0.5, 0).setDepth(43);
      this.tools[s] = t;
    }
    // 依照目前訂單更新備料區（不動正在用的格子）
    refreshSlots() {
      const need = [], needS = [];
      const addNeed = (key) => { const d = D.DISH[key]; if (!d || d.beer) return; if (!need.includes(d.ing)) need.push(d.ing); if (d.season && !needS.includes(d.season)) needS.push(d.season); };
      this.parties.forEach((p) => p.state === 'wait' && p.order.forEach((o, k) => !p.got[k] && addNeed(o)));
      this.queue.forEach((p) => p.order.forEach(addNeed));
      if (this.practiceKey) addNeed(this.practiceKey);
      const dragItem = this.drag && this.drag.r && this.drag.r.item;
      const fix = (slots, wanted, all, setter) => {
        if (all.length <= slots.length) { slots.forEach((s, i) => setter(s, all[i])); return; }
        const shown = slots.map((s) => s.k || s.item);
        wanted.forEach((k) => {
          if (shown.includes(k)) return;
          const free = slots.find((s) => { const c = s.k || s.item; return !wanted.includes(c) && c !== dragItem; });
          if (free) { setter(free, k); shown[slots.indexOf(free)] = k; }
        });
      };
      fix(this.basketSlots, need.filter((k) => D.ING[k].box !== 'tank'), this.menuBaskets, (s, k) => this.setBox(s, k));
      fix(this.tankSlots, need.filter((k) => D.ING[k].box === 'tank'), this.menuTanks, (s, k) => this.setBox(s, k));
      fix(this.seasonSlots, needS, this.menuSeasons, (s, k) => this.setSeasonSlot(s, k));
    }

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
      const wokImg = this.add.image(0, 0, 'wok'); wokImg.setScale((236 * sz) / wokImg.width);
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
      const kx = x + 112 * sz, ky = y + 52 * sz;
      const knob = this.add.container(kx, ky).setDepth(47);
      const kg = this.add.graphics();
      const kt = T(this, 0, 0, '中', 20, '#fff').setOrigin(0.5);
      knob.add([kg, kt]);
      const kz = this.add.zone(kx, ky, 70, 70).setInteractive().setDepth(63);
      kz.role = { type: 'knob', i };
      const zone = this.add.zone(x, y - 8 * sz, 250 * sz, 200 * sz).setInteractive().setDepth(61);
      zone.role = { type: 'wok', i };
      const w = { kind: 'wok', i, x, y, sz, fire: 1, food: null, burnt: false, stove, flame, glow, cont, wokImg, foodLayer, steam, smoke, bar, warn, pips, knob, kg, kt, zone, snd: Sfx.sizzle(), flashT: 0 };
      this.sounds.push(w.snd);
      this.drawKnob(w);
      return w;
    }
    drawKnob(w) {
      const f = FIRE[w.fire];
      w.kg.clear(); w.kg.fillStyle(0x222222, 1); w.kg.fillCircle(0, 0, 28); w.kg.fillStyle(f.c, 1); w.kg.fillCircle(0, 0, 22);
      w.kg.lineStyle(3, 0xffffff, 0.9); w.kg.strokeCircle(0, 0, 22);
      w.kt.setText(f.n[0]);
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

    makeFryer(x, y, sz) {
      const potX = x - 34 * sz, potY = y + 6 * sz;
      const basket = this.add.container(x + 70 * sz, y - 64 * sz).setDepth(43);
      const bImg = this.add.image(0, 0, 'fbasket'); bImg.setScale((130 * sz) / bImg.width).setAngle(-8);
      const foodL = this.add.container(-12 * sz, 6 * sz);
      basket.add([foodL, bImg]);
      const pot = this.add.image(potX, potY, 'fryer').setDepth(44); pot.setScale((190 * sz) / pot.width);
      const bubbles = this.add.particles(potX, potY - 50 * sz, 'soft', {
        speedY: { min: -60, max: -20 }, speedX: { min: -20, max: 20 }, scale: { start: 0.12, end: 0.32 }, alpha: { start: 0.9, end: 0 },
        lifespan: 500, tint: [0xfff7c2, 0xffe08a], frequency: -1, blendMode: 'ADD',
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 120 * sz, 22 * sz) },
      }).setDepth(45);
      const drips = this.add.particles(0, 0, 'dot', { speedY: { min: 40, max: 120 }, speedX: { min: -20, max: 20 }, gravityY: 600, scale: { start: 0.35, end: 0.15 }, lifespan: 500, tint: 0xffd166, emitting: false }).setDepth(46);
      const gauge = this.add.graphics().setDepth(46);
      const bar = this.add.graphics().setDepth(46);
      const label = T(this, potX, potY + 74 * sz, '炸鍋', 16, '#fff3d6').setOrigin(0.5).setDepth(46);
      const tip = T(this, x, y - 128 * sz, '', 22, '#ffd166').setOrigin(0.5).setDepth(72);
      const zone = this.add.zone(x + 10 * sz, y - 20 * sz, 300 * sz, 230 * sz).setInteractive().setDepth(61);
      zone.role = { type: 'fry' };
      const fr = { kind: 'fryer', x, y, sz, potX, potY, basket, bImg, foodL, pot, bubbles, drips, gauge, bar, label, tip, zone, state: 'empty', food: null, temp: 0.62, burnt: false, snd: Sfx.fryLoop(), upPos: { x: x + 70 * sz, y: y - 64 * sz }, downPos: { x: potX + 4 * sz, y: potY - 18 * sz } };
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
        w = w || 56;
        const c = this.add.container(x, 38).setDepth(203);
        const bg = this.add.graphics(); bg.fillStyle(0x000000, 0.35); bg.fillRoundedRect(-w / 2, -28, w, 56, 28); bg.lineStyle(3, 0xffd166, 1); bg.strokeRoundedRect(-w / 2, -28, w, 56, 28);
        const t = T(this, 0, 0, label, 20, '#ffd166').setOrigin(0.5);
        c.add([bg, t]); c.setSize(w + 8, 64).setInteractive(); c.role = { type: 'btn', fn }; c.label = t;
        return c;
      };
      this.btnMute = mk(W - 100, '音', () => { Sfx.setOn(!Sfx.on); this.btnMute.label.setColor(Sfx.on ? '#ffd166' : '#777'); this.cb.onMute && this.cb.onMute(Sfx.on); });
      this.btnMute.label.setColor(Sfx.on ? '#ffd166' : '#777');
      if (this.mode !== 'day') {
        TB(this, 18, L.hud / 2 - 2, this.mode === 'lesson' ? '教學' : '練習', 34, '#ffd166').setOrigin(0, 0.5).setDepth(201);
        this.hudDish = T(this, 110, L.hud / 2 - 2, '', 22, '#fff3d6').setOrigin(0, 0.5).setDepth(201);
        this.btnExit = mk(W - 40, '離開', () => this.cb.onExit && this.cb.onExit(), 72);
        if (this.mode === 'practice') this.btnMenu = mk(W - 180, '換菜', () => this.cb.onPracticeMenu && this.cb.onPracticeMenu(), 72);
        this.lessonCard = this.add.container(W / 2, L.hud + 120).setDepth(204).setVisible(false);
        this.lessonBg = this.add.graphics(); this.lessonTxt = T(this, 0, 0, '', 24, '#3a1606', { stroke: '#fff7e0', strokeThickness: 2, align: 'center', wordWrap: { width: W - 120 } }).setOrigin(0.5);
        this.lessonCard.add([this.lessonBg, this.lessonTxt]);
        this.comboTxt = T(this, W / 2, L.hud + 74, '', 34, '#ffd166').setOrigin(0.5).setDepth(205).setAlpha(0);
        this.coinTarget = { x: 200, y: 30 };
        return;
      }
      this.hudDay = T(this, 14, 20, `第${this.cfg.day}天`, 24, '#ffd166').setDepth(201);
      this.hudLoc = T(this, 14, 48, this.cfg.loc.name, 16, '#fff3d6').setDepth(201);
      this.hudTime = T(this, 238, L.hud / 2 - 3, '3:00', 40, '#ffffff').setOrigin(0.5).setDepth(201);
      this.add.image(352, 30, 'coin').setDisplaySize(34, 34).setDepth(201);
      this.coinTarget = { x: 352, y: 30 };
      this.hudMoney = T(this, 374, 30, '$0', 30, '#ffd166').setOrigin(0, 0.5).setDepth(201);
      this.goal = this.add.graphics().setDepth(201);
      this.hudGoal = T(this, 470, 61, '', 14, '#fff3d6').setOrigin(0.5).setDepth(202);
      this.btnPause = mk(W - 36, 'II', () => this.cb.onPause && this.cb.onPause());
      this.adBtn = this.add.container(W / 2 + 30, L.hud + 34).setDepth(203);
      const ab = this.add.graphics(); ab.fillStyle(0xffd166, 1); ab.fillRoundedRect(-100, -24, 200, 48, 24); ab.lineStyle(3, 0x3a1606, 1); ab.strokeRoundedRect(-100, -24, 200, 48, 24);
      this.adBtn.add([ab, T(this, 0, 0, '看廣告 耐心回滿', 18, '#3a1606', { stroke: '#ffd166', strokeThickness: 1 }).setOrigin(0.5)]);
      this.adBtn.setSize(200, 56).setInteractive(); this.adBtn.role = { type: 'btn', fn: () => this.cb.onAdPatience && this.cb.onAdPatience() };
      this.adBtn.setVisible(false);
      this.comboTxt = T(this, W / 2, L.hud + 90, '', 34, '#ffd166').setOrigin(0.5).setDepth(205).setAlpha(0);
    }
    // 即時服務評價（沒有過關門檻）
    drawGoal() {
      if (this.mode !== 'day') return;
      const st = this.st, g = this.goal;
      const r = st.ordered ? D.rate(st) : null;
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
      this.hearts = P('soft', { speed: { min: 60, max: 200 }, angle: { min: 220, max: 320 }, scale: { start: 0.45, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 700, tint: [0xff6b9a, 0xffd166, 0xffffff], blendMode: 'ADD', gravityY: 200 });
      this.crumbs = P('dot', { speed: { min: 30, max: 90 }, angle: { min: 200, max: 340 }, scale: { start: 0.3, end: 0.1 }, lifespan: 450, tint: [0xffe0a0, 0xffffff, 0xd08040], gravityY: 300 }, 32);
      // 鑊氣：整團火焰吞沒炒鍋
      this.bigFlame = P('flame', { speed: { min: 160, max: 520 }, angle: { min: 205, max: 335 }, scale: { start: 1.6, end: 0.1 }, alpha: { start: 1, end: 0 }, rotate: { min: -30, max: 30 }, lifespan: { min: 380, max: 820 }, tint: [0xffffff, 0xfff1a8, 0xffb02e, 0xff6a00, 0xff3d00], blendMode: 'ADD', gravityY: -260 }, 75);
      this.goldDust = P('soft', { speed: { min: 80, max: 260 }, scale: { start: 0.45, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 900, tint: [0xffd166, 0xfff3b0, 0xffb52e], blendMode: 'ADD', gravityY: 120 }, 76);
    }

    // ---------- 情境提示（第一天、教學） ----------
    buildHints() {
      const L = this.L;
      this.hint = { cur: null, tween: null };
      this.hintBox = this.add.container(W / 2, L.kTop - 34).setDepth(150).setVisible(false);
      this.hintBg = this.add.graphics();
      this.hintTxt = T(this, 0, 0, '', 22, '#3a1606', { stroke: '#fff7e0', strokeThickness: 2 }).setOrigin(0.5);
      this.hintBox.add([this.hintBg, this.hintTxt]);
      this.hand = this.add.image(0, 0, 'hand').setOrigin(0.35, 0.05).setDepth(151).setVisible(false).setScale(0.95);
    }
    showHint(id, text, from, to) {
      if (this.hint.cur === id) return;
      this.clearHint();
      this.hint.cur = id;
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
      const L = this.L;
      const burntW = this.woks.find((w) => w.burnt);
      const emptyWok = this.woks.find((w) => !w.food && !w.burnt);
      const fr = this.fryer;
      const filledPlate = this.plates.find((p) => p.dish);
      const emptyPlate = this.plates.find((p) => !p.dish);
      const wanted = (key) => this.parties.find((p) => p.state === 'wait' && p.order.some((o, k) => o === key && !p.got[k]));
      const tableFor = (key) => { const p = wanted(key); return p ? this.tables[p.t] : null; };
      const beerP = wanted('beer');
      const closedB = this.beerSlots.find((b) => b.state === 'closed'), openB = this.beerSlots.find((b) => b.state === 'open');
      const dirty = this.tables.find((t) => t.dirty > 0);
      const nextFood = (() => { for (const p of this.parties) if (p.state === 'wait') for (let k = 0; k < p.order.length; k++) if (!p.got[k] && p.order[k] !== 'beer') return D.DISH[p.order[k]]; return null; })();
      const boxOf = (ing) => this.boxSlots.find((s) => s.k === ing);
      let h = null;
      const wok = this.woks.find((w) => w.food && !w.burnt);
      if (burntW && !done('burn')) h = ['burn', '燒焦了！拖去垃圾桶倒掉', this.P(burntW), { x: this.tools.bin.x, y: this.tools.bin.y - 20 }];
      else if (fr && fr.burnt) h = ['fburn', '炸焦了！把炸籃拖去垃圾桶', this.P(fr.basket), { x: this.tools.bin.x, y: this.tools.bin.y - 20 }];
      else if (filledPlate && !done('serve')) { const tb = tableFor(filledPlate.dish.key); if (tb) h = ['serve', '端到點這道菜的那一桌！', { x: filledPlate.x, y: filledPlate.y - 20 }, { x: tb.x, y: L.tableY - 40 }]; }
      if (!h && fr && fr.food && !fr.burnt) {
        const f = fr.food, d = nextFood && nextFood.station === 'fryer' ? nextFood : null;
        if (fr.state === 'loaded') h = ['f_drop', '點一下炸籃：放進油鍋！', this.P(fr.basket), null];
        else if (fr.state === 'frying' && f.p >= 1) h = ['f_lift', '金黃了！點一下炸籃起鍋', this.P(fr.basket), null];
        else if (fr.state === 'frying') h = ['f_wait', '看油溫和顏色…等它變金黃', { x: fr.potX, y: fr.potY - 40 }, null];
        else if (fr.state === 'up' && f.p < 0.8) h = ['f_drop2', '還沒熟，再點一下放回油鍋', this.P(fr.basket), null];
        else if (fr.state === 'up' && f.shakes < 3) h = ['f_shake', `連點炸籃甩油！(${f.shakes}/3)`, this.P(fr.basket), null];
        else if (fr.state === 'up' && !f.season && d && this.tools.pepsalt) h = ['f_season', '撒上胡椒鹽！', this.P(this.tools.pepsalt), this.P(fr.basket)];
        else if (fr.state === 'up' && emptyPlate) h = ['f_plate', '把炸籃拖到盤子上', this.P(fr.basket), { x: emptyPlate.x, y: emptyPlate.y - 10 }];
        if (h && !lesson && done('fry_' + h[0])) h = null;
      }
      if (!h && wok) {
        const f = wok.food, d = nextFood && nextFood.station === 'wok' && nextFood.ing === f.ing ? nextFood : null;
        if (d && d.season && !f.season && this.tools[d.season] && (!done('season') || lesson)) h = ['season', `「${d.name}」要加${D.SEASON[d.season].name}，拖進鍋裡！`, this.P(this.tools[d.season]), this.P(wok)];
        else if (f.p >= 1 && emptyPlate && (!done('plate') || lesson)) h = ['plate', '變色就熟了！拖到盤子上', this.P(wok), { x: emptyPlate.x, y: emptyPlate.y - 10 }];
        else if (lesson && wok.fire !== 2 && !f.wokhei && f.p < 0.9) h = ['l_fire', '點右邊旋鈕轉成「大火」', { x: wok.x + 112 * wok.sz, y: wok.y + 52 * wok.sz }, null];
        else if (lesson && !f.wokhei && f.p < 1.2) h = ['l_toss', '大火連翻 3 下 → 鑊氣！（點鍋子）', this.P(wok), null];
        else if (!done('toss') && f.p < 1) h = ['toss', '一直點鍋子翻炒！不翻會黏鍋', { x: wok.x + 10, y: wok.y - 20 }, null];
        else if (!done('wokhei') && wok.fire === 2 && !f.wokhei && this.cfg.day >= 2) h = ['wokhei', '大火連翻 3 下有「鑊氣」加價！', this.P(wok), null];
        else if (lesson && f.p < 1) h = ['l_wait', '繼續翻炒，等顏色變熟', this.P(wok), null];
      }
      if (!h && nextFood && (!done('drag') || lesson)) {
        const target = nextFood.station === 'fryer' ? (fr && !fr.food ? fr.basket : null) : (emptyWok && !wok ? emptyWok : null);
        const b = boxOf(nextFood.ing);
        if (target && b) h = ['drag', `把${D.ING[nextFood.ing].name}拖進${nextFood.station === 'fryer' ? '炸籃' : '炒鍋'}`, { x: b.x, y: b.y - 10 }, this.P(target)];
      }
      if (!h && openB && !done('beerserve')) { const tb = tableFor('beer'); if (tb) h = ['beerserve', '把開好的啤酒端給客人', { x: openB.x, y: openB.y - 20 }, { x: tb.x, y: L.tableY - 40 }]; }
      if (!h && closedB && !done('open')) h = ['open', '拿開瓶器拖到瓶蓋上開瓶', this.openerHome, { x: closedB.x, y: closedB.y - 40 }];
      if (!h && beerP && !done('beer') && !closedB && !openB) { const s = this.beerSlots[0]; h = ['beer', '客人要啤酒！從啤酒箱拖到出餐口', { x: this.tools.beer.x, y: this.tools.beer.y - 10 }, { x: s.x, y: s.y - 10 }]; }
      if (!h && dirty && !done('clean')) h = ['clean', '客人吃完了！點桌子收拾乾淨', { x: dirty.x, y: L.tableY - 20 }, null];
      if (h) this.showHint(...h); else this.clearHint();
    }

    // ---------- 輸入：拖曳 + 點擊 ----------
    setupInput() {
      this.drag = null;
      this.input.on('pointerdown', (p, over) => {
        Sfx.unlock();
        if (this.st.over || this.paused) return;
        const o = over && over.find((x) => x.role); if (!o) return;
        const r = o.role;
        if (r.type === 'btn') { Sfx.click(); r.fn(); return; }
        if (r.type === 'knob') { const w = this.woks[r.i]; w.fire = (w.fire + 1) % 3; this.drawKnob(w); Sfx.click(); this.tweens.add({ targets: w.knob, scale: { from: 1.25, to: 1 }, duration: 160 }); return; }
        if (r.type === 'spill') { this.cleanSpill(o); return; }
        if (r.type === 'cat') { this.petCat(); return; }
        this.drag = { r, x0: p.x, y0: p.y, moved: false, ghost: null, obj: o };
      });
      this.input.on('pointermove', (p) => {
        const d = this.drag; if (!d) return;
        if (!d.moved) {
          if (Math.hypot(p.x - d.x0, p.y - d.y0) < 14) return;
          if (!this.beginDrag(d)) { if (d.r.type !== 'table') this.drag = null; return; }
          d.moved = true;
        }
        d.ghost.setPosition(p.x, p.y - 50);
        this.highlight(this.dropTarget(p.x, p.y, d));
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
      if (r.type === 'fry') { const f = this.fryer.food; return this.fryer.burnt ? `${f.ing}_burnt` : `${f.ing}_fried`; }
      if (r.type === 'beerslot') return this.beerSlots[r.i].state === 'open' ? 'beer_open' : 'beer';
      return null;
    }
    beginDrag(d) {
      const r = d.r;
      if (r.type === 'table') return false;
      if (r.type === 'src' && !r.item) return false;
      if (r.type === 'wok') { const w = this.woks[r.i]; if (!w.food) return false; w.foodLayer.setVisible(false); w.glow.setAlpha(0); }
      if (r.type === 'fry') { const f = this.fryer; if (!f.food || (f.state !== 'up' && !f.burnt)) return false; f.foodL.setVisible(false); }
      if (r.type === 'plate') { const p = this.plates[r.i]; if (!p.dish) return false; }
      if (r.type === 'beerslot') { const b = this.beerSlots[r.i]; if (!b.state) return false; b.img.setVisible(false); }
      if (r.type === 'src' && r.item === 'opener') this.opener.setVisible(false);
      const g = this.add.container(d.x0, d.y0 - 50).setDepth(120);
      if (r.type === 'plate') {
        const p = this.plates[r.i];
        g.add(this.add.image(0, 0, 'plate').setDisplaySize(130, 82));
        const f = this.add.image(0, -8, p.food.texture.key); f.setScale(p.food.scaleX); g.add(f);
        if (p.dish.wokhei) f.setTint(0xffe9a8);
        p.img.setAlpha(0.35); p.food.setVisible(false); if (p.sIcon) p.sIcon.setVisible(false);
      } else {
        const im = this.add.image(0, 0, this.ghostTex(d));
        const big = r.type === 'wok' || r.type === 'fry' ? 150 : D.ING[r.item] ? 130 : 96;
        im.setScale(Math.min(big / im.width, (big * 1.2) / im.height));
        g.add(im);
        if ((r.type === 'wok' && this.woks[r.i].burnt) || (r.type === 'fry' && this.fryer.burnt)) im.setTint(0x888888);
      }
      g.setScale(0.7); this.tweens.add({ targets: g, scale: 1.08, duration: 120, ease: 'Back.out' });
      d.ghost = g;
      Sfx.click();
      return true;
    }
    dropTarget(x, y, d) {
      const r = d.r, inR = (cx, cy, w, h) => x > cx - w / 2 && x < cx + w / 2 && y > cy - h / 2 && y < cy + h / 2;
      if (Phaser.Geom.Rectangle.Contains(this.binRect, x, y) && r.type !== 'src') return { kind: 'bin' };
      for (const w of this.woks) if (inR(w.x, w.y, 270 * w.sz, 220 * w.sz)) return { kind: 'wok', w };
      const fr = this.fryer; if (fr && inR(fr.x + 10 * fr.sz, fr.y - 20 * fr.sz, 320 * fr.sz, 250 * fr.sz)) return { kind: 'fry' };
      for (const p of this.plates) if (inR(p.x, p.y - 10, 118, 150)) return { kind: 'plate', p };
      for (const b of this.beerSlots) if (inR(b.x, b.y - 10, 80, 150)) return { kind: 'beerslot', b };
      const top = this.L.tableY - 330, bot = this.L.tableY + 70;
      for (const t of this.tables) if (!t.disabled && inR(t.x, (top + bot) / 2, 216, bot - top)) return { kind: 'table', t };
      return null;
    }
    highlight(t) {
      const key = t ? t.kind + (t.w ? t.w.i : t.p ? t.p.i : t.b ? t.b.i : t.t ? t.t.i : '') : null;
      if (this._hl === key) return; this._hl = key;
      if (this._hlObj) { this._hlObj.clearTint(); this._hlObj.setScale(this._hlObj._sx, this._hlObj._sy); this._hlObj = null; }
      if (!t) return;
      const obj = t.kind === 'wok' ? t.w.wokImg : t.kind === 'fry' ? this.fryer.pot : t.kind === 'plate' ? t.p.img : t.kind === 'table' ? t.t.img : t.kind === 'bin' ? this.tools.bin.img : null;
      if (obj) { obj._sx = obj.scaleX; obj._sy = obj.scaleY; obj.setTint(0xfff3a0); obj.setScale(obj.scaleX * 1.06, obj.scaleY * 1.06); this._hlObj = obj; }
    }
    finishDrag(d, t) {
      const r = d.r;
      const restore = () => {
        if (r.type === 'wok') this.woks[r.i].foodLayer.setVisible(true);
        if (r.type === 'fry' && this.fryer.food) this.fryer.foodL.setVisible(true);
        if (r.type === 'plate') { const p = this.plates[r.i]; if (p.dish) { p.img.setAlpha(1); p.food.setVisible(true); if (p.sIcon) p.sIcon.setVisible(true); } }
        if (r.type === 'beerslot') { const b = this.beerSlots[r.i]; if (b.img) b.img.setVisible(true); }
        if (r.type === 'src' && r.item === 'opener') this.opener.setVisible(true);
      };
      if (!t) { restore(); return; }
      let ok = false;
      if (r.type === 'src') {
        const it = r.item;
        if (D.ING[it] && t.kind === 'wok') ok = this.addIng(t.w, it);
        else if (D.ING[it] && t.kind === 'fry') ok = this.fryLoad(it);
        else if (D.SEASON[it] && t.kind === 'wok') ok = this.addSeason(t.w, it);
        else if (D.SEASON[it] && t.kind === 'fry') ok = this.frySeason(it);
        else if (it === 'oil' && t.kind === 'wok') ok = this.addOil(t.w);
        else if (it === 'oil' && t.kind === 'fry') { this.fryer.temp = Math.min(0.95, this.fryer.temp + 0.18); this.sparks.explode(20, this.fryer.potX, this.fryer.potY - 40); Sfx.flare(); ok = true; }
        else if (it === 'beer' && t.kind === 'beerslot') ok = this.placeBeer(t.b);
        else if (it === 'beer' && t.kind === 'table') this.say('先放到出餐口，再用開瓶器開瓶', t.t.x, this.L.tableY);
        else if (it === 'opener' && t.kind === 'beerslot') ok = this.openBeer(t.b);
        else if (D.ING[it] && t.kind === 'plate') this.say('要先下鍋喔！', t.p.x, t.p.y - 50);
      } else if (r.type === 'wok') {
        const w = this.woks[r.i];
        if (t.kind === 'plate') ok = this.plateFood(w, t.p);
        else if (t.kind === 'bin') { this.dumpWok(w); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
      } else if (r.type === 'fry') {
        if (t.kind === 'plate') ok = this.plateFry(t.p);
        else if (t.kind === 'bin') { this.dumpFry(); ok = true; }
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
      if (!ok) { restore(); Sfx.bad(); }
      else if (r.type === 'src' && r.item === 'opener') this.opener.setVisible(true);
    }
    tap(r) {
      if (r.type === 'wok') return this.toss(this.woks[r.i]);
      if (r.type === 'fry') return this.fryTap();
      if (r.type === 'table') return this.cleanTable(this.tables[r.i]);
      if (r.type === 'src') {
        const it = r.item; if (!it) return;
        const pos = r.slot || this.tools[it] || this.openerHome;
        const tip = D.ING[it] ? (D.ING[it].fry && this.fryer ? '拖進炒鍋或炸籃！' : '拖進炒鍋！') : it === 'beer' ? '拖到出餐口' : it === 'opener' ? '拖到啤酒瓶上' : '拖進鍋裡';
        this.say(tip, pos.x, pos.y - 80);
      }
      if (r.type === 'plate' && this.plates[r.i].dish) this.say('拖到客人桌上', this.plates[r.i].x, this.plates[r.i].y - 70);
      if (r.type === 'beerslot') { const b = this.beerSlots[r.i]; if (b.state === 'closed') this.say('用開瓶器開瓶', b.x, b.y - 80); else if (b.state === 'open') this.say('拖到客人桌上', b.x, b.y - 80); }
    }

    // ---------- 炒鍋 ----------
    winMul() { return (this.cfg.winMul || 1) * (1 + 0.15 * (this.cfg.stability || 0)); }
    addIng(w, k) {
      if (w.burnt) { this.say('先把燒焦的倒掉！', w.x, w.y - 90); return false; }
      if (w.food) { this.say('這鍋還在炒', w.x, w.y - 90); return false; }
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
      if (!w.food || w.burnt) { this.say(w.burnt ? '燒焦了，倒掉吧' : '先放食材再調味', w.x, w.y - 90); return false; }
      if (w.food.season) { this.say('已經調味過了', w.x, w.y - 90); return false; }
      w.food.season = s;
      const ic = this.add.image(46 * w.sz, -14 * w.sz, s); ic.setScale((50 * w.sz) / ic.width); w.foodLayer.add(ic); w.sIcon = ic;
      Sfx.season(); this.glitter.explode(14, w.x, w.y - 30); this.sparks.explode(8, w.x, w.y);
      this.markHint('season');
      this.lessonEvent('season');
      return true;
    }
    addOil(w) {
      Sfx.flare(); this.cameras.main.shake(180, 0.008);
      this.sparks.explode(40, w.x, w.y - 10); this.oil.explode(16, w.x, w.y - 20);
      this.flareRing(w, 5);
      if (w.food && !w.burnt) { w.food.oilT = 3; w.food.stick = 0; this.floatTxt('火力全開！', w.x, w.y - 110, '#ffb02e'); }
      return true;
    }
    flareRing(w, s) {
      const f = this.add.image(w.x, w.y - 10, 'soft').setTint(0xff8a00).setBlendMode('ADD').setDepth(72).setScale(1).setAlpha(0.9);
      this.tweens.add({ targets: f, scale: (s || 4) * w.sz, alpha: 0, duration: 420, onComplete: () => f.destroy() });
    }
    toss(w) {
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
      if (p.dish) { this.say('這個盤子有菜了', p.x, p.y - 60); return false; }
      const f = w.food;
      if (f.p < 0.8) { this.say('還沒熟！再炒一下', w.x, w.y - 100); return false; }
      const q = f.p < 1 ? '半熟' : f.p <= f.pEnd ? '完美' : '過熟';
      const key = D.dishKey('wok', f.ing, f.season);
      const dish = D.DISH[key] ? key : D.DISH[D.dishKey('wok', f.ing, null)] ? D.dishKey('wok', f.ing, null) : key;
      this.putOnPlate(p, { key: dish, ing: f.ing, season: f.season, q, tosses: f.tosses, wokhei: f.wokhei, img: `${f.ing}_ok`, unknown: !D.DISH[dish] });
      this.clearWok(w);
      return true;
    }
    putOnPlate(p, dish) {
      p.dish = dish;
      const im = this.add.image(p.x, p.y - 10, dish.img).setDepth(41);
      im.setScale(100 / im.width);
      if (dish.q === '半熟') im.setTint(0xd8e0d0); if (dish.q === '過熟') im.setTint(0xb07a55);
      p.food = im;
      if (dish.season) { p.sIcon = this.add.image(p.x + 40, p.y - 20, dish.season).setDepth(42); p.sIcon.setScale(30 / p.sIcon.width); }
      const nm = D.DISH[dish.key] ? D.DISH[dish.key].name : '亂炒一通';
      p.lbl = T(this, p.x, p.y - 64, nm, 16, dish.wokhei ? '#ffb02e' : dish.q === '完美' ? '#ffd166' : '#fff').setOrigin(0.5).setDepth(44);
      p.img.setAlpha(1);
      this.tweens.add({ targets: im, scale: { from: im.scale * 1.3, to: im.scale }, duration: 200, ease: 'Back.out' });
      if (dish.q === '完美') { this.glitter.explode(16, p.x, p.y - 10); this.floatTxt('完美！', p.x, p.y - 96, '#4ade80'); }
      if (dish.wokhei) { this.goldDust.explode(18, p.x, p.y - 10); p.food.setTint(0xffe9a8); }
      Sfx.plate();
      this.markHint('plate');
      this.lessonEvent('plate');
    }
    clearPlate(p) {
      p.dish = null; if (p.food) p.food.destroy(); if (p.sIcon) p.sIcon.destroy(); if (p.lbl) p.lbl.destroy();
      p.food = p.sIcon = p.lbl = null; p.img.setAlpha(1);
    }
    clearWok(w) {
      w.food = null; w.burnt = false; w.foodLayer.removeAll(true); w.foodLayer.setVisible(true); w.imgs = null; w.sIcon = null;
      w.wokImg.clearTint(); w.warn.setVisible(false); w.bar.clear(); w.smoke.stop(); w.steam.stop(); w.glow.setAlpha(0); this.drawKnob(w);
    }
    dumpWok(w) {
      const wasBurnt = w.burnt;
      this.clearWok(w); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (wasBurnt) { this.markHint('burn'); if (this.mode === 'day' && this.cfg.day > 3) this.addMoney(-20, this.tools.bin.x, this.tools.bin.y - 80, '浪費 -$20'); }
      this.lessonEvent('dump');
    }

    // ---------- 炸鍋 ----------
    fryLoad(k) {
      const fr = this.fryer;
      if (!D.ING[k].fry) { this.say(`${D.ING[k].name}不適合油炸`, fr.x, fr.y - 120); return false; }
      if (fr.food) { this.say(fr.burnt ? '先把焦掉的倒掉' : '炸籃裡已經有東西了', fr.x, fr.y - 120); return false; }
      const ing = D.ING[k], wm = this.winMul() * (1 + 0.2 * (this.cfg.fryTemp || 0)), t = ing.t * 1.15;
      fr.food = { ing: k, p: 0, season: null, shakes: 0, t, pEnd: 1 + (5.5 * wm) / t };
      fr.food.pBurn = fr.food.pEnd + 3.6 / t;
      fr.foodL.removeAll(true);
      const mk = (s) => { const im = this.add.image(0, 0, s); im.setScale((104 * fr.sz) / im.width); fr.foodL.add(im); return im; };
      fr.imgs = { raw: mk(`${k}_raw`), ok: mk(`${k}_fried`), burnt: mk(`${k}_burnt`) };
      fr.imgs.ok.setAlpha(0); fr.imgs.burnt.setAlpha(0);
      fr.foodL.setVisible(true);
      fr.state = 'loaded'; Sfx.drop();
      this.markHint('drag');
      this.lessonEvent('ing');
      return true;
    }
    fryTap() {
      const fr = this.fryer, f = fr.food;
      if (!f) { this.say('先把食材拖進炸籃', fr.x, fr.y - 120); return; }
      if (fr.burnt) { this.say('炸焦了！拖去垃圾桶', fr.x, fr.y - 120); Sfx.bad(); return; }
      if (fr.state === 'loaded' || (fr.state === 'up' && f.p < 0.8)) return this.fryDown();
      if (fr.state === 'frying') return this.fryUp();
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
    fryDown() {
      const fr = this.fryer; fr.state = 'frying';
      this.tweens.killTweensOf(fr.basket);
      this.tweens.add({ targets: fr.basket, x: fr.downPos.x, y: fr.downPos.y, duration: 220, ease: 'Quad.in' });
      fr.temp = Math.max(0.2, fr.temp - 0.18);
      Sfx.fryDrop(); this.oil.explode(18, fr.potX, fr.potY - 50); this.foam.explode(16, fr.potX, fr.potY - 50);
      fr.bubbles.start();
      this.markHint('fry_f_drop'); this.markHint('fry_f_drop2');
      this.lessonEvent('fdown');
    }
    fryUp() {
      const fr = this.fryer; fr.state = 'up';
      this.tweens.killTweensOf(fr.basket);
      this.tweens.add({ targets: fr.basket, x: fr.upPos.x, y: fr.upPos.y, duration: 220, ease: 'Back.out' });
      fr.bubbles.stop(); Sfx.fryLift();
      fr.drips.explode(14, fr.upPos.x - 10 * fr.sz, fr.upPos.y + 40 * fr.sz);
      if (fr.food.p >= 1 && fr.food.p <= fr.food.pEnd) { this.floatTxt('金黃酥脆！', fr.x, fr.y - 130, '#ffd166'); this.glitter.explode(16, fr.upPos.x, fr.upPos.y); }
      this.markHint('fry_f_lift'); this.markHint('fry_f_wait');
      this.lessonEvent('fup');
    }
    frySeason(s) {
      const fr = this.fryer, f = fr.food;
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
    plateFry(p) {
      const fr = this.fryer, f = fr.food;
      if (fr.burnt) { this.say('焦掉了，倒進垃圾桶', fr.x, fr.y - 120); return false; }
      if (p.dish) { this.say('這個盤子有菜了', p.x, p.y - 60); return false; }
      if (f.p < 0.8) { this.say('還沒炸熟！', fr.x, fr.y - 120); return false; }
      const q = f.p < 1 ? '半熟' : f.p <= f.pEnd ? '完美' : '過熟';
      const key = D.dishKey('fryer', f.ing, f.season);
      this.putOnPlate(p, { key, ing: f.ing, season: f.season, q, tosses: 3, wokhei: false, greasy: f.shakes < 3, img: `${f.ing}_fried`, unknown: !D.DISH[key], fried: true });
      this.clearFry();
      this.markHint('fry_f_plate');
      return true;
    }
    clearFry() {
      const fr = this.fryer; fr.food = null; fr.burnt = false; fr.state = 'empty'; fr.foodL.removeAll(true); fr.foodL.setVisible(true); fr.imgs = null;
      fr.bubbles.stop(); fr.bar.clear(); fr.tip.setText(''); fr.bImg.clearTint();
      this.tweens.killTweensOf(fr.basket); fr.basket.setPosition(fr.upPos.x, fr.upPos.y);
    }
    dumpFry() { this.clearFry(); Sfx.trash(); this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' }); this.lessonEvent('dump'); }

    // ---------- 啤酒 ----------
    placeBeer(b) {
      if (b.state) { this.say('這裡已經有啤酒了', b.x, b.y - 80); return false; }
      b.state = 'closed';
      b.img = this.add.image(b.x, b.y - 8, 'beer').setDepth(44); b.img.setScale(104 / b.img.height);
      this.tweens.add({ targets: b.img, y: { from: b.y - 40, to: b.y - 8 }, duration: 220, ease: 'Bounce.out' });
      Sfx.clang(); this.markHint('beer');
      return true;
    }
    openBeer(b) {
      if (b.state !== 'closed') { this.say(b.state ? '已經開了' : '先拿啤酒過來', b.x, b.y - 80); return false; }
      b.state = 'open'; b.img.setTexture('beer_open'); b.img.setScale(104 / b.img.height);
      Sfx.pop(); this.foam.explode(26, b.x, b.y - 56);
      const cap = this.add.circle(b.x, b.y - 58, 7, 0xd4a017).setDepth(80).setStrokeStyle(2, 0x3a1606);
      this.tweens.add({ targets: cap, x: b.x + rnd(-80, 80), y: b.y - 170, angle: 720, duration: 380, ease: 'Quad.out', onComplete: () => this.tweens.add({ targets: cap, y: b.y + 30, alpha: 0, duration: 300, onComplete: () => cap.destroy() }) });
      this.floatTxt('啵！', b.x, b.y - 100, '#fffdf0');
      this.markHint('open');
      return true;
    }
    clearBeer(b) { b.state = null; if (b.img) b.img.destroy(); b.img = null; }

    // ---------- 上菜 ----------
    serve(table, dish, onOk, src) {
      const party = table.party;
      if (!party || party.state !== 'wait') { this.say(table.dirty ? '這桌還沒收拾' : '這桌沒有客人', table.x, this.L.tableY - 40); return false; }
      const key = dish.key;
      const k = party.order.findIndex((o, i) => o === key && !party.got[i]);
      if (k < 0) {
        const wantSameIng = !dish.beer && party.order.some((o, i) => !party.got[i] && D.DISH[o].ing === dish.ing);
        this.say(dish.unknown ? '這道菜不在菜單上！' : wantSameIng ? '調味不對！看清楚點菜單' : '這桌沒點這個', table.x, this.L.tableY - 40);
        return false;
      }
      const next = this.nextParty(), inOrder = next === party;
      party.got[k] = true;
      const st = this.st, d = D.DISH[key];
      let mult = this.cfg.priceMul || 1;
      const tags = [];
      if (!dish.beer) {
        if (dish.q === '完美') { st.perfect++; } else if (dish.q === '半熟') mult *= 0.7; else mult *= 0.75;
        if (dish.station !== 'fryer' && dish.tosses < 2 && !dish.fried) mult *= 0.85;
        if (dish.greasy) { mult *= 0.85; tags.push('油膩'); }
        if (dish.fried) st.fried++;
        if (dish.season) st.season++;
      } else st.beer++;
      if (party.pat / party.patMax > 0.6) mult *= 1.1;
      // 照點單順序：最早入座、還沒上齊的那一桌是「下一桌」
      if (inOrder && this.mode === 'day') { mult *= 1.1; st.inOrder++; tags.push('照順序'); }
      st.waitSum += st.time - Math.max(party.seatT, party.lastServeT || 0); st.waitN++; party.lastServeT = st.time;
      if (!dish.beer) st.food++;
      // 每上一道菜，這桌耐心回補 35%
      if (this.mode === 'day') party.pat = Math.min(party.patMax, party.pat + party.patMax * 0.35);
      if (st.time - st.lastServe < 8) st.combo++; else st.combo = 1;
      st.lastServe = st.time; st.maxCombo = Math.max(st.maxCombo, st.combo);
      mult *= 1 + 0.08 * Math.min(10, st.combo - 1);
      const base = Math.round((d.price * mult) / 5) * 5;
      const bonus = dish.wokhei ? Math.round((d.price * 0.25 * (this.cfg.priceMul || 1)) / 5) * 5 : 0;
      st.served++; st.xp += dish.q === '完美' ? 4 : 3; if (dish.wokhei) st.xp += 1;
      onOk();
      // 菜飛到桌上，留在桌上給客人吃
      const slot = party.got.filter(Boolean).length - 1;
      const tx = table.x - 50 + (slot % 4) * 34, ty = this.L.tableY - 24 + Math.floor(slot / 4) * 14;
      const fly = this.add.image(src.x, src.y - 20, dish.beer ? 'beer_open' : dish.img).setDepth(22);
      if (dish.beer) fly.setScale(50 / fly.height); else fly.setScale(58 / fly.width);
      this.tweens.add({ targets: fly, x: tx, y: ty, duration: 260, ease: 'Quad.out' });
      table.food.push(fly);
      if (this.mode === 'day') {
        this.addMoney(base, table.x, this.L.tableY - 150, `+$${base}${dish.q === '完美' ? ' 完美' : ''}${inOrder ? ' 照順序' : ''}`);
        if (bonus) this.time.delayedCall(260, () => { this.addMoney(bonus, table.x, this.L.tableY - 200, `鑊氣 +$${bonus}`, '#ff9a1f', 36); this.goldDust.explode(24, table.x, this.L.tableY - 120); });
      } else this.practiceReport(dish);
      if (st.combo >= 2) { this.comboTxt.setText(`連擊 x${st.combo}`).setAlpha(1).setScale(1.4); this.tweens.add({ targets: this.comboTxt, scale: 1, duration: 200, ease: 'Back.out' }); this.tweens.add({ targets: this.comboTxt, alpha: 0, delay: 1300, duration: 400 }); Sfx.combo(st.combo); }
      if (dish.beer) { Sfx.cheers(); this.floatTxt('乾杯！', table.x, this.L.tableY - 190, '#ffd166'); this.foam.explode(12, tx, ty - 20); }
      this.hearts.explode(12, table.x, this.L.seatY - 90);
      this.markHint(dish.beer ? 'beerserve' : 'serve');
      this.refreshTicket(party);
      if (party.got.every(Boolean)) this.startEating(party);
      this.refreshOrderMarks();
      this.lessonEvent('serve');
      return true;
    }
    addMoney(v, x, y, label, color, size) {
      this.st.earned += v;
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
      const cfg = this.cfg, C = D.curve;
      const n = Math.max(3, Math.round(C.parties(cfg.day) * (cfg.loc.rate || 1)));
      const span = this.st.len - 45;
      for (let i = 0; i < n; i++) this.schedule.push(i === 0 ? 0.4 : (i / n) * span * rnd(0.85, 1.12) + 2);
      this.schedule.sort((a, b) => a - b);
      // 前幾天客人間隔拉開，不要一次湧進來
      const gap = Math.max(6, 15 - cfg.day);
      for (let i = 1; i < this.schedule.length; i++) this.schedule[i] = Math.max(this.schedule[i], this.schedule[i - 1] + gap);
      this.st.totalParties = n;
    }
    tableCap() { return D.TABLES[this.cfg.tableLv || 0].cap; }
    makeParty() {
      const cfg = this.cfg, C = D.curve, day = cfg.day || 1, cap = this.tableCap();
      const size = cap === 1 ? 1 : clamp(1 + Math.floor(Math.pow(Math.random(), 0.8) * cap), 1, cap);
      const foods = cfg.menu.filter((k) => !D.DISH[k].beer);
      let items = 1;
      if (Math.random() < C.multiChance(day)) items = 1 + Math.ceil(Math.random() * (C.itemsMax(day) - 1));
      items = Math.min(5, items + Math.floor((size - 1) / 2));
      const order = [];
      let beers = 0;
      for (let i = 0; i < items; i++) {
        if (cfg.menu.includes('beer') && beers < Math.ceil(size / 2) && Math.random() < C.beerChance(day)) { order.push('beer'); beers++; }
        else { let k = pick(foods); if (order.includes(k) && foods.length > 2) k = pick(foods); order.push(k); }
      }
      if (this.st.parties === 0 && day === 1) order[0] = foods[0];
      order.sort((a, b) => (a === 'beer') - (b === 'beer'));
      const used = [];
      const chars = Array.from({ length: size }, () => { const c = pick(D.CHARS.filter((x) => !used.includes(x)).concat(used.length >= D.CHARS.length ? D.CHARS : [])); used.push(c); return c; });
      let pat = C.patience(day, order.length) * (cfg.patMul || 1) * rnd(0.92, 1.08);
      if (day === 1 && this.st.parties < 2) pat *= 1.3;
      this.st.parties++;
      return { size, chars, order, got: order.map(() => false), pat, patMax: pat, qPat: D.curve.queuePatience, state: 'queue', members: [], t: -1, face: 'w' };
    }
    spawnParty(party) {
      party = party || this.makeParty();
      const sw = this.tableCap() >= 6 ? 84 : this.tableCap() >= 4 ? 96 : 118;
      party.sw = sw;
      party.members = party.chars.map((c, i) => {
        const s = this.add.image(W + 60 + i * 30, this.L.seatY + 26, `c_${c}_w`).setOrigin(0.5, 1).setDepth(33);
        s.setScale(sw / s.width);
        return s;
      });
      this.queue.push(party);
      party.qLbl = party.size > 1 ? T(this, W + 60, 0, `${party.size}位`, 16, '#fff').setOrigin(0.5).setDepth(36) : null;
      party.qRing = this.add.graphics().setDepth(36);
      this.layoutQueue();
      this.trySeat();
    }
    layoutQueue() {
      const L = this.L;
      this.queue.forEach((p, qi) => {
        const y = L.tableY + 28 - qi * 64, sc = Math.pow(0.86, qi);
        p.qx = L.queueX; p.qy = y;
        p.members.forEach((m, mi) => {
          const show = mi === 0 || qi === 0 && mi < 2;
          this.tweens.killTweensOf(m);
          m.setDepth(34 - qi);
          const tx = L.queueX + (mi ? 18 : 0), dur = Math.abs(m.x - tx) * 3 + 200;
          this.walk(m, tx, y, dur, () => m.setAlpha(show ? 1 : 0));
          m.setScale((p.sw * 0.8 * sc) / m.width);
        });
        if (p.qLbl) p.qLbl.setPosition(L.queueX - 30, y - 100 * sc).setDepth(36);
      });
    }
    walk(spr, x, y, dur, done) {
      this.tweens.add({ targets: spr, x, y, duration: dur, ease: 'Linear', onComplete: () => done && done() });
      const bob = this.tweens.add({ targets: spr, angle: { from: -4, to: 4 }, duration: 160, yoyo: true, repeat: Math.max(1, Math.round(dur / 320)), onComplete: () => spr.setAngle(0) });
      return bob;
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
      const L = this.L, tw = D.TABLES[this.cfg.tableLv || 0].w;
      const back = Math.min(n, 4), pos = [];
      const sp = back > 1 ? Math.min(back >= 4 ? 46 : 58, (tw - 30) / (back - 1)) : 0;
      for (let i = 0; i < back; i++) pos.push({ x: clamp(tx + (i - (back - 1) / 2) * sp, 44, W - 44), y: L.seatY, d: 19 });
      if (n >= 5) pos.push({ x: clamp(tx - tw / 2 + 4, 44, W - 44), y: L.seatY + 40, d: 21 });
      if (n >= 6) pos.push({ x: clamp(tx + tw / 2 - 4, 44, W - 44), y: L.seatY + 40, d: 21 });
      return pos;
    }
    seatParty(p, t) {
      t.reserved = true; p.t = t.i; p.state = 'walking';
      if (p.qLbl) { p.qLbl.destroy(); p.qLbl = null; }
      p.qRing.clear();
      const pos = this.seatPositions(p.size, t.x);
      let arrived = 0;
      p.members.forEach((m, i) => {
        m.setAlpha(1); this.tweens.killTweensOf(m);
        m.setScale(p.sw / m.width).setDepth(33);
        const ps = pos[i];
        const dur = 300 + Math.abs(m.x - ps.x) * 2.4;
        // 先走到桌子前面的走道，再坐下
        this.walk(m, ps.x, this.L.seatY + 40, dur, () => {
          m.setDepth(ps.d);
          this.tweens.add({ targets: m, y: ps.y, duration: 180, ease: 'Quad.out', onComplete: () => { if (++arrived === p.size) this.partySeated(p); } });
        });
      });
    }
    partySeated(p) {
      const t = this.tables[p.t]; t.reserved = false; t.party = p;
      this.parties.push(p);
      if (p.size >= 6) this.st.group6++;
      // 先看一下菜單（給玩家喘口氣），再點菜
      const day = this.cfg.day || 1;
      p.state = 'browse';
      p.browseT = this.mode === 'day' ? rnd(3, 4.5) + (day <= 3 ? 2 : day <= 6 ? 1 : 0) : 0.8;
      const mx = this.tables[p.t].x, my = this.L.seatY - p.sw * 1.16 - 30;
      p.menuIcon = this.add.container(mx, my).setDepth(30);
      const mg = this.add.graphics(); mg.fillStyle(0xfff3d6, 1); mg.lineStyle(3, 0x3a1606, 1);
      mg.fillRoundedRect(-30, -24, 60, 48, 8); mg.strokeRoundedRect(-30, -24, 60, 48, 8); mg.lineBetween(0, -22, 0, 22);
      mg.lineStyle(2, 0xc1121f, 1); for (let k = 0; k < 3; k++) { mg.lineBetween(-24, -12 + k * 10, -6, -12 + k * 10); mg.lineBetween(6, -12 + k * 10, 24, -12 + k * 10); }
      const dots = T(this, 0, 38, '看菜單…', 15, '#fff').setOrigin(0.5);
      p.menuIcon.add([mg, dots]);
      this.tweens.add({ targets: p.menuIcon, angle: { from: -6, to: 6 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    // 看完菜單 → 點菜（同時間不會一口氣來很多單）
    placeOrder(p) {
      p.state = 'wait'; p.seatT = this.st.time; p.no = ++this.st.ticketNo;
      this.st.ordered += p.order.length; this.st.lastOrderT = this.st.time;
      if (p.menuIcon) { p.menuIcon.destroy(); p.menuIcon = null; }
      this.makeTicket(p);
      this.refreshOrderMarks();
      Sfx.bell();
    }
    makeTicket(p) {
      const n = p.order.length, cols = Math.min(3, n), rows = Math.ceil(n / 3);
      const cw = 60, ch = 76, w = cols * cw + 16, h = rows * ch + 26;
      const t = this.tables[p.t];
      const topOfHeads = this.L.seatY - p.sw * 1.16;
      const by = Math.max(this.L.hud + 12 + h / 2, topOfHeads - 8 - h / 2);
      const b = this.add.container(t.x, by).setDepth(30);
      const g = this.add.graphics();
      g.fillStyle(0xfffdf3, 1); g.lineStyle(4, 0x3a1606, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 14); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
      g.fillStyle(0xc1121f, 1); g.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, 6);
      g.fillStyle(0xfffdf3, 1); g.lineStyle(4, 0x3a1606, 1);
      g.fillTriangle(-10, h / 2 - 2, 10, h / 2 - 2, 0, h / 2 + 14); g.lineBetween(-10, h / 2, 0, h / 2 + 14); g.lineBetween(10, h / 2, 0, h / 2 + 14);
      b.add(g);
      p.icons = p.order.map((o, k) => {
        const col = k % 3, row = Math.floor(k / 3), rowCnt = Math.min(3, n - row * 3);
        const ix = (col - (rowCnt - 1) / 2) * cw, iy = -h / 2 + 12 + row * ch + ch / 2 - 6;
        const d = D.DISH[o], parts = [];
        const im = this.add.image(ix, iy - 8, D.dishImg(d));
        if (d.beer) im.setScale(48 / im.height); else im.setScale(54 / im.width);
        parts.push(im);
        if (d.season) { const s = this.add.image(ix + 22, iy + 6, d.season); s.setScale(26 / Math.max(s.width, s.height * 0.6)); parts.push(s); }
        if (d.station === 'fryer') { const f = T(this, ix - 24, iy - 26, '炸', 13, '#fff', { backgroundColor: '#c1121f', padding: { x: 2, y: 0 }, strokeThickness: 0 }).setOrigin(0.5); parts.push(f); }
        const lbl = T(this, ix, iy + 28, d.name, 12, '#3a1606', { stroke: '#ffffff', strokeThickness: 2 }).setOrigin(0.5);
        parts.push(lbl); b.add(parts);
        const check = T(this, ix, iy - 8, '✓', 50, '#22c55e', { stroke: '#ffffff', strokeThickness: 4 }).setOrigin(0.5).setVisible(false); b.add(check);
        return { parts, check };
      });
      const barBg = this.add.rectangle(0, h / 2 - 11, w - 24, 8, 0x000000, 0.25).setOrigin(0.5);
      const bar = this.add.rectangle(-(w - 24) / 2, h / 2 - 11, w - 24, 8, 0x4ade80).setOrigin(0, 0.5);
      b.add([barBg, bar]);
      // 點單號碼（照順序出菜）
      const nb = this.add.graphics(); nb.fillStyle(0x3a1606, 1); nb.fillCircle(-w / 2 + 20, -h / 2 - 2, 16); nb.lineStyle(3, 0xffd166, 1); nb.strokeCircle(-w / 2 + 20, -h / 2 - 2, 16);
      const nt = T(this, -w / 2 + 20, -h / 2 - 2, String(p.no), 18, '#ffd166', { strokeThickness: 0 }).setOrigin(0.5);
      const glow = this.add.graphics(); glow.lineStyle(7, 0xffd166, 1); glow.strokeRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 18); glow.setVisible(false);
      const nextTag = T(this, w / 2 - 4, -h / 2 - 2, '先上這桌', 15, '#3a1606', { backgroundColor: '#ffd166', padding: { x: 5, y: 1 }, strokeThickness: 0 }).setOrigin(1, 0.5).setVisible(false);
      b.addAt(glow, 0); b.add([nb, nt, nextTag]);
      p.glow = glow; p.nextTag = nextTag;
      p.ticket = b; p.bar = bar; p.barW = w - 24; p.tw = w; p.th = h;
      b.setScale(0.2); this.tweens.add({ targets: b, scale: 1, duration: 260, ease: 'Cubic.out' });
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
        const on = p === nx; p.glow.setVisible(on); p.nextTag.setVisible(on);
        if (on && !p.glowTw) p.glowTw = this.tweens.add({ targets: p.glow, alpha: { from: 1, to: 0.35 }, duration: 450, yoyo: true, repeat: -1 });
      });
    }
    refreshTicket(p) { p.icons.forEach((ic, k) => { ic.check.setVisible(p.got[k]); ic.parts.forEach((x) => x.setAlpha(p.got[k] ? 0.3 : 1)); }); }
    setFace(p, f) { if (p.face !== f) { p.face = f; p.members.forEach((m, i) => m.setTexture(`c_${p.chars[i]}_${f}`)); } }
    startEating(p) {
      p.state = 'eat'; this.setFace(p, 'h');
      this.tweens.add({ targets: p.ticket, scale: 0, duration: 200, onComplete: () => p.ticket.destroy() });
      const dur = this.mode === 'day' ? 2200 + 350 * p.order.length : 1300;
      p.eatT = dur / 1000;
      p.members.forEach((m, i) => this.tweens.add({ targets: m, scaleY: m.scaleY * 0.95, y: m.y + 3, duration: 180, yoyo: true, repeat: Math.round(dur / 360), delay: i * 60 }));
      this.floatTxt(pick(['好吃！', '讚啦！', '夠味！', '再來一盤！', '好呷！']), this.tables[p.t].x, this.L.seatY - p.sw * 1.2, '#ffffff', 26);
    }
    partyLeave(p, angry) {
      const t = this.tables[p.t];
      p.state = angry ? 'angry' : 'leaving';
      if (p.menuIcon) { p.menuIcon.destroy(); p.menuIcon = null; }
      this.parties = this.parties.filter((x) => x !== p);
      if (p.ticket && p.ticket.active) this.tweens.add({ targets: p.ticket, scale: 0, duration: 200, onComplete: () => p.ticket.destroy() });
      if (t) {
        t.party = null;
        t.food.forEach((f) => f.destroy()); t.food = [];
        if (this.mode === 'day') this.makeMess(t);
        else if (this.mode !== 'day') { this.time.delayedCall(900, () => this.startPracticeOrder()); }
      }
      this.refreshOrderMarks();
      if (angry) { this.setFace(p, 'a'); Sfx.angry(); this.floatTxt('氣死了！不吃了！', t ? t.x : W - 80, this.L.seatY - 150, '#ff5a4f', 26); }
      // 站起來 → 走到走道 → 從左邊出口離開（不會往下滑）
      p.members.forEach((m, i) => {
        this.tweens.killTweensOf(m); m.setAngle(0);
        if (angry) this.tweens.add({ targets: m, x: m.x + 5, duration: 45, yoyo: true, repeat: 4 });
        const aisle = this.L.seatY + 44;
        this.tweens.add({ targets: m, y: aisle, duration: 200, delay: angry ? 230 : 0, onComplete: () => {
          m.setDepth(34);
          const speed = angry ? 0.9 : 1.9;
          this.walk(m, -80 - i * 26, aisle, (m.x + 80) * speed + 100, () => m.destroy());
        } });
      });
      if (p.qLbl) p.qLbl.destroy(); if (p.qRing) p.qRing.destroy();
      this.time.delayedCall(400, () => this.trySeat());
    }
    makeMess(t) {
      t.dirty = this.cfg.rag ? 1 : 3; this.st.messes++;
      t.mess = this.add.image(t.x, this.L.tableY - 22, 'mess').setDepth(22); t.mess.setScale(Math.min(110, D.TABLES[this.cfg.tableLv || 0].w * 0.6) / t.mess.width);
      t.mess.setAlpha(0); this.tweens.add({ targets: t.mess, alpha: 1, duration: 300 });
      if (this.cfg.helper) this.helperQueue();
    }
    cleanTable(t, byHelper) {
      if (t.dirty <= 0) { if (t.party && t.party.state === 'wait') this.say('把菜拖到這桌就好', t.x, this.L.tableY - 40); return; }
      t.dirty = byHelper ? 0 : t.dirty - 1;
      Sfx.wipe(); this.glitter.explode(10, t.x + rnd(-40, 40), this.L.tableY - 20);
      if (t.mess) this.tweens.add({ targets: t.mess, angle: { from: -8, to: 8 }, duration: 80, yoyo: true });
      if (t.dirty <= 0) {
        this.st.clean++; Sfx.sparkle();
        if (t.mess) { const m = t.mess; t.mess = null; this.tweens.add({ targets: m, alpha: 0, scale: m.scale * 0.6, duration: 220, onComplete: () => m.destroy() }); }
        this.floatTxt('乾淨溜溜！', t.x, this.L.tableY - 80, '#a7f3d0', 22);
        this.markHint('clean');
        this.trySeat();
      }
    }
    helperQueue() {
      if (!this.helper || this.helperBusy) return;
      const t = this.tables.find((x) => x.dirty > 0) || null;
      const sp = this.spills && this.spills.find((s) => s.active && !s.dead);
      if (!t && !sp) { this.walk(this.helper, -60, this.L.tableY + 10, 800); return; }
      this.helperBusy = true;
      const tx = t ? t.x + 60 : sp.x, ty = t ? this.L.tableY + 16 : sp.y;
      this.walk(this.helper, tx, ty, 300 + Math.abs(this.helper.x - tx) * 2, () => {
        this.tweens.add({ targets: this.helper, angle: { from: -10, to: 10 }, duration: 150, yoyo: true, repeat: 3 });
        this.time.delayedCall(1000, () => { if (t) this.cleanTable(t, true); else this.cleanSpill(sp, true); this.helperBusy = false; this.helperQueue(); });
      });
    }
    spawnSpill() {
      const cands = this.tables.filter((t) => t.party && t.party.state === 'wait' && !t.spill);
      if (!cands.length) return;
      const t = pick(cands);
      const s = this.add.image(t.x + rnd(-30, 30), this.L.tableY + 50, 'spill').setDepth(24).setInteractive();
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
      this.parties.forEach((p) => { if (p.state === 'wait') p.pat = Math.min(p.patMax, p.pat + p.patMax * 0.1); });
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
      if (this.hudDish) this.hudDish.setText(D.DISH[key].name);
      const p = { size: 1, chars: [this.mode === 'lesson' ? 'grandpa' : pick(D.CHARS)], order: [key], got: [false], pat: 1e9, patMax: 1e9, qPat: 1e9, state: 'queue', members: [], t: -1, face: 'w' };
      this.spawnParty(p);
      this.refreshSlots();
    }
    lessonEvent(e) {
      (this.lessonLog = this.lessonLog || []).push(e);
      if (this.mode === 'lesson' && e === 'serve' && !this.lessonDone) {
        const g = this.lastGrade || {};
        this.lessonDone = true;
        this.clearHint();
        this.setLessonText(g.q === '完美' ? `學會了！做得很完美${g.wokhei ? '，還有鑊氣' : ''}！` : '學會了！下次試著在綠色區間起鍋。');
        this.time.delayedCall(1700, () => this.cb.onLessonDone && this.cb.onLessonDone(this.cfg.dish, g));
      }
    }

    // ---------- 雜項特效 ----------
    floatTxt(s, x, y, color, size) {
      const t = T(this, clamp(x, 100, W - 100), y, s, size || 26, color || '#fff').setOrigin(0.5).setDepth(220);
      this.tweens.add({ targets: t, y: y - 60, alpha: { from: 1, to: 0 }, duration: 1200, ease: 'Cubic.out', onComplete: () => t.destroy() });
    }
    say(s, x, y) { this.floatTxt(s, x, y, '#fff7e0', 22); Sfx.bad(); }
    banner(s, color) {
      const t = TB(this, W / 2, this.L.kTop - 170, s, 60, color || '#fff', { stroke: '#3a1606', strokeThickness: 10 }).setOrigin(0.5).setDepth(230).setScale(0.3);
      this.tweens.add({ targets: t, scale: 1, duration: 300, ease: 'Back.out' });
      this.tweens.add({ targets: t, alpha: 0, delay: 1300, duration: 400, onComplete: () => t.destroy() });
    }

    // ---------- 主迴圈 ----------
    update(time, delta) {
      if (this.st.over && this.st.closed) return;
      const dt = Math.min(0.05, delta / 1000) * this.timeScale;
      this.step(dt);
    }
    step(dt) {
      const st = this.st, cfg = this.cfg, day = this.mode === 'day';
      if (!st.over) {
        st.time += dt;
        if (day) {
          while (this.schedule.length && st.time >= this.schedule[0]) { this.schedule.shift(); if (this.queue.length < 4) this.spawnParty(); else this.schedule.push(st.time + 4); }
          if (cfg.day >= 2 && !st.catDone) { st.catT -= dt; if (st.catT <= 0) { st.catDone = true; this.spawnCat(); } }
          if (cfg.day >= 2) { st.spillT -= dt; if (st.spillT <= 0) { this.spawnSpill(); st.spillT = rnd(30, 50); } }
          // 排隊耐心
          this.queue.forEach((p, qi) => {
            p.qPat -= dt;
            const r = clamp(p.qPat / D.curve.queuePatience, 0, 1), g = p.qRing; g.clear();
            if (qi < 3) { g.lineStyle(6, r > 0.5 ? 0x4ade80 : r > 0.25 ? 0xfacc15 : 0xef4444, 1); g.beginPath(); g.arc(p.qx - 34, p.qy - 64 * Math.pow(0.86, qi), 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r); g.strokePath(); }
          });
          const gone = this.queue.filter((p) => p.qPat <= 0);
          gone.forEach((p) => { this.queue = this.queue.filter((x) => x !== p); st.lost++; this.partyLeave(p, true); });
          if (gone.length) this.layoutQueue();
        }
        // 桌上客人耐心
        this.parties.forEach((p) => {
          if (p.state === 'eat') { p.eatT -= dt; if (Math.random() < dt * 6) this.crumbs.explode(3, this.tables[p.t].x + rnd(-50, 50), this.L.seatY - p.sw * 0.6); if (p.eatT <= 0) this.partyLeave(p, false); return; }
          if (p.state === 'browse') {
            p.browseT -= dt;
            const orderGap = day ? Math.max(2.5, 9 - 0.7 * cfg.day) : 0;
            if (p.browseT <= 0 && st.time - st.lastOrderT >= orderGap) this.placeOrder(p);
            return;
          }
          if (p.state !== 'wait' || !day) return;
          const t = this.tables[p.t];
          p.pat -= dt * (cfg.patDrain || 1) * (t.spill ? 1.5 : 1);
          const r = p.pat / p.patMax;
          p.bar.width = Math.max(0, p.barW * r);
          p.bar.fillColor = r > 0.5 ? 0x4ade80 : r > 0.25 ? 0xfacc15 : 0xef4444;
          this.setFace(p, r < 0.3 ? 'a' : 'w');
          if (r < 0.25) p.ticket.x = t.x + Math.sin(st.time * 40) * 2;
          if (p.pat <= 0) { st.lost++; st.combo = 0; this.partyLeave(p, true); }
        });
        if (day) {
          const empty = !this.schedule.length && !this.queue.length && !this.parties.length && !this.tables.some((t) => t.reserved);
          if (st.time >= st.len) this.closeDay('打烊囉！');
          else if (empty && st.time > 30) this.closeDay('客人都招呼完了！');
        }
        if (day) st.dirtySec += dt * this.tables.filter((t) => t.dirty > 0).length;
        st.slotT -= dt; if (st.slotT <= 0) { st.slotT = 0.8; this.refreshSlots(); }
      }
      this.woks.forEach((w) => this.stepWok(w, dt));
      if (this.fryer) this.stepFryer(this.fryer, dt);
      st.hintT -= dt;
      if (st.hintT <= 0 && !st.over) {
        st.hintT = 0.25;
        if (!this.lessonDone) this.updateHints();
        if (day) {
          const need = cfg.adPatienceLeft > 0 && this.parties.some((p) => p.state === 'wait' && p.pat / p.patMax < 0.45);
          if (need !== this.adBtn.visible) { this.adBtn.setVisible(need); if (need) this.tweens.add({ targets: this.adBtn, scale: { from: 0.6, to: 1 }, duration: 220, ease: 'Back.out' }); }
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
          w.burnt = true; this.st.burnt++; Sfx.burnt();
          this.floatTxt('燒焦了！', w.x, w.y - 100, '#ff5a4f'); this.sparks.explode(30, w.x, w.y);
          w.warn.setVisible(false); w.glow.setAlpha(0); this.drawPips(w);
        }
        const p = f.p, im = w.imgs;
        const rawA = 1 - clamp((p - 0.2) / 0.8, 0, 1);
        const burnA = clamp((p - f.pEnd) / (f.pBurn - f.pEnd), 0, 1);
        im.raw.setAlpha(rawA); im.ok.setAlpha((1 - rawA) * (1 - burnA)); im.burnt.setAlpha(burnA);
        if (p >= 1 && p <= f.pEnd && Math.random() < dt * 5) this.glitter.explode(2, w.x + rnd(-50, 50), w.y - 30 + rnd(-15, 15));
        if (f.wokhei) { w.glow.setAlpha(0.45 + 0.3 * Math.sin(this.st.time * 8)); if (Math.random() < dt * 8) this.goldDust.explode(1, w.x + rnd(-50, 50), w.y - 40); }
        const stf = p < 0.5 ? 280 : p < 1 ? 140 : 70;
        if (!w.steam.emitting) w.steam.start(); w.steam.setFrequency(stf);
        const smoky = scorch || p > f.pEnd + (f.pBurn - f.pEnd) * 0.3;
        if (smoky && !w.smoke.emitting) w.smoke.start(); if (!smoky && w.smoke.emitting) w.smoke.stop();
        if (smoky) w.smoke.setFrequency(scorch ? 120 : 90);
        const warnOn = f.stick >= 0.75 || p > f.pEnd;
        w.warn.setText(p > f.pEnd ? '快起鍋！' : '快翻鍋！');
        w.warn.setVisible(warnOn); if (warnOn) w.warn.setAlpha(0.5 + 0.5 * Math.sin(this.st.time * 18));
        const bw = 170 * w.sz; this.drawBar(w.bar, w.x - bw / 2, w.y + 98 * w.sz, bw, p, f.pEnd, f.pBurn);
        w.snd.set(clamp(0.35 + 0.35 * fire + (scorch ? 0.3 : 0), 0, 1));
      } else {
        w.flashT += dt;
        const on = Math.floor(w.flashT * 6) % 2 === 0;
        w.wokImg.setTint(on ? 0xff4d4d : 0xffffff); if (w.imgs) w.imgs.burnt.setAlpha(1);
        if (!w.smoke.emitting) w.smoke.start(); w.smoke.setFrequency(45);
        if (Math.random() < dt * 1.5) this.sparks.explode(12, w.x, w.y);
        w.snd.set(0.25);
      }
    }
    stepFryer(fr, dt) {
      const f = fr.food, ft = this.cfg.fryTemp || 0;
      const target = 0.7;
      if (fr.state === 'frying') fr.temp += (target - fr.temp) * dt * (0.22 + 0.2 * ft);
      else fr.temp += (0.74 - fr.temp) * dt * 0.5;
      // 油溫計
      const g = fr.gauge, gx = fr.potX - 112 * fr.sz, gy = fr.potY - 64 * fr.sz, gh = 120 * fr.sz;
      g.clear(); g.fillStyle(0x000000, 0.55); g.fillRoundedRect(gx - 9, gy - 6, 18, gh + 12, 9);
      g.fillStyle(0x3b82f6, 1); g.fillRect(gx - 5, gy + gh * 0.45, 10, gh * 0.55);
      g.fillStyle(0x22c55e, 1); g.fillRect(gx - 5, gy + gh * 0.15, 10, gh * 0.3);
      g.fillStyle(0xef4444, 1); g.fillRect(gx - 5, gy, 10, gh * 0.15);
      g.fillStyle(0xffffff, 1); g.fillRect(gx - 12, gy + gh * (1 - fr.temp) - 2, 24, 5);
      if (!f) { fr.snd.set(0); return; }
      const im = fr.imgs;
      if (fr.state === 'frying' && !fr.burnt) {
        const speed = 0.55 + 0.9 * fr.temp;
        f.p += (dt / f.t) * speed * (this.cfg.cookMul || 1);
        fr.bubbles.setFrequency(Math.round(120 - 90 * fr.temp), 2);
        if (Math.random() < dt * 3) this.oil.explode(2, fr.potX + rnd(-50, 50), fr.potY - 50);
        if (f.p >= f.pBurn) { fr.burnt = true; this.st.burnt++; Sfx.burnt(); this.floatTxt('炸焦了！', fr.x, fr.y - 120, '#ff5a4f'); fr.bImg.setTint(0x777777); this.fryUp(); }
        fr.snd.set(0.6 + 0.4 * fr.temp);
      } else fr.snd.set(0);
      const p = f.p, rawA = 1 - clamp((p - 0.2) / 0.8, 0, 1), burnA = fr.burnt ? 1 : clamp((p - f.pEnd) / (f.pBurn - f.pEnd), 0, 1);
      im.raw.setAlpha(rawA); im.ok.setAlpha((1 - rawA) * (1 - burnA)); im.burnt.setAlpha(burnA);
      const bw = 170 * fr.sz; this.drawBar(fr.bar, fr.potX - bw / 2 + 20 * fr.sz, fr.potY + 92 * fr.sz, bw, p, f.pEnd, f.pBurn);
      fr.tip.setText(fr.state === 'up' && p >= 0.8 && !fr.burnt ? (f.shakes < 3 ? `甩油 ${f.shakes}/3` : '可以裝盤') : fr.state === 'frying' && p >= 1 && p <= f.pEnd ? '起鍋！' : '');
    }
    closeDay(msg) {
      const st = this.st; if (st.over) return; st.over = true; this.clearHint();
      Sfx.bell(); this.banner(msg, '#ffd166');
      [...this.parties].forEach((p) => { if (p.state === 'wait' || p.state === 'browse') this.partyLeave(p, false); });
      [...this.queue].forEach((p) => this.partyLeave(p, false)); this.queue = [];
      this.time.delayedCall(1700, () => {
        st.closed = true;
        this.woks.forEach((w) => w.snd.set(0)); if (this.fryer) this.fryer.snd.set(0);
        Sfx.ambience(false);
        const rating = D.rate(st);
        this.cb.onEnd && this.cb.onEnd({ rating, ordered: st.ordered, food: st.food, inOrder: st.inOrder, pets: st.pets, avgWait: rating.avgWait, earned: st.earned, served: st.served, perfect: st.perfect, burnt: st.burnt, lost: st.lost, xp: st.xp, maxCombo: st.maxCombo, beer: st.beer, season: st.season, tosses: st.tosses, wokhei: st.wokhei, clean: st.clean, fried: st.fried, group6: st.group6, parties: st.totalParties, early: st.time < st.len });
      });
    }
    refillPatience() { this.parties.forEach((p) => { if (p.state === 'wait') p.pat = p.patMax; }); this.queue.forEach((p) => (p.qPat = D.curve.queuePatience)); this.floatTxt('客人耐心回滿！', W / 2, this.L.kTop - 220, '#4ade80', 32); Sfx.cheers(); }
  }

  // ===================== 對外介面 =====================
  const NMPlay = (window.NMPlay = {
    ready: false, game: null,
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
    },
    scene() { return NMPlay.game && NMPlay.game.scene.getScene('Play'); },
    start(cfg, cb) {
      const g = NMPlay.game;
      if (g.scene.isActive('Play') || g.scene.isPaused('Play')) g.scene.stop('Play');
      g.scene.start('Play', { cfg, cb });
    },
    pause() { const s = NMPlay.scene(); if (s && s.sys.isActive()) { s.paused = true; NMPlay.game.scene.pause('Play'); s.woks && s.woks.forEach((w) => w.snd.set(0)); s.fryer && s.fryer.snd.set(0); } },
    resume() { const s = NMPlay.scene(); if (s) { s.paused = false; NMPlay.game.scene.resume('Play'); } },
    stop() { const g = NMPlay.game; if (g && (g.scene.isActive('Play') || g.scene.isPaused('Play'))) g.scene.stop('Play'); },
    setSpeed(x) { const s = NMPlay.scene(); if (s) { s.timeScale = x; s.time.timeScale = x; s.tweens.timeScale = x; } },
  });
})();
