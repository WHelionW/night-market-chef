
    // ---------- 輸入：拖曳 + 點擊 ----------
    setupInput() {
      this.drag = null;
      this.input.on('pointerdown', (p, over) => {
        Sfx.unlock();
        // 新的一觸：先清掉上一筆沒結束的拖曳（iPhone 有時收不到 pointerup）
        // 但第二指／手掌誤觸不能取消正在進行的拖曳，否則裝盤會「偶爾放不下去」
        if (this.drag) {
          const held = this.input.manager.pointers.some((q) => q.isDown && q.id === this.drag.id && q.id !== p.id);
          if (held) return;
          this.cancelDrag();
        }
        if (this.tkPtr) { this.tkPtr = null; this.tkDragging = false; }
        // 放大菜單開著：只處理關閉鈕／點外面關，不開始炒菜拖曳（遊戲不暫停）
        if (this.tkModal) {
          const o = over && over.find((x) => x.role && !x._pageOff);
          if (o && o.role.type === 'btn') { Sfx.click(); o.role.fn(); return; }
          if (o && o.role.type === 'tkitem') { this.tap(o.role); return; }
          this.closeTicketModal();
          return;
        }
        if (this.st.over || this.paused) return;
        const L = this.L;
        const inTk = p.y >= L.tkTop && p.y <= L.tkTop + L.tkH;
        if (inTk) {
          const o = over && over.find((x) => x.role && x.role.type === 'tkitem' && !x._pageOff);
          this.tkPtr = { x0: p.x, y0: p.y, scroll: this.tkScroll || 0, id: p.id, party: this.ticketAt(p.x, p.y), k: o ? o.role.k : -1 };
          this.tkDragging = false; this.tkScrollV = 0; this._tkLastX = p.x; this._tkLastT = p.time || this.time.now; this._tkLastV = 0;
          this.drag = { r: { type: 'tkscroll' }, x0: p.x, y0: p.y, id: p.id, moved: false, tk: true };
          return;
        }
        const o = over && over.find((x) => x.role && !x._pageOff); if (!o) return;
        const r = o.role;
        if (r.type === 'btn') { Sfx.click(); r.fn(); return; }
        if (r.type === 'hold') { r.down(p); return; }
        if (r.type === 'knob') { const w = this.woks[r.i]; w.fire = r.f !== undefined ? r.f : (w.fire + 1) % 3; this.drawKnob(w); Sfx.click(); this.tweens.add({ targets: w.knob, scale: { from: 1.25, to: 1 }, duration: 160 }); return; }
        if (r.type === 'spill') { this.cleanSpill(o); return; }
        if (r.type === 'cat') { this.petCat(); return; }
        this.drag = { r, x0: p.x, y0: p.y, id: p.id, moved: false, ghost: null, obj: o };
      });
      const holdUp = () => { if (this.holdR) { const h = this.holdR; this.holdR = null; h.up(); } };
      this.input.on('pointerup', holdUp); this.input.on('pointerupoutside', holdUp); this.input.on('gameout', holdUp);
      this.input.on('pointercancel', holdUp);
      this.input.on('pointermove', (p) => {
        if (this.tkPtr && (this.tkPtr.id === undefined || p.id === this.tkPtr.id)) {
          const now = p.time || this.time.now, dx = p.x - this.tkPtr.x0;
          const dtm = Math.max(0.008, (now - (this._tkLastT || now)) / 1000);
          this._tkLastV = -(p.x - (this._tkLastX || p.x)) / dtm;
          this._tkLastX = p.x; this._tkLastT = now;
          if (!this.tkDragging && Math.abs(dx) > 10 && (this.tkMaxScroll || 0) > 0) this.tkDragging = true;
          if (this.tkDragging) {
            this.tkScroll = clamp(this.tkPtr.scroll - dx, 0, this.tkMaxScroll || 0);
            this.applyTkScroll(false);
          }
          return;
        }
        const d = this.drag; if (!d || (d.id !== undefined && p.id !== d.id)) return;
        if (d.tk) return;
        if (!d.moved) {
          if (Math.hypot(p.x - d.x0, p.y - d.y0) < 14) return;
          // 食材欄／海鮮櫃有翻頁時：左右滑動換頁（往外滑＝馬上換頁；往中間滑仍是拖食材，放開時還在欄內才算換頁）
          const pg = d.r.type === 'src' && d.r.slot && d.r.slot.pager;
          if (pg && pg.pages > 1) {
            const dx = p.x - d.x0, dy = p.y - d.y0;
            if (Math.abs(dx) > 1.4 * Math.abs(dy)) {
              const inward = pg.col && ((d.x0 < W / 2 && dx > 0) || (d.x0 > W / 2 && dx < 0));
              if (!inward) { this.drag = null; this.restoreDrag(d); pg.set(pg.page + (dx < 0 ? 1 : -1)); Sfx.click(); return; }
              d.swipeCand = pg;
            }
          }
          if (!this.beginDrag(d)) { if (d.r.type !== 'table') this.drag = null; return; }
          d.moved = true;
        }
        if (d.ghost && d.ghost.active) d.ghost.setPosition(p.x, p.y - 50);
        this.highlight(this.dropTarget(p.x, p.y, d));
      });
      const up = (p) => this.releaseDrag(p, true);
      this.input.on('pointerup', up);
      this.input.on('pointerupoutside', up);
      this.input.on('pointercancel', () => this.cancelDrag());
      // iPhone Safari 有時只送原生 touchcancel / pointercancel，Phaser 收不到 pointerup
      const canvas = this.game.canvas;
      if (canvas && !canvas._nmDragBound) {
        canvas._nmDragBound = true;
        const go = () => { const s = (typeof NMPlay !== 'undefined' && NMPlay.scene && NMPlay.scene()) || this; if (s && s.cancelDrag) s.cancelDrag(); };
        canvas.addEventListener('pointercancel', go, { passive: true });
        canvas.addEventListener('touchcancel', go, { passive: true });
        window.addEventListener('blur', go, { passive: true });
      }
    }
    // 手指放開：有拖出去就放下去；沒拖就當點擊；一定清乾淨
    releaseDrag(p, drop) {
      if (this.tkPtr && (!p || this.tkPtr.id === undefined || p.id === this.tkPtr.id)) {
        const ptr = this.tkPtr; this.tkPtr = null;
        const dragged = this.tkDragging; this.tkDragging = false;
        this.drag = null; this.highlight(null);
        if (dragged) { this.tkScrollV = clamp(this._tkLastV || 0, -2200, 2200); return; }
        const party = (p && this.ticketAt(p.x, p.y)) || ptr.party;
        if (party) this.openTicketModal(party, ptr.k);
        return;
      }
      const d = this.drag;
      if (!d) { this.highlight(null); return; }
      if (d.id !== undefined && p && p.id !== d.id) return;
      this.drag = null;
      this.highlight(null);
      if (d.tk) return;
      if (!d.moved) { this.restoreDrag(d); return this.tap(d.r); }
      const t = drop && p ? this.dropTarget(p.x, p.y, d) : null;
      const sc = d.swipeCand;
      if (!t && sc && p && p.x >= sc.x0 - 12 && p.x <= sc.x1 + 12 && Math.abs(p.x - d.x0) > 30 && Math.abs(p.y - d.y0) < 70) {
        this.killGhost(d, true); this.restoreDrag(d); sc.set(sc.page + (p.x < d.x0 ? 1 : -1)); Sfx.click(); return;
      }
      if (t) {
        const ok = this.finishDrag(d, t);
        if (ok) this.killGhost(d, true);
        else this.snapBack(d);
      } else {
        this.snapBack(d);
        // 熟菜對準出菜檯卻沒命中盤子：不要無聲失敗
        if ((d.r.type === 'wok' || d.r.type === 'fry' || d.r.type === 'pot' || d.r.type === 'board') && p && p.y < this.L.workTop + 90) {
          this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '拖到盤子上裝盤', p.x, this.L.counterY - 40);
        }
      }
    }
    cancelDrag(instant) {
      if (this.tkPtr) { this.tkPtr = null; this.tkDragging = false; this.tkScrollV = 0; }
      const d = this.drag; if (!d) { this.highlight(null); return; }
      this.drag = null; this.highlight(null);
      if (d.tk) return;
      if (d.moved && !instant) this.snapBack(d);
      else { this.restoreDrag(d); this.killGhost(d, true); }
    }
    restoreDrag(d) {
      if (!d || !d.r) return;
      const r = d.r;
      if (r.type === 'wok' && this.woks[r.i]) this.woks[r.i].foodLayer.setVisible(true);
      const fr0 = r.type === 'fry' && (this.fryers && this.fryers[r.i || 0]); if (fr0 && fr0.food) fr0.foodL.setVisible(true);
      const pu0 = r.type === 'pot' && this.potUnit(r); if (pu0 && pu0.food) pu0.foodL.setVisible(true);
      if (r.type === 'board' && this.coldBoard && this.coldBoard.food) this.coldBoard.foodL.setVisible(true);
      if (r.type === 'plate') { const p = this.plates[r.i]; if (p && p.dish) { p.img.setAlpha(1); if (p.food) p.food.setVisible(true); if (p.broth) p.broth.setVisible(true); if (p.front) p.front.setVisible(true); if (p.sIcon) p.sIcon.setVisible(true); if (p.lbl) p.lbl.setVisible(true); } }
      if (r.type === 'beerslot' && this.beerSlots[r.i] && this.beerSlots[r.i].img) this.beerSlots[r.i].img.setVisible(true);
      if (r.type === 'src' && r.item === 'opener' && this.opener) this.opener.setVisible(true);
    }
    killGhost(d, instant) {
      if (!d || !d.ghost) return;
      const g = d.ghost; d.ghost = null;
      this.tweens.killTweensOf(g);
      if (instant || !g.active) { g.destroy(); return; }
      g.destroy();
    }
    snapBack(d) {
      this.restoreDrag(d);
      const g = d.ghost; if (!g || !g.active) { this.killGhost(d, true); return; }
      d.ghost = null;
      this.tweens.killTweensOf(g);
      const x = (d.r.slot && d.r.slot.x) || d.x0, y = (d.r.slot && d.r.slot.y) || d.y0;
      this.tweens.add({ targets: g, x, y, scale: 0.4, alpha: 0, duration: 180, ease: 'Quad.in', onComplete: () => g.destroy() });
    }
    // 安全網：指針已經放開，拖曳卻還掛著 → 彈回去
    sweepStuckDrag() {
      const d = this.drag; if (!d) return;
      const down = this.input.manager.pointers.some((p) => p.isDown && (d.id === undefined || p.id === d.id));
      if (!down) this.cancelDrag();
    }
    ghostTex(d) {
      const r = d.r;
      if (r.type === 'src' && D.ING[r.item] && D.ING[r.item].box === 'cold') return `${r.item}_ok`;
      if (r.type === 'src') return r.item === 'beer' ? 'beer' : r.item === 'opener' ? 'opener' : D.ING[r.item] ? `${r.item}_raw` : r.item;
      if (r.type === 'wok') { const w = this.woks[r.i]; if (!w.burnt && w.food.p >= 0.6 && this.cookedTex('wok', w.food)) return this.cookedTex('wok', w.food); return w.burnt ? `${w.food.ing}_burnt` : `${w.food.ing}_${w.food.p < 0.6 ? 'raw' : 'ok'}`; }
      if (r.type === 'fry') { const fr = (this.fryers && this.fryers[r.i || 0]), f = fr.food; if (!fr.burnt && f.season && this.cookedTex('fryer', f)) return this.cookedTex('fryer', f); return fr.burnt ? `${f.ing}_burnt` : `${f.ing}_fried`; }
      if (r.type === 'pot') { const u = this.potUnit(r); if (!u.burnt && this.cookedTex(u.kind, u.food)) return this.cookedTex(u.kind, u.food); return `${u.food.ing}_${u.burnt ? 'burnt' : 'ok'}`; }
      if (r.type === 'board' && this.coldBoard && this.coldBoard.food) return (this.coldBoard.food.season && this.cookedTex('cold', this.coldBoard.food)) || `${this.coldBoard.food.ing}_ok`;
      if (r.type === 'beerslot') {
        const b = this.beerSlots[r.i];
        if (b.draft) return 'draft_mug';
        if (b.drink && b.drink !== 'beer') return b.drink;
        return b.state === 'open' ? 'beer_open' : 'beer';
      }
      return null;
    }
    beginDrag(d) {
      if (d.tk || (d.r && d.r.type === 'tkscroll')) return false;
      const r = d.r;
      if (r.type === 'table') return false;
      if (r.type === 'src' && !r.item) return false;
      if (r.type === 'wok') {
        const w = this.woks[r.i]; if (!w.food) return false;
        this.tweens.killTweensOf([w.cont, w.foodLayer]);
        w.cont.y = w.y; w.cont.angle = 0; w.foodLayer.y = -20 * w.sz; w.foodLayer.angle = 0; w.foodLayer.setScale(1);
        w.foodLayer.setVisible(false); w.glow.setAlpha(0);
      }
      if (r.type === 'pot') {
        const u = this.potUnit(r); if (!u || !u.food || (u.food.p < 0.8 && !u.burnt)) return false;
        this.tweens.killTweensOf(u.foodL); u.foodL.setVisible(false);
      }
      if (r.type === 'fry') {
        const f = (this.fryers && this.fryers[r.i || 0]); if (!f || !f.food || (f.state !== 'up' && !f.burnt)) return false;
        this.tweens.killTweensOf(f.basket); f.basket.setPosition(f.upPos.x, f.upPos.y); f.basket.setAngle(0);
        f.foodL.setVisible(false);
      }
      if (r.type === 'board') {
        const u = this.coldBoard; if (!u || !u.food) return false;
        this.tweens.killTweensOf(u.foodL); u.foodL.setVisible(false);
      }
      if (r.type === 'plate') { const p = this.plates[r.i]; if (!p.dish) return false; }
      if (r.type === 'beerslot') { const b = this.beerSlots[r.i]; if (!b.state || b.state === 'pouring' || !b.img) return false; b.img.setVisible(false); }
      if (r.type === 'src' && r.item === 'opener') this.opener.setVisible(false);
      const g = this.add.container(d.x0, d.y0 - 50).setDepth(120);
      if (r.type === 'plate') {
        const p = this.plates[r.i];
        const rec = p.dish && D.DISH[p.dish.key];
        const kind = p.vesselKind || D.vesselOf(rec) || 'plate';
        const lay = D.vesselLayout(p.pw || 130, p.ph || 82, kind);
        g.add(this.add.image(0, 0, (p.vesselKey || (p.img && p.img.texture && p.img.texture.key) || 'plate')).setDisplaySize(p.pw || 130, p.ph || 82));
        let br = null;
        if (p.broth) { br = this.add.image(0, 0, p.broth.texture.key); br.setDisplaySize(p.pw || 130, p.ph || 82); g.add(br); }
        const f = this.add.image(lay.foodDx, lay.foodDy, p.food.texture.key); f.setScale(p.food.scaleX); g.add(f);
        if (p.dish.wokhei) f.setTint(0xffe9a8);
        if (lay.front) { const fr = this.add.image(0, 0, lay.front); fr.setDisplaySize(p.pw || 130, p.ph || 82); g.add(fr); }
        p.img.setAlpha(0.35); p.food.setVisible(false); if (p.broth) p.broth.setVisible(false); if (p.front) p.front.setVisible(false); if (p.sIcon) p.sIcon.setVisible(false); if (p.lbl) p.lbl.setVisible(false);
      } else {
        const im = this.add.image(0, 0, this.ghostTex(d));
        const slot = r.type === 'beerslot' ? this.beerSlots[r.i] : null;
        if (slot && slot.img && slot.img.scaleX) im.setScale(slot.img.scaleX);
        else {
          const big = r.type === 'wok' || r.type === 'fry' || r.type === 'pot' || r.type === 'board' ? 150 : D.ING[r.item] ? 130 : 96;
          im.setScale(Math.min(big / im.width, (big * 1.2) / im.height));
          // 店主：麻油瓶拖曳時太大罐，縮小一點（只改拖曳時的大小，格子裡的麻油不變）
          if (r.type === 'src' && r.item === 'sesame') im.setScale(im.scaleX * 0.7, im.scaleY * 0.7);
        }
        g.add(im);
        if ((r.type === 'wok' && this.woks[r.i].burnt) || (r.type === 'fry' && (this.fryers && this.fryers[r.i || 0]).burnt) || (r.type === 'pot' && this.potUnit(r).burnt)) im.setTint(0x888888);
      }
      g.setScale(0.7); this.tweens.add({ targets: g, scale: 1.08, duration: 120, ease: 'Back.out' });
      // 從水族箱撈起來：水花＋水滴，活海鮮「變身」成料理用的部位
      if (r.type === 'src' && r.slot && r.slot.tank) this.tankSplash(r.slot, d.x0, d.y0);
      d.ghost = g;
      Sfx.click();
      return true;
    }
    // 出菜盤命中：用手指或「菜」（畫在手指上方 50px）任一點；熟菜優先空盤，避免滿盤蓋住隔壁空盤
    // 兩排時熱區收成單盤大小；熟菜以鬼影（菜）所在那一格為準，才分得出上下排
    plateAt(x, y, cooked) {
      const L = this.L, gy = y - 50, stacked = (this.plateRows || 1) > 1;
      const fingerHits = [], ghostHits = [], hits = [];
      for (const q of this.plates) {
        const hw = Math.max(36, (q.sp || 80) / 2 - 2);
        const hh = stacked ? ((q.ph || 50) / 2 + 16) : (L.passH + 20) / 2;
        if (x <= q.x - hw || x >= q.x + hw) continue;
        const finger = y > q.y - hh && y < q.y + hh;
        const ghost = gy > q.y - hh && gy < q.y + hh;
        const aim = !stacked && cooked && gy > L.passTop - 12 && gy < L.workTop + 16 && y < L.workTop + 70;
        if (finger) fingerHits.push(q);
        if (ghost) ghostHits.push(q);
        if (finger || (cooked && (ghost || aim))) hits.push(q);
      }
      const pool = (cooked && ghostHits.length) ? ghostHits : (fingerHits.length ? fingerHits : hits);
      if (!pool.length) return null;
      const emptyHit = pool.find((q) => !q.dish);
      if (emptyHit) return emptyHit;
      // 對準已有菜的盤子、旁邊還有空盤 → 落到空盤（不要用「這個盤子有菜了」卡住）
      return this.nearestPlate(x, true, cooked ? gy : y) || pool[0];
    }
    nearestPlate(x, emptyOnly, y) {
      let best = null, bd = 1e9;
      for (const q of this.plates) {
        if (emptyOnly && q.dish) continue;
        const d = (y == null) ? Math.abs(q.x - x) : Math.hypot(q.x - x, q.y - y);
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    }
    resolvePlate(p) { return (p && !p.dish) ? p : (this.plates.find((q) => !q.dish) || p); }
    dropTarget(x, y, d) {
      const r = d.r, v = this.view, L = this.L, gy = y - 50;
      const inR = (cx, cy, w, h) => x > cx - w / 2 && x < cx + w / 2 && y > cy - h / 2 && y < cy + h / 2;
      const cooked = r.type === 'wok' || r.type === 'fry' || r.type === 'pot' || r.type === 'board';
      const overBin = Phaser.Geom.Rectangle.Contains(this.binRect, x, y) && r.item !== 'opener';
      // 熟菜先判斷盤子（手指或菜在出菜檯上都算），垃圾桶不能搶走對準盤子的放開
      if (r.type !== 'src' || !D.SEASON[r.item]) {
        const hit = this.plateAt(x, y, cooked);
        if (hit) return { kind: 'plate', p: hit };
      }
      if (overBin) return { kind: 'bin' };
      // 熟菜：菜／手指掃過出菜檯整排 → 落到最近的空盤（對準時圖比熱區大，中心常常還在料理台）
      if (cooked) {
        const lo = Math.min(y, gy), hi = Math.max(y, gy);
        const xs = this.plates.map((q) => q.x), left = Math.min(...xs) - 88, right = Math.max(...xs) + 88;
        if (hi > L.passTop - 14 && lo < L.workTop + 36 && x > left && x < right) {
          const p = this.nearestPlate(x, true, gy) || this.nearestPlate(x, false, gy);
          if (p) return { kind: 'plate', p };
        }
      }
      if (y < L.workTop + 4 && y > L.passTop) return null;
      // 鍋具熱區不跨出料理台上緣，避免「對準盤子卻被鍋子吃掉」
      const inStation = (cx, cy, w, h) => {
        const top = Math.max(cy - h / 2, L.workTop + 6), hh = (cy + h / 2) - top;
        return hh > 8 && x > cx - w / 2 && x < cx + w / 2 && y > top && y < top + hh;
      };
      if (v === 'wok') for (const w of this.woks) if (inStation(w.x, w.y, 270 * w.sz, 240 * w.sz)) return { kind: 'wok', w };
      if (v === 'fryer') for (const fr of this.fryers) if (inStation(fr.x + 10 * fr.sz, fr.y - 20 * fr.sz, 340 * fr.sz, 270 * fr.sz)) return { kind: 'fry', fr };
      if (this.pots[v]) for (const u of this.pots[v]) if (inStation(u.x, u.y - 10 * u.sz, 250 * u.sz, 240 * u.sz)) return { kind: 'pot', u };
      if (v === 'cold' && this.coldBoard) { const u = this.coldBoard; if (inStation(u.x, u.y, 250 * u.sz, 210 * u.sz)) return { kind: 'board', u }; }
      const stacked = (this.plateRows || 1) > 1;
      for (const p of this.plates) if (inR(p.x, p.y, p.sp || 120, stacked ? (p.ph || 50) + 12 : L.passH)) return { kind: 'plate', p };
      if (v === 'drinks') for (const b of this.beerSlots) {
        const iw = (b.img && b.img.displayWidth) || 100, ih = (b.img && b.img.displayHeight) || 170;
        const cy = (b.img && b.img.originY === 1) ? b.img.y - ih / 2 : b.y - 10;
        if (inR(b.x, cy, Math.max(110, iw + 16), Math.max(180, ih + 20))) return { kind: 'beerslot', b };
      }
      const tp = this.ticketAt(x, y); if (tp) { const t = this.tables[tp.t]; if (t) return { kind: 'table', t }; }
      const top = L.hud, bot = L.floorY + 20;
      for (const t of this.tables) if (!t.disabled && inR(t.x, (top + bot) / 2, 200, bot - top)) return { kind: 'table', t };
      return null;
    }
    highlight(t) {
      const key = t ? t.kind + (t.w ? t.w.i : t.fr ? t.fr.i : t.u ? t.u.kind + t.u.i : t.p ? t.p.i : t.b ? t.b.i : t.t ? t.t.i : '') : null;
      if (this._hl === key) return; this._hl = key;
      if (this._hlObj) { this._hlObj.clearTint(); this._hlObj.setScale(this._hlObj._sx, this._hlObj._sy); this._hlObj = null; }
      if (!t) return;
      const obj = t.kind === 'wok' ? t.w.wokImg : t.kind === 'fry' ? t.fr.pot : t.kind === 'pot' ? t.u.base : t.kind === 'board' ? t.u.plate : t.kind === 'plate' ? t.p.img : t.kind === 'table' ? t.t.img : t.kind === 'bin' ? this.tools.bin.img : null;
      if (obj) { obj._sx = obj.scaleX; obj._sy = obj.scaleY; obj.setTint(0xfff3a0); obj.setScale(obj.scaleX * 1.06, obj.scaleY * 1.06); this._hlObj = obj; }
    }
    tankSplash(slot, x, y) {
      Sfx.drop && Sfx.drop();
      const L = slot.c;
      const ring = this.add.ellipse(slot.x, slot.y - 20, 30, 12, 0xe8f6ff, 0.9).setDepth(121).setStrokeStyle(3, 0xffffff, 0.9);
      this.tweens.add({ targets: ring, scaleX: 4, scaleY: 3, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
      for (let i = 0; i < 12; i++) {
        const dr = this.add.circle(x + rnd(-18, 18), y - 40 + rnd(-10, 10), rnd(3, 7), 0xbfe9ff, 0.95).setDepth(122).setStrokeStyle(1.5, 0xffffff, 0.9);
        this.tweens.add({ targets: dr, x: dr.x + rnd(-70, 70), y: dr.y + rnd(30, 110), alpha: 0, duration: rnd(380, 650), ease: 'Quad.in', onComplete: () => dr.destroy() });
      }
      const puff = this.add.image(x, y - 50, 'soft').setTint(0xdff4ff).setDepth(122).setAlpha(0.9).setScale(0.8);
      this.tweens.add({ targets: puff, scale: 2.4, alpha: 0, duration: 360, onComplete: () => puff.destroy() });
      this.tweens.add({ targets: L, scaleX: { from: 1.04, to: 1 }, scaleY: { from: 0.96, to: 1 }, duration: 260, ease: 'Back.out' });
    }
    finishDrag(d, t) {
      const r = d.r;
      if (!t) return false;
      let ok = false;
      if (r.type === 'src') {
        const it = r.item;
        if (D.ING[it] && t.kind === 'wok') ok = this.addIng(t.w, it);
        else if (D.ING[it] && t.kind === 'fry') ok = this.fryLoad(it, t.fr);
        else if (D.ING[it] && t.kind === 'pot') ok = this.potLoad(t.u, it);
        else if (D.ING[it] && t.kind === 'board') ok = this.coldLoad(it);
        else if (D.SEASON[it] && t.kind === 'wok') ok = this.addSeason(t.w, it);
        else if (D.SEASON[it] && t.kind === 'fry') ok = this.frySeason(it, t.fr);
        else if (D.SEASON[it] && t.kind === 'pot') ok = this.potSeason(t.u, it);
        else if (D.SEASON[it] && t.kind === 'board') ok = this.coldSeason(it);
        else if (it === 'oil' && t.kind === 'pot') this.say('蒸、燉不用加油', t.u.x, t.u.y - 120 * t.u.sz);
        else if (it === 'oil' && t.kind === 'wok') ok = this.addOil(t.w);
        else if (it === 'oil' && t.kind === 'fry') { const F = t.fr; F.temp = Math.min(0.95, F.temp + 0.18); this.sparks.explode(30, F.potX, F.potY - 40); this.flameBurst(F.potX, F.potY - 40, F.sz * 0.75); Sfx.oilBurst ? Sfx.oilBurst() : Sfx.flare(); this.floatTxt('油溫拉高！炸更快', F.potX, F.potY - 200, '#ffb02e', 28); ok = true; }
        else if (D.DISH[it] && D.DISH[it].drink && t.kind === 'table') { if (!this.takeStock()) { this.say('補貨中…再等一下', t.t.x, this.L.tableY); } else ok = this.serve(t.t, { key: it, beer: true }, () => {}, r.slot || { x: t.t.x, y: this.L.workTop }); }
        else if (D.DISH[it] && D.DISH[it].drink) this.say('拖到點這杯飲料的客人桌上', this.input.activePointer.worldX, this.L.workTop + 40);
        else if (it === 'beer' && t.kind === 'beerslot') ok = this.placeBeer(t.b);
        else if (it === 'd_soda' && t.kind === 'beerslot') ok = this.placeSoda(t.b);
        else if (it === 'beer' && t.kind === 'table') this.say('先放到檯子上，再用開瓶器開瓶', t.t.x, this.L.tableY);
        else if (it === 'beer' && t.kind === 'plate') this.say('啤酒不用裝盤，放到檯子上再開瓶', t.p.x, t.p.y - 50);
        else if (it === 'opener' && t.kind === 'beerslot') ok = this.openBeer(t.b);
        else if (t.kind === 'bin' && it !== 'opener') { this.trashItem(it); ok = true; }
        else if (D.ING[it] && t.kind === 'plate') this.say(this.view === 'cold' ? '先放到裝盤台上' : '要先下鍋喔！', t.p.x, t.p.y - 50);
      } else if (r.type === 'wok') {
        const w = this.woks[r.i];
        if (t.kind === 'plate') ok = this.plateFood(w, t.p);
        else if (t.kind === 'bin') { this.dumpWok(w); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
        else this.say('拖到盤子上裝盤', w.x, w.y - 100);
      } else if (r.type === 'fry') {
        const fr = (this.fryers && this.fryers[r.i || 0]); if (!fr) return false;
        if (t.kind === 'plate') ok = this.plateFry(t.p, fr);
        else if (t.kind === 'bin') { this.dumpFry(fr); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
        else this.say('拖到盤子上裝盤', fr.x, fr.y - 120);
      } else if (r.type === 'pot') {
        const u = this.potUnit(r);
        if (t.kind === 'plate') ok = this.platePot(u, t.p);
        else if (t.kind === 'bin') { this.dumpPot(u); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
        else this.say('拖到盤子上裝盤', u.x, u.y - 120 * u.sz);
      } else if (r.type === 'board') {
        const u = this.coldBoard;
        if (t.kind === 'plate') ok = this.plateCold(u, t.p);
        else if (t.kind === 'bin') { this.dumpCold(u); ok = true; }
        else if (t.kind === 'table') this.say('先裝盤再上菜！', t.t.x, this.L.tableY);
        else this.say('拖到盤子上裝盤', u.x, u.y - 110 * u.sz);
      } else if (r.type === 'plate') {
        const p = this.plates[r.i];
        if (t.kind === 'table') ok = this.serve(t.t, p.dish, () => { const vk = p.vesselKind || 'plate'; this.clearPlate(p); this.plateOut(t.t, vk); }, p);
        else if (t.kind === 'bin') { this.trashPlate(p); ok = true; }
        else this.say('拖到客人桌上', p.x, p.y - 70);
      } else if (r.type === 'beerslot') {
        const b = this.beerSlots[r.i];
        if (b.state === 'pouring') { this.say('還在倒酒，先放開拉霸', b.x, b.y - 80); return false; }
        if (t.kind === 'table') {
          if (b.state !== 'open') this.say(b.draft ? '先把生啤倒好' : '先用開瓶器開瓶！', b.x, b.y - 80);
          else ok = this.serve(t.t, { key: b.draft ? 'd_draft' : (b.drink || 'beer'), beer: true, draft: b.draft }, () => this.clearBeer(b), b);
        } else if (t.kind === 'bin') { this.trashBeer(b); ok = true; }
        else this.say('飲料不用裝盤，直接拖到客人桌上', b.x, b.y - 80);
      }
      if (ok && r.type === 'src' && r.item === 'opener') this.opener.setVisible(true);
      return ok;
    }
    tap(r) {
      if (r.type === 'wok') return this.toss(this.woks[r.i]);
      if (r.type === 'fry') return this.fryTap((this.fryers && this.fryers[r.i || 0]));
      if (r.type === 'pot') return this.potTap(this.potUnit(r));
      if (r.type === 'board') return this.coldTap();
      if (r.type === 'table') return this.cleanTable(this.tables[r.i]);
      if (r.type === 'tkitem') { if (r.p.got[r.k]) return; this.sel = { p: r.p, k: r.k }; this.rcSig = ''; this.dirtyRecipe = true; Sfx.click(); const d = D.DISH[r.p.order[r.k]]; const st = d.beer ? 'drinks' : d.station || 'wok'; if (this.views[st] && this.view !== st) this.switchView(st); return; }
      if (r.type === 'src') {
        const it = r.item; if (!it) return;
        if (this.view === 'cold' && D.ING[it] && D.ING[it].box === 'cold') return this.coldLoad(it);
        if (this.view === 'cold' && D.SEASON[it]) return this.coldSeason(it);
        const pos = r.slot || this.tools[it] || this.openerHome || { x: W / 2, y: H / 2 };
        const tip = D.ING[it] ? (this.pots[this.view] ? `拖進${this.view === 'steamer' ? '蒸籠' : '燉鍋'}！` : this.view === 'fryer' ? '拖進炸籃！' : '拖進炒鍋！') : it === 'beer' ? '拖到檯子上' : it === 'opener' ? '拖到啤酒瓶上' : '拖進鍋裡';
        this.say(tip, pos.x, pos.y - 80);
      }
      if (r.type === 'plate' && this.plates[r.i].dish) this.say('拖到客人桌上', this.plates[r.i].x, this.plates[r.i].y - 70);
      if (r.type === 'beerslot') {
        const b = this.beerSlots[r.i];
        if (b.state === 'pouring') this.say('看中間杯子倒到綠線再放開', b.x, b.y - 80);
        else if (b.state === 'closed') this.say('用開瓶器開瓶', b.x, b.y - 80);
        else if (b.state === 'open') this.say('拖到客人桌上', b.x, b.y - 80);
      }
    }

    // ---------- 炒鍋 ----------
    // v7.0.6：鍋裡煮熟的樣子改用跟裝盤、食譜書同一張成品圖（以前蒜炒高麗菜在鍋裡是「炒高麗菜＋蒜頭小碗」，裝盤才換成品圖）
    cookedTex(st, f) {
      if (!f) return null;
      let key = D.matchDish(st, f.ing, [f.season, f.season2], f.adds || (f.add ? [f.add] : []));
      if (!key || !D.DISH[key]) key = D.dishKey(st, f.ing, f.season, f.add);
      if (!D.DISH[key] && (st === 'steamer' || st === 'stew')) key = D.dishKey(st, f.ing, null);
      const d = D.DISH[key]; if (!d) return null;
      const tex = D.dishImg(d);
      return tex && this.textures.exists(tex) ? tex : null;
    }
    swapCooked(im, st, f, size) {
      const tex = this.cookedTex(st, f);
      if (!im || !tex || !im.scene || im.texture.key === tex) return;
      im.setTexture(tex); im.setScale(size / im.width);
      // 成品圖已經畫了加進去的料（例：蝦仁炒飯的蝦），不再疊一份配料小圖
      if (st === 'wok' && f.addImgs) f.addImgs.forEach((a) => a.setVisible(false));
      // 調味料小圖（蒜頭碗、沙茶罐…）也藏起來，鍋裡只留成品圖
      const unit = st === 'wok' ? (this.woks || []).find((w) => w.food === f) : st === 'fryer' ? (this.fryers || []).find((fr) => fr.food === f) : null;
      if (unit && unit.sIcons) unit.sIcons.forEach((a) => a.setVisible(false));
      if (unit && unit.sIcon) unit.sIcon.setVisible(false);
    }
    winMul() { return (this.cfg.winMul || 1) * (1 + 0.15 * (this.cfg.stability || 0)); }
    addIng(w, k) {
      if (w.npc) { this.say('這口鍋交給二廚了', w.x, w.y - 100); return false; }
      if (w.burnt) { this.say('先把燒焦的倒掉！', w.x, w.y - 90); return false; }
      const have = w.food ? w.food.adds || [] : [];
      // v5 炒飯：白飯在鍋裡 → 加料；v6 功夫菜：主料在鍋裡 → 再加 1～3 樣料
      if (w.food && ((w.food.ing === 'rice' && !have.length && D.RICE_ADD.includes(k)) || D.isAddFor(this.cfg.menu, w.food.ing, have, k))) {
        have.push(k); w.food.adds = have; w.food.add = have[0];
        if (have.length > 1 || w.food.ing !== 'rice') { const k2 = w.food.ing === 'rice' && have.length === 2 ? 2 : 1; w.food.p = Math.max(0, w.food.p - 0.14); w.food.pEnd += 0.32 * k2; w.food.pBurn += 0.5 * k2; }   // 炒飯第一樣料當時不知道是功夫菜，第二樣料時補回   // v6 功夫菜：加料鍋溫降一點、完美區間拉長
        const n = have.length - 1, ic = this.add.image((26 - 34 * n) * w.sz, (-18 + 10 * n) * w.sz, `${k}_ok`); ic.setScale((70 * w.sz) / ic.width); w.foodLayer.add(ic); w.food.addImg = ic; w.food.addImgs = (w.food.addImgs || []).concat(ic);
        Sfx.drop(); this.oil.explode(8, w.x, w.y - 10); this.markHint('drag');
        this.swapCooked(w.imgs && w.imgs.ok, 'wok', w.food, 140 * w.sz);
      this.dirtyRecipe = true;
        return true;
      }
      if (w.food) { this.say(have.length ? '這道菜不用再加這個' : '這鍋還在炒', w.x, w.y - 90); return false; }
      const ing = D.ING[k], wm = this.winMul();
      w.food = { ing: k, season: null, p: 0, stick: 0, tosses: 0, bigTosses: 0, oilT: 0, pEnd: 1 + (ing.wp * wm) / ing.t, wokhei: false };
      w.food.pBurn = w.food.pEnd + (ing.wo * Math.max(0.85, wm)) / ing.t;
      const fl = w.foodLayer; fl.removeAll(true); fl.setVisible(true);
      const mk = (s) => { const im = this.add.image(0, 0, `${k}_${s}`); im.setScale((140 * w.sz) / im.width); fl.add(im); return im; };
      w.imgs = { raw: mk('raw'), ok: mk('ok'), burnt: mk('burnt') };
      w.imgs.ok.setAlpha(0); w.imgs.burnt.setAlpha(0);
      this.swapCooked(w.imgs.ok, 'wok', w.food, 140 * w.sz);
      fl.y = -20 * w.sz - 60; this.tweens.add({ targets: fl, y: -20 * w.sz, duration: 260, ease: 'Bounce.out' });
      Sfx.drop(); Sfx.clang();
      this.oil.explode(10, w.x, w.y - 10);
      this.drawKnob(w);
      this.markHint('drag');
      this.lessonEvent('ing');
      return true;
    }
    addSeason(w, s) {
      if (w.npc) { this.say('這口鍋交給二廚了', w.x, w.y - 100); return false; }
      if (!w.food || w.burnt) { this.say(w.burnt ? '燒焦了，倒掉吧' : '先放食材再調味', w.x, w.y - 90); return false; }
      if (w.food.season && (w.food.season2 || w.food.season === s || !D.canSeason2(this.cfg.menu, w.food.ing, [w.food.season], s))) { this.say('已經調味過了', w.x, w.y - 90); return false; }
      const second = !!w.food.season;
      if (second) {
        w.food.season2 = s;
        w.food.p = Math.max(0, w.food.p - 0.12);
        w.food.pEnd += 0.28; w.food.pBurn += 0.45;
      } else {
        w.food.season = s;
        // 已加配料的功夫菜另給調味時間，單一配料的普通炒飯維持原判定。
        if ((w.food.adds || []).length > (w.food.ing === 'rice' ? 1 : 0)) {
          w.food.p = Math.max(0, w.food.p - 0.08);
          w.food.pEnd += 0.18; w.food.pBurn += 0.3;
        }
      }
      const ic = this.add.image((second ? -30 : 32) * w.sz, (second ? 16 : -10) * w.sz, s);
      ic.setScale((58 * w.sz) / ic.width); w.foodLayer.add(ic);
      w.sIcons = (w.sIcons || []).concat(ic); w.sIcon = ic;
      this.swapCooked(w.imgs && w.imgs.ok, 'wok', w.food, 140 * w.sz);
      this.dirtyRecipe = true;
      Sfx.season(); this.glitter.explode(14, w.x, w.y - 30); this.sparks.explode(8, w.x, w.y);
      this.markHint('season');
      this.lessonEvent('season');
      return true;
    }
    addOil(w) {
      if (w.npc) { this.say('這口鍋交給二廚了', w.x, w.y - 100); return false; }
      // 沙拉油＝加分步驟：火力全開（3 秒加快 25%）＋不黏鍋。不加也能做菜，加了也不會變「亂炒」
      Sfx.oilBurst ? Sfx.oilBurst() : Sfx.flare();
      this.cameras.main.shake(220, 0.01);
      this.flameBurst(w.x, w.y - 18 * w.sz, w.sz);
      this.bigFlame.explode(34, w.x, w.y - 30 * w.sz);
      this.sparks.explode(40, w.x, w.y - 10); this.oil.explode(16, w.x, w.y - 20);
      if (w.food && !w.burnt) { w.food.oilT = 3; w.food.stick = 0; w.food.oiled = true; }
      else if (w.food && w.burnt) { /* 焦了也照樣噴火，但不救回來 */ }
      this.floatTxt(w.food && !w.burnt ? '火力全開！加快熟・不黏鍋' : '熱油下鍋！放食材會熟更快', w.x, w.y - 150 * w.sz - 60, '#ffb02e', 30);
      this.st.oils = (this.st.oils || 0) + 1;
      this.markHint('oil'); this.dirtyRecipe = true;
      return true;
    }
    // 一道高高竄起、蓋過一切的火柱（約 0.8 秒）
    flameBurst(x, y, s) {
      const c = this.add.container(x, y).setDepth(140);
      const layers = [[0xd62300, 1.0], [0xff6a00, 0.82], [0xffb02e, 0.62], [0xfff1a8, 0.4]];
      layers.forEach(([tint, k], i) => {
        const im = this.add.image((i % 2 ? 1 : -1) * 6 * k, 0, 'flame').setOrigin(0.5, 1).setTint(tint);
        im.setDisplaySize(230 * s * k, 430 * s * k); c.add(im);
        this.tweens.add({ targets: im, scaleX: { from: im.scaleX * 0.85, to: im.scaleX * 1.12 }, duration: 90 + i * 20, yoyo: true, repeat: 3 });
      });
      for (let k = 0; k < 4; k++) { const t = this.add.image(rnd(-70, 70) * s, -rnd(40, 120) * s, 'flame').setOrigin(0.5, 1).setTint(0xff8a00).setAngle(rnd(-25, 25)); t.setDisplaySize(90 * s, 210 * s); c.add(t); }
      const glow = this.add.image(x, y - 140 * s, 'soft').setTint(0xffa040).setBlendMode('ADD').setDepth(139).setAlpha(0.95).setScale(2);
      c.scaleY = 0.15; c.scaleX = 0.7;
      this.tweens.add({ targets: c, scaleY: 1, scaleX: 1, duration: 170, ease: 'Back.out' });
      this.tweens.add({ targets: c, alpha: 0, scaleY: 1.25, y: y - 40 * s, delay: 560, duration: 280, onComplete: () => c.destroy() });
      this.tweens.add({ targets: glow, scale: 9 * s, alpha: 0, duration: 820, onComplete: () => glow.destroy() });
      this.flareRing({ x, y: y + 8, sz: s }, 5);
    }
    flareRing(w, s) {
      const f = this.add.image(w.x, w.y - 10, 'soft').setTint(0xff8a00).setBlendMode('ADD').setDepth(72).setScale(1).setAlpha(0.9);
      this.tweens.add({ targets: f, scale: (s || 4) * w.sz, alpha: 0, duration: 420, onComplete: () => f.destroy() });
    }
    toss(w) {
      if (w.npc) { this.say('這口鍋交給二廚了', w.x, w.y - 100); return false; }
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
      p = this.resolvePlate(p);
      if (!p || p.dish) { this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '這個盤子有菜了', (p || this.plates[0]).x, (p || this.plates[0]).y - 60); return false; }
      const f = w.food;
      if (!f) return false;
      if (f.p < 0.8) { this.say('還沒熟！再炒一下', w.x, w.y - 100); return false; }
      if (!this.havePlate()) return false;
      const q = f.p < 1 ? '半熟' : f.p <= f.pEnd ? '完美' : '過熟';
      const key = D.matchDish('wok', f.ing, [f.season, f.season2], f.adds || (f.add ? [f.add] : [])) || D.dishKey('wok', f.ing, f.season, f.add);
      const dish = D.DISH[key] ? key : D.DISH[D.dishKey('wok', f.ing, null, f.add)] && !f.season2 && !(f.adds && f.adds.length > 1) ? D.dishKey('wok', f.ing, null, f.add) : key;
      if ((D.ING[f.ing].toss || 2) > f.tosses) this.say(`炒飯要翻 ${D.ING[f.ing].toss} 下才會粒粒分明`, w.x, w.y - 100);
      this.putOnPlate(p, { key: dish, ing: f.ing, season: f.season, q, tosses: f.tosses, wokhei: f.wokhei, img: D.DISH[dish] ? D.dishImg(D.DISH[dish]) : `${f.ing}_ok`, unknown: !D.DISH[dish] });
      this.clearWok(w);
      return true;
    }
    putOnPlate(p, dish) {
      // 舊銘牌／食物不先銷毀的話，再次裝盤會疊出第二塊菜名（T() 描邊在縮小後也會看起來像兩塊牌子）
      if (p.food) p.food.destroy(); if (p.sIcon) p.sIcon.destroy(); if (p.lbl) p.lbl.destroy(); if (p.front) p.front.destroy(); if (p.broth) p.broth.destroy(); if (p.wellGfx) p.wellGfx.destroy(); if (p.foodGfx) p.foodGfx.destroy();
      p.food = p.sIcon = p.lbl = p.front = p.broth = p.wellGfx = p.foodGfx = null;
      p.dish = dish;
      const pw = p.pw || 100, ph = p.ph || 62, stacked = (this.plateRows || 1) > 1;
      const rec = D.DISH[dish.key];
      const kind = D.vesselOf(rec) || 'plate';
      const tex = D.vesselTex(kind, this.cfg.porcelain);
      const lay = D.vesselLayout(pw, ph, kind);
      if (p.img && p.img.scene && p.img.scene.sys) { p.img.setTexture(tex); p.img.setDisplaySize(pw, ph); p.img.setAlpha(1); }
      p.vesselKey = tex; p.vesselKind = kind;
      // 熱炒／炒飯／涼拌：食物置中佔 inset 0.70。蒸籠／湯／砂鍋：坐在內緣井，前緣 overlay 擋住食物下緣。
      const brTex = D.brothTex(rec) || D.brothTex(dish);
      if (brTex) {
        const br = this.add.image(p.x, p.y, brTex).setDepth(40.5);
        br.setDisplaySize(pw, ph);
        p.broth = br;
      }
      const im = this.add.image(p.x + lay.foodDx, p.y + lay.foodDy, dish.img).setDepth(41);
      im.setScale(lay.wellRx ? wellFoodScale(im, lay) : foodScale(im, lay.foodW, lay.foodH, 1));
      if (dish.q === '半熟') im.setTint(0xd8e0d0); if (dish.q === '過熟') im.setTint(0xb07a55);
      p.food = im;
      if (lay.wellRx) {
        const c = clipWellLayers(this, p.x, p.y, lay, p.broth, im);
        p.wellGfx = c.wellGfx; p.foodGfx = c.foodGfx;
      }
      if (lay.front) {
        const fr = this.add.image(p.x, p.y, lay.front).setDepth(42);
        fr.setDisplaySize(pw, ph);
        p.front = fr;
      }
      p.sIcon = null;
      const nm = rec ? rec.name : '亂炒一通';
      if (!stacked) {
        const col = dish.wokhei ? '#ffb02e' : dish.q === '完美' ? '#ffd166' : '#fff3d6';
        const maxW = (p.sp || pw) - 6;
        p.lbl = nameBar(this, p.x, this.L.passTop + 12, nm, 16, { depth: 44, color: col, h: 22, padX: 10, maxW });
      }
      this.tweens.add({ targets: im, scale: { from: im.scale * 0.85, to: im.scale }, duration: 200, ease: 'Back.out' });
      if (dish.q === '完美') { this.glitter.explode(16, p.x, p.y - 10); this.floatTxt('完美！', p.x, Math.min(p.y - 20, this.L.passTop + 18), '#4ade80'); }
      if (dish.wokhei) { this.goldDust.explode(18, p.x, p.y - 10); p.food.setTint(0xffe9a8); }
      Sfx.plate();
      this.markHint('plate');
      this.lessonEvent('plate');
    }
    clearPlate(p) {
      p.dish = null; if (p.food) p.food.destroy(); if (p.sIcon) p.sIcon.destroy(); if (p.lbl) p.lbl.destroy(); if (p.front) p.front.destroy(); if (p.broth) p.broth.destroy(); if (p.wellGfx) p.wellGfx.destroy(); if (p.foodGfx) p.foodGfx.destroy();
      p.food = p.sIcon = p.lbl = p.front = p.broth = p.wellGfx = p.foodGfx = null; p.vesselKind = null;
      if (p.img && p.img.scene && p.img.scene.sys) { p.img.setTexture('plate'); p.img.setDisplaySize(p.pw || 100, p.ph || 62); p.img.setAlpha(1); }
      p.vesselKey = 'plate';
    }
    clearWok(w) {
      this.tweens.killTweensOf([w.cont, w.foodLayer]);
      w.cont.y = w.y; w.cont.angle = 0;
      w.food = null; w.burnt = false; w.foodLayer.removeAll(true); w.foodLayer.setVisible(true); w.foodLayer.setScale(1); w.foodLayer.angle = 0; w.imgs = null; w.sIcon = null; w.sIcons = [];
      w.wokImg.clearTint(); w.warn.setVisible(false); w.bar.clear(); w.smoke.stop(); w.steam.stop(); w.glow.setAlpha(0); this.drawKnob(w);
    }
    dumpWok(w) {
      const food = w.food, burnt = w.burnt, key = food ? (D.dishKey('wok', food.ing, food.season) || food.ing) : null;
      this.clearWok(w); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (burnt) this.markHint('burn');
      if (food) { if (!burnt) this.mistake(key, 'waste'); this.chargeWaste(D.WASTE.ofDish(key, burnt, !D.DISH[key]), burnt ? D.WASTE.scoreBurnt : D.WASTE.scoreDish); }
      this.lessonEvent('dump');
    }

    // ---------- 炸鍋 ----------
    fryLoad(k, fr0) {
      const fr = fr0 || this.fryer;
      if (!D.ING[k].fry) { this.say(`${D.ING[k].name}不適合油炸`, fr.x, fr.y - 120); return false; }
      if (fr.food) { this.say(fr.burnt ? '先把焦掉的倒掉' : '炸籃裡已經有東西了', fr.x, fr.y - 120); return false; }
      const ing = D.ING[k], wm = this.winMul() * (1 + 0.2 * (this.cfg.fryTemp || 0)), t = ing.t * 1.15;
      fr.food = { ing: k, p: 0, season: null, shakes: 0, t, pEnd: 1 + (5.5 * wm) / t };
      fr.food.pBurn = fr.food.pEnd + 3.6 / t;
      fr.foodL.removeAll(true);
      const mk = (s) => { const im = this.add.image(0, 0, s); im.setScale((128 * fr.sz) / im.width); fr.foodL.add(im); return im; };
      fr.imgs = { raw: mk(`${k}_raw`), ok: mk(`${k}_fried`), burnt: mk(`${k}_burnt`) };
      fr.imgs.ok.setAlpha(0); fr.imgs.burnt.setAlpha(0);
      fr.foodL.setVisible(true);
      fr.state = 'loaded'; Sfx.drop();
      this.markHint('drag');
      this.lessonEvent('ing');
      return true;
    }
    fryTap(fr0) {
      const fr = fr0 || this.fryer, f = fr.food;
      if (!f) { this.say('先把食材拖進炸籃', fr.x, fr.y - 120); return; }
      if (fr.burnt) { this.say('炸焦了！拖去垃圾桶', fr.x, fr.y - 120); Sfx.bad(); return; }
      if (fr.state === 'loaded' || (fr.state === 'up' && f.p < 0.8)) return this.fryDown(fr);
      if (fr.state === 'frying') return this.fryUp(fr);
      if (fr.state === 'up' && f.shakes >= 3 && f.p >= 0.8) {
        // v6：甩完油後「點一下」不再自動裝盤（常常誤觸）→ 要自己拖到盤子上；買了「自動裝盤」才會點一下就裝
        if (!this.cfg.autoPlate) { this.say('拖到盤子上裝盤', fr.x, fr.y - 120); return; }
        const pl = this.resolvePlate();
        if (pl && !pl.dish) { this.plateFry(pl, fr); return; }
        this.say('出菜盤滿了', fr.x, fr.y - 120); return;
      }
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
    fryDown(fr0) {
      const fr = fr0 || this.fryer; fr.state = 'frying';
      this.tweens.killTweensOf(fr.basket);
      fr.basket.setDepth(45); fr.oilFront.setVisible(true);
      this.tweens.add({ targets: fr.basket, x: fr.downPos.x, y: fr.downPos.y, duration: 220, ease: 'Quad.in' });
      fr.temp = Math.max(0.2, fr.temp - 0.18);
      Sfx.fryDrop(); this.oil.explode(18, fr.potX, fr.potY - 50); this.foam.explode(16, fr.potX, fr.potY - 50);
      fr.bubbles.start();
      this.markHint('fry_f_drop'); this.markHint('fry_f_drop2');
      this.lessonEvent('fdown');
    }
    fryUp(fr0) {
      const fr = fr0 || this.fryer; fr.state = 'up';
      this.tweens.killTweensOf(fr.basket);
      fr.basket.setDepth(73); fr.oilFront.setVisible(false);
      this.tweens.add({ targets: fr.basket, x: fr.upPos.x, y: fr.upPos.y, duration: 220, ease: 'Back.out' });
      fr.bubbles.stop(); Sfx.fryLift();
      fr.drips.explode(14, fr.upPos.x - 10 * fr.sz, fr.upPos.y + 40 * fr.sz);
      if (fr.food.p >= 1 && fr.food.p <= fr.food.pEnd) { this.floatTxt('金黃酥脆！', fr.x, fr.y - 130, '#ffd166'); this.glitter.explode(16, fr.upPos.x, fr.upPos.y); }
      this.markHint('fry_f_lift'); this.markHint('fry_f_wait');
      this.lessonEvent('fup');
    }
    frySeason(s, fr0) {
      const fr = fr0 || this.fryer, f = fr.food;
      if (!f || fr.burnt) { this.say('先炸好再調味', fr.x, fr.y - 120); return false; }
      if (fr.state !== 'up') { this.say('起鍋後再撒！', fr.x, fr.y - 120); return false; }
      if (f.season) { this.say('已經調味過了', fr.x, fr.y - 120); return false; }
      f.season = s;
      const ic = this.add.image(36 * fr.sz, -20 * fr.sz, s); ic.setScale((40 * fr.sz) / ic.width); fr.foodL.add(ic);
      this.swapCooked(fr.imgs && fr.imgs.ok, 'fryer', f, 128 * fr.sz);
      Sfx.season(); this.glitter.explode(20, fr.upPos.x, fr.upPos.y);
      this.markHint('fry_f_season');
      this.lessonEvent('season');
      return true;
    }
    plateFry(p, fr0) {
      const fr = fr0 || this.fryer, f = fr && fr.food;
      if (!fr || !f) return false;
      if (fr.burnt) { this.say('焦掉了，倒進垃圾桶', fr.x, fr.y - 120); return false; }
      p = this.resolvePlate(p);
      if (!p || p.dish) { this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '這個盤子有菜了', (p || this.plates[0]).x, (p || this.plates[0]).y - 60); return false; }
      if (f.p < 0.8) { this.say('還沒炸熟！', fr.x, fr.y - 120); return false; }
      if (!this.havePlate()) return false;
      const q = f.p < 1 ? '半熟' : f.p <= f.pEnd ? '完美' : '過熟';
      const key = D.dishKey('fryer', f.ing, f.season);
      this.putOnPlate(p, { key, ing: f.ing, season: f.season, q, tosses: 3, wokhei: false, greasy: f.shakes < 3, img: D.DISH[key] ? D.dishImg(D.DISH[key]) : `${f.ing}_fried`, unknown: !D.DISH[key], fried: true });
      this.clearFry(fr);
      this.markHint('fry_f_plate');
      return true;
    }
    clearFry(fr0) {
      const fr = fr0 || this.fryer;
      this.tweens.killTweensOf(fr.basket); fr.basket.setPosition(fr.upPos.x, fr.upPos.y); fr.basket.setAngle(0);
      fr.food = null; fr.burnt = false; fr.state = 'empty'; fr.foodL.removeAll(true); fr.foodL.setVisible(true); fr.imgs = null;
      fr.bubbles.stop(); fr.bar.clear(); fr.tip.setText(''); fr.bImg.clearTint();
      fr.basket.setDepth(73); fr.oilFront.setVisible(false);
    }
    dumpFry(fr0) {
      const fr = fr0 || this.fryer, food = fr && fr.food, burnt = fr && fr.burnt, key = food ? (D.dishKey('fryer', food.ing, food.season) || food.ing) : null;
      this.clearFry(fr); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (food) { if (!burnt) this.mistake(key, 'waste'); this.chargeWaste(D.WASTE.ofDish(key, burnt, !D.DISH[key]), burnt ? D.WASTE.scoreBurnt : D.WASTE.scoreDish); }
      this.lessonEvent('dump');
    }
    trashPlate(p) {
      const dish = p.dish, vk = p.vesselKind || 'plate'; this.clearPlate(p); Sfx.trash(); if (dish) this.plateDirty(vk);
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (dish) this.mistake(dish.key, 'waste');
      if (dish) this.chargeWaste(D.WASTE.ofDish(dish.key, false, dish.unknown), dish.unknown ? D.WASTE.scoreDish : D.WASTE.scoreDish);
    }
    trashBeer(b) {
      const key = b.draft ? 'd_draft' : 'beer';
      this.clearBeer(b); Sfx.trash();
      this.chargeWaste(D.WASTE.ofDrink(key), D.WASTE.scoreIng);
    }
    trashItem(it) {
      Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      let amt = D.WASTE.ofIng(it), sc = D.WASTE.scoreIng;
      if (it === 'oil') amt = D.WASTE.ofOil();
      else if (D.SEASON[it]) amt = D.WASTE.ofSeason();
      else if (D.DISH[it] && D.DISH[it].drink) amt = D.WASTE.ofDrink(it);
      else if (it === 'beer') amt = D.WASTE.ofDrink('beer');
      this.chargeWaste(amt, sc);
    }

    // ---------- 啤酒 ----------
    takeStock() {
      if (this.drinkStock === undefined) this.drinkStock = this.cfg.drinkStock || 8;
      if (this.drinkStock <= 0) {
        if (!this.restockT) this.restockT = this.cfg.restock || 5;
        this.say('補貨中…再等一下', W / 2, this.L.workTop + 80);
        this.refreshStockLbl();
        return false;
      }
      this.drinkStock--;
      if (this.drinkStock <= 0) this.restockT = this.cfg.restock || 5;
      this.refreshStockLbl();
      return true;
    }
    refreshStockLbl() {
      const n = this.drinkStock, wait = this.restockT > 0 && n <= 0;
      const t = wait ? '補貨中…' : `庫存 ${n}`;
      if (this.stockLbl) this.stockLbl.setText(t);
      const crate = this.fridgeArt && this.fridgeArt.lv < 1;
      if (this.tools && this.tools.beer && this.tools.beer.lbl) this.tools.beer.lbl.setText(wait ? '補貨中' : (crate ? '啤酒箱' : '啤酒'));
      if (this.tools && this.tools.d_soda && this.tools.d_soda.lbl) this.tools.d_soda.lbl.setText(wait ? '補貨中' : (crate ? '汽水箱' : (D.DISH.d_soda && D.DISH.d_soda.name) || '汽水'));
    }
    placeBeer(b) {
      if (b.state === 'pouring') { this.say('這裡正在倒生啤', b.x, b.y - 80); return false; }
      if (b.state) { this.say('這裡已經有啤酒了', b.x, b.y - 80); return false; }
      if (!this.takeStock()) return false;
      b.state = 'closed'; b.drink = 'beer'; b.draft = null;
      b.img = this.add.image(b.x, b.y, 'beer').setDepth(44);
      this.fitSlotDrink(b.img, b); this.addToView('drinks', b.img); this.syncSlotZone(b);
      const destY = b.img.y;
      this.tweens.add({ targets: b.img, y: { from: destY - 40, to: destY }, duration: 220, ease: 'Bounce.out' });
      Sfx.clang(); this.markHint('beer');
      if (this.cfg.beertower) this.time.delayedCall(350, () => b.state === 'closed' && this.openBeer(b));
      return true;
    }
    placeSoda(b) {
      if (b.state === 'pouring') { this.say('這裡正在倒生啤', b.x, b.y - 80); return false; }
      if (b.state) { this.say('這裡已經有飲料了', b.x, b.y - 80); return false; }
      if (!this.takeStock()) return false;
      b.state = 'open'; b.drink = 'd_soda'; b.draft = null;
      b.img = this.add.image(b.x, b.y, 'd_soda').setDepth(44);
      this.fitSlotDrink(b.img, b); this.addToView('drinks', b.img); this.syncSlotZone(b);
      const destY = b.img.y;
      this.tweens.add({ targets: b.img, y: { from: destY - 40, to: destY }, duration: 220, ease: 'Bounce.out' });
      Sfx.clang(); this.markHint('beer');
      return true;
    }
    openBeer(b) {
      if (b.state === 'pouring') { this.say('還在倒生啤', b.x, b.y - 80); return false; }
      if (b.drink === 'd_soda') { this.say('汽水不用開瓶', b.x, b.y - 80); return false; }
      if (b.state !== 'closed') { this.say(b.state ? '已經開了' : '先拿啤酒過來', b.x, b.y - 80); return false; }
      b.state = 'open'; b.img.setTexture('beer_open');
      this.fitSlotDrink(b.img, b); this.syncSlotZone(b);
      const top = b.img.y - b.img.displayHeight;
      Sfx.pop(); this.foam.explode(26, b.x, top + 24);
      const cap = this.add.circle(b.x, top + 18, 7, 0xd4a017).setDepth(80).setStrokeStyle(2, 0x3a1606);
      this.tweens.add({ targets: cap, x: b.x + rnd(-80, 80), y: top - 110, angle: 720, duration: 380, ease: 'Quad.out', onComplete: () => this.tweens.add({ targets: cap, y: b.y + 30, alpha: 0, duration: 300, onComplete: () => cap.destroy() }) });
      this.floatTxt('啵！', b.x, top - 20, '#fffdf0');
      this.markHint('open');
      return true;
    }
    clearBeer(b) {
      if (this.draft && (this.draft.slot === b || b.state === 'pouring')) {
        const t = this.draft;
        t.pouring = false; t.f = 0;
        this.draftClearRefs();
        if (t.tap) t.tap.clearTint();
      }
      b.state = null; b.draft = null; b.drink = null;
      if (b.img) { b.img.destroy(); b.img = null; }
      if (b.zone && b.zoneW) { b.zone.setSize(b.zoneW, b.zoneH); b.zone.setPosition(b.x, b.y); }
    }
