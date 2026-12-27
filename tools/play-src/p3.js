
    buildHud() {
      const L = this.L;
      const g = this.add.graphics().setDepth(200);
      g.fillStyle(0x2a130b, 0.94); g.fillRect(0, 0, W, L.hud);
      g.fillStyle(0xc1121f, 1); g.fillRect(0, L.hud - 6, W, 6);
      g.fillStyle(0xffd166, 1); for (let x = 8; x < W; x += 28) g.fillCircle(x, L.hud - 3, 2);
      const mk = (x, label, fn, w) => {
        // v5 精緻小漆牌：紅漆底＋細金線＋柔和陰影；看起來小、點擊範圍維持 ≥44pt（透明加大）
        w = w || 46; const h = 40;
        const c = this.add.container(x, 36).setDepth(203);
        const bg = this.add.graphics();
        bg.fillStyle(0x000000, 0.3); bg.fillRoundedRect(-w / 2 + 1, -h / 2 + 3, w, h, 10);
        bg.fillStyle(0x8e1414, 1); bg.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
        bg.fillStyle(0xb51c1c, 1); bg.fillRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h / 2 - 2, { tl: 8, tr: 8, bl: 0, br: 0 });
        bg.lineStyle(1.5, 0xd6a648, 1); bg.strokeRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 7);
        const t = T(this, 0, 0, label, label.length > 1 && label !== 'II' ? 16 : 18, '#ffe7a8', { stroke: '#4a0d0d', strokeThickness: 3 }).setOrigin(0.5);
        c.add([bg, t]); c.setSize(Math.max(84, w + 30), 76).setInteractive(); c.role = { type: 'btn', fn }; c.label = t;
        return c;
      };
      this.btnMute = mk(W - 92, '音', () => { Sfx.setOn(!Sfx.on); this.paintMute(); this.cb.onMute && this.cb.onMute(Sfx.on); });
      // v7.0.17：右上角「音」改成音符，樣式對齊旁邊的暫停鈕；靜音時加斜線並變暗
      this.btnMute.label.setVisible(false);
      this.btnMute.note = this.add.graphics();
      this.btnMute.add(this.btnMute.note);
      this.btnMute.name = 'sound';
      this.paintMute = () => {
        const g = this.btnMute.note; g.clear();
        const on = !!Sfx.on;
        const col = on ? 0xffe7a8 : 0x8a8a8a;
        g.fillStyle(col, 1); g.lineStyle(3, col, 1);
        g.fillEllipse(-5, 8, 13, 10);
        g.fillRect(0, -12, 3.2, 20);
        g.beginPath(); g.moveTo(3, -12); g.lineTo(12, -6); g.lineTo(12, -1); g.lineTo(3, -7); g.closePath(); g.fillPath();
        if (!on) { g.lineStyle(3.2, 0xffe7a8, 1); g.lineBetween(-13, 13, 13, -13); }
      };
      this.paintMute();
      if (this.mode !== 'day') {
        T(this, 18, L.hud / 2 - 2, this.mode === 'lesson' ? '教學' : '練習', 34, '#ffd166').setOrigin(0, 0.5).setDepth(201);
        this.hudDish = T(this, 110, L.hud / 2 - 2, '', 22, '#fff3d6').setOrigin(0, 0.5).setDepth(201);
        this.btnExit = mk(W - 42, '離開', () => this.cb.onExit && this.cb.onExit(), 64);
        if (this.mode === 'practice') this.btnMenu = mk(W - 170, '換菜', () => this.cb.onPracticeMenu && this.cb.onPracticeMenu(), 64);
        this.lessonCard = this.add.container(W / 2, L.hud + 120).setDepth(204).setVisible(false);
        this.lessonBg = this.add.graphics(); this.lessonTxt = T(this, 0, 0, '', 24, '#3a1606', { stroke: '#fff7e0', strokeThickness: 2, align: 'center', wordWrap: { width: W - 120 } }).setOrigin(0.5);
        this.lessonCard.add([this.lessonBg, this.lessonTxt]);
        this.comboTxt = T(this, W / 2, L.hud + 74, '', 34, '#ffd166').setOrigin(0.5).setDepth(205).setAlpha(0);
        this.coinTarget = { x: 200, y: 30 };
        return;
      }
      this.hudDay = T(this, 14, 30, `第${this.cfg.day}天`, 24, '#ffd166').setOrigin(0, 0.5).setDepth(201); // v7.0.19：第N天與右側 $0／金幣同一水平中線；路邊攤仍在下方
      this.hudLoc = T(this, 14, 48, this.cfg.loc.name, 16, '#fff3d6').setDepth(201);
      this.hudTime = T(this, 238, L.hud / 2 - 3, '3:00', 40, '#ffffff').setOrigin(0.5).setDepth(201);
      this.add.image(352, 30, 'coin').setDisplaySize(34, 34).setDepth(201);
      this.coinTarget = { x: 352, y: 30 };
      this.hudMoney = T(this, 374, 30, '$0', 30, '#ffd166').setOrigin(0, 0.5).setDepth(201);
      this.goal = this.add.graphics().setDepth(201);
      this.hudGoal = T(this, 470, 61, '', 14, '#fff3d6').setOrigin(0.5).setDepth(202);
      this.btnPause = mk(W - 34, 'II', () => this.cb.onPause && this.cb.onPause());
      // v7.0.18：暫停符號放大，高度與垂直中心對齊左邊的音符
      this.btnPause.label.setVisible(false);
      {
        const pg = this.add.graphics();
        pg.fillStyle(0xffe7a8, 1);
        const bh = 25, bw = 5.5, gap = 5;
        pg.fillRoundedRect(-gap / 2 - bw, -bh / 2, bw, bh, 1.6);
        pg.fillRoundedRect(gap / 2, -bh / 2, bw, bh, 1.6);
        this.btnPause.add(pg);
      }
      // v6：營業中不再有「看廣告救援」按鈕
      this.comboTxt = T(this, W / 2, L.hud + 90, '', 34, '#ffd166').setOrigin(0.5).setDepth(205).setAlpha(0);
    }
    // 即時服務評價（沒有過關門檻）
    drawGoal() {
      if (this.mode !== 'day') return;
      const st = this.st, g = this.goal;
      const r = st.ordered ? D.rate(st, this.cfg.locIdx || 0) : null;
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
      this.hearts = P('soft', { speed: { min: 40, max: 120 }, angle: { min: 240, max: 300 }, scale: { start: 0.22, end: 0.04 }, alpha: { start: 0.28, end: 0 }, lifespan: 700, tint: [0xffd0dc, 0xfff4d2, 0xffffff], blendMode: 'ADD', gravityY: 80 });
      this.crumbs = P('dot', { speed: { min: 30, max: 90 }, angle: { min: 200, max: 340 }, scale: { start: 0.3, end: 0.1 }, lifespan: 450, tint: [0xffe0a0, 0xffffff, 0xd08040], gravityY: 300 }, 32);
      // 鑊氣：整團火焰吞沒炒鍋
      this.bigFlame = P('flame', { speed: { min: 160, max: 520 }, angle: { min: 205, max: 335 }, scale: { start: 1.6, end: 0.1 }, alpha: { start: 1, end: 0 }, rotate: { min: -30, max: 30 }, lifespan: { min: 380, max: 820 }, tint: [0xffffff, 0xfff1a8, 0xffb02e, 0xff6a00, 0xff3d00], blendMode: 'ADD', gravityY: -260 }, 75);
      this.goldDust = P('soft', { speed: { min: 80, max: 260 }, scale: { start: 0.45, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 900, tint: [0xffd166, 0xfff3b0, 0xffb52e], blendMode: 'ADD', gravityY: 120 }, 76);
    }

    // ---------- 情境提示（第一天、教學） ----------
    buildHints() {
      const L = this.L;
      this.hint = { cur: null, tween: null };
      this.hintBox = this.add.container(W / 2, L.workTop + 30).setDepth(150).setVisible(false);
      this.hintBg = this.add.graphics();
      this.hintTxt = T(this, 0, 0, '', 22, '#3a1606', { stroke: '#fff7e0', strokeThickness: 2 }).setOrigin(0.5);
      this.hintBox.add([this.hintBg, this.hintTxt]);
      this.hand = this.add.image(0, 0, 'hand').setOrigin(0.35, 0.05).setDepth(151).setVisible(false).setScale(0.95);
    }
    // 提示氣泡的 x：目前料理台裝盤區中心（涼拌＝裝盤台、炒鍋／炸鍋／蒸燉＝鍋心），不是螢幕正中。右邊調味架會把工作區往左推。
    stationCenterX() {
      const v = this.view;
      if (v === 'cold' && this.coldBoard) return this.coldBoard.x;
      const units = v === 'wok' ? this.woks : v === 'fryer' ? this.fryers : (this.pots && this.pots[v]) || [];
      if (units.length) return units.reduce((s, u) => s + u.x, 0) / units.length;
      return W / 2;
    }
    showHint(id, text, from, to) {
      this.hintBox.setPosition(this.stationCenterX(), this.L.workTop + 30);
      if (this.hint.cur === id) return;
      this.clearHint();
      this.hint.cur = id;
      this.hintBox.setPosition(this.stationCenterX(), this.L.workTop + 30);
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
      const L = this.L, v = this.view;
      const binOf = (k, vw) => this.bins.find((s) => s.k === k && s.view === vw);
      const burntW = this.woks.find((w) => w.burnt);
      const emptyWok = this.woks.find((w) => !w.food && !w.burnt);
      const fr = this.fryer;
      const filledPlate = this.plates.find((p) => p.dish);
      const emptyPlate = this.plates.find((p) => !p.dish);
      const wanted = (key) => this.parties.find((p) => p.state === 'wait' && p.order.some((o, k) => o === key && !p.got[k]));
      const tableFor = (key) => { const p = wanted(key); return p ? this.tables[p.t] : null; };
      const beerP = wanted('beer');
      const draftP = wanted('d_draft');
      const closedB = this.beerSlots.find((b) => b.state === 'closed'), openB = this.beerSlots.find((b) => b.state === 'open');
      const openBottle = this.beerSlots.find((b) => b.state === 'open' && !b.draft);
      const openMug = this.beerSlots.find((b) => b.state === 'open' && b.draft);
      const dirty = this.tables.find((t) => t.dirty > 0);
      const nextFood = (() => { const sel = this.selDish && this.selDish(); if (sel && !sel.beer) return sel; for (const p of this.parties) if (p.state === 'wait') for (let k = 0; k < p.order.length; k++) if (!p.got[k] && !(D.DISH[p.order[k]] && D.DISH[p.order[k]].beer)) return D.DISH[p.order[k]]; return null; })();
      let h = null;
      const wok = this.woks.find((w) => w.food && !w.burnt);
      const tabOf = (id) => this.tabList.find((t) => t.id === id);
      if (burntW && v === 'wok' && !done('burn')) h = ['burn', '燒焦了！拖去垃圾桶倒掉', this.P(burntW), { x: this.tools.bin.x, y: this.tools.bin.y }];
      else if (fr && fr.burnt && v === 'fryer') h = ['fburn', '炸焦了！把炸籃拖去垃圾桶', this.P(fr.basket), { x: this.tools.bin.x, y: this.tools.bin.y }];
      else if (filledPlate && !done('serve')) { const tb = tableFor(filledPlate.dish.key); if (tb) h = ['serve', '端到點這道菜的那一桌（或拖到點單上）！', { x: filledPlate.x, y: filledPlate.y - 10 }, { x: tb.x, y: L.tableY - 40 }]; }
      if (!h && v === 'fryer' && fr && fr.food && !fr.burnt) {
        const f = fr.food, d = nextFood && nextFood.station === 'fryer' ? nextFood : null, ps = binOf('pepsalt', 'fryer');
        if (fr.state === 'loaded') h = ['f_drop', '點一下炸籃：放進油鍋！', this.P(fr.basket), null];
        else if (fr.state === 'frying' && f.p >= 1) h = ['f_lift', '金黃了！點一下炸籃起鍋', this.P(fr.basket), null];
        else if (fr.state === 'frying') h = ['f_wait', '看油溫和顏色…等它變金黃', { x: fr.potX, y: fr.potY - 40 }, null];
        else if (fr.state === 'up' && f.p < 0.8) h = ['f_drop2', '還沒熟，再點一下放回油鍋', this.P(fr.basket), null];
        else if (fr.state === 'up' && f.shakes < 3) h = ['f_shake', `連點炸籃甩油！(${f.shakes}/3)`, this.P(fr.basket), null];
        else if (fr.state === 'up' && !f.season && d && ps) h = ['f_season', '撒上胡椒鹽！', this.P(ps), this.P(fr.basket)];
        else if (fr.state === 'up' && emptyPlate) h = ['f_plate', '把炸籃拖到盤子上', this.P(fr.basket), { x: emptyPlate.x, y: emptyPlate.y }];
        if (h && !lesson && done('fry_' + h[0])) h = null;
      }
      if (!h && v === 'wok' && wok) {
        const f = wok.food, d = nextFood && nextFood.station === 'wok' && nextFood.ing === f.ing ? nextFood : null;
        const P = d ? D.dishParts(d) : { adds: [], seasons: [] }, fs = [f.season, f.season2], fa = f.adds || [];
        const needS = P.seasons.find((x) => !fs.includes(x)), needA = P.adds.find((x) => !fa.includes(x));
        if (needA) this.showBin(needA, 'wok');
        if (needS) this.showBin(needS, 'wok');
        const sb = needS ? binOf(needS, 'wok') : null, ab = needA ? binOf(needA, 'wok') : null, ob = binOf('oil', 'wok');
        // id 要帶料名：客家大鍋炒連續加中卷／韭菜、蒜頭／辣椒時，同一顆 id 會讓手指卡在第一樣
        if (d && needA && ab && (d.kungfu || lesson || !done('kf_add'))) h = ['kf_add:' + needA, `「${d.name}」還要加${D.ING[needA].name}，拖進鍋裡！`, { x: ab.x, y: ab.y - 34 }, this.P(wok)];
        else if (d && needS && sb && (!done('season') || lesson || d.kungfu)) h = ['season:' + needS, `「${d.name}」要加${D.SEASON[needS].name}，拖進鍋裡！`, this.P(sb), this.P(wok)];
        else if (f.p >= 1 && emptyPlate && (!done('plate') || lesson)) h = ['plate', '變色就熟了！拖到盤子上', this.P(wok), { x: emptyPlate.x, y: emptyPlate.y }];
        else if (!lesson && ob && !done('oil') && f.p < 0.7 && !f.oiled) h = ['oil', '加分技巧：沙拉油拖進鍋 → 火力全開、熟更快、不黏鍋（可不加）', this.P(ob), this.P(wok)];
        else if (lesson && wok.fire !== 2 && !f.wokhei && f.p < 0.9) h = ['l_fire', '點下面「大火」', { x: wok.x + wok.segW, y: wok.knob.y }, null];
        else if (lesson && !f.wokhei && f.p < 1.2) h = ['l_toss', '大火連翻 3 下 → 鑊氣！（點鍋子）', this.P(wok), null];
        else if (!done('toss') && f.p < 1) h = ['toss', '一直點鍋子翻炒！不翻會黏鍋', { x: wok.x + 10, y: wok.y - 20 }, null];
        else if (!done('wokhei') && wok.fire === 2 && !f.wokhei && this.cfg.day >= 2) h = ['wokhei', '大火連翻 3 下有「鑊氣」加價！', this.P(wok), null];
        else if (lesson && f.p < 1) h = ['l_wait', '繼續翻炒，等顏色變熟', this.P(wok), null];
      }
      if (!h && v === 'cold' && this.coldBoard && nextFood && nextFood.station === 'cold') {
        const u = this.coldBoard, f = u.food, b = binOf(nextFood.ing, 'cold');
        if (nextFood.ing) this.showBin(nextFood.ing, 'cold');
        if (nextFood.season) this.showBin(nextFood.season, 'cold');
        const sb = nextFood.season ? binOf(nextFood.season, 'cold') : null;
        if (!f && b) h = ['drag', `點一下或把${D.ING[nextFood.ing].name}放到裝盤台上`, { x: b.x, y: b.y - 34 }, this.P(u)];
        else if (f && nextFood.season && f.season !== nextFood.season && sb) h = ['season', `淋上${D.SEASON[nextFood.season].name}`, this.P(sb), this.P(u)];
        else if (f && emptyPlate && (!done('plate') || lesson)) h = ['plate', '點一下裝盤台，或拖到出菜盤', this.P(u), { x: emptyPlate.x, y: emptyPlate.y }];
      }
      if (!h && nextFood && (!done('drag') || lesson)) {
        const sv = nextFood.station || 'wok';
        const target = sv === 'fryer' ? (fr && !fr.food ? fr.basket : null) : sv === 'cold' ? (this.coldBoard && !this.coldBoard.food ? this.coldBoard : null) : (this.pots[sv] ? (this.pots[sv].find((u) => !u.food) || null) : (emptyWok && !wok ? emptyWok : null));
        if (nextFood.ing) this.showBin(nextFood.ing, sv);
        const b = binOf(nextFood.ing, sv);
        const where = sv === 'fryer' ? '炸籃' : sv === 'cold' ? '裝盤台' : sv === 'steamer' ? '蒸籠' : sv === 'stew' ? '燉鍋' : '炒鍋';
        if (v === sv && target && b) h = ['drag', `把${D.ING[nextFood.ing].name}拖進${where}`, { x: b.x, y: b.y - 34 }, this.P(target)];
      }
      if (!h && v === 'drinks' && openMug && !done('draftserve')) { const tb = tableFor('d_draft'); if (tb) h = ['draftserve', '把中間的生啤酒拖給客人', { x: openMug.x, y: openMug.y - 20 }, { x: tb.x, y: L.tableY - 40 }]; }
      if (!h && v === 'drinks' && openBottle && !done('beerserve')) { const tb = tableFor('beer'); if (tb) h = ['beerserve', '把開好的啤酒端給客人', { x: openBottle.x, y: openBottle.y - 20 }, { x: tb.x, y: L.tableY - 40 }]; }
      if (!h && v === 'drinks' && closedB && !done('open')) h = ['open', '拿開瓶器拖到瓶蓋上開瓶', this.openerHome, { x: closedB.x, y: closedB.y - 40 }];
      if (!h && v === 'drinks' && draftP && this.draft && !done('draft') && !openMug) {
        const slot = (this.draft.pouring && this.draft.slot) || this.freeBeerSlot() || this.beerSlots[0];
        h = ['draft', '按住拉霸，看中間杯子倒到綠線再放開', { x: this.draft.x, y: this.draft.y }, slot ? { x: slot.x, y: slot.y } : null];
      }
      if (!h && v === 'drinks' && beerP && !done('beer') && !closedB && !openBottle) { const s = this.beerSlots[0]; h = ['beer', this.cfg.chilled ? '客人要冰啤酒！從冰箱拖到檯子上' : '客人要啤酒！從啤酒箱拖到檯子上', { x: this.tools.beer.x, y: this.tools.beer.y }, { x: s.x, y: s.y - 10 }]; }
      // 要做的東西在別的料理台：提示切換分頁（第一次）
      if (!h && !done('tab') && !lesson) {
        const needV = (beerP || draftP) && (!nextFood) ? 'drinks' : nextFood ? (nextFood.station || 'wok') : (beerP || draftP) ? 'drinks' : null;
        const tb = needV && needV !== v ? tabOf(needV) : null;
        if (tb && tb.open) h = ['tab', `點下面的「${D.TABS.find((t) => t.id === needV).name}」切換料理台`, { x: tb.x, y: tb.y - 20 }, null];
      }
      if (!h && dirty && !done('clean')) h = ['clean', dirty.cash ? '客人把錢放桌上了！點一下收錢' : '點桌子收拾乾淨', { x: dirty.x, y: L.tableY - 20 }, null];
      if (h) this.showHint(...h); else this.clearHint();
    }
