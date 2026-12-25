// 直向鎖定（2026-12-24）：這是直向遊戲，橫拿手機時畫布會縮到很小。
// 1. 原生：Android 的主畫面鎖直向並標明是遊戲（Android 16 起，大螢幕只對遊戲保留方向鎖定）；iPhone 只支援直向，iPad 維持四個方向（多工需要）。
// 2. 網頁：觸控手機橫拿時蓋上「請把手機轉成直向」的提示，營業中會先暫停；直拿、桌機視窗、平板都不出現。
// 會讓這個測試失敗的改動：拿掉 screenOrientation／Info.plist 的直向設定，或拿掉 #rotate-hint 與它的暫停。
const fs = require('fs'), path = require('path');
const { pw, engineOf, launchProfile, gotoReady } = require('./lib/pw');
const ROOT = path.join(__dirname, '..'), URL = process.env.URL || 'http://localhost:8080/index.html';
const res = []; const check = (name, ok, info) => { res.push({ name, ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
(async () => {
  // ---- 原生設定（純文字檢查）----
  const man = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  const act = (man.match(/<activity[\s\S]*?>/) || [''])[0], app = (man.match(/<application[\s\S]*?>/) || [''])[0];
  check('Android：主畫面鎖直向（android:screenOrientation="portrait"）', /android:name="\.MainActivity"/.test(act) && /android:screenOrientation="portrait"/.test(act));
  check('Android：標明是遊戲（android:appCategory="game"）', /android:appCategory="game"/.test(app));
  const plist = fs.readFileSync(path.join(ROOT, 'ios/App/App/Info.plist'), 'utf8');
  const arr = (key) => { const m = plist.match(new RegExp('<key>' + key.replace(/[~]/g, '\\$&') + '</key>\\s*<array>([\\s\\S]*?)</array>')); return m ? [...m[1].matchAll(/<string>(.*?)<\/string>/g)].map((x) => x[1]) : null; };
  const phone = arr('UISupportedInterfaceOrientations'), pad = arr('UISupportedInterfaceOrientations~ipad');
  check('iOS：iPhone 只支援直向', !!phone && phone.length === 1 && phone[0] === 'UIInterfaceOrientationPortrait', phone);
  check('iOS：iPad 維持四個方向', !!pad && pad.length === 4, pad);

  // ---- 網頁：橫向提示 ----
  const hint = (p) => p.evaluate(() => { const el = document.getElementById('rotate-hint'); if (!el) return { exists: false, shown: false };
    const cs = getComputedStyle(el), r = el.getBoundingClientRect(), top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    const shown = cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
    return { exists: true, shown, covers: shown && r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight, onTop: !!top && el.contains(top), text: el.innerText.replace(/\s+/g, ' ').trim() }; });
  const errsAll = [];
  // 手機：直拿 → 橫拿 → 轉回直拿
  const { browser, page: p, errs } = await launchProfile({ name: 'orient', engine: process.env.ENGINE || 'chromium', vw: 390, vh: 844, hasTouch: true });
  try {
    await gotoReady(p, URL);
    const a = await hint(p);
    check('手機直拿：不顯示提示', a.exists && !a.shown, a);
    // 畫布大小（CSS px）與觸控換算用的範圍。轉向後 Phaser 會用舊的外框算大小，畫布停在中間一小塊（390 寬只剩 180），要自己再量一次。
    const fit = () => p.evaluate(() => { const g = NMPlay.game, r = g.canvas.getBoundingClientRect(), b = g.scale.canvasBounds, f = (o) => [o.x, o.y, o.width, o.height].map(Math.round); return { canvas: f(r), touch: f(b) }; });
    const same = (x, y) => x.every((v, i) => Math.abs(v - y[i]) <= 1);
    const fit0 = await fit();
    check('手機直拿：畫布滿版', fit0.canvas[2] === 390 && same(fit0.canvas, fit0.touch), fit0);
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300);
    const b = await hint(p);
    check('手機橫拿：顯示「請把手機轉成直向」，蓋滿整個畫面且在最上層', b.shown && b.covers && b.onTop && /直向/.test(b.text || ''), b);
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
    check('轉回直拿：提示消失', !(await hint(p)).shown);
    await p.waitForTimeout(500);
    const fit1 = await fit();
    check('首頁轉回直拿：畫布恢復原本大小與位置、觸控範圍一致', same(fit1.canvas, fit0.canvas) && same(fit1.touch, fit0.canvas), fit1);
    // 營業中橫拿：先暫停，轉回來後停在暫停選單（由玩家按繼續）
    await p.evaluate(() => { NMGame.startDay(true); });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s?.sys.isActive() && s.mode === 'day' && s.st && s.st.time > 0 && !s.paused; }, null, { timeout: 60000 });
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500);
    const c = await p.evaluate(() => ({ paused: !!NMPlay.scene().paused, over: !!NMPlay.scene().st.over }));
    const t0 = await p.evaluate(() => NMPlay.scene().st.time); await p.waitForTimeout(800); const t1 = await p.evaluate(() => NMPlay.scene().st.time);
    check('營業中橫拿：遊戲暫停、時間不再走', c.paused && !c.over && t1 === t0 && (await hint(p)).shown, { ...c, t0, t1 });
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
    const d = await p.evaluate(() => ({ paused: !!NMPlay.scene().paused, modal: !document.querySelector('#modal').classList.contains('hidden'), text: document.querySelector('#modal').innerText.replace(/\s+/g, ' ').slice(0, 40) }));
    check('轉回直拿：提示消失，停在暫停選單', !(await hint(p)).shown && d.paused && d.modal, d);
    await p.waitForTimeout(500);
    const fit2 = await fit();
    check('營業中轉回直拿（還在暫停）：畫布恢復原本大小與位置、觸控範圍一致', same(fit2.canvas, fit0.canvas) && same(fit2.touch, fit0.canvas), fit2);
    await p.evaluate(() => [...document.querySelectorAll('#modal button')].find((x) => /繼續營業/.test(x.textContent)).click());
    await p.waitForTimeout(700);
    const e2 = await p.evaluate(() => ({ paused: !!NMPlay.scene().paused, t: NMPlay.scene().st.time })); await p.waitForTimeout(600);
    const e3 = await p.evaluate(() => NMPlay.scene().st.time), fit3 = await fit();
    check('按「繼續營業」：時間繼續走、畫布仍是滿版', !e2.paused && e3 !== e2.t && same(fit3.canvas, fit0.canvas), { ...e2, t2: e3, ...fit3 });
  } catch (e) { console.log('CRASH', e.stack || e); res.push({ ok: false }); }
  errsAll.push(...errs); await browser.close();
  // 桌機視窗（滑鼠、很矮很寬）與平板橫放（觸控但夠高）：不擋
  const eng = engineOf(process.env.ENGINE || 'chromium'), br = await eng.type.launch(eng.launch);
  try {
    for (const [name, opt] of [['桌機矮視窗 1280×450（滑鼠）', { viewport: { width: 1280, height: 450 }, hasTouch: false, isMobile: false }], ['平板橫放 1024×768（觸控）', { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true }]]) {
      const ctx = await br.newContext({ ...opt, serviceWorkers: 'block' }), q = await ctx.newPage();
      q.on('pageerror', (e) => errsAll.push('PAGEERROR ' + e.message));
      await gotoReady(q, URL); const h = await hint(q);
      check(`${name}：不顯示提示`, h.exists && !h.shown, h);
      await ctx.close();
    }
  } catch (e) { console.log('CRASH', e.stack || e); res.push({ ok: false }); }
  await br.close();
  console.log('pageErrors=' + errsAll.length + (errsAll.length ? ' ' + errsAll.slice(0, 3).join(' | ') : ''));
  process.exit(res.every((r) => r.ok) && !errsAll.length ? 0 : 1);
})();
