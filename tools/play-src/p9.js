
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
