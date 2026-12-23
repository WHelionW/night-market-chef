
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
        // 店主 07:40：魚缸裡的海瓜子每一顆放大到跟蛤蜊差不多（仍在格子內、不壓到名稱）
        if (k === 'hardclam') im.setScale(im.scaleX * 1.35, im.scaleY * 1.35);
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
