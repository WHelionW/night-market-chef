
  // ===================== v4b 升級：幫手、裝飾、飲料、付款（資料在 data.js 的 NM.UPGRADES） =====================
  Object.assign(Play.prototype, {
    buildUpgrades() {
      const cfg = this.cfg, L = this.L;
      this.U = { npcs: [], cook: null, mach: null, waiterT: 2, busyPlates: new Set() };
      if (this.mode !== 'day') return;
      // 招財貓（裝飾：揮手）
      if (cfg.luckycat) {
        const c = fitTo(this.add.image(W / 2 + 90, L.hud + 52, 'luckycat'), 40 + 6 * cfg.luckycat, 56 + 8 * cfg.luckycat).setDepth(4);
        this.tweens.add({ targets: c, angle: { from: -5, to: 5 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
      // 幸運紅燈籠：背景燈籠發出暖光
      if (cfg.lantern) { const g = this.add.rectangle(W / 2, L.hud + 60, W, 90, 0xff6a3d, 0.08 * cfg.lantern).setDepth(2).setBlendMode('ADD'); this.tweens.add({ targets: g, alpha: { from: 0.6, to: 1 }, duration: 1400, yoyo: true, repeat: -1 }); }
      if (cfg.rice) { const r = fitTo(this.add.image(W / 2 - 90, L.hud + 56, 'ricecooker'), 52, 52).setDepth(4); this.tweens.add({ targets: r, y: r.y - 2, duration: 700, yoyo: true, repeat: -1 }); }
      if (cfg.cardpay) fitTo(this.add.image(W - 30, L.stallBot - 24, 'cardpay'), 56, 40).setDepth(24);
      if (cfg.cashier) { const c = fitTo(this.add.image(W - 22, L.floorY + 8, 'h_cashier'), 70, L.seatH * 0.92).setOrigin(0.5, 1).setDepth(29); this.U.cashierImg = c; }
      if (cfg.waiter) { this.U.waiter = fitTo(this.add.image(-60, L.floorY + 8, 'h_waiter'), 90, L.seatH * 0.95).setOrigin(0.5, 1).setDepth(33); }
      // 二廚：接手最後一口炒鍋
      if (cfg.cook2 && this.woks.length >= 2) {
        const w = this.woks[this.woks.length - 1]; w.npc = true;
        const allow = D.COOK2_DISHES[Math.min(cfg.cook2, D.COOK2_DISHES.length) - 1].filter((k) => cfg.menu.includes(k));
        const im = fitTo(this.add.image(w.x + 70, w.y + 40, 'h_cook2'), 110, 170).setDepth(48).setOrigin(0.5, 1);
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
      this.parties.forEach((p) => { if (p.state !== 'wait') return; p.order.forEach((o, i) => { if (!p.got[i] && allow.includes(o)) want[o] = (want[o] || 0) + 1; }); });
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
      c.t += dt; c.bar.width = 100 * Math.min(1, c.t / c.T) * (c.kind === 'mach' ? 0.72 : 1);
      if (c.kind === 'cook' && c.t > c.T * 0.5) c.food.setTexture(`${D.DISH[c.key].ing}_ok`);
      if (c.t < c.T) return;
      const p = this.plates.find((q) => !q.dish); if (!p) return; // 等空盤
      const d = D.DISH[c.key], r = Math.random();
      // 二廚：偶爾失手；料理機：穩定但普通。都沒有鍋氣
      const q = c.kind === 'mach' ? '普通' : r < 0.5 ? '完美' : r < 0.8 ? '過熟' : '半熟';
      this.putOnPlate(p, { key: c.key, ing: d.ing, season: d.season, q, tosses: 2, wokhei: false, img: D.dishImg(d), by: c.kind });
      this.floatTxt(c.kind === 'mach' ? '機器出菜' : q === '完美' ? '二廚出菜' : '二廚手滑…', p.x, p.y - 70, c.kind === 'mach' ? '#93c5fd' : '#fde68a', 22);
      c.key = null; this.tweens.killTweensOf(c.im); c.im.setAngle(0); if (c.food) c.food.setVisible(false); c.bar.width = 0;
    },
    stepUpgrades(dt) {
      const cfg = this.cfg, U = this.U; if (!U || this.mode !== 'day') return;
      this.stepWorker(U.cook, dt); this.stepWorker(U.mach, dt);
      // 收錢／收桌
      this.tables.forEach((t) => {
        if (t.dirty <= 0) { t.upT = 0; return; }
        t.upT = (t.upT || 0) + dt;
        if (t.cash) {
          const lim = cfg.cashier >= 2 ? 0.3 : cfg.cashier ? 1.5 : cfg.cardpay ? 3 : 1e9;
          if (t.upT >= lim) { const v = t.cash; t.cash = null; this.addMoney(v, t.x, this.L.tableY - 40, `${cfg.cashier ? '收銀員' : '刷卡'} +$${v}`); if (t.mess) t.mess.list.filter((o) => o.texture && o.texture.key === 'coin' || o.text).forEach((o) => o.setVisible(false)); }
        }
        const clr = cfg.cashier >= 2 ? 0.6 : cfg.dishwasher >= 2 ? 2 : cfg.dishwasher ? 5 : 1e9;
        if (t.upT >= clr) this.cleanTable(t, true);
      });
      // 外場工讀生：把裝好盤的菜送到對的那桌
      if (U.waiter && !U.waiterBusy) {
        U.waiterT -= dt;
        if (U.waiterT <= 0) {
          U.waiterT = 4;
          for (const p of this.plates) {
            if (!p.dish || p.dish.unknown) continue;
            const party = this.parties.find((x) => x.state === 'wait' && x.order.some((o, i) => o === p.dish.key && !x.got[i]));
            if (!party) continue;
            const t = this.tables[party.t]; U.waiterBusy = true; const wt = U.waiter;
            this.tweens.add({ targets: wt, x: t.x + 60, duration: 600, ease: 'Sine.inOut', onComplete: () => {
              if (p.dish) this.serve(t, p.dish, () => this.clearPlate(p), p);
              this.tweens.add({ targets: wt, x: -60, duration: 700, delay: 200, onComplete: () => (U.waiterBusy = false) });
            } });
            break;
          }
        }
      }
      // 冰箱補貨
      if (this.restockT > 0) {
        this.restockT -= dt;
        if (this.restockT <= 0) { this.drinkStock = cfg.drinkStock || 8; this.restockT = 0; this.refreshStockLbl && this.refreshStockLbl(); this.floatTxt('補貨完成！', W - 110, this.L.workTop + 50, '#4ade80', 22); }
      }
      // 精釀生啤機：自動把開好的啤酒端給點了啤酒的客人
      if (cfg.autoBeer && this.beerSlots) {
        this._autoBeerT = (this._autoBeerT || 0.8) - dt;
        if (this._autoBeerT <= 0) {
          this._autoBeerT = 1.2;
          const open = this.beerSlots.find((b) => b.state === 'open');
          if (open) {
            const party = this.parties.find((x) => x.state === 'wait' && x.order.some((o, i) => o === 'beer' && !x.got[i]));
            if (party) this.serve(this.tables[party.t], { key: 'beer', beer: true }, () => this.clearBeer(open), open);
          }
        }
      }
    },
  });
