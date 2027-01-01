
// 霓虹夜市裝潢 方向 B 試作（只在暫存副本，未進 repo 遊戲程式）
(function () {
  let P, origStart;
  const boot = setInterval(() => {
    if (!(window.NMPlay && NMPlay.start && NMPlay.game)) return;
    clearInterval(boot);
    P = window.NMPlay; origStart = P.start.bind(P); install();
  }, 30);
  function install() {
  P.start = function (cfg, cb) {
    origStart(cfg, cb);
    let tries = 0;
    const t = setInterval(() => {
      const s = P.scene();
      if (s && s.L && s.sys.isActive() && s.children.list.length > 5) { clearInterval(t); try { applyDirB(s); } catch (e) { console.error('dirB', e); window.__dirBErr = String(e && e.stack || e); } }
      else if (++tries > 600) clearInterval(t);
    }, 50);
  };
  window.applyDirB = applyDirB;
  function applyDirB(s) {
    if (!window.DIRB_ON) return;
    if (s.__dirB === s.L) return; s.__dirB = s.L;
    const L = s.L, W = 720, H = P.H;
    const list = s.children.list;
    // ---- 店面背景夜色調色 ----
    const bg = list.find(o => o.depth === 0 && o.type === 'Image');
    if (bg) bg.setTint(window.DIRB_TINT || 0x7f8cc4);
    // 夜色薄紗 + 霓虹光暈（在背景之上、客人／桌子之下：depth 1.5）
    const veil = s.add.graphics().setDepth(1.5);
    const top = L.hud, bot = L.stallBot - L.counterH;
    veil.fillStyle(0x14204a, 0.16); veil.fillRect(0, top, W, L.stallBot - top);
    const glow = s.add.graphics().setDepth(1.6);
    const spill = (cx, cy, rx, ry, col, a) => { for (let i = 6; i >= 1; i--) { glow.fillStyle(col, a * (i / 6) * 0.35); glow.fillEllipse(cx, cy, rx * 2 * i / 6, ry * 2 * i / 6); } };
    spill(40, top + 80, 120, 80, 0xffb23a, 0.30);    // 左：生啤杯琥珀光
    spill(680, top + 80, 120, 80, 0xff5a2a, 0.30);   // 右：鍋火暖紅光
    spill(360, top + 16, 420, 60, 0xff3a3a, 0.35);    // 屋簷紅管
    spill(360, top + 34, 420, 50, 0x27d8ff, 0.28);    // 屋簷青管
    spill(360, bot - 10, 420, 70, 0x27d8ff, 0.22);    // 吧台青藍反光
    // ---- 屋簷霓虹疊圖 ----
    if (s.textures.exists('neonDirB')) {
      const src = s.textures.get('neonDirB').getSourceImage();
      const k = W / src.width;
      if (!s.textures.exists('neonTubes')) {
        const c = document.createElement('canvas'); c.width = src.width; c.height = 86;
        c.getContext('2d').drawImage(src, 0, 0, src.width, 86, 0, 0, src.width, 86);
        s.textures.addCanvas('neonTubes', c);
      }
      // 燈管壓扁放在 HUD 下緣與客人號碼牌之間的窄縫
      const tb = s.add.image(0, top - 1, 'neonTubes').setOrigin(0, 0).setDepth(2.5);
      tb.setScale(k, (window.DIRB_TUBEH || 21) / 66);
      tb.y = top - 21 * ((window.DIRB_TUBEH || 21) / 66);
      // 左右霓虹小燈飾：放在號碼牌下方、客人頭部兩側
      const ay = window.DIRB_ACCY || 92;
      const mk = (key, x0, x1, y0, y1) => {
        if (!s.textures.exists(key)) {
          const c = document.createElement('canvas'); c.width = x1 - x0; c.height = y1 - y0;
          c.getContext('2d').drawImage(src, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
          s.textures.addCanvas(key, c);
        }
      };
      mk('neonBeer', 8, 100, 86, 190);
      mk('neonWok', 1112, 1278, 88, 200);
      const beer = s.add.image(6, top + 20, 'neonBeer').setOrigin(0, 0).setDepth(2.5).setScale(k * 0.92);
      const wok = s.add.image(W - 58, top + 20, 'neonWok').setOrigin(1, 0).setDepth(2.5).setScale(k * 0.86);
    }
    // ---- 深靛藍霓虹吧台 ----
    const cg = list.find(o => o.depth === 23 && o.type === 'Graphics');
    if (cg) cg.setVisible(false);
    const cy0 = L.stallBot - L.counterH;
    const bar = s.add.graphics().setDepth(23.05);
    bar.fillStyle(0x000000, 0.35); bar.fillRect(0, cy0 - 4, W, 4);
    bar.fillStyle(0x1b2a55, 1); bar.fillRect(0, cy0, W, 12);
    bar.fillStyle(0x27d8ff, 0.95); bar.fillRect(0, cy0, W, 2);
    bar.fillStyle(0xffb23a, 0.9); bar.fillRect(0, cy0 + 2, W, 1.5);
    bar.fillStyle(0x101a3a, 1); bar.fillRect(0, cy0 + 12, W, L.counterH - 12);
    bar.lineStyle(1, 0x27d8ff, 0.18); for (let x = 40; x < W; x += 80) bar.lineBetween(x, cy0 + 14, x, L.stallBot);
    bar.fillStyle(0xff3a3a, 0.55); bar.fillRect(0, L.stallBot - 2, W, 2);

    // ---- 廚房 ----
    const kg = list.find(o => o.depth === 5 && o.type === 'Graphics');
    if (kg) kg.setVisible(false);
    const g = s.add.graphics().setDepth(5.5);
    // 點單列：深靛藍
    g.fillStyle(0x0d1b3d, 1); g.fillRect(0, L.tkTop, W, L.tkH);
    g.fillStyle(0x1b2a55, 1); g.fillRect(0, L.tkTop, W, 10);
    g.fillStyle(0x27d8ff, 0.9); g.fillRect(0, L.tkTop, W, 2);
    g.fillStyle(0xff3a3a, 0.7); g.fillRect(0, L.tkTop + 2, W, 1.5);
    // 做法列（等客人點菜…）：深藍燈箱 + 細霓虹邊
    g.fillStyle(0x0b1530, 1); g.fillRect(0, L.rcTop, W, L.rcH);
    g.fillStyle(0x13244d, 1); g.fillRoundedRect(8, L.rcTop + 4, W - 16, L.rcH - 8, 14);
    g.lineStyle(3, 0x27d8ff, 0.9); g.strokeRoundedRect(8, L.rcTop + 4, W - 16, L.rcH - 8, 14);
    g.lineStyle(1.5, 0xff3a3a, 0.8); g.strokeRoundedRect(12, L.rcTop + 8, W - 24, L.rcH - 16, 11);
    // 出菜檯：深色不鏽鋼帶靛藍
    g.fillStyle(0x26324f, 1); g.fillRect(0, L.passTop, W, L.passH);
    g.fillStyle(0x3a4a70, 1); g.fillRect(0, L.passTop, W, 8);
    g.fillStyle(0x27d8ff, 0.55); g.fillRect(0, L.passTop + 7, W, 1.5);
    g.fillStyle(0x141d36, 1); g.fillRect(0, L.passTop + L.passH - 6, W, 6);
    // 料理台：深靛藍磁磚牆 + 不鏽鋼檯面
    g.fillStyle(0x1a2748, 1); g.fillRect(0, L.workTop, W, L.workBot - L.workTop);
    // 磁磚縫
    g.lineStyle(1, 0x0b1330, 0.55);
    const tile = 44;
    for (let y = L.workTop + tile; y < L.workBot; y += tile) g.lineBetween(0, y, W, y);
    for (let x = tile / 2, row = 0; ; row++) { break; }
    for (let y = L.workTop, row = 0; y < L.workBot; y += tile, row++) {
      const off = (row % 2) * tile / 2;
      for (let x = off; x < W; x += tile) g.lineBetween(x, y, x, Math.min(L.workBot, y + tile));
    }
    // 檯面不鏽鋼帶（下半部較亮一點的深灰藍）
    g.fillStyle(0x2c3a5c, 0.55); g.fillRect(0, L.workTop, W, 6);
    g.fillStyle(0xffb23a, 0.35); g.fillRect(0, L.workTop, W, 1.5);
    // 左右霓虹光暈
    for (let i = 0; i < 40; i++) { const a = 0.10 * (1 - i / 40); g.fillStyle(0xff3a3a, a); g.fillRect(i, L.workTop, 1, L.workBot - L.workTop); g.fillRect(W - 1 - i, L.workTop, 1, L.workBot - L.workTop); }
    for (let i = 0; i < 30; i++) { const a = 0.10 * (1 - i / 30); g.fillStyle(0x27d8ff, a); g.fillRect(0, L.workBot - 1 - i, W, 1); }
    // 右側醬料架底板：深靛藍 + 琥珀細邊
    list.filter(o => o.depth === 39 && o.type === 'Graphics').forEach(o => {
      o.setVisible(false);
    });
    const rb = s.add.graphics().setDepth(38.9);
    // 原底板位置：右側 rack 欄
    const rackX = W - 10 - 118, rackW = 126;
    rb.fillStyle(0x16224a, 0.96); rb.fillRoundedRect(600, 752, 116, 218, 10);
    rb.lineStyle(2, 0xffb23a, 0.75); rb.strokeRoundedRect(600, 752, 116, 218, 10);
    rb.lineStyle(1, 0x27d8ff, 0.5); rb.strokeRoundedRect(604, 756, 108, 210, 8);
    // ---- 頂欄 ----
    const hg = list.find(o => o.depth === 200 && o.type === 'Graphics');
    if (hg) hg.setVisible(false);
    const h = s.add.graphics().setDepth(200.5);
    h.fillStyle(0x0d1b3d, 0.97); h.fillRect(0, 0, W, L.hud);
    h.fillStyle(0xff2a3a, 1); h.fillRect(0, L.hud - 6, W, 3);
    h.fillStyle(0x27d8ff, 1); h.fillRect(0, L.hud - 3, W, 3);
    // ---- 底部分頁列 ----
    const tg = list.find(o => o.depth === 190 && o.type === 'Graphics');
    if (tg) tg.setVisible(false);
    const tb = s.add.graphics().setDepth(190.2);
    tb.fillStyle(0x0d1b3d, 1); tb.fillRect(0, L.tabTop, W, L.tabH);
    tb.fillStyle(0xff2a3a, 1); tb.fillRect(0, L.tabTop, W, 2.5);
    tb.fillStyle(0x27d8ff, 1); tb.fillRect(0, L.tabTop + 2.5, W, 2.5);
    // ---- 做法列文字改亮色 ----
    const fixText = () => {
      if (!s.rc) return;
      s.rc.list.forEach(o => {
        if (o.type === 'Text') {
          const c = o.style.color;
          if (c === '#c1121f') { o.setColor('#ffe45c'); o.setStroke('#3a0610', 3); }

        }
      });
    };
    fixText();
    s.events.on('update', fixText);
    window.__dirBApplied = true;
  }
  // 預先載入疊圖
  }
  const wait = setInterval(() => {
    if (!(window.NMPlay && NMPlay.game && NMPlay.ready)) return;
    clearInterval(wait);
    const tm = NMPlay.game.textures;
    if (tm.exists('neonDirB')) return;
    const img = new Image();
    img.onload = () => { if (!tm.exists('neonDirB')) tm.addImage('neonDirB', img); };
    img.src = 'assets/theme_neon_overlay_v3dirB.png';
  }, 50);
})();
