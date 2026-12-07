
  // ===================== v6：洗碗（乾淨盤子有限）、特殊日事件（停電）、生啤拉霸、整桌乾杯 =====================
  Object.assign(Play.prototype, {
    // ---------- 洗碗 ----------
    buildV6() {
      const cfg = this.cfg, L = this.L, day = this.mode === 'day';
      this.dishes = null; this.outage = 0; this.outageDone = false;
      if (day && cfg.platesOn) {
        const P = D.PLATES, cap = P.base + this.tables.length + P.perDw * (cfg.dishwasher || 0);
        this.dishes = { clean: cap, cap, dirty: 0, washT: 0 };
        // 垃圾桶往右縮，空出位置放洗碗槽
        const b = this.tools.bin; b.x = W - 38; b.img.setPosition(b.x, L.counterY); fitTo(b.img, 62, 70);
        this.binRect = new Phaser.Geom.Rectangle(W - 72, L.passTop, 72, L.passH);
        const sx = W - 110, sy = L.counterY + 4;
        const c = this.add.container(sx, sy).setDepth(41);
        const g = this.add.graphics();
        g.fillStyle(0x6b7783, 1); g.fillRoundedRect(-34, -16, 68, 40, 8);
        g.fillStyle(0x9fd3f0, 1); g.fillRoundedRect(-28, -10, 56, 28, 6);
        g.lineStyle(3, 0x2b1a10, 1); g.strokeRoundedRect(-34, -16, 68, 40, 8);
        g.fillStyle(0xc0c8d0, 1); g.fillRect(16, -34, 6, 20); g.fillRect(4, -36, 18, 6);   // 水龍頭
        const stack = this.add.container(0, 0);
        const sign = this.add.graphics();
        sign.fillStyle(0xf6f0e2, 1); sign.fillRoundedRect(-38, -44, 52, 22, 5); sign.lineStyle(2, 0xd21a1e, 1); sign.strokeRoundedRect(-38, -44, 52, 22, 5);
        const cleanT = T(this, -12, -33, '', 15, '#d21a1e').setOrigin(0.5);
        const dirtyT = T(this, 0, 32, '', 13, '#fff7e0', { stroke: '#2b1a10', strokeThickness: 3 }).setOrigin(0.5);
        c.add([g, stack, sign, cleanT, dirtyT]);
        const zone = this.add.zone(sx, sy - 6, 76, L.passH).setInteractive().setDepth(61);
        zone.role = { type: 'btn', fn: () => this.washPlate() };
        this.sink = { c, stack, cleanT, dirtyT, x: sx, y: sy, zone };
        this.refreshSink();
      }
      if (day && cfg.event) this.time.delayedCall(900, () => this.banner(`${cfg.event.name}：${cfg.event.fx}`, '#fff7e0'));
    },
    refreshSink() {
      const s = this.sink, d = this.dishes; if (!s || !d) return;
      s.cleanT.setText(`淨盤 ${d.clean}`); s.cleanT.setColor(d.clean <= 1 ? '#8e1013' : '#d21a1e');
      s.dirtyT.setText(d.dirty ? `髒 ${d.dirty}　點我洗` : '洗碗槽');
      s.stack.removeAll(true);
      for (let i = 0; i < Math.min(6, d.dirty); i++) s.stack.add(this.add.ellipse(-8 + (i % 2) * 6, 6 - i * 4, 34, 11, 0xf3efe6).setStrokeStyle(2, 0x8a7a60));
    },
    washPlate(auto) {
      const d = this.dishes; if (!d) return;
      const lady = auto === 'lady';
      if (d.dirty <= 0) { if (!auto) this.say('沒有髒盤子', this.sink.x, this.sink.y - 60); return; }
      d.dirty--; d.clean++; this.st.washed = (this.st.washed || 0) + 1;
      if (!auto) { Sfx.wipe && Sfx.wipe(); this.tweens.add({ targets: this.sink.c, scale: { from: 1.1, to: 1 }, duration: 140 }); }
      else if (lady) {
        this.floatTxt('阿姨洗碗', this.sink.x, this.sink.y - 56, '#fff7e0', 22);
        this.tweens.add({ targets: this.sink.c, scale: { from: 1.08, to: 1 }, duration: 140 });
      }
      this.glitter.explode((auto && !lady) ? 3 : lady ? 5 : 8, this.sink.x, this.sink.y - 4);
      this.markHint('wash'); this.refreshSink();
    },
    // 裝盤前：要有乾淨的盤子（二廚／機器 silent）
    havePlate(silent) {
      const d = this.dishes; if (!d) return true;
      if (d.clean > 0) { d.clean--; this.refreshSink(); return true; }
      if (!silent) { this.say('沒有乾淨的盤子！點洗碗槽洗碗', this.sink.x - 60, this.sink.y - 70); this.tweens.add({ targets: this.sink.c, x: { from: this.sink.x - 6, to: this.sink.x }, duration: 60, repeat: 3 }); }
      this.st.noPlate = (this.st.noPlate || 0) + 1;
      return false;
    },
    plateOut(table) { if (this.dishes && table) table.plates = (table.plates || 0) + 1; },
    platesBack(table) { if (!this.dishes || !table || !table.plates) return; this.dishes.dirty += table.plates; table.plates = 0; this.refreshSink(); },
    plateDirty() { if (!this.dishes) return; this.dishes.dirty++; this.refreshSink(); },
    stepV6(dt) {
      const cfg = this.cfg, st = this.st, d = this.dishes;
      if (d && cfg.dishwasher) {
        d.washT += dt; const per = D.PLATES.autoSec[Math.min(3, cfg.dishwasher)];
        if (d.dirty > 0 && d.washT >= per) { d.washT = 0; this.washPlate(true); } else if (!d.dirty) d.washT = 0;
      }
      // 清潔阿姨洗碗：比同級洗碗機慢、獨立計時，可和洗碗機疊加；沒開盤子系統（練習／第 1–2 天）時 d 為空
      if (d && cfg.helper) {
        d.ladyWashT = (d.ladyWashT || 0) + dt;
        const ladyPer = D.PLATES.ladySec[Math.min(3, cfg.helper)];
        if (d.dirty > 0 && d.ladyWashT >= ladyPer) { d.ladyWashT = 0; this.washPlate('lady'); } else if (!d.dirty) d.ladyWashT = 0;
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

    // ---------- 生啤拉霸：按住倒、在泡沫線放開 ----------
    buildDraft(pos) {
      if (!pos || this.mode !== 'day' && !this.cfg.menu.includes('beer')) return;
      const x = pos.x, y = pos.y, h = Math.min(pos.h, 170), w = Math.min(pos.w, 110);
      const g = this.add.graphics().setDepth(40);
      g.fillStyle(0xf6f0e2, 1); g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 12); g.lineStyle(4, 0x263ab6, 1); g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 12);
      g.fillStyle(0x9aa5b1, 1); g.fillRect(x - 26, y - h / 2 + 10, 52, 16); g.fillRect(x - 4, y - h / 2 + 26, 8, 16);   // 龍頭
      g.fillStyle(0xd21a1e, 1); g.fillRoundedRect(x + 8, y - h / 2 + 2, 14, 30, 4);   // 拉霸把手
      const mugTop = y - h / 2 + 50, mugH = h - 82, mugW = 46;
      const glass = this.add.graphics().setDepth(42);
      const fill = this.add.graphics().setDepth(41);
      glass.lineStyle(3, 0x2b1a10, 1); glass.strokeRect(x - mugW / 2, mugTop, mugW, mugH); glass.strokeRoundedRect(x + mugW / 2, mugTop + 10, 12, mugH - 24, 5);
      // 泡沫線（完美區）
      const P = D.DRAFT, band = this.add.graphics().setDepth(43);
      band.fillStyle(0x4ade80, 0.35); band.fillRect(x - mugW / 2 - 6, mugTop + mugH * (1 - P.perfect[1]), mugW + 12, mugH * (P.perfect[1] - P.perfect[0]));
      const lbl = T(this, x, y + h / 2 - 14, '生啤 按住倒', 15, '#263ab6').setOrigin(0.5).setDepth(44);
      const zone = this.add.zone(x, y, w, h).setInteractive().setDepth(61);
      const tap = { x, y, mugTop, mugH, mugW, fill, lbl, f: 0, pouring: false };
      zone.role = { type: 'hold', down: () => this.pourStart(), up: () => this.pourEnd() };
      this.draft = tap; this.drawDraft();
      this.markV6Tex();
    },
    markV6Tex() {
      if (this.textures.exists('draft_mug')) return;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xf2a516, 1); g.fillRect(6, 20, 52, 76); g.fillStyle(0xfffbea, 1); g.fillRoundedRect(2, 4, 60, 22, 10);
      g.lineStyle(4, 0x2b1a10, 1); g.strokeRect(6, 14, 52, 82); g.strokeRoundedRect(58, 30, 16, 48, 6);
      g.generateTexture('draft_mug', 80, 100); g.destroy();
    },
    drawDraft() {
      const t = this.draft; if (!t) return;
      const g = t.fill; g.clear();
      const f = Math.min(1.08, t.f), hh = t.mugH * Math.min(1, f);
      const foam = Math.min(hh, t.mugH * 0.16 + (f > 1 ? 10 : 0));
      g.fillStyle(0xf2a516, 1); g.fillRect(t.x - t.mugW / 2 + 2, t.mugTop + t.mugH - hh, t.mugW - 4, hh);
      g.fillStyle(0xfffbea, 1); g.fillRect(t.x - t.mugW / 2 + 2, t.mugTop + t.mugH - hh, t.mugW - 4, foam);
      if (t.pouring) { g.fillStyle(0xf2a516, 0.9); g.fillRect(t.x - 2, t.mugTop - 10, 4, t.mugH - hh + 10); }
    },
    pourStart() {
      const t = this.draft; if (!t || this.st.over) return;
      if (!this.beerSlots.some((b) => !b.state)) { this.say('出餐位滿了，先端啤酒', t.x, t.y - 100); return; }
      t.pouring = true; t.f = 0; this.holdR = { up: () => this.pourEnd() };
      Sfx.pop && Sfx.pop();
    },
    pourEnd() {
      const t = this.draft; if (!t || !t.pouring) return;
      t.pouring = false;
      const P = D.DRAFT, f = t.f; t.f = 0; this.drawDraft();
      if (f < 0.35) return;
      if (f > P.ok[1]) { this.floatTxt('滿出來了！', t.x, t.y - 110, '#ffb3a8', 24); this.mistake && this.mistake('beer', 'waste'); return; }
      const q = f >= P.perfect[0] && f <= P.perfect[1] ? 'perfect' : f >= P.ok[0] ? 'ok' : 'low';
      const b = this.beerSlots.find((s) => !s.state); if (!b) return;
      b.state = 'open'; b.draft = q;
      b.img = this.add.image(b.x, b.y - 8, 'draft_mug').setDepth(44); b.img.setScale(120 / b.img.height); this.addToView('drinks', b.img);
      this.tweens.add({ targets: b.img, x: { from: t.x, to: b.x }, duration: 220, ease: 'Quad.out' });
      this.foam.explode(q === 'perfect' ? 30 : 10, t.x, t.mugTop);
      this.floatTxt(q === 'perfect' ? '完美泡沫線！' : q === 'ok' ? '還可以' : '泡沫太少…', t.x, t.y - 110, q === 'perfect' ? '#4ade80' : '#fff7e0', 26);
      if (q === 'perfect') this.st.draftPerfect = (this.st.draftPerfect || 0) + 1;
      this.markHint('draft');
    },
    stepDraft(dt) {
      const t = this.draft; if (!t || !t.pouring) return;
      t.f += dt / D.DRAFT.fillSec; this.drawDraft();
      if (t.f > 1.12) this.pourEnd();
    },

    // ---------- 整桌乾杯：一桌的飲料在幾秒內送齊 ----------
    drinkServed(party, table) {
      if (this.mode !== 'day') return;
      const drinksIdx = party.order.map((o, i) => ((o === 'beer' || (D.DISH[o] && D.DISH[o].drink)) ? i : -1)).filter((i) => i >= 0);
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
        party.members.forEach((m, i) => this.tweens.add({ targets: m, y: m.y - 10, duration: 160, yoyo: true, repeat: 1, delay: i * 60 }));
      });
    },
  });
