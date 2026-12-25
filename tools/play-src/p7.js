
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
      // 二廚：接手最後一口炒鍋。擁有者 12/24：人物直接放在這口鍋內（原本站在鍋旁、名牌在鍋子上方，鍋子上下排時會蓋住上一排玩家的火力鈕）。
      // 鍋內左半邊是人物，右半邊由上到下是正在炒的菜、「二廚」名牌、進度條；全部限制在這口鍋的翻鍋區內、且不超過上一排火力列的下緣，
      // 圖層也放在火力列之下（就算版面再擠，火力鈕還是在最上面）。
      if (cfg.cook2 && this.woks.length >= 2) {
        const w = this.woks[this.woks.length - 1]; w.npc = true;
        const allow = D.COOK2_DISHES[Math.min(cfg.cook2, D.COOK2_DISHES.length) - 1].filter((k) => cfg.menu.includes(k));
        const HS = D.HEAT_STRIP, z = w.zone, half = z.width / 2, zb = z.y + z.height / 2 - 2;
        const zt = Math.max(z.y - z.height / 2, ...this.woks.filter((q) => !q.npc && q.knob.y < w.y).map((q) => q.knob.y + HS.h / 2 + 8)) + 2;
        const lx = z.x - half / 2, rx = z.x + half / 2;
        const im = this.add.image(lx, zb, 'h_cook2').setOrigin(0.5, 1).setDepth(44);
        const bx = this.opaqueBox('h_cook2'), sc = Math.min(148, zb - zt, (half - 6) * bx.h / bx.w) / bx.h;   // 大小只看鍋子：身高最多 148，放不下就縮到鍋內（不用 fitChar，客人整體縮放改變時他不會跟著變小）
        im.setScale(sc); im.x = lx + (bx.tw / 2 - (bx.x0 + bx.x1 + 1) / 2) * sc; im.y = zb + (bx.th - 1 - bx.y1) * sc;   // 以不透明部分對齊：腳踩鍋底、左半邊置中
        const lb = T(this, rx, 0, '二廚', 22, '#ffffff', { backgroundColor: '#3a1606', padding: { x: 6, y: 2 }, strokeThickness: 0 }).setOrigin(0.5).setDepth(46);
        // 進度條、菜的大小由 stepWorker 以「滿格 100、菜寬 90」計算；這裡只在外層依鍋子大小等比縮放，stepWorker 不用改
        const barW = Math.round(Math.min(100, half - 10));
        const bar = this.add.rectangle(rx - barW / 2, zb - 5, 0, 8, 0x4ade80).setOrigin(0, 0.5).setDepth(46).setScale(barW / 100, 1);
        lb.y = zb - 12 - lb.height / 2;
        const ft = lb.y - lb.height / 2 - 4, foodW = Math.max(8, Math.floor(Math.min(90, half - 10, ft - zt)));
        const fc = this.add.container(rx, (zt + ft) / 2).setDepth(45).setScale(foodW / 90);
        const food = this.add.image(0, 0, 'plate').setVisible(false); fc.add(food);
        [im, lb, fc, bar].forEach((o) => this.addToView('wok', o));
        this.U.cook = { kind: 'cook', w, allow, im, lb, food, bar, key: null, t: 0, T: 0 };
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
    // 圖片不透明部分的外框（圖片座標）。量不到就當整張圖。
    opaqueBox(key) {
      const cache = (this._opq = this._opq || {}); if (cache[key]) return cache[key];
      const img = this.textures.exists(key) && this.textures.get(key).getSourceImage(), tw = (img && img.width) || 1, th = (img && img.height) || 1;
      let x0 = tw, y0 = th, x1 = -1, y1 = -1;
      try {
        const c = document.createElement('canvas'); c.width = tw; c.height = th;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, tw, th).data;
        for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if (d[(y * tw + x) * 4 + 3] >= 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      } catch (e) { x1 = -1; }
      if (x1 < x0 || y1 < y0) { x0 = 0; y0 = 0; x1 = tw - 1; y1 = th - 1; }
      return (cache[key] = { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, tw, th });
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
