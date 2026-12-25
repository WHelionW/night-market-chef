// 二廚版面（2026-12-24，擁有者：「直接把二廚放在鍋內」）：
// 二廚的人物、「二廚」名牌、進度條、他正在炒的菜，全部都在他接手的那口鍋的範圍內；
// 不得蓋住玩家炒鍋的火力列，也不得超出畫面。在 2／3／4 口鍋、三種手機尺寸下，用畫面上實際的物件範圍檢查（人物取圖片不透明部分的外框）。
// 會讓這個測試失敗的改動：把二廚或名牌放回鍋子外面（例如固定位移、不隨鍋子大小縮放），或讓它們疊到上一排鍋子的火力列。
const { launchProfile, gotoReady } = require('./lib/pw');
const URL = process.env.URL || 'http://localhost:8080/index.html';
const SIZES = [[390, 844], [390, 664], [360, 640]];
(async () => {
  const res = []; const check = (name, ok, info) => { res.push({ name, ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' ' + JSON.stringify(info) : '')); };
  const allErrs = [];
  for (const [vw, vh] of SIZES) {
    const { browser, page: p, errs } = await launchProfile({ name: 'cook2', engine: process.env.ENGINE || 'chromium', vw, vh, hasTouch: true });
    try {
      await gotoReady(p, URL);
      await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await gotoReady(p, URL);
      await p.evaluate(() => { const S = NMGame.S; Object.assign(S, { day: 12, xp: 30000, coins: 5000, menuAll: true }); for (const d of NM.DISHES) if (!d.premium) S.owned[d.id] = S.learned[d.id] = 1; NM.ACH.forEach((a) => { S.ach[a.id] = true; }); NMGame.save(); });
      for (const woks of [1, 2, 3]) { // S.up.woks 是加買的口數：1／2／3 → 共 2／3／4 口鍋
        await p.evaluate((woks) => { NMPlay.stop && NMPlay.stop(); Object.assign(NMGame.S.up, { woks, cook2: 1, fryer: 1, steamer: 0, stew: 0, automachine: 0, waiter: 0, helper: 0 }); NMGame.startDay(true); }, woks);
        await p.waitForFunction(() => { const s = NMPlay.scene(); return s?.sys.isActive() && s.mode === 'day' && s.U && s.U.cook && s.st && s.st.time > 0; }, null, { timeout: 60000 });
        await p.evaluate(() => { const s = NMPlay.scene(); s.switchView('wok', true); }); await p.waitForTimeout(400);
        const m = await p.evaluate(() => {
          const s = NMPlay.scene(), HS = NM.HEAT_STRIP, W = NMPlay.game.config.width, H = NMPlay.game.config.height, c = s.U.cook, w = c.w;
          const r4 = (r) => r && ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
          // 人物：圖片不透明部分的外框（人物此時沒在做菜，角度為 0）
          const im = c.im, src = im.texture.getSourceImage(), cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
          const g = cv.getContext('2d'); g.drawImage(src, 0, 0); const px = g.getImageData(0, 0, cv.width, cv.height).data;
          let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
          for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (px[(y * cv.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          const b = im.getBounds(), kx = b.width / cv.width, ky = b.height / cv.height;
          const body = { x: b.x + x0 * kx, y: b.y + y0 * ky, width: (x1 - x0 + 1) * kx, height: (y1 - y0 + 1) * ky };
          const lbObj = c.lb || s.children.list.find((o) => o.type === 'Text' && o.text === '二廚');
          const label = lbObj ? lbObj.getBounds() : null;
          // 進度條跑滿（stepWorker 的滿格是 100）與菜顯示時（寬 90、最高的食材圖高寬比）的範圍，都乘上畫面上實際的縮放
          const bar = { x: c.bar.x, y: c.bar.y - c.bar.height / 2, width: 100 * c.bar.scaleX, height: c.bar.height * c.bar.scaleY };
          const pc = c.food.parentContainer, fs = pc ? pc.scaleX : 1, fx = pc ? pc.x : c.food.x, fy = pc ? pc.y : c.food.y;
          const asp = Math.max(...c.allow.flatMap((k) => ['_raw', '_ok'].map((sfx) => { const im = s.textures.get(NM.DISH[k].ing + sfx).getSourceImage(); return im.height / im.width; })));
          const fw = 90 * fs, fh = fw * asp, food = { x: fx - fw / 2, y: fy - fh / 2, width: fw, height: fh };
          // 他接手的那口鍋：翻鍋區（鍋子＋爐子，不含下方火力列）
          const pot = { x: w.zone.x - w.zone.width / 2, y: w.zone.y - w.zone.height / 2, width: w.zone.width, height: w.zone.height };
          const strips = s.woks.filter((q) => !q.npc).map((q) => ({ i: q.i, x: q.knob.x - q.segW * 1.5 - 6, y: q.knob.y - HS.h / 2 - 4, width: q.segW * 3 + 12, height: HS.h + 8 }));
          const hit = (a, q) => a && q && a.x < q.x + q.width && q.x < a.x + a.width && a.y < q.y + q.height && q.y < a.y + a.height;
          const inR = (a, q, t = 2) => !!a && a.x >= q.x - t && a.y >= q.y - t && a.x + a.width <= q.x + q.width + t && a.y + a.height <= q.y + q.height + t;
          const parts = { body, label, bar, food }, screen = { x: 0, y: 0, width: W, height: H };
          const names = { body: '人物', label: '名牌', bar: '進度條', food: '菜' };
          return { angle: im.angle, nWoks: s.woks.length, npcWok: w.i, pot: r4(pot), strips: strips.map(r4), saveFail: window.__nmSaveFail || 0,
            labelVisible: !!(lbObj && lbObj.visible && lbObj.alpha > 0.9), bodyVisible: im.visible && im.alpha > 0.9, bodyCssH: Math.round(body.height * NMPlay.game.canvas.getBoundingClientRect().width / W), fill: +(body.height / pot.height).toFixed(2),
            parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, r4(v)])),
            outOfPot: Object.entries(parts).filter(([, v]) => !inR(v, pot)).map(([k]) => names[k]),
            onStrip: Object.entries(parts).filter(([, v]) => strips.some((q) => hit(v, q))).map(([k]) => names[k]),
            offScreen: Object.entries(parts).filter(([, v]) => !inR(v, screen, 0)).map(([k]) => names[k]) };
        });
        const tag = `${vw}x${vh} ${m.nWoks} 口鍋`;
        check(`${tag}：二廚（人物／名牌／進度條／菜）都在他那口鍋內`, m.angle === 0 && m.outOfPot.length === 0, { out: m.outOfPot, pot: m.pot, parts: m.parts });
        check(`${tag}：二廚沒有蓋到玩家炒鍋的火力列`, m.onStrip.length === 0, { on: m.onStrip, strips: m.strips });
        // 人物大小跟著鍋子走：至少佔鍋子高度的七成（鍋子有多大就盡量畫多大），而且不小於 32 CSS px（最擠的 4 口鍋小螢幕約 38）
        check(`${tag}：二廚看得到（人物與名牌都顯示、人物至少佔鍋高七成且不小於 32 CSS px）、都在畫面內`, m.bodyVisible && m.labelVisible && m.fill >= 0.7 && m.bodyCssH >= 32 && m.offScreen.length === 0, { cssH: m.bodyCssH, fill: m.fill, off: m.offScreen });
        if (m.saveFail) check(`${tag}：測試設定的存檔有效`, false, { saveFail: m.saveFail });
        if (process.env.OUT) await p.screenshot({ path: require('path').join(process.env.OUT, `cook2_${vw}x${vh}_${m.nWoks}.png`) });
        await p.evaluate(() => { NMPlay.scene().closeDay('測試'); }); await p.waitForSelector('#scr-result.active', { timeout: 20000 });
      }
    } catch (e) { console.log('CRASH', e.stack || e); res.push({ ok: false }); }
    allErrs.push(...errs); await browser.close();
  }
  console.log('pageErrors=' + allErrs.length + (allErrs.length ? ' ' + allErrs.slice(0, 3).join(' | ') : ''));
  process.exit(res.every((r) => r.ok) && !allErrs.length ? 0 : 1);
})();
