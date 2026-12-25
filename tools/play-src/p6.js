
    // ---------- 主迴圈 ----------
    update(time, delta) {
      if (this.st.over && this.st.closed) return;
      const dt = Math.min(0.05, delta / 1000) * this.timeScale;
      // v5 全域防護：單一幀出錯不會讓整個遊戲卡死（記錄下來、放掉拖曳、下一幀繼續）
      try { this.step(dt); this.chalTick(); } catch (e) { NMPlay.logError(e, 'update'); try { this.cancelDrag && this.cancelDrag(true); } catch (e2) {} }
      if (NMPlay.debug) NMPlay.debugTick(this, delta);
    }
    step(dt) {
      const st = this.st, cfg = this.cfg, day = this.mode === 'day';
      if (!st.over) {
        st.time += dt;
        if (day) {
          if (st.time < st.len && this.queue.length < 4 && st.time >= this.schedule[0] && st.time >= (st.nextArrival || 0)) {
            this.schedule.shift();
            this.spawnParty();
            st.nextArrival = st.time + this.arrivalGap;
          }
          if (cfg.day >= 2 && !st.catDone) { st.catT -= dt; if (st.catT <= 0) { st.catDone = true; this.spawnCat(); } }
          if (cfg.day >= 2) { st.spillT -= dt; if (st.spillT <= 0) { this.spawnSpill(); st.spillT = rnd(30, 50); } }
          // 排隊耐心
          this.queue.forEach((p, qi) => {
            p.qPat -= dt;
            const r = clamp(p.qPat / D.curve.queuePatience, 0, 1), g = p.qRing; g.clear();
            if (qi === 0) { g.lineStyle(7, r > 0.5 ? 0x4ade80 : r > 0.25 ? 0xfacc15 : 0xef4444, 1); g.beginPath(); g.arc(p.qx, this.L.floorY - this.standH() - 6, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r); g.strokePath(); }
          });
          const gone = this.queue.filter((p) => p.qPat <= 0);
          gone.forEach((p) => { this.queue = this.queue.filter((x) => x !== p); st.lost++; this.partyLeave(p, true); });
          if (gone.length) this.layoutQueue();
        }
        this.sweepStuckDrag && this.sweepStuckDrag();
        // 點單列慣性
        if (!this.tkDragging && (this.tkMaxScroll || 0) > 0 && this.tkScrollV) {
          this.tkScroll = clamp((this.tkScroll || 0) + this.tkScrollV * dt, 0, this.tkMaxScroll);
          this.tkScrollV *= Math.exp(-5.5 * dt);
          if (this.tkScroll <= 0 || this.tkScroll >= this.tkMaxScroll) this.tkScrollV = 0;
          if (Math.abs(this.tkScrollV) < 14) this.tkScrollV = 0;
          this.applyTkScroll(false);
        }
        if (this.tkModal && this.tkModal.timeTxt && this.tkModal.p) {
          const sec = Math.max(0, Math.ceil(this.tkModal.p.pat || 0));
          const label = this.mode === 'day' ? `剩餘 ${sec} 秒` : '練習中';
          if (this.tkModal.timeTxt.text !== label) this.tkModal.timeTxt.setText(label);
        }
        if (day) this.stepUpgrades(dt);
        if (day) this.stepV6(dt);
        this.stepDraft(dt);
        // 桌上客人耐心
        this.parties.forEach((p) => {
          if (p.state === 'eat') { p.eatT -= dt; if (Math.random() < dt * 6) this.crumbs.explode(3, this.tables[p.t].x + rnd(-50, 50), this.L.floorY - this.L.seatH * 0.55); if (p.eatT <= 0) this.partyLeave(p, false); return; }
          if (p.state === 'browse') {
            p.browseT -= dt;
            const orderGap = day ? Math.max(2.5, 9 - 0.7 * cfg.day) : 0;
            if (p.browseT <= 0 && st.time - st.lastOrderT >= orderGap) this.placeOrder(p);
            return;
          }
          if (p.state !== 'wait' || !day) return;
          const t = this.tables[p.t];
          p.pat -= cfg.banquet ? dt : dt * (cfg.patDrain || 1) * (t.spill ? 1.5 : 1);
          if (p.courseTag) {
            const label = '第' + (p.got.indexOf(false) + 1) + '道 · ' + Math.max(0, Math.ceil(p.pat)) + '秒';
            if (p.courseTag.text !== label) p.courseTag.setText(label);
          }
          const r = p.pat / p.patMax;
          p.bar.width = Math.max(0, p.barW * r);
          p.bar.fillColor = r > 0.5 ? 0x4ade80 : r > 0.25 ? 0xfacc15 : 0xef4444;
          this.setFace(p, r < 0.3 ? 'a' : 'w');
          if (r < 0.25) p.ticket.x = (p.tkX || p.ticket.x) + Math.sin(st.time * 40) * 3;
          if (p.pat <= 0) { st.lost++; st.combo = 0; this.partyLeave(p, true); }
        });
        if (day) {
          const empty = !this.schedule.length && !this.queue.length && !this.parties.length && !this.tables.some((t) => t.reserved);
          if (st.time >= st.len) this.closeDay('打烊囉！');
          else if (empty && st.time > 30) this.closeDay('客人都招呼完了！');
        }
        if (day) st.dirtySec += dt * this.tables.filter((t) => t.dirty > 0).length;
        st.slotT -= dt; if (st.slotT <= 0) { st.slotT = 0.4; this.refreshTabBadges(); }
      }
      const sdt = this.outage > 0 ? 0 : dt;   // v6 停電：工作站全停
      this.woks.forEach((w) => this.stepWok(w, sdt));
      for (const fr of this.fryers) this.stepFryer(fr, sdt);
      for (const u of this.pots.steamer) this.stepPot(u, sdt);
      for (const u of this.pots.stew) this.stepPot(u, sdt);
      st.hintT -= dt;
      if (st.hintT <= 0 && !st.over) {
        st.hintT = 0.25;
        this.drawRecipe();
        if (!this.lessonDone) this.updateHints();
        if (day) {
          // v6：營業中沒有救援廣告
        }
      }
      if (day) {
        const left = Math.max(0, Math.ceil(st.len - st.time));
        if (left !== this._left) { this._left = left; this.hudTime.setText(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`).setColor(left <= 15 ? '#ff5a4f' : '#ffffff'); if (left <= 5 && left > 0) Sfx.click(); }
        if (this.dirtyHud) { this.dirtyHud = false; this.hudMoney.setText('$' + fmt(st.earned)); }
        st.goalT = (st.goalT || 0) - dt; if (st.goalT <= 0) { st.goalT = 1; this.drawGoal(); }
      }
    }
    drawBar(g, x, y, bw, p, pEnd, pBurn) {
      const z = (v) => clamp(v / pBurn, 0, 1) * bw;
      g.clear();
      g.fillStyle(0x000000, 0.6); g.fillRoundedRect(x - 4, y - 4, bw + 8, 18, 8);
      g.fillStyle(0x9ca3af, 1); g.fillRect(x, y, z(0.8), 10);
      g.fillStyle(0xfacc15, 1); g.fillRect(x + z(0.8), y, z(1) - z(0.8), 10);
      g.fillStyle(0x22c55e, 1); g.fillRect(x + z(1), y, z(pEnd) - z(1), 10);
      g.fillStyle(0xf97316, 1); g.fillRect(x + z(pEnd), y, bw - z(pEnd), 10);
      g.fillStyle(0xffffff, 1); g.fillRect(x + z(p) - 2, y - 6, 5, 22);
    }
    stepWok(w, dt) {
      const f = w.food;
      if (!f) { w.snd.set(0); return; }
      const fire = FIRE[w.fire].m;
      if (!w.burnt) {
        const scorch = f.stick >= 1;
        f.p += (dt / D.ING[f.ing].t) * fire * (this.cfg.cookMul || 1) * (scorch ? 1.4 : 1) * (f.oilT > 0 ? 1.25 : 1);
        f.stick += dt * 0.26 * fire;
        if (f.oilT > 0) f.oilT -= dt;
        if (f.p >= f.pBurn) {
          w.burnt = true; this.st.burnt++; this.mistakeFood('wok', f, 'burnt'); Sfx.burnt();
          this.floatTxt('燒焦了！', w.x, w.y - 100, '#ff5a4f'); this.vis(w).sparks.explode(30, w.x, w.y);
          w.warn.setVisible(false); w.glow.setAlpha(0); this.drawPips(w);
        }
        const p = f.p, im = w.imgs;
        const rawA = 1 - clamp((p - 0.2) / 0.8, 0, 1);
        const burnA = clamp((p - f.pEnd) / (f.pBurn - f.pEnd), 0, 1);
        im.raw.setAlpha(rawA); im.ok.setAlpha((1 - rawA) * (1 - burnA)); im.burnt.setAlpha(burnA);
        if (p >= 1 && p <= f.pEnd && Math.random() < dt * 5) this.vis(w).glitter.explode(2, w.x + rnd(-50, 50), w.y - 30 + rnd(-15, 15));
        if (f.wokhei) { w.glow.setAlpha(0.45 + 0.3 * Math.sin(this.st.time * 8)); if (Math.random() < dt * 8) this.vis(w).goldDust.explode(1, w.x + rnd(-50, 50), w.y - 40); }
        const stf = p < 0.5 ? 280 : p < 1 ? 140 : 70;
        if (!w.steam.emitting) w.steam.start(); w.steam.setFrequency(stf);
        const smoky = scorch || p > f.pEnd + (f.pBurn - f.pEnd) * 0.3;
        if (smoky && !w.smoke.emitting) w.smoke.start(); if (!smoky && w.smoke.emitting) w.smoke.stop();
        if (smoky) w.smoke.setFrequency(scorch ? 120 : 90);
        const warnOn = f.stick >= 0.75 || p > f.pEnd;
        w.warn.setText(p > f.pEnd ? '快起鍋！' : '快翻鍋！');
        w.warn.setVisible(warnOn && this.view === 'wok'); if (warnOn) w.warn.setAlpha(0.5 + 0.5 * Math.sin(this.st.time * 18));
        w._bt = (w._bt || 0) - dt;
        if (this.view === 'wok' && w._bt <= 0) { w._bt = 0.08; const bw = 160 * w.sz; this.drawBar(w.bar, w.x - bw / 2, w.y + 84 * w.sz, bw, p, f.pEnd, f.pBurn); }
        w.snd.set(clamp(0.35 + 0.35 * fire + (scorch ? 0.3 : 0), 0, 1));
      } else {
        w.flashT += dt;
        const on = Math.floor(w.flashT * 6) % 2 === 0;
        w.wokImg.setTint(on ? 0xff4d4d : 0xffffff); if (w.imgs) w.imgs.burnt.setAlpha(1);
        if (!w.smoke.emitting) w.smoke.start(); w.smoke.setFrequency(45);
        if (Math.random() < dt * 1.5) this.vis(w).sparks.explode(12, w.x, w.y);
        w.snd.set(0.25);
      }
    }
    stepFryer(fr, dt) {
      const f = fr.food, ft = this.cfg.fryTemp || 0;
      const target = 0.7;
      if (fr.state === 'frying') fr.temp += (target - fr.temp) * dt * (0.22 + 0.2 * ft);
      else fr.temp += (0.74 - fr.temp) * dt * 0.5;
      // 油溫計
      // v5：油溫計貼著鍋子左邊（不擠到左邊食材欄）；只有看得到、而且溫度有變時才重畫（省電）
      const g = fr.gauge, gx = fr.potX - 102 * fr.sz, gy = fr.potY - 60 * fr.sz, gh = 112 * fr.sz, shown = this.view === 'fryer', tq = Math.round(fr.temp * 100);
      if (shown && tq !== fr._tq) { fr._tq = tq;
      g.clear(); g.fillStyle(0x000000, 0.55); g.fillRoundedRect(gx - 9, gy - 6, 18, gh + 12, 9);
      g.fillStyle(0x3b82f6, 1); g.fillRect(gx - 5, gy + gh * 0.45, 10, gh * 0.55);
      g.fillStyle(0x22c55e, 1); g.fillRect(gx - 5, gy + gh * 0.15, 10, gh * 0.3);
      g.fillStyle(0xef4444, 1); g.fillRect(gx - 5, gy, 10, gh * 0.15);
      g.fillStyle(0xffffff, 1); g.fillRect(gx - 12, gy + gh * (1 - fr.temp) - 2, 24, 5); }
      if (!f) { fr.snd.set(0); return; }
      const im = fr.imgs;
      if (fr.state === 'frying' && !fr.burnt) {
        const speed = 0.55 + 0.9 * fr.temp;
        f.p += (dt / f.t) * speed * (this.cfg.cookMul || 1);
        fr.bubbles.setFrequency(Math.round(120 - 90 * fr.temp), 2);
        if (this.view === 'fryer' && Math.random() < dt * 3) this.oil.explode(2, fr.potX + rnd(-50, 50), fr.potY - 50);
        if (f.p >= f.pBurn) { fr.burnt = true; this.st.burnt++; this.mistakeFood('fryer', f, 'burnt'); Sfx.burnt(); this.floatTxt('炸焦了！', fr.x, fr.y - 120, '#ff5a4f'); fr.bImg.setTint(0x777777); this.fryUp(fr); }
        fr.snd.set(0.6 + 0.4 * fr.temp);
      } else fr.snd.set(0);
      const p = f.p, rawA = 1 - clamp((p - 0.2) / 0.8, 0, 1), burnA = fr.burnt ? 1 : clamp((p - f.pEnd) / (f.pBurn - f.pEnd), 0, 1);
      im.raw.setAlpha(rawA); im.ok.setAlpha((1 - rawA) * (1 - burnA)); im.burnt.setAlpha(burnA);
      fr._bt = (fr._bt || 0) - dt;
      if (shown && fr._bt <= 0) { fr._bt = 0.08; const bw = 150 * fr.sz; this.drawBar(fr.bar, fr.potX - bw / 2, fr.potY + 66 * fr.sz, bw, p, f.pEnd, f.pBurn); }
      fr.tip.setText(fr.state === 'up' && p >= 0.8 && !fr.burnt ? (f.shakes < 3 ? `甩油 ${f.shakes}/3` : '可以裝盤') : fr.state === 'frying' && p >= 1 && p <= f.pEnd ? '起鍋！' : '');
    }
    // 隱藏中的工作站不要在畫面上噴粒子
    vis(w) { const v = w && w.view ? w.view : 'wok'; return this.view === v ? this : this.nullFx || (this.nullFx = { glitter: { explode() {} }, goldDust: { explode() {} }, sparks: { explode() {} }, oilPop: { explode() {} }, steamPuff: { explode() {} }, foam: { explode() {} } }); }
    closeDay(msg) {
      const st = this.st; if (st.over) return; st.over = true; this.clearHint();
      Sfx.bell(); this.banner(msg, '#ffd166');
      // 打烊後不再倒數用餐時間，先把已上齊但未離席的帳單移到桌上。
      [...this.parties].forEach(p => {
        if (['wait','browse','eat'].includes(p.state)) this.partyLeave(p, false);
      });
      [...this.queue].forEach((p) => this.partyLeave(p, false)); this.queue = [];
      this.time.delayedCall(900, () => this.collectAll());
      this.time.delayedCall(1700, () => {
        st.closed = true;
        this.allUnits().forEach((u) => u.snd.set(0));
        Sfx.ambience(false);
        const rating = D.rate(st, this.cfg.locIdx || 0);
        this.cb.onEnd && this.cb.onEnd({ rating, storyDone: !!st.storyDone, seconds: Math.min(st.time, st.len), flow: D.flow(st), technique: st.technique || 0, ordered: st.ordered, food: st.food, inOrder: st.inOrder, pets: st.pets, avgWait: rating.avgWait, earned: st.earned, served: st.served, perfect: st.perfect, burnt: st.burnt, lost: st.lost, xp: st.xp, maxCombo: st.maxCombo, beer: st.beer, season: st.season, tosses: st.tosses, wokhei: st.wokhei, clean: st.clean, fried: st.fried, group6: st.group6, parties: st.totalParties, early: st.time < st.len, dishStats: st.dishStats || {}, mist: st.mist || {}, tipIn: st.tipIn || 0, wrongN: st.wrongN || 0, regVisits: st.regVisits || [], waste: st.waste || 0, wasteN: st.wasteN || 0, wasteScore: st.wasteScore || 0, toasts: st.toasts || 0, draftPerfect: st.draftPerfect || 0, washed: st.washed || 0, noPlate: st.noPlate || 0 });
      });
    }
    refillPatience() { if (this.cfg.banquet) return; this.parties.forEach((p) => { if (p.state === 'wait') p.pat = p.patMax; }); this.queue.forEach((p) => (p.qPat = D.curve.queuePatience)); this.floatTxt('客人耐心回滿！', W / 2, this.L.stallBot - 120, '#4ade80', 32); Sfx.cheers(); }
  }

  // ===================== 對外介面 =====================
  const NMPlay = (window.NMPlay = {
    ready: false, game: null, bgLoaded: false, deferred: [], missing: [],
    hasTex(k) {
      const t = NMPlay.game && NMPlay.game.textures;
      return !!(k && t && t.exists(k) && t.get(k) && t.get(k).key !== '__MISSING');
    },
    assetFailure(missing, retry) {
      console.warn('[nm] 缺少必要貼圖', missing);
      if (window.NMGame) NMGame.renderHome();
      window.nmResourceError(retry);
    },
    ensure(keys) {
      const list = [...new Set([].concat(keys || []).filter((k) => k && !NMPlay.hasTex(k)))];
      if (!list.length) return Promise.resolve();
      if (NMPlay._ensuring) return NMPlay._ensuring.then(() => NMPlay.ensure(list));
      const scene = (NMPlay.game && (NMPlay.game.scene.getScene('Boot') || NMPlay.scene() || (NMPlay.game.scene.getScenes(true) || [])[0]));
      if (!scene || !scene.load) return Promise.resolve();
      NMPlay._ensuring = new Promise((res) => {
        const load = scene.load;
        load.setPath('assets/');
        list.forEach((n) => load.image(n, n + '.webp?v=' + (D.ASSET_V || '')));
        const finish = () => { try { load.off('complete', finish); } catch (e) {} NMPlay._ensuring = null; res(); };
        load.once('complete', finish);
        if (!load.isLoading()) load.start();
      });
      return NMPlay._ensuring;
    },
    startBgLoad(already) {
      if (NMPlay._bgStarted) return;
      NMPlay._bgStarted = true;
      const waves = [];
      const rest = restKeys(already || []);
      for (let i = 0; i < rest.length; i += 10) waves.push(rest.slice(i, i + 10));
      let i = 0;
      const tick = () => {
        if (i >= waves.length) { NMPlay.bgLoaded = true; return; }
        NMPlay.ensure(waves[i++]).then(() => setTimeout(tick, 30));
      };
      setTimeout(tick, 80);
    },
    keysForCfg, firstWaveKeys,
    boot(parent) {
      const r = window.innerHeight / Math.max(1, window.innerWidth);
      H = Math.round(clamp(W * r, 1240, 1600));
      NMPlay.H = H;
      NMPlay.game = new Phaser.Game({
        type: Phaser.AUTO, parent, width: W, height: H, backgroundColor: '#1a0d08',
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        render: { antialias: true, powerPreference: 'high-performance' },
        input: { activePointers: 2 }, banner: false, scene: [Boot, Play],
      });
      // 手機轉向：Phaser 3.90 收到轉向時先用「舊的」外框算畫布大小、算完才更新外框，之後的定期檢查以為沒變就不再重算，
      // 轉橫再轉回直向後畫布會停在中間一小塊。這裡在轉向／視窗改變後先量外框再重算（暫停時遊戲迴圈是停的，不能等它）；300ms 那次給較晚才排好版的手機。
      const refit = () => { const sc = NMPlay.game && NMPlay.game.scale; if (sc && sc.canvas) { sc.getParentBounds(); sc.refresh(); } };
      const refitSoon = () => { requestAnimationFrame(refit); setTimeout(refit, 300); };
      window.addEventListener('resize', refitSoon); window.addEventListener('orientationchange', refitSoon);
      // 安全網：畫面要用的遊戲素材還沒載入時，記錄下來並立刻補載（測試會檢查 NMPlay.missing 必須是空的）。
      const tm = NMPlay.game.textures, get = tm.get.bind(tm), known = new Set(ASSETS);
      tm.get = (key) => {
        if (typeof key === 'string' && key && known.has(key) && !tm.exists(key) && NMPlay.ready) {
          if (NMPlay.missing.length < 50 && !NMPlay.missing.includes(key)) NMPlay.missing.push(key);
          NMPlay.ensure([key]);
        }
        return get(key);
      };
    },
    scene() { return NMPlay.game && NMPlay.game.scene.getScene('Play'); },
    start(cfg, cb) {
      const go = () => {
        const g = NMPlay.game; NMPlay.wake();
        if (g.scene.isActive('Play') || g.scene.isPaused('Play')) g.scene.stop('Play');
        g.scene.start('Play', { cfg, cb });
      };
      const S = window.NMGame && NMGame.S;
      const need = keysForCfg(cfg, S, { lean: false });
      const attempt = () => {
        NMPlay.wake();
        NMPlay.ensure(need).then(() => {
          const missing = need.filter(k => !NMPlay.hasTex(k));
          if (missing.length) return NMPlay.assetFailure(missing, retry);
          go();
        }).catch(e => { console.warn(e); NMPlay.assetFailure(need, retry); });
      };
      const retry = () => { NMGame.showPlay(); attempt(); };
      attempt();
    },
    pause() { const s = NMPlay.scene(); if (s && s.cancelDrag) s.cancelDrag(true); if (s && s.sys.isActive()) { s.paused = true; NMPlay.game.scene.pause('Play'); s.allUnits && s.allUnits().forEach((u) => u.snd.set(0)); } NMPlay.sleep(); },
    resume() { NMPlay.wake(); const s = NMPlay.scene(); if (s) { s.paused = false; NMPlay.game.scene.resume('Play'); } },
    // v5：不在遊戲畫面（結算、商店、首頁、暫停、彈窗）時讓 Phaser 整個睡覺，不再背景重畫畫布
    // Phaser 3.90 的 TimeStep 用 running（沒有 sleeping 屬性）判斷是否在跑
    sleep() { const g = NMPlay.game; if (!g || !NMPlay.ready || !g.loop || !g.loop.running) return; try { g.loop.sleep(); NMPlay.slept = (NMPlay.slept || 0) + 1; } catch (e) {} },
    wake() { const g = NMPlay.game; if (!g || !g.loop || g.loop.running) return; try { g.loop.wake(); } catch (e) {} },
    errors: [],
    logError(e, where) {
      const msg = `${where || ''} ${(e && (e.stack || e.message)) || e}`.slice(0, 400);
      const E = (window.__nmErrors = window.__nmErrors || []);
      const last = E[E.length - 1];
      if (last && last.msg === msg) { last.n++; return; }
      if (E.length < 60) E.push({ msg, n: 1, t: Date.now() });
      if (E.length <= 3) console.warn('[nm] recovered from error:', msg);
    },
    debug: /[?&]debug=1/.test(location.search),
    debugTick(s, delta) {
      const d = (NMPlay._dbg = NMPlay._dbg || { el: null, f: [], t: 0 });
      d.f.push(delta); if (d.f.length > 60) d.f.shift();
      d.t += delta; if (d.t < 500) return; d.t = 0;
      if (!d.el) { d.el = document.createElement('div'); d.el.id = 'nm-debug'; d.el.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99;background:rgba(0,0,0,.7);color:#7CFC00;font:11px/1.3 monospace;padding:4px 6px;border-radius:6px;pointer-events:none;white-space:pre'; document.body.appendChild(d.el); }
      const avg = d.f.reduce((a, b) => a + b, 0) / d.f.length, worst = Math.max(...d.f);
      const mem = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) + 'MB' : '-';
      const au = window.Sfx && Sfx.stats ? Sfx.stats() : {};
      d.el.textContent = `FPS ${(1000 / avg).toFixed(0)}  ${avg.toFixed(1)}ms (max ${worst.toFixed(0)})\nheap ${mem}  obj ${s.children.list.length}\ntweens ${s.tweens.getTweens ? s.tweens.getTweens().length : '?'}  timers ${s.time._active ? s.time._active.length : '?'}\naudio live ${au.live ?? '-'} drop ${au.dropped ?? '-'}  err ${(window.__nmErrors || []).length}`;
    },
    stop() { const g = NMPlay.game; if (g && (g.scene.isActive('Play') || g.scene.isPaused('Play'))) g.scene.stop('Play'); },
    setSpeed(x) { const s = NMPlay.scene(); if (s) { s.timeScale = x; s.time.timeScale = x; s.tweens.timeScale = x; } },
  });
})();
