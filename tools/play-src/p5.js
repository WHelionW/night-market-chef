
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
