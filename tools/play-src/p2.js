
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
