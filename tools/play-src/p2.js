
    // ---------- 料理台（v4：不鏽鋼中式料理台、出菜檯、分頁：炒鍋／炸物／飲料） ----------
    buildKitchen() {
      const L = this.L, cfg = this.cfg;
      const g = this.add.graphics().setDepth(5);
      // 點單列（木頭橫桿）
      g.fillStyle(0x2a1810, 1); g.fillRect(0, L.tkTop, W, L.tkH);
      g.fillStyle(0x6b3a1f, 1); g.fillRect(0, L.tkTop, W, 10);
      g.fillStyle(0x8f5530, 1); g.fillRect(0, L.tkTop, W, 4);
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
      // 出菜盤
      const np = cfg.plates || 2;
      this.plates = Array.from({ length: np }, (_, i) => {
        const x = 70 + i * 122, y = L.counterY + 4;
        const img = this.add.image(x, y, 'plate').setDisplaySize(116, 72).setDepth(40);
        const zone = this.add.zone(x, y - 4, 120, L.passH).setInteractive().setDepth(60);
        zone.role = { type: 'plate', i };
        return { i, x, y, img, zone, dish: null, food: null, lbl: null };
      });
      // 垃圾桶（所有分頁共用）
      this.tools = {};
      const binImg = fitTo(this.add.image(W - 60, L.counterY, 'bin'), 80, 86).setDepth(40);
      this.tools.bin = { k: 'bin', x: W - 60, y: L.counterY, img: binImg };
      this.binRect = new Phaser.Geom.Rectangle(W - 120, L.passTop, 120, L.passH);

      // 分頁與各分頁內容
      this.menuIngs = [...new Set(cfg.menu.map((k) => D.DISH[k].ing).filter(Boolean))];
      this.boxSlots = []; this.seasonSlots = []; this.bins = [];
      this.views = {}; this.tabList = [];
      const has = (st) => cfg.menu.some((k) => D.DISH[k].station === st);
      const wantWok = (cfg.nWoks === undefined ? 1 : cfg.nWoks) > 0;
      const wantFry = !!cfg.fryer;
      const wantDrinks = cfg.menu.includes('beer');
      this.woks = []; this.fryer = null; this.beerSlots = [];
      if (wantWok) this.buildView('wok', () => this.buildWokView());
      if (wantFry) this.buildView('fryer', () => this.buildFryView());
      if (wantDrinks) this.buildView('drinks', () => this.buildDrinkView());
      this.buildTabs();
      const first = wantWok && (has('wok') || !wantFry) ? 'wok' : wantFry ? 'fryer' : 'drinks';
      this.switchView(first, true);
    }
    // 把建立期間新增的物件記到某個分頁
    buildView(id, fn) {
      const n0 = this.children.list.length;
      fn();
      this.views[id] = { objs: this.children.list.slice(n0) };
    }
    addToView(id, obj) { const v = this.views[id]; if (!v) return; v.objs.push(obj); if (this.view !== id) { obj._was = true; obj._vOff = true; obj.setVisible(false); if (obj.input) obj.input.enabled = false; } }
    switchView(id, quiet) {
      if (!this.views[id]) return;
      this.view = id;
      Object.entries(this.views).forEach(([k, v]) => {
        const on = k === id;
        // 關掉時記住原本是否可見，打開時還原（避免把「快翻鍋！」之類的提示誤打開）
        v.objs.forEach((o) => {
          if (!o.active) return;
          if (o.setVisible) { if (!on) { if (o._vOff !== true) { o._was = o.visible; o._vOff = true; } o.setVisible(false); } else { if (o._vOff) { o.setVisible(o._was !== false); o._vOff = false; } } }
          if (o.input) o.input.enabled = on;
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
      const c = this.add.container(x, y).setDepth(40);
      const bg = this.add.graphics();
      if (isTank) {
        bg.fillStyle(0x0b3d5c, 1); bg.fillRoundedRect(-w / 2, -h / 2, w, h, 16);
        bg.fillStyle(0x3a9bd1, 0.85); bg.fillRoundedRect(-w / 2 + 6, -h / 2 + 14, w - 12, h - 44, 10);
        bg.fillStyle(0xffffff, 0.25); bg.fillRect(-w / 2 + 10, -h / 2 + 18, 8, h - 54);
      } else {
        bg.fillStyle(0xfff3d6, 1); bg.fillRoundedRect(-w / 2, -h / 2, w, h, 16);
        bg.fillStyle(0xd9c7a3, 1); bg.fillRoundedRect(-w / 2 + 8, -h / 2 + 10, w - 16, h - 46, 10);
      }
      bg.lineStyle(4, 0x3a1606, 1); bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
      c.add(bg);
      // 圖片：跟拖曳時、下鍋時是同一張（水族箱裡的海鮮也一樣，不會變樣）
      const tex = item.kind === 'ing' ? `${k}_raw` : k;
      const im = this.add.image(0, -12, tex); im.setScale(Math.min((w - 26) / im.width, (h - 56) / im.height)); c.add(im);
      const name = item.kind === 'ing' ? D.ING[k].name : item.kind === 'season' ? D.SEASON[k].name : '沙拉油';
      const lbl = T(this, 0, h / 2 - 18, name, name.length > 4 ? 15 : 18, isTank ? '#ffffff' : '#3a1606', isTank ? {} : { stroke: '#fff3d6', strokeThickness: 2 }).setOrigin(0.5);
      c.add(lbl);
      if (item.kind === 'oil') {
        const cap = T(this, 0, -h / 2 + 18, view === 'fryer' ? '加分\n拉高油溫' : '火力全開\n加快熟・防黏鍋', 13, '#ffffff', { backgroundColor: '#c1121f', padding: { x: 4, y: 2 }, strokeThickness: 0, align: 'center' }).setOrigin(0.5); im.y += 10; im.setScale(im.scaleX * 0.85);
        c.add(cap);
      }
      if (isTank) {
        const bub = this.add.particles(0, 0, 'dot', { x: { min: -w / 2 + 14, max: w / 2 - 14 }, y: h / 2 - 40, speedY: { min: -40, max: -20 }, scale: { start: 0.25, end: 0.1 }, alpha: { start: 0.8, end: 0 }, lifespan: 1400, frequency: 500, tint: 0xe0f4ff });
        c.add(bub);
      }
      const zone = this.add.zone(x, y, w, h).setInteractive().setDepth(62);
      const slot = { k, kind: item.kind, x, y, w, h, c, zone, view, img: im, lbl };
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
    buildWokView() {
      const cfg = this.cfg;
      const items = D.trayFor(cfg.menu, 'wok');
      if (!items.some((i) => i.kind === 'oil')) items.unshift({ kind: 'oil', k: 'oil' });
      const tanks = items.filter((i) => i.kind === 'ing' && D.ING[i.k].box === 'tank');
      const others = items.filter((i) => !tanks.includes(i));
      const nBottom = Math.min(3, Math.max(0, items.length - 6));
      const G = this.binGrid(nBottom);
      const slots = [...G.pos, ...G.bottom];
      const order = [];
      // 海鮮優先放下排（像水族箱），其餘放兩側
      const bottomIdx = G.bottom.map((_, j) => 6 + j), colIdx = G.pos.map((_, j) => j);
      tanks.forEach((it) => order.push([it, bottomIdx.length ? bottomIdx.shift() : colIdx.pop()]));
      others.forEach((it) => order.push([it, colIdx.length ? colIdx.shift() : bottomIdx.shift()]));
      order.forEach(([it, idx]) => { if (idx !== undefined) this.makeBin(it, slots[idx], 'wok'); });
      const nw = cfg.nWoks === undefined ? 1 : cfg.nWoks;
      const kinds = Array.from({ length: nw }, () => 'wok');
      const S = this.layoutStations(kinds, G.stTop, G.stBot);
      kinds.forEach((_, i) => this.woks.push(this.makeWok(i, S.pos[i].x, S.pos[i].y, S.sz)));
    }
    buildFryView() {
      const items = D.trayFor(this.cfg.menu, 'fryer');
      if (!items.some((i) => i.kind === 'oil')) items.push({ kind: 'oil', k: 'oil' });
      if (!items.some((i) => i.kind === 'season')) items.splice(items.length - 1, 0, { kind: 'season', k: 'pepsalt' });
      const G = this.binGrid(0);
      items.slice(0, 6).forEach((it, i) => this.makeBin(it, G.pos[i], 'fryer'));
      const S = this.layoutStations(['fryer'], G.stTop, G.stBot);
      this.fryer = this.makeFryer(S.pos[0].x - 10, S.pos[0].y, Math.min(1.25, S.sz * 1.05));
    }
    buildDrinkView() {
      const L = this.L, cfg = this.cfg;
      const G = this.binGrid(0);
      const crate = this.makeBin({ kind: 'tool', k: 'crate' }, G.pos[0], 'drinks');
      crate.lbl.setText('啤酒箱'); crate.zone.role.item = 'beer'; crate.k = 'beer'; this.tools.beer = crate;
      const op = G.pos[3];
      const ob = this.add.graphics().setDepth(40);
      ob.fillStyle(0xfff3d6, 1); ob.fillRoundedRect(op.x - op.w / 2, op.y - op.h / 2, op.w, op.h, 16); ob.lineStyle(4, 0x3a1606, 1); ob.strokeRoundedRect(op.x - op.w / 2, op.y - op.h / 2, op.w, op.h, 16);
      this.openerHome = { x: op.x, y: op.y - 10 };
      this.opener = this.add.image(op.x, op.y - 10, 'opener').setDepth(45); this.opener.setScale(Math.min(60 / this.opener.width, (op.h - 50) / this.opener.height)).setAngle(-15);
      T(this, op.x, op.y + op.h / 2 - 18, '開瓶器', 18, '#3a1606', { stroke: '#fff3d6', strokeThickness: 2 }).setOrigin(0.5).setDepth(45);
      const oz = this.add.zone(op.x, op.y, op.w, op.h).setInteractive().setDepth(61);
      oz.role = { type: 'src', item: 'opener' };
      // 啤酒出餐位（大）
      const nb = cfg.beerSlots || 1, cy = (L.workTop + L.workBot) / 2 + 10;
      const sp = Math.min(150, (W - 300) / Math.max(1, nb));
      this.beerSlots = Array.from({ length: nb }, (_, i) => {
        const x = W / 2 + (i - (nb - 1) / 2) * sp, y = cy;
        const ring = this.add.ellipse(x, y + 60, 110, 30, 0x000000, 0.25).setDepth(40);
        const zone = this.add.zone(x, y, Math.min(140, sp), 220).setInteractive().setDepth(60);
        zone.role = { type: 'beerslot', i };
        return { i, x, y, ring, zone, state: null, img: null };
      });
      T(this, W / 2, L.workTop + 26, '啤酒：放上檯 → 開瓶 → 端給客人', 18, '#3a1606', { stroke: '#e5e7eb', strokeThickness: 3 }).setOrigin(0.5).setDepth(41);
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
        const ic = this.add.image(0, -12, t.icon); ic.setScale(Math.min(52 / ic.width, 44 / ic.height));
        const lb = T(this, 0, 26, open ? t.name : t.roadmap ? '即將推出' : '未解鎖', open ? 17 : 13, '#fff3d6').setOrigin(0.5);
        const badge = this.add.container(tw / 2 - 26, -26);
        const bc = this.add.circle(0, 0, 14, 0xef4444).setStrokeStyle(3, 0xffffff);
        const bt = T(this, 0, 0, '', 15, '#fff', { strokeThickness: 0 }).setOrigin(0.5);
        badge.add([bc, bt]); badge.setVisible(false);
        c.add([bg, ic, lb, badge]);
        if (!open) { ic.setAlpha(0.35); lb.setAlpha(0.6); }
        const tab = { id: t.id, x, y, c, open, badge, bt, n: 0,
          draw: () => { bg.clear(); const on = this.view === t.id; bg.fillStyle(on ? 0xffd166 : 0x000000, on ? 1 : 0.25); bg.fillRoundedRect(-tw / 2 + 6, -L.tabH / 2 + 8, tw - 12, L.tabH - 14, 14); lb.setColor(on ? '#3a1606' : '#fff3d6'); lb.setStroke(on ? '#ffd166' : '#3a1606', on ? 0 : 3); } };
        tab.draw();
        const zone = this.add.zone(x, y, tw - 4, L.tabH).setInteractive().setDepth(192);
        zone.role = { type: 'btn', fn: () => { if (open) this.switchView(t.id); else this.say(t.roadmap ? '這個料理台還在準備中！' : '到商店購買後解鎖', x, L.tabTop - 30); } };
        this.tabList.push(tab);
      });
    }
    // 分頁上的紅點：那個料理台有幾道菜要做
    refreshTabBadges() {
      const need = { wok: 0, fryer: 0, drinks: 0 };
      this.parties.forEach((p) => p.state === 'wait' && p.order.forEach((o, k) => { if (p.got[k]) return; const d = D.DISH[o]; need[d.beer ? 'drinks' : d.station]++; }));
      const alert = { wok: this.woks.some((w) => w.burnt || (w.food && w.food.p > w.food.pEnd)), fryer: !!(this.fryer && this.fryer.food && (this.fryer.burnt || this.fryer.food.p > this.fryer.food.pEnd)) };
      this.tabList.forEach((t) => {
        const n = need[t.id] || 0, a = alert[t.id] && this.view !== t.id;
        t.badge.setVisible(t.open && (n > 0 || a)); t.bt.setText(a ? '!' : String(n));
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
