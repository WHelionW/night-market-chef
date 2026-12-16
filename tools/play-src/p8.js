
  Object.assign(Play.prototype, {
    // ===================== v5 蒸籠／燉鍋（同一套「鍋位」邏輯，最多 4 口，2×2 排列） =====================
    // 食材拖進鍋 → 自動開始蒸／燉（不用翻）→ 中途可以加調味 → 綠色區間點一下或拖到盤子 → 過頭會乾掉
    potSpec(kind) {
      return kind === 'steamer'
        ? { name: '蒸籠', base: 'steamer', lid: 'steamer_lid', tMul: 2.2, wpMul: 1.7, woMul: 1.6, burnTxt: '蒸過頭了！', steamTint: 0xffffff, dry: 0xe8e1cf }
        : { name: '燉鍋', base: 'stewpot', lid: 'stewpot_lid', tMul: 3.4, wpMul: 2.2, woMul: 2.0, burnTxt: '燉乾了！', steamTint: 0xfff3dc, dry: 0x6b4a2a };
    },
    buildPotView(kind, n) {
      const items = D.trayFor(this.cfg.menu, kind);
      const A = this.stationLayout(items, kind);
      const kinds = Array.from({ length: Math.max(1, Math.min(D.POT_MAX, n || 1)) }, () => kind);
      const S = this.layoutStationsIn(kinds, A.left, A.right, A.top, A.bot, 'pot');
      this.pots[kind] = kinds.map((_, i) => this.makePot(kind, i, S.pos[i].x, S.pos[i].y, S.sz));
    },
    makePot(kind, i, x, y, sz) {
      const sp = this.potSpec(kind);
      const base = this.add.image(x, y + 10 * sz, sp.base).setDepth(44); base.setScale((210 * sz) / base.width);
      // 食物在鍋口前面（看得到熟度）；蓋子掀開斜放在後上方
      const foodL = this.add.container(x, y - base.displayHeight * (kind === 'steamer' ? 0.12 : 0.18)).setDepth(45);
      const lid = this.add.image(x, y - 4 * sz, sp.lid).setDepth(46); lid.setScale((kind === 'steamer' ? 212 : 196) * sz / lid.width);
      const lidHome = { x, y: kind === 'steamer' ? y - 22 * sz : y - 34 * sz, a: 0 }, lidOpen = { x: x + 70 * sz, y: y - 92 * sz, a: 22 };
      lid.setPosition(lidHome.x, lidHome.y);
      const steam = this.add.particles(x, y - 40 * sz, 'soft', {
        speedY: { min: -90, max: -40 }, speedX: { min: -20, max: 20 }, scale: { start: 0.35 * sz, end: 1.4 * sz },
        alpha: { start: 0.35, end: 0 }, lifespan: 1300, tint: sp.steamTint, frequency: -1,
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 120 * sz, 16 * sz) },
      }).setDepth(70);
      const bar = this.add.graphics().setDepth(47);
      const label = T(this, x, y + 120 * sz, `${sp.name} ${i + 1}`, 15, '#fff3d6').setOrigin(0.5).setDepth(47);
      const warn = T(this, x, y - 120 * sz, '', 22, '#ff5a4f').setOrigin(0.5).setDepth(72);
      const zone = this.add.zone(x, y - 6 * sz, 236 * sz, 210 * sz).setInteractive().setDepth(61);
      zone.role = { type: 'pot', st: kind, i };
      const u = { kind, i, x, y, sz, sp, base, foodL, lid, lidHome, lidOpen, steam, bar, label, warn, zone, food: null, burnt: false, imgs: null, snd: Sfx.fryLoop(), _bt: 0 };
      this.sounds.push(u.snd);
      return u;
    },
    allUnits() { return [...(this.woks || []), ...(this.fryers || []), ...((this.pots && this.pots.steamer) || []), ...((this.pots && this.pots.stew) || [])]; },
    potUnit(r) { return r && this.pots && this.pots[r.st] ? this.pots[r.st][r.i] : null; },
    potLid(u, open) {
      this.tweens.killTweensOf(u.lid);
      const p = open ? u.lidOpen : u.lidHome;
      this.tweens.add({ targets: u.lid, x: p.x, y: p.y, angle: p.a, duration: 220, ease: open ? 'Back.out' : 'Quad.in' });
    },
    potLoad(u, k) {
      const ing = D.ING[k];
      if (!ing || !ing[u.kind === 'steamer' ? 'steam' : 'stew']) { this.say(`${ing ? ing.name : '這個'}不適合放進${u.sp.name}`, u.x, u.y - 120 * u.sz); return false; }
      if (u.food) { this.say(u.burnt ? '先把乾掉的倒掉' : `${u.sp.name}裡已經有東西了`, u.x, u.y - 120 * u.sz); return false; }
      const wm = this.winMul(), t = ing.t * u.sp.tMul;
      u.food = { ing: k, season: null, p: 0, t, pEnd: 1 + (ing.wp * u.sp.wpMul * wm) / t, tosses: 3 };
      u.food.pBurn = u.food.pEnd + (ing.wo * u.sp.woMul) / t;
      u.foodL.removeAll(true);
      const mk = (s) => { const im = this.add.image(0, 0, `${k}_${s}`); im.setScale((120 * u.sz) / im.width); u.foodL.add(im); return im; };
      u.imgs = { raw: mk('raw'), ok: mk('ok'), burnt: mk('burnt') };
      u.imgs.ok.setAlpha(0); u.imgs.burnt.setAlpha(0);
      this.swapCooked(u.imgs.ok, u.kind, u.food, 120 * u.sz);
      u.foodL.setVisible(true);
      u.foodL.y = u.y - 90 * u.sz; this.tweens.add({ targets: u.foodL, y: u.y - u.base.displayHeight * (u.kind === 'steamer' ? 0.12 : 0.18), duration: 260, ease: 'Bounce.out' });
      this.potLid(u, true);
      u.steam.start(); Sfx.drop();
      this.markHint('drag'); this.lessonEvent('ing');
      return true;
    },
    potSeason(u, s) {
      if (!u.food || u.burnt) { this.say(u.burnt ? '乾掉了，倒掉吧' : `先把食材放進${u.sp.name}`, u.x, u.y - 120 * u.sz); return false; }
      if (u.food.season) { this.say('已經調味過了', u.x, u.y - 120 * u.sz); return false; }
      u.food.season = s;
      const ic = this.add.image(44 * u.sz, -16 * u.sz, s); ic.setScale((44 * u.sz) / ic.width); u.foodL.add(ic);
      this.swapCooked(u.imgs && u.imgs.ok, u.kind, u.food, 120 * u.sz);
      Sfx.season(); this.glitter.explode(12, u.x, u.y - 30);
      this.markHint('season'); this.lessonEvent('season');
      return true;
    },
    potTap(u) {
      if (!u.food) { this.say(`把食材拖進${u.sp.name}`, u.x, u.y - 120 * u.sz); return; }
      if (u.burnt) { this.say(`${u.sp.burnTxt}拖去垃圾桶`, u.x, u.y - 120 * u.sz); Sfx.bad(); return; }
      if (u.food.p < 0.8) { this.say('還沒好，再等一下', u.x, u.y - 120 * u.sz); return; }
      const p = this.resolvePlate();
      if (!p || p.dish) { this.say('出菜盤滿了', u.x, u.y - 120 * u.sz); return; }
      this.platePot(u, p);
    },
    platePot(u, p) {
      if (u.burnt) { this.say(`${u.sp.burnTxt}倒進垃圾桶`, u.x, u.y - 120 * u.sz); return false; }
      p = this.resolvePlate(p);
      if (!p || p.dish) { this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '這個盤子有菜了', (p || this.plates[0]).x, (p || this.plates[0]).y - 60); return false; }
      const f = u.food; if (!f) return false;
      if (f.p < 0.8) { this.say('還沒好！再等一下', u.x, u.y - 120 * u.sz); return false; }
      if (!this.havePlate()) return false;
      const q = f.p < 1 ? '半熟' : f.p <= f.pEnd ? '完美' : '過熟';
      let key = D.dishKey(u.kind, f.ing, f.season);
      if (!D.DISH[key] && D.DISH[D.dishKey(u.kind, f.ing, null)]) key = D.dishKey(u.kind, f.ing, null);
      const d = D.DISH[key];
      this.putOnPlate(p, { key, ing: f.ing, season: f.season, q, tosses: 3, wokhei: false, img: d ? D.dishImg(d) : `${f.ing}_ok`, unknown: !d, station: u.kind });
      if (q === '完美') this.glitter.explode(16, p.x, p.y - 10);
      Sfx.plate && Sfx.plate();
      this.clearPot(u);
      this.lessonEvent('plate');
      return true;
    },
    clearPot(u) {
      this.tweens.killTweensOf(u.foodL);
      u.food = null; u.burnt = false; u.imgs = null; u.foodL.removeAll(true); u.foodL.setVisible(true);
      u.steam.stop(); u.bar.clear(); u.warn.setText(''); u.base.clearTint(); u._bt = 0;
      this.potLid(u, false);
    },
    dumpPot(u) {
      const food = u.food, burnt = u.burnt; let key = food ? D.dishKey(u.kind, food.ing, food.season) : null;
      this.clearPot(u); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      if (food) { if (!burnt) this.mistake(key, 'waste'); this.chargeWaste(D.WASTE.ofDish(key, burnt, !D.DISH[key]), burnt ? D.WASTE.scoreBurnt : D.WASTE.scoreDish); }
      this.lessonEvent('dump');
    },
    stepPot(u, dt) {
      const f = u.food;
      if (!f) { u.snd.set(0); return; }
      const shown = this.view === u.kind;
      if (!u.burnt) {
        f.p += (dt / f.t) * (this.cfg.cookMul || 1);
        if (f.p >= f.pBurn) {
          u.burnt = true; this.st.burnt++; this.mistakeFood(u.kind, f, 'burnt'); Sfx.burnt(); this.floatTxt(u.sp.burnTxt, u.x, u.y - 110 * u.sz, '#ff5a4f');
          u.base.setTint(0x9a8a7a); u.imgs.burnt.setAlpha(1); u.imgs.ok.setAlpha(0); u.imgs.raw.setAlpha(0);
        } else {
          const rawA = 1 - clamp((f.p - 0.2) / 0.8, 0, 1), burnA = clamp((f.p - f.pEnd) / (f.pBurn - f.pEnd), 0, 1);
          u.imgs.raw.setAlpha(rawA); u.imgs.ok.setAlpha((1 - rawA) * (1 - burnA)); u.imgs.burnt.setAlpha(burnA);
        }
        u.steam.setFrequency(f.p < 0.5 ? 260 : f.p < 1 ? 130 : 70);
        u.snd.set(shown ? 0.22 : 0);
      } else { u.steam.setFrequency(320); u.snd.set(0); }
      // 進度條、提示：只有看得到的時候才重畫（省電）
      u._bt -= dt;
      if (shown && u._bt <= 0) {
        u._bt = 0.1;
        const bw = 150 * u.sz; this.drawBar(u.bar, u.x - bw / 2, u.y + 100 * u.sz, bw, Math.min(f.p, f.pBurn), f.pEnd, f.pBurn);
        u.warn.setText(u.burnt ? '倒掉重來' : f.p > f.pEnd ? '快起鍋！' : f.p >= 1 ? '好了！點一下裝盤' : '');
      }
    },

    // ===================== 涼拌小菜：冷藏櫃拿現成 → 淋醬 → 裝盤（沒有火候） =====================
    buildColdView() {
      const items = D.trayFor(this.cfg.menu, 'cold');
      const A = this.stationLayout(items, 'cold');
      const x = (A.left + A.right) / 2, y = (A.top + A.bot) / 2 - 6;
      const sz = Math.min(1.2, Math.max(0.72, (A.right - A.left) / 300, (A.bot - A.top) / 260));
      this.coldBoard = this.makeColdBoard(x, y, sz);
    },
    makeColdBoard(x, y, sz) {
      const base = this.add.graphics().setDepth(44);
      const bw = 220 * sz, bh = 168 * sz;
      base.fillStyle(0x4b5560, 1); base.fillRoundedRect(x - bw / 2, y - bh / 2 + 18 * sz, bw, bh - 8 * sz, 16);
      base.fillStyle(0x9aa5b1, 1); base.fillRoundedRect(x - bw / 2 + 8, y - bh / 2 + 24 * sz, bw - 16, bh - 28 * sz, 12);
      const plate = this.add.image(x, y + 8 * sz, 'plate').setDepth(45);
      plate.setDisplaySize(176 * sz, 110 * sz);
      const foodL = this.add.container(x, y - 6 * sz).setDepth(46);
      const tip = T(this, x, y + 86 * sz, '裝盤台・點一下或拖到盤子', 15, '#fff3d6').setOrigin(0.5).setDepth(47);
      const warn = T(this, x, y - 92 * sz, '', 20, '#fff7e0').setOrigin(0.5).setDepth(72);
      const zone = this.add.zone(x, y, 236 * sz, 200 * sz).setInteractive().setDepth(61);
      zone.role = { type: 'board' };
      const u = { kind: 'cold', x, y, sz, base, plate, foodL, tip, warn, zone, food: null, imgs: null };
      return u;
    },
    coldNeed(ing) {
      const d = (this.cfg.menu || []).map((k) => D.DISH[k]).find((q) => q && q.station === 'cold' && q.ing === ing);
      return d ? d.season : null;
    },
    coldLoad(k) {
      const u = this.coldBoard; if (!u) return false;
      if (!D.ING[k] || D.ING[k].box !== 'cold') { this.say('這不是小菜', u.x, u.y - 110 * u.sz); return false; }
      if (u.food) { this.say('先把這盤裝好或倒掉', u.x, u.y - 110 * u.sz); return false; }
      u.food = { ing: k, season: null, p: 1, pEnd: 1, tosses: 3 };
      u.foodL.removeAll(true);
      const im = this.add.image(0, 0, `${k}_ok`); im.setScale((130 * u.sz) / im.width); u.foodL.add(im); u.foodImg = im;
      u.foodL.setVisible(true);
      u.foodL.y = u.y - 40 * u.sz; this.tweens.add({ targets: u.foodL, y: u.y - 6 * u.sz, duration: 220, ease: 'Back.out' });
      const need = this.coldNeed(k);
      u.warn.setText(need ? `再淋${D.SEASON[need].name}` : '點一下裝盤');
      Sfx.drop(); this.markHint('drag'); this.lessonEvent('ing'); this.dirtyRecipe = true;
      return true;
    },
    coldSeason(s) {
      const u = this.coldBoard; if (!u) return false;
      if (!u.food) { this.say('先從冷藏櫃拿出小菜', u.x, u.y - 110 * u.sz); return false; }
      if (u.food.season) { this.say('已經淋過醬了', u.x, u.y - 110 * u.sz); return false; }
      u.food.season = s;
      const ic = this.add.image(48 * u.sz, -10 * u.sz, s); ic.setScale((40 * u.sz) / ic.width); u.foodL.add(ic);
      this.swapCooked(u.foodImg, 'cold', u.food, 130 * u.sz);
      u.warn.setText('點一下裝盤');
      Sfx.season(); this.glitter.explode(12, u.x, u.y - 20);
      this.markHint('season'); this.lessonEvent('season'); this.dirtyRecipe = true;
      return true;
    },
    coldTap() {
      const u = this.coldBoard; if (!u) return;
      if (!u.food) { this.say('從冷藏櫃拿出小菜', u.x, u.y - 110 * u.sz); return; }
      const p = this.resolvePlate();
      if (!p || p.dish) { this.say('出菜盤滿了', u.x, u.y - 110 * u.sz); return; }
      this.plateCold(u, p);
    },
    plateCold(u, p) {
      if (!u || !u.food) return false;
      p = this.resolvePlate(p);
      if (!p || p.dish) { this.say(this.plates.every((q) => q.dish) ? '出菜盤滿了' : '這個盤子有菜了', (p || this.plates[0]).x, (p || this.plates[0]).y - 60); return false; }
      if (!this.havePlate()) return false;
      const f = u.food, need = this.coldNeed(f.ing);
      const key = D.matchDish('cold', f.ing, [f.season], []) || D.dishKey('cold', f.ing, f.season);
      const d = D.DISH[key];
      const q = (need && f.season !== need) ? '半熟' : d ? '完美' : '過熟';
      this.putOnPlate(p, { key, ing: f.ing, season: f.season, q, tosses: 3, wokhei: false, img: d ? D.dishImg(d) : `${f.ing}_ok`, unknown: !d, station: 'cold' });
      this.clearCold(u);
      return true;
    },
    clearCold(u) {
      u = u || this.coldBoard; if (!u) return;
      this.tweens.killTweensOf(u.foodL);
      u.food = null; u.imgs = null; u.foodL.removeAll(true); u.foodL.setVisible(true);
      u.warn.setText('');
    },
    dumpCold(u) {
      u = u || this.coldBoard; if (!u || !u.food) return;
      const key = D.dishKey('cold', u.food.ing, u.food.season);
      this.clearCold(u); Sfx.trash();
      this.tweens.add({ targets: this.tools.bin.img, angle: { from: -10, to: 0 }, duration: 300, ease: 'Elastic.out' });
      this.mistake(key, 'waste'); this.chargeWaste(D.WASTE.ofDish(key, false, !D.DISH[key]), D.WASTE.scoreDish);
      this.lessonEvent('dump');
    },
  });
