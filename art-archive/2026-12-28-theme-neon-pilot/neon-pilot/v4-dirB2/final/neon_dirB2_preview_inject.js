// 霓虹夜市裝潢 方向 B 第二版 試作（只在暫存副本，未進 repo 遊戲程式）
(function () {
  let P, origStart;
  const boot = setInterval(() => {
    if (!(window.NMPlay && NMPlay.start && NMPlay.game)) return;
    clearInterval(boot);
    P = window.NMPlay; origStart = P.start.bind(P); install();
  }, 30);
  const RED = 0xff3b3b, CYAN = 0x2fe0ff, AMBER = 0xffb83a, PINK = 0xff5a4a;
  function glowRect(g, x, y, w, h, r, col, lw, layers) {
    layers = layers || 4;
    for (let i = layers; i >= 1; i--) { g.lineStyle(lw + i * 3, col, 0.07); g.strokeRoundedRect(x, y, w, h, r); }
    g.lineStyle(lw, col, 1); g.strokeRoundedRect(x, y, w, h, r);
    g.lineStyle(Math.max(1, lw * 0.4), 0xffffff, 0.55); g.strokeRoundedRect(x, y, w, h, r);
  }
  function glowLine(g, x1, y1, x2, y2, col, lw) {
    for (let i = 4; i >= 1; i--) { g.lineStyle(lw + i * 3, col, 0.08); g.lineBetween(x1, y1, x2, y2); }
    g.lineStyle(lw, col, 1); g.lineBetween(x1, y1, x2, y2);
    g.lineStyle(Math.max(1, lw * 0.4), 0xffffff, 0.5); g.lineBetween(x1, y1, x2, y2);
  }
  function install() {
    P.start = function (cfg, cb) {
      origStart(cfg, cb);
      let tries = 0;
      const t = setInterval(() => {
        const s = P.scene();
        if (s && s.L && s.sys.isActive() && s.children.list.length > 5) { clearInterval(t); try { apply(s); } catch (e) { console.error('dirB2', e); window.__dirBErr = String(e && e.stack || e); } }
        else if (++tries > 600) clearInterval(t);
      }, 50);
    };
  }
  function apply(s) {
    if (!window.DIRB_ON) return;
    if (s.__dirB2 === s.L) return; s.__dirB2 = s.L;
    const L = s.L, W = 720;
    const list = s.children.list;
    const pulses = [];
    // ---- 店面：換成霓虹夜景重繪背景 ----
    const bg = list.find(o => o.depth === 0 && o.type === 'Image');
    const loc = (s.cfg && s.cfg.loc && s.cfg.loc.id) || '';
    const key = loc === 'rechao' ? 'bgNeonRechao' : 'bgNeonStall';
    if (bg) { bg.clearTint(); if (s.textures.exists(key)) bg.setTexture(key); }
    // 輕微夜色，讓客人與背景融合（背景之上、客人之下）
    const veil = s.add.graphics().setDepth(1.5);
    veil.fillStyle(0x0a1230, 0.06); veil.fillRect(0, L.hud, W, L.stallBot - L.hud);
    // ---- 吧台：黑玻璃＋紅／青雙霓虹管 ----
    const cg = list.find(o => o.depth === 23 && o.type === 'Graphics');
    if (cg) cg.setVisible(false);
    const cy0 = L.stallBot - L.counterH;
    const bar = s.add.graphics().setDepth(23.05);
    bar.fillStyle(0x000000, 0.45); bar.fillRect(0, cy0 - 6, W, 6);
    bar.fillStyle(0x0c1430, 1); bar.fillRect(0, cy0, W, L.counterH);
    bar.fillStyle(0x1a2752, 1); bar.fillRect(0, cy0 + 5, W, 9);
    glowLine(bar, 0, cy0 + 2, W, cy0 + 2, RED, 2.5);
    glowLine(bar, 0, cy0 + 8, W, cy0 + 8, CYAN, 2);
    bar.fillStyle(0x070c20, 1); bar.fillRect(0, cy0 + 16, W, L.counterH - 16);
    bar.lineStyle(1.5, 0x2a3c78, 0.8); for (let x = 30; x < W; x += 60) bar.lineBetween(x, cy0 + 18, x, L.stallBot);
    glowLine(bar, 0, L.stallBot - 2, W, L.stallBot - 2, AMBER, 1.5);

    // ---- 廚房 ----
    const kg = list.find(o => o.depth === 5 && o.type === 'Graphics');
    if (kg) kg.setVisible(false);
    const g = s.add.graphics().setDepth(5.5);
    // 點單列：深夜藍牆 + 上下霓虹管
    g.fillStyle(0x0a1230, 1); g.fillRect(0, L.tkTop, W, L.tkH);
    g.fillStyle(0x121d45, 1); g.fillRect(0, L.tkTop + 8, W, L.tkH - 8);
    glowLine(g, 0, L.tkTop + 3, W, L.tkTop + 3, RED, 2.5);
    glowLine(g, 0, L.tkTop + L.tkH - 3, W, L.tkTop + L.tkH - 3, CYAN, 2);
    // 做法列：霓虹燈箱招牌
    g.fillStyle(0x070c20, 1); g.fillRect(0, L.rcTop, W, L.rcH);
    g.fillStyle(0x101a3c, 1); g.fillRoundedRect(8, L.rcTop + 5, W - 16, L.rcH - 10, 14);
    glowRect(g, 8, L.rcTop + 5, W - 16, L.rcH - 10, 14, AMBER, 2.5);
    g.lineStyle(1.5, RED, 0.9); g.strokeRoundedRect(13, L.rcTop + 10, W - 26, L.rcH - 20, 10);
    // 出菜檯：深色不鏽鋼 + 霓虹邊
    g.fillStyle(0x1a2236, 1); g.fillRect(0, L.passTop, W, L.passH);
    g.fillStyle(0x2c3854, 1); g.fillRect(0, L.passTop, W, 10);
    for (let y = L.passTop + 12; y < L.passTop + L.passH - 6; y += 3) { g.fillStyle(0xffffff, 0.025); g.fillRect(0, y, W, 1); }
    glowLine(g, 0, L.passTop + 9, W, L.passTop + 9, CYAN, 1.5);
    g.fillStyle(0x0a0f20, 1); g.fillRect(0, L.passTop + L.passH - 6, W, 6);
    // 料理台：深色亮面磁磚背牆
    const wt = L.workTop, wb = L.workBot;
    g.fillStyle(0x0e1733, 1); g.fillRect(0, wt, W, wb - wt);
    const tile = 48;
    for (let y = wt, row = 0; y < wb; y += tile, row++) {
      const off = (row % 2) * tile / 2;
      for (let x = -tile + off; x < W; x += tile) {
        const shade = ((row * 7 + Math.round(x / tile) * 3) % 5) / 5;
        g.fillStyle(shade > 0.5 ? 0x16224a : 0x111b3c, 1); g.fillRect(x + 1.5, y + 1.5, tile - 3, Math.min(tile - 3, wb - y - 1.5));
        g.fillStyle(0xffffff, 0.035); g.fillTriangle(x + 2, y + 2, x + tile - 2, y + 2, x + 2, y + tile - 2);
      }
    }
    g.lineStyle(1.5, 0x05091a, 0.9);
    for (let y = wt + tile; y < wb; y += tile) g.lineBetween(0, y, W, y);
    // 左右兩側直立霓虹管
    glowLine(g, 3, wt + 6, 3, wb - 4, RED, 2.5);
    glowLine(g, W - 3, wt + 6, W - 3, wb - 4, CYAN, 2.5);
    glowLine(g, 0, wt + 2, W, wt + 2, AMBER, 1.5);
    // 爐台下方霓虹光暈
    const stoveGlow = s.add.graphics().setDepth(5.6);
    for (let i = 8; i >= 1; i--) { stoveGlow.fillStyle(i % 2 ? RED : AMBER, 0.05); stoveGlow.fillEllipse(360, 905, 60 * i, 14 * i); }
    for (let i = 6; i >= 1; i--) { stoveGlow.fillStyle(CYAN, 0.04); stoveGlow.fillEllipse(360, 800, 70 * i, 40 * i); }
    pulses.push(stoveGlow);
    // 右側醬料架：四邊完整、完全在畫面內，右邊距與左邊空心菜卡片一致（約 8）
    list.filter(o => o.depth === 39 && o.type === 'Graphics').forEach(o => { o.setVisible(false); });
    const rb = s.add.graphics().setDepth(38.9);
    const rx = 606, ry = 664, rw = 106, rh = 318;
    rb.fillStyle(0x000000, 0.35); rb.fillRoundedRect(rx + 3, ry + 4, rw, rh, 12);
    rb.fillStyle(0x1a1208, 1); rb.fillRoundedRect(rx, ry, rw, rh, 12);
    rb.fillStyle(0x241a0e, 1); rb.fillRoundedRect(rx + 5, ry + 5, rw - 10, rh - 10, 9);
    glowRect(rb, rx, ry, rw, rh, 12, AMBER, 2.5);
    rb.lineStyle(1.2, RED, 0.85); rb.strokeRoundedRect(rx + 5, ry + 5, rw - 10, rh - 10, 9);
    // 火候按鈕：外框霓虹
    const fg = s.add.graphics().setDepth(46.9);
    glowRect(fg, 204, 934, 312, 56, 16, CYAN, 1.5, 3);

    // ---- 頂欄：霓虹招牌 ----
    const hg = list.find(o => o.depth === 200 && o.type === 'Graphics');
    if (hg) hg.setVisible(false);
    const h = s.add.graphics().setDepth(200.5);
    h.fillStyle(0x070c20, 1); h.fillRect(0, 0, W, L.hud);
    h.fillStyle(0x0f1a3e, 1); h.fillRoundedRect(6, 5, W - 12, L.hud - 14, 10);
    glowRect(h, 6, 5, W - 12, L.hud - 14, 10, RED, 2, 3);
    h.lineStyle(1.2, CYAN, 0.9); h.strokeRoundedRect(10, 9, W - 20, L.hud - 22, 8);
    // ---- 底部分頁列 ----
    list.filter(o => o.depth === 190 && o.type === 'Graphics').forEach(o => { o.setVisible(false); });
    const tb = s.add.graphics().setDepth(190.2);
    tb.fillStyle(0x070c20, 1); tb.fillRect(0, L.tabTop, W, L.tabH);
    glowLine(tb, 0, L.tabTop + 3, W, L.tabTop + 3, RED, 2);
    glowLine(tb, 0, L.tabTop + 8, W, L.tabTop + 8, CYAN, 1.5);
    const tabs = list.filter(o => o.depth === 191 && o.type === 'Container');
    tabs.forEach(c => {
      const sel = c.list.some(o => o.type === 'Text' && o.style && o.style.color === '#7a1010');
      const x = c.x - 54, y = L.tabTop + 14, w = 108, hh = L.tabH - 20;
      if (sel) {
        tb.fillStyle(0x2a1a06, 1); tb.fillRoundedRect(x, y, w, hh, 12);
        glowRect(tb, x, y, w, hh, 12, AMBER, 2.5);
        c.list.forEach(o => { if (o.type === 'Text') o.setColor('#ffe45c'); });
      } else {
        tb.fillStyle(0x101a3c, 1); tb.fillRoundedRect(x, y, w, hh, 12);
        tb.lineStyle(1.5, CYAN, 0.55); tb.strokeRoundedRect(x, y, w, hh, 12);
      }
    });
    // ---- 分頁：選中的分頁改成深色＋琥珀霓虹發光框 ----
    (s.tabList || []).forEach(t => {
      if (t.__d2) return; t.__d2 = true;
      const od = t.draw;
      t.draw = function () {
        od();
        if (s.view !== t.id) return;
        const bg = t.c.list[0]; if (!bg || bg.type !== 'Graphics') return;
        const L2 = s.L, bh = L2.tabH - 14, by = -L2.tabH / 2 + 8, bw = Math.min(720 / s.tabList.length - 10, 124);
        bg.clear();
        bg.fillStyle(0x000000, 0.35); bg.fillRoundedRect(-bw / 2 + 1, by + 3, bw, bh, 10);
        bg.fillStyle(0x2a1c08, 1); bg.fillRoundedRect(-bw / 2, by, bw, bh, 10);
        for (let i = 4; i >= 1; i--) { bg.lineStyle(2.5 + i * 3, AMBER, 0.08); bg.strokeRoundedRect(-bw / 2, by, bw, bh, 10); }
        bg.lineStyle(2.5, AMBER, 1); bg.strokeRoundedRect(-bw / 2, by, bw, bh, 10);
        bg.lineStyle(1, 0xffffff, 0.5); bg.strokeRoundedRect(-bw / 2, by, bw, bh, 10);
        bg.fillStyle(RED, 1); bg.fillRoundedRect(-bw / 2 + 10, by, bw - 20, 4, 2);
        const lb = t.c.list.find(o => o.type === 'Text'); if (lb) { lb.setColor('#ffe45c'); lb.setStroke('#2a130b', 3); }
      };
      t.draw();
    });
    // ---- 火力列：深色底座＋青色霓虹外框，目前火力加琥珀光 ----
    if (!s.__d2knob && s.drawKnob) {
      s.__d2knob = true;
      const ok = s.drawKnob.bind(s);
      s.drawKnob = function (w) {
        ok(w);
        const g = w.kg, sw = w.segW; if (!g) return;
        // 外框
        g.lineStyle(3, 0x0b1530, 1); g.strokeRoundedRect(-sw * 1.5 - 6, -28, sw * 3 + 12, 56, 16);
        for (let i = 3; i >= 1; i--) { g.lineStyle(2 + i * 2.5, CYAN, 0.10); g.strokeRoundedRect(-sw * 1.5 - 6, -28, sw * 3 + 12, 56, 16); }
        g.lineStyle(2, CYAN, 0.95); g.strokeRoundedRect(-sw * 1.5 - 6, -28, sw * 3 + 12, 56, 16);
      };
      (s.woks || []).forEach(w => s.drawKnob(w));
    }
    // ---- 文字：做法列標題改霓虹黃 ----
    const fixText = () => {
      if (s.rc) s.rc.list.forEach(o => { if (o.type === 'Text' && o.style.color === '#c1121f') { o.setColor('#ffe45c'); o.setStroke('#3a0610', 3); } });
    };
    fixText();
    s.events.on('update', fixText);
    // ---- 霓虹呼吸光（動態，靜態截圖看不出）----
    pulses.forEach(o => s.tweens.add({ targets: o, alpha: { from: 1, to: 0.55 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    window.__dirBApplied = true;
  }
  const wait = setInterval(() => {
    if (!(window.NMPlay && NMPlay.game && NMPlay.ready)) return;
    clearInterval(wait);
    const tm = NMPlay.game.textures;
    [['bgNeonStall', 'assets/bg_stall_neon.webp'], ['bgNeonRechao', 'assets/bg_rechao_neon.webp']].forEach(([k, src]) => {
      if (tm.exists(k)) return;
      const img = new Image(); img.onload = () => { if (!tm.exists(k)) tm.addImage(k, img); }; img.src = src;
    });
  }, 50);
})();
