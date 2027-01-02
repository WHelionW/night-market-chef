// 霓虹夜市裝潢 v5 試作（基於最新整合版：PR #33 v7.0.28 + PR #32 菜圖 + PR #37 新店面背景 + T-32 不鏽鋼料理台）
(function () {
  let P, origStart;
  const boot = setInterval(() => {
    if (!(window.NMPlay && NMPlay.start && NMPlay.game)) return;
    clearInterval(boot);
    P = window.NMPlay; origStart = P.start.bind(P); install();
  }, 30);

  const RED = 0xff3b3b, CYAN = 0x2fe0ff, AMBER = 0xffb83a;
  function glowRect(g, x, y, w, h, r, col, lw, layers) {
    layers = layers || 4;
    for (let i = layers; i >= 1; i--) { g.lineStyle(lw + i * 2.6, col, 0.075); g.strokeRoundedRect(x, y, w, h, r); }
    g.lineStyle(lw, col, 1); g.strokeRoundedRect(x, y, w, h, r);
    g.lineStyle(Math.max(1, lw * 0.4), 0xffffff, 0.5); g.strokeRoundedRect(x, y, w, h, r);
  }
  function glowLine(g, x1, y1, x2, y2, col, lw) {
    for (let i = 4; i >= 1; i--) { g.lineStyle(lw + i * 2.6, col, 0.08); g.lineBetween(x1, y1, x2, y2); }
    g.lineStyle(lw, col, 1); g.lineBetween(x1, y1, x2, y2);
    g.lineStyle(Math.max(1, lw * 0.4), 0xffffff, 0.5); g.lineBetween(x1, y1, x2, y2);
  }

  function install() {
    P.start = function (cfg, cb) {
      origStart(cfg, cb);
      let tries = 0;
      const t = setInterval(() => {
        const s = P.scene();
        if (s && s.L && s.sys.isActive() && s.children.list.length > 5) {
          clearInterval(t);
          try { apply(s); } catch (e) { console.error('v5', e); window.__v5Err = String(e && e.stack || e); }
        } else if (++tries > 600) clearInterval(t);
      }, 50);
    };
  }

  function applySteelCounter(s, neon) {
    const L = s.L, W = 720;
    if (s.textures.exists('steelPass')) {
      const p = s.add.image(0, L.passTop, 'steelPass').setOrigin(0, 0).setDisplaySize(W, L.passH).setDepth(5.6);
      if (neon) p.setTint(0x3a4d78);
    }
    if (s.textures.exists('steelWork')) {
      const wk = s.add.image(0, L.workTop, 'steelWork').setOrigin(0, 0).setDisplaySize(W, L.workBot - L.workTop).setDepth(5.6);
      if (neon) wk.setTint(0x283a68);
    }
  }

  function apply(s) {
    if (s.__v5 === s.L) return; s.__v5 = s.L;
    const L = s.L, W = 720, list = s.children.list;
    const neon = !!window.V5_NEON;

    // 預設原版也套用最新 T-32 不鏽鋼料理台（讓對照圖雙方都是最新料理台）
    applySteelCounter(s, neon);
    if (!neon) { window.__v5Applied = 'default'; return; }

    const pulses = [];

    // ---- 1. 店面：換成 PR #37 重繪的霓虹夜景背景 ----
    const bg = list.find(o => o.depth === 0 && o.type === 'Image');
    const loc = (s.cfg && s.cfg.loc && s.cfg.loc.id) || '';
    const key = loc === 'rechao' ? 'bgNeonRechao' : 'bgNeonStall';
    if (bg) { bg.clearTint(); if (s.textures.exists(key)) bg.setTexture(key); }
    const veil = s.add.graphics().setDepth(1.5);
    veil.fillStyle(0x0a1230, 0.05); veil.fillRect(0, L.hud, W, L.stallBot - L.hud);

    // ---- 2. 吧台橫條：黑玻璃＋紅／青雙霓虹管（桌腳仍藏在橫條後面，腳底貼齊上緣） ----
    const cg = list.find(o => o.depth === 23 && o.type === 'Graphics');
    if (cg) cg.setVisible(false);
    const cy0 = L.stallBot - L.counterH;
    const bar = s.add.graphics().setDepth(23.05);
    bar.fillStyle(0x000000, 0.45); bar.fillRect(0, cy0 - 5, W, 5);
    bar.fillStyle(0x0b1330, 1); bar.fillRect(0, cy0, W, L.counterH);
    bar.fillStyle(0x182652, 1); bar.fillRect(0, cy0 + 5, W, 9);
    glowLine(bar, 0, cy0 + 2, W, cy0 + 2, RED, 2.2);
    glowLine(bar, 0, cy0 + 8, W, cy0 + 8, CYAN, 1.8);
    bar.fillStyle(0x070c20, 1); bar.fillRect(0, cy0 + 16, W, L.counterH - 16);
    bar.lineStyle(1.5, 0x2a3c78, 0.75); for (let x = 30; x < W; x += 60) bar.lineBetween(x, cy0 + 18, x, L.stallBot);
    glowLine(bar, 0, L.stallBot - 2, W, L.stallBot - 2, AMBER, 1.5);

    // ---- 3. 廚房（保留不鏽鋼拉絲質感＋深藍夜色光影與霓虹邊條） ----
    const kg = list.find(o => o.depth === 5 && o.type === 'Graphics');
    if (kg) kg.setVisible(false);
    const g = s.add.graphics().setDepth(5.5);
    // 點單列
    g.fillStyle(0x09112b, 1); g.fillRect(0, L.tkTop, W, L.tkH);
    g.fillStyle(0x111c42, 1); g.fillRect(0, L.tkTop + 6, W, L.tkH - 6);
    glowLine(g, 0, L.tkTop + 2.5, W, L.tkTop + 2.5, RED, 2.2);
    glowLine(g, 0, L.tkTop + L.tkH - 2.5, W, L.tkTop + L.tkH - 2.5, CYAN, 1.8);
    // 做法列：霓虹燈箱招牌
    g.fillStyle(0x070c20, 1); g.fillRect(0, L.rcTop, W, L.rcH);
    g.fillStyle(0x0f193b, 1); g.fillRoundedRect(8, L.rcTop + 5, W - 16, L.rcH - 10, 14);
    glowRect(g, 8, L.rcTop + 5, W - 16, L.rcH - 10, 14, AMBER, 2.2);
    g.lineStyle(1.4, RED, 0.85); g.strokeRoundedRect(13, L.rcTop + 10, W - 26, L.rcH - 20, 10);

    // 不鏽鋼料理台上的霓虹邊條與爐底光暈（depth 5.8，在不鏽鋼貼圖 5.6 之上）
    const kfx = s.add.graphics().setDepth(5.8);
    // 出菜檯與料理台交界霓虹線
    glowLine(kfx, 0, L.passTop + 2, W, L.passTop + 2, CYAN, 1.6);
    kfx.fillStyle(0x070c20, 0.85); kfx.fillRect(0, L.passTop + L.passH - 5, W, 5);
    glowLine(kfx, 0, L.workTop + 2, W, L.workTop + 2, AMBER, 1.8);
    // 料理台左右直立霓虹管（內縮 3px，完整在畫面內）
    glowLine(kfx, 3, L.workTop + 6, 3, L.workBot - 4, RED, 2.4);
    glowLine(kfx, W - 3, L.workTop + 6, W - 3, L.workBot - 4, CYAN, 2.4);
    // 爐台下方霓虹光暈
    const stoveGlow = s.add.graphics().setDepth(5.85);
    for (let i = 8; i >= 1; i--) { stoveGlow.fillStyle(i % 2 ? RED : AMBER, 0.055); stoveGlow.fillEllipse(360, 905, 58 * i, 14 * i); }
    for (let i = 6; i >= 1; i--) { stoveGlow.fillStyle(CYAN, 0.045); stoveGlow.fillEllipse(360, 800, 68 * i, 38 * i); }
    pulses.push(stoveGlow);

    // 右側醬料架（沙拉油）：四邊完整封閉、完全在畫面內，右邊距 8px 與左側空心菜卡片對稱
    list.filter(o => o.depth === 39 && o.type === 'Graphics').forEach(o => { o.setVisible(false); });
    const rb = s.add.graphics().setDepth(38.9);
    const rx = 606, ry = L.workTop + 4, rw = 106, rh = 316;
    rb.fillStyle(0x000000, 0.4); rb.fillRoundedRect(rx + 2, ry + 3, rw, rh, 12);
    rb.fillStyle(0x161128, 0.96); rb.fillRoundedRect(rx, ry, rw, rh, 12);
    rb.fillStyle(0x1d1736, 1); rb.fillRoundedRect(rx + 5, ry + 5, rw - 10, rh - 10, 9);
    glowRect(rb, rx, ry, rw, rh, 12, AMBER, 2.2, 3);
    rb.lineStyle(1.2, RED, 0.8); rb.strokeRoundedRect(rx + 5, ry + 5, rw - 10, rh - 10, 9);

    // 海鮮魚缸外框：加上青藍霓虹細邊，和暗色料理台融為一體
    const tankFx = s.add.graphics().setDepth(40.2);
    glowRect(tankFx, 8, 991, W - 16, 154, 10, CYAN, 1.6, 3);

    // ---- 4. 頂部 HUD（修正文字排版：滿版深藍底＋底緣紅／青雙霓虹條，完全不壓字） ----
    const hg = list.find(o => o.depth === 200 && o.type === 'Graphics');
    if (hg) hg.setVisible(false);
    const h = s.add.graphics().setDepth(200.5);
    h.fillStyle(0x070d24, 0.98); h.fillRect(0, 0, W, L.hud);
    h.fillStyle(0x101c42, 0.9); h.fillRect(0, 0, W, L.hud - 8);
    // 細緻霓虹底線（在 y=70..76，完全低於所有 HUD 文字）
    glowLine(h, 0, L.hud - 5, W, L.hud - 5, RED, 2);
    glowLine(h, 0, L.hud - 1.5, W, L.hud - 1.5, CYAN, 1.6);
    // 微調左側兩行位置讓上下留白均衡，絕不碰底線
    if (s.hudDay) s.hudDay.setY(24);
    if (s.hudLoc) s.hudLoc.setY(44);
    if (s.hudTime) s.hudTime.setY(34);
    // 評價膠囊重繪成深藍霓虹膠囊（保持 y=49..69 不碰底線）
    if (s.drawGoal && !s.__v5Goal) {
      s.__v5Goal = true;
      const og = s.drawGoal.bind(s);
      s.drawGoal = function () {
        og();
        const gg = s.goal; if (!gg) return;
        gg.lineStyle(1.4, CYAN, 0.75); gg.strokeRoundedRect(322, 49, 270, 21, 10);
      };
      s.drawGoal();
    }
    // 右上角音樂鈕與暫停鈕改成霓虹方牌
    [s.btnMute, s.btnPause].forEach((btn, idx) => {
      if (!btn || !btn.list) return;
      const bgG = btn.list[0];
      if (bgG && bgG.type === 'Graphics') {
        const w = 46, hh = 40;
        bgG.clear();
        bgG.fillStyle(0x000000, 0.4); bgG.fillRoundedRect(-w / 2 + 1, -hh / 2 + 3, w, hh, 10);
        bgG.fillStyle(0x13204a, 1); bgG.fillRoundedRect(-w / 2, -hh / 2, w, hh, 10);
        glowRect(bgG, -w / 2, -hh / 2, w, hh, 10, idx === 0 ? CYAN : AMBER, 1.8, 3);
      }
    });

    // ---- 5. 火力列（深靛藍底座＋青藍霓虹外框） ----
    if (!s.__v5knob && s.drawKnob) {
      s.__v5knob = true;
      const ok = s.drawKnob.bind(s);
      s.drawKnob = function (w) {
        ok(w);
        const kg2 = w.kg, sw = w.segW, hh = NM.HEAT_STRIP.h; if (!kg2) return;
        // 蓋掉原木框外緣改深藍＋青藍霓虹框
        kg2.lineStyle(4, 0x0b1530, 1); kg2.strokeRoundedRect(-sw * 1.5 - 6, -hh / 2 - 4, sw * 3 + 12, hh + 8, 16);
        glowRect(kg2, -sw * 1.5 - 6, -hh / 2 - 4, sw * 3 + 12, hh + 8, 16, CYAN, 1.8, 3);
      };
      (s.woks || []).forEach(w => s.drawKnob(w));
    }

    // ---- 6. 底部分頁列（修正所有按鈕完全在框內置中，絕不向上飄移！） ----
    list.filter(o => o.depth === 190 && o.type === 'Graphics').forEach(o => { o.setVisible(false); });
    const tb = s.add.graphics().setDepth(190.2);
    tb.fillStyle(0x070c20, 1); tb.fillRect(0, L.tabTop, W, L.tabH);
    glowLine(tb, 0, L.tabTop + 2, W, L.tabTop + 2, RED, 2);
    glowLine(tb, 0, L.tabTop + 5.5, W, L.tabTop + 5.5, CYAN, 1.5);

    const cardTop = L.tabTop + 10;          // 1164
    const cardH = L.tabH - 14;              // 72  -> bottom 1236 (4px above 1240)
    const cardW = 108;
    const cardCenterY = cardTop + cardH / 2; // 1200

    (s.tabList || []).forEach(t => {
      if (t.__v5tab) return; t.__v5tab = true;
      // 把容器中心對齊卡片中心，並調整圖示大小與文字 y，確保 100% 落在框內
      t.c.setY(cardCenterY);
      const ic = t.c.list.find(o => o.type === 'Image');
      const lb = t.c.list.find(o => o.type === 'Text');
      const badge = t.c.list.find(o => o.type === 'Container');
      if (ic) {
        const sc = Math.min(60 / ic.width, 42 / ic.height);
        ic.setScale(sc);
        ic.setY(-10); // 世界 y = 1190，高度 <= 42 -> 1169..1211，離卡片上緣 5px！
      }
      if (lb) {
        lb.setY(22);  // 世界 y = 1222，高度 ~18 -> 1213..1231，離卡片下緣 5px！
      }
      if (badge) {
        badge.setPosition(cardW / 2 - 14, -cardH / 2 + 12);
      }

      const od = t.draw;
      t.draw = function () {
        od();
        const bgG = t.c.list[0]; if (!bgG || bgG.type !== 'Graphics') return;
        const on = s.view === t.id;
        const x0 = -cardW / 2, y0 = -cardH / 2;
        bgG.clear();
        if (on) {
          bgG.fillStyle(0x000000, 0.35); bgG.fillRoundedRect(x0 + 1, y0 + 2, cardW, cardH, 10);
          bgG.fillStyle(0x281908, 1); bgG.fillRoundedRect(x0, y0, cardW, cardH, 10);
          glowRect(bgG, x0, y0, cardW, cardH, 10, AMBER, 2.2, 3);
          bgG.fillStyle(RED, 1); bgG.fillRoundedRect(x0 + 12, y0 + 1, cardW - 24, 3.5, 2);
          if (lb) { lb.setColor('#ffe45c'); lb.setStroke('#2a130b', 3); }
        } else {
          bgG.fillStyle(0x0f1a3c, 1); bgG.fillRoundedRect(x0, y0, cardW, cardH, 10);
          bgG.lineStyle(1.5, CYAN, t.open ? 0.8 : 0.4); bgG.strokeRoundedRect(x0, y0, cardW, cardH, 10);
          if (lb) { lb.setColor(t.open ? '#e6f4ff' : '#8ea2c8'); lb.setStroke('#070c20', 2); }
        }
      };
      t.draw();
    });

    // ---- 7. 做法列標題改霓虹黃 ----
    const fixText = () => {
      if (s.rc) s.rc.list.forEach(o => {
        if (o.type === 'Text' && o.style.color === '#c1121f') {
          o.setColor('#ffe45c'); o.setStroke('#3a0610', 3);
        }
      });
    };
    fixText();
    s.events.on('update', fixText);

    // ---- 8. 動態霓虹呼吸光（靜態截圖看不出） ----
    pulses.forEach(o => s.tweens.add({ targets: o, alpha: { from: 1, to: 0.55 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    window.__v5Applied = 'neon';
  }

  // 預先載入不鏽鋼檯面與霓虹背景
  const wait = setInterval(() => {
    if (!(window.NMPlay && NMPlay.game && NMPlay.ready)) return;
    clearInterval(wait);
    const tm = NMPlay.game.textures;
    [
      ['steelPass', 'assets/counter_pass_steel_v2.webp'],
      ['steelWork', 'assets/counter_work_steel_v2.webp'],
      ['bgNeonStall', 'assets/bg_stall_neon.webp'],
      ['bgNeonRechao', 'assets/bg_rechao_neon.webp'],
    ].forEach(([k, src]) => {
      if (tm.exists(k)) return;
      const img = new Image();
      img.onload = () => { if (!tm.exists(k)) tm.addImage(k, img); };
      img.src = src;
    });
  }, 50);
})();
