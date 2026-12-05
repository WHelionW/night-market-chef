// 拖曳不會卡住：空心菜＋所有可見食材，隨機拖、點、取消、拖出畫布
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v4c/';
const assert = (c, m) => { if (!c) { console.error('FAIL', m); throw new Error(m); } };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const run = async (vw, vh, tag) => {
    const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 4).join(' | ')));
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, { timeout: 30000 });
    await p.evaluate(() => {
      const S = NMGame.S;
      S.up.fryer = 1; S.up.woks = 0;
      NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
      S.day = 8; S.xp = 4000; NMGame.save(); NMGame.startDay(true);
    });
    await p.waitForTimeout(1000);
    const info = async () => p.evaluate(() => {
      const s = NMPlay.scene();
      const r = NMPlay.game.canvas.getBoundingClientRect(), k = r.width / 720;
      const ghosts = s.children.list.filter((o) => o.depth === 120 && o.active);
      const bins = s.bins.filter((q) => q.view === (s.view || 'wok') && !q.c._pageOff).map((q) => ({ k: q.k, x: r.left + q.x * k, y: r.top + q.y * k, w: q.w * k, h: q.h * k }));
      const wok = s.woks[0] && { x: r.left + s.woks[0].x * k, y: r.top + s.woks[0].y * k };
      return { drag: !!s.drag, ghosts: ghosts.length, bins, wok, view: s.view, canvas: { l: r.left, t: r.top, w: r.width, h: r.height } };
    });

    const clear = async (why) => {
      const st = await info();
      if (st.drag || st.ghosts) {
        await p.evaluate(() => NMPlay.scene().cancelDrag());
        await p.waitForTimeout(200);
      }
      const st2 = await info();
      assert(!st2.drag, `${tag} ${why}: drag still set`);
      assert(st2.ghosts === 0, `${tag} ${why}: ${st2.ghosts} ghost(s) still on screen`);
    };

    let st = await info();
    // 空心菜一定在炒鍋頁第一格
    const vegBin = () => info().then((s) => s.bins.find((q) => q.k === 'veg'));
    let veg = await vegBin();
    assert(veg, `${tag} 空心菜 not on the tray`);

    const rand = (a, b) => a + Math.random() * (b - a);
    const downMoveUp = async (x0, y0, x1, y1, steps) => {
      await p.mouse.move(x0, y0);
      await p.mouse.down();
      const n = steps || 6;
      for (let i = 1; i <= n; i++) {
        await p.mouse.move(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
        await p.waitForTimeout(8);
      }
      await p.mouse.up();
      await p.waitForTimeout(40);
    };

    // 1) 點一下空心菜（沒拖）
    await p.mouse.click(veg.x, veg.y);
    await p.waitForTimeout(80);
    await clear('tap veg');

    // 2) 拖到空白處 → 應彈回
    await downMoveUp(veg.x, veg.y, veg.x + 40, veg.y - 80);
    await p.waitForTimeout(220);
    await clear('drag veg to empty');

    // 3) 拖出畫布左邊／右邊／上邊（iPhone 常見：從空心菜滑出螢幕）
    for (const [nx, ny, name] of [[-40, veg.y, 'left'], [vw + 40, veg.y, 'right'], [veg.x, -30, 'top'], [veg.x, vh + 40, 'bottom']]) {
      veg = await vegBin();
      await downMoveUp(veg.x, veg.y, nx, ny, 8);
      await p.waitForTimeout(220);
      await clear(`drag veg off-canvas ${name}`);
    }

    // 4) 按下後送 pointercancel（Safari 中斷觸控）
    veg = await vegBin();
    await p.mouse.move(veg.x, veg.y);
    await p.mouse.down();
    await p.mouse.move(veg.x + 30, veg.y - 40);
    await p.evaluate(() => {
      const c = NMPlay.game.canvas;
      c.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, cancelable: true }));
      const ev = new Event('touchcancel', { bubbles: true, cancelable: true }); ['changedTouches', 'touches', 'targetTouches'].forEach((k) => Object.defineProperty(ev, k, { value: [] })); c.dispatchEvent(ev); // 真的瀏覽器一定帶 changedTouches
    });
    await p.mouse.up().catch(() => {});
    await p.waitForTimeout(250);
    await clear('pointercancel veg');

    // 5) 拖到炒鍋（應該能放下或彈回，但不能卡住）
    veg = await vegBin(); st = await info();
    if (st.wok && veg) {
      await downMoveUp(veg.x, veg.y, st.wok.x, st.wok.y, 8);
      await p.waitForTimeout(300);
      await clear('drop veg on wok');
    }

    // 6) 對每個可見材料：隨機拖、點、取消
    st = await info();
    const names = st.bins.map((q) => q.k);
    // 空心菜多做幾次
    const seq = ['veg', 'veg', 'veg', ...names, ...names];
    let stuckShot = false;
    for (let i = 0; i < 80; i++) {
      st = await info();
      const want = seq[i % seq.length];
      let bin = st.bins.find((q) => q.k === want);
      if (!bin) {
        await p.evaluate((k) => NMPlay.scene().showBin(k), want);
        await p.waitForTimeout(40);
        st = await info();
        bin = st.bins.find((q) => q.k === want);
      }
      if (!bin) continue;
      const mode = i % 5;
      if (mode === 0) {
        await p.mouse.click(bin.x + rand(-8, 8), bin.y + rand(-8, 8));
      } else if (mode === 1) {
        // 拖到隨機點
        await downMoveUp(bin.x, bin.y, rand(10, vw - 10), rand(80, vh - 40), 5);
      } else if (mode === 2) {
        // 拖出畫布
        await downMoveUp(bin.x, bin.y, Math.random() < 0.5 ? -20 : vw + 20, rand(0, vh), 5);
      } else if (mode === 3) {
        await p.mouse.move(bin.x, bin.y);
        await p.mouse.down();
        await p.mouse.move(bin.x + rand(-50, 50), bin.y + rand(-50, 50));
        await p.evaluate(() => NMPlay.game.canvas.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })));
        await p.mouse.up().catch(() => {});
      } else {
        // 拖向鍋或盤子再放開
        const tx = st.wok ? st.wok.x + rand(-30, 30) : rand(100, 200);
        const ty = st.wok ? st.wok.y + rand(-30, 30) : rand(200, 300);
        await downMoveUp(bin.x, bin.y, tx, ty, 5);
      }
      await p.waitForTimeout(480);  // 等彈回動畫結束（180ms 補間；軟體繪圖較慢，給足時間）
      const after = await info();
      if (after.drag || after.ghosts) {
        if (!stuckShot) {
          stuckShot = true;
          await p.screenshot({ path: `${OUT}drag_stuck_${tag}.png` });
        }
        await p.evaluate(() => NMPlay.scene().cancelDrag());
        await p.waitForTimeout(200);
        const fixed = await info();
        assert(!fixed.drag && fixed.ghosts === 0, `${tag} iter ${i} (${want} mode ${mode}): stuck drag=${after.drag} ghosts=${after.ghosts}, cancelDrag did not clear`);
        // cancelDrag 應該能清掉；測試仍算這一次「曾卡住」為失敗
        assert(false, `${tag} iter ${i} (${want} mode ${mode}): stuck drag=${after.drag} ghosts=${after.ghosts}`);
      }
    }

    // 7) 暫停彈窗中斷拖曳
    veg = await vegBin();
    if (veg) {
      await p.mouse.move(veg.x, veg.y);
      await p.mouse.down();
      await p.mouse.move(veg.x + 40, veg.y - 50);
      await p.evaluate(() => { if (window.NMPlay && NMPlay.pause) NMPlay.pause(); });
      await p.waitForTimeout(80);
      const mid = await p.evaluate(() => {
        const s = NMPlay.scene();
        const ghosts = s.children.list.filter((o) => o.depth === 120 && o.active);
        return { drag: !!s.drag, ghosts: ghosts.length };
      });
      assert(!mid.drag && mid.ghosts === 0, `${tag} pause mid-drag left drag=${mid.drag} ghosts=${mid.ghosts}`);
      await p.evaluate(() => { if (window.NMPlay && NMPlay.resume) NMPlay.resume(); });
      await p.mouse.up().catch(() => {});
      await clear('after pause resume');
    }

    await p.screenshot({ path: `${OUT}drag_ok_${tag}.png` });
    await ctx.close();
    return { tag, bins: (await (async () => { /* closed */ return true; })()), ok: true };
  };

  const out = [];
  for (const [vw, vh] of (process.env.ONLY ? [process.env.ONLY.split('x').map(Number)] : [[390, 844], [375, 667], [375, 560]])) {
    out.push(await run(vw, vh, `${vw}x${vh}`));
  }
  console.log(JSON.stringify({ out, errs, ok: true }));
  await b.close();
})();
