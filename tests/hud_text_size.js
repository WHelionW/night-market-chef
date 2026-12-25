// HUD 文字大小（2026-12-24 健檢）：390 寬的手機上「評價」只有 7.6、店名 8.7、排隊人數與「二廚」9.8 CSS px，看不清楚。
// 準則：390×844、390×664、360×640 下，上方 HUD 列的每一個字、排隊人數、桌邊人數、二廚名牌實際顯示都 ≥ 11 CSS px；
//       HUD 列的字彼此不重疊、不超出 HUD 列與畫面；「評價」字不壓到星星、不超出底框；
//       排隊人數整個看得到：不超出畫面、不被 HUD 列蓋住、不壓到耐心圈與刷卡機。
// 會讓這個測試失敗的改動：把上述任何一個字改回 21 遊戲像素以下、或放大後互相重疊／超出範圍。
const { launchProfile, gotoReady } = require('./lib/pw');
const URL = process.env.URL || 'http://localhost:8080/index.html';
const MIN = 11;
const res = []; const check = (name, ok, info) => { res.push({ name, ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const SIZES = [[390, 844], [390, 664], [360, 640]];   // 390×664＝iPhone Safari（擁有者試玩用的大小）
// 在頁面內執行：量 Phaser 文字的實際字級（CSS px）與「有墨水的範圍」（遊戲座標）
const probe = () => {
  const s = NMPlay.scene(), game = NMPlay.game, k = game.canvas.getBoundingClientRect().width / game.config.width;
  const ink = (t) => {
    const c = t.canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const m = t.getWorldTransformMatrix(), r = c.width / t.width, sx = m.scaleX, sy = m.scaleY;
    return { x0: Math.round(m.tx + (x0 / r - t.displayOriginX) * sx), x1: Math.round(m.tx + ((x1 + 1) / r - t.displayOriginX) * sx), y0: Math.round(m.ty + (y0 / r - t.displayOriginY) * sy), y1: Math.round(m.ty + ((y1 + 1) / r - t.displayOriginY) * sy) };
  };
  const css = (t) => +(parseFloat(t.style.fontSize) * t.getWorldTransformMatrix().scaleY * k).toFixed(1);
  const row = (t) => ({ t: t.text.replace(/\s+/g, ' '), css: css(t), ink: ink(t) });
  // HUD 列：畫面最上方那一條（圖層 ≥ 200）裡所有看得到的字，含按鈕裡的字
  const bar = []; const walk = (o, vis, depth) => { const v = vis && o.visible !== false && o.alpha > 0.05; if (o.type === 'Text') { if (v && o.text.trim() && depth >= 200) { const r = row(o); if (r.ink && (r.ink.y0 + r.ink.y1) / 2 < s.L.hud) bar.push(r); } } else if (o.type === 'Container') o.list.forEach((c) => walk(c, v, depth)); };
  s.children.list.forEach((o) => walk(o, true, o.depth));
  const btns = s.children.list.filter((o) => o.type === 'Container' && o.visible && o.role && o.role.type === 'btn' && o.depth >= 200 && o.y < s.L.hud).map((o) => ({ t: o.label ? o.label.text : '', x0: o.x - o.bw / 2, x1: o.x + o.bw / 2 })).sort((a, b) => a.x0 - b.x0);
  return { k: +k.toFixed(4), W: game.config.width, hud: s.L.hud, bar, mode: s.mode, btns,
    named: s.mode === 'day' ? { day: row(s.hudDay), loc: row(s.hudLoc), time: row(s.hudTime), money: row(s.hudMoney), goal: row(s.hudGoal) } : null,
    goalL: s.goalL || null, queue: s.qBadge && s.qBadge.text ? row(s.qBadge) : null, queueDepth: s.qBadge ? s.qBadge.depth : null,
    ring: { x0: s.L.queueX - 18, x1: s.L.queueX + 18, y0: s.L.floorY - s.standH() - 6 - 18, y1: s.L.floorY - s.standH() - 6 + 18 },
    card: s.cfg.cardpay ? { x0: s.game.config.width - 61, x1: s.game.config.width - 7, y0: s.L.stallBot - s.L.counterH, y1: s.L.stallBot } : null,
    sizeTag: (() => { const p = s.parties.find((q) => q.sizeTag && q.sizeTag.active); return p ? Object.assign(row(p.sizeTag), { tableTop: Math.round(s.L.tableY), floor: s.L.stallBot }) : null; })(), cook: s.U && s.U.cook && s.U.cook.lb ? row(s.U.cook.lb) : null };
};
const hit = (a, b) => a && b && a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
(async () => {
  let errsAll = [];
  for (const [vw, vh] of SIZES) {
    const tag = `${vw}×${vh}`;
    const { browser, page: p, errs } = await launchProfile({ name: 'hudtext', engine: process.env.ENGINE || 'chromium', vw, vh, hasTouch: true });
    try {
      await gotoReady(p, URL);
      // 最長的店名（飯店中餐廳）、有二廚、兩口鍋
      await p.evaluate(() => { const S = NMGame.S; Object.assign(S, { day: 12, xp: 60000, coins: 5000, loc: 5, locs: [0, 1, 2, 3, 4, 5] }); S.up.woks = 1; S.up.cook2 = 1; S.up.tables = 3; S.up.cardpay = 1; NMGame.save(); NMGame.startDay(true);
        // 客人數是隨機的：讓每一桌入座時都比畫面上坐得下的多一位，桌邊「N位」一定會出現（名牌仍由遊戲自己的 partySeated 建立）
        const s = NMPlay.scene(), seat = s.partySeated; s.partySeated = function (q) { if (q.size <= q.members.length) q.size = q.members.length + 1; return seat.call(this, q); }; });
      await p.waitForFunction(() => { const s = NMPlay.scene(); return s?.sys.isActive() && s.mode === 'day' && s.st && s.st.time > 0 && s.qBadge && s.qBadge.text; }, null, { timeout: 90000 });
      // 最寬的實際內容：評價 S 100 分（走遊戲自己的 drawGoal）、六位數營業額
      await p.evaluate(() => { const s = NMPlay.scene(), orig = NM.rate; NM.rate = () => ({ grade: NM.RATING.grades[0], score: 100 }); s.st.ordered = Math.max(1, s.st.ordered || 0); try { s.drawGoal(); } finally { NM.rate = orig; } s.hudMoney.setText('$' + (123456).toLocaleString('en-US')); });
      const r = await p.evaluate(probe);
      const small = r.bar.filter((x) => x.css < MIN).map((x) => `${x.t}=${x.css}`);
      check(`${tag} HUD 列每個字 ≥ ${MIN} CSS px（共 ${r.bar.length} 個）`, r.bar.length >= 6 && !small.length, small.length ? small : r.bar.map((x) => `${x.t}=${x.css}`));
      check(`${tag} 店名、評價 ≥ ${MIN} CSS px`, r.named.loc.css >= MIN && r.named.goal.css >= MIN, { 店名: [r.named.loc.t, r.named.loc.css], 評價: [r.named.goal.t, r.named.goal.css] });
      const dg = r.btns.slice(1).map((b, i) => [r.btns[i].t + '｜' + b.t, b.x0 - r.btns[i].x1]);
      check(`${tag} HUD 按鈕外框不相疊（間距 ≥ 4）`, r.btns.length === 2 && dg.every((g) => g[1] >= 4), { 間距: dg });
      check(`${tag} 排隊人數 ≥ ${MIN} CSS px`, !!r.queue && r.queue.css >= MIN, r.queue && [r.queue.t, r.queue.css]);
      check(`${tag} 二廚名牌 ≥ ${MIN} CSS px`, !!r.cook && r.cook.css >= MIN, r.cook && [r.cook.t, r.cook.css]);
      const N = r.named, names = Object.keys(N), over = [];
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (hit(N[names[i]].ink, N[names[j]].ink)) over.push(names[i] + '×' + names[j]);
      check(`${tag} HUD 列的字彼此不重疊`, !over.length, over.length ? over : Object.fromEntries(names.map((n) => [n, N[n].ink])));
      const out = r.bar.filter((x) => x.ink.x0 < 0 || x.ink.x1 > r.W || x.ink.y0 < 0 || x.ink.y1 > r.hud).map((x) => [x.t, x.ink]);
      check(`${tag} HUD 列的字不超出 HUD 列（高 ${r.hud}）與畫面`, !out.length, out);
      const g = r.goalL, gi = N.goal.ink;
      check(`${tag} 「評價」字在底框內、不壓到星星`, !!g && gi.x0 >= g.x + 4 && gi.x1 <= g.starX - g.starR - 2 && gi.y0 >= g.y && gi.y1 <= g.y + g.h && g.y + g.h <= r.hud, { 字: gi, 底框: g });
      const qi = r.queue && r.queue.ink;
      check(`${tag} 排隊人數整個看得到（不超出畫面、不被 HUD 列蓋住、不壓到耐心圈與刷卡機）`, !!qi && qi.x0 >= 0 && qi.x1 <= r.W && qi.y0 >= r.hud && !hit(qi, r.ring) && !(r.card && hit(qi, r.card)), { 字: qi, 耐心圈: r.ring, 刷卡機: r.card, HUD: r.hud });
      // 桌邊「N位」
      const gotTag = await p.waitForFunction(() => NMPlay.scene().parties.some((q) => q.sizeTag && q.sizeTag.active), null, { timeout: 60000 }).then(() => true, () => false);
      const st = (await p.evaluate(probe)).sizeTag;
      check(`${tag} 桌邊人數 ≥ ${MIN} CSS px、在桌面以下不超出攤位`, gotTag && !!st && st.css >= MIN && st.ink.y0 >= st.tableTop && st.ink.y1 <= st.floor, st || '沒有等到多人桌');
      if (process.env.OUT) await p.screenshot({ path: require('path').join(process.env.OUT, `hud_text_${vw}x${vh}.png`) });
      // 練習模式的 HUD（「練習」「換菜」「離開」）
      await p.evaluate(() => { NMPlay.scene().cb.onExit && NMPlay.scene().cb.onExit(); });
      await p.waitForTimeout(400);
      await p.evaluate(() => { const d = NMGame.menuDishes ? NMGame.menuDishes()[0] : null; NMGame.startPractice(d && (d.id || d)); });
      await p.waitForFunction(() => { const s = NMPlay.scene(); return s?.sys.isActive() && s.mode === 'practice' && s.btnExit; }, null, { timeout: 60000 });
      await p.waitForTimeout(500);
      const q = await p.evaluate(probe);
      const small2 = q.bar.filter((x) => x.css < MIN).map((x) => `${x.t}=${x.css}`);
      check(`${tag} 練習模式 HUD 列每個字 ≥ ${MIN} CSS px（共 ${q.bar.length} 個）`, q.bar.length >= 3 && !small2.length, small2.length ? small2 : q.bar.map((x) => `${x.t}=${x.css}`));
      const gaps = q.btns.slice(1).map((b, i) => [q.btns[i].t + '｜' + b.t, b.x0 - q.btns[i].x1]);
      check(`${tag} 練習模式 HUD 按鈕外框不相疊（間距 ≥ 4）、不超出畫面`, q.btns.length === 3 && gaps.every((g) => g[1] >= 4) && q.btns[0].x0 >= 0 && q.btns[2].x1 <= q.W, { 間距: gaps, 按鈕: q.btns });
      if (process.env.OUT) await p.screenshot({ path: require('path').join(process.env.OUT, `hud_text_practice_${vw}x${vh}.png`) });
    } catch (e) { console.log('CRASH ' + tag, e.stack || e); res.push({ ok: false }); }
    errsAll = errsAll.concat(errs);
    await browser.close();
  }
  console.log('pageErrors=' + errsAll.length + (errsAll.length ? ' ' + errsAll.slice(0, 3).join(' | ') : ''));
  process.exit(res.every((r) => r.ok) && !errsAll.length ? 0 : 1);
})();
