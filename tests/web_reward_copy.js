// 網頁版獎勵影片的文案（2026-12-24）：正式版網頁沒有接影片廣告，原本卻跳「（測試模式）獎勵廣告…模擬倒數」。
// 正式頻道（URL）：對話框不得出現「測試模式／模擬／正式版這裡會…」這類測試字樣；倒數後才能領、取消不發放；獎勵內容與金額照舊（不動經濟）。
// 測試頻道（URL_TEST）：維持「（測試模式）」標示。
// 會讓這個測試失敗的改動：把正式頻道的對話框改回測試字樣，或改動紅包入帳金額／取消也發放。
const { launchProfile, gotoReady } = require('./lib/pw');
const URL = process.env.URL || 'http://localhost:8080/index.html', URL_TEST = process.env.URL_TEST || '';
const res = []; const check = (name, ok, info) => { res.push({ name, ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const TESTY = /測試|模擬|正式版/;
(async () => {
  const { browser, page: p, errs } = await launchProfile({ name: 'webreward', engine: process.env.ENGINE || 'chromium', vw: 390, vh: 844, hasTouch: true });
  const dlg = () => p.evaluate(() => { const m = document.getElementById('mock'), ok = document.getElementById('mk-ok'); return { open: !!m && !m.classList.contains('hidden') && !!m.querySelector('.mock-box'), text: m ? m.innerText.replace(/\s+/g, ' ').trim() : '', okText: ok ? ok.textContent : null, okDisabled: ok ? ok.disabled : null, cd: m && m.querySelector('.cd') ? m.querySelector('.cd').textContent : null }; });
  const open = () => p.evaluate(() => { window.__NM_AUTOAPPROVE = false; window.__rw = undefined; Monet.showRewarded('test').then((v) => { window.__rw = v; }, (e) => { window.__rw = 'ERR ' + e.message; }); });
  try {
    // ---- 正式頻道 ----
    await gotoReady(p, URL);
    const env = await p.evaluate(() => ({ ch: Monet.channel, native: Monet.isNative, ads: Monet.adsEnabled }));
    check('正式頻道網頁：獎勵入口維持開放（不動經濟）', env.ch === 'production' && !env.native && env.ads === true, env);
    await open(); await p.waitForTimeout(250);
    const a = await dlg();
    check('正式頻道：對話框沒有測試字樣（測試／模擬／正式版…）', a.open && !TESTY.test(a.text), a.text);
    check('正式頻道：說明網頁版不播放影片、倒數後領取', a.open && /網頁版/.test(a.text) && /不播放|沒有/.test(a.text) && a.okText === '領取獎勵' && a.okDisabled === true && a.cd === '2', a);
    await p.waitForTimeout(2400);
    const b = await dlg();
    await p.evaluate(() => document.getElementById('mk-ok').click()); await p.waitForTimeout(100);
    check('正式頻道：倒數結束才能按「領取獎勵」，按下後發放', b.okDisabled === false && (await p.evaluate(() => window.__rw)) === true, { okDisabled: b.okDisabled });
    await open(); await p.waitForTimeout(250);
    await p.evaluate(() => document.getElementById('mk-no').click()); await p.waitForTimeout(100);
    check('正式頻道：按「取消」不發放', (await p.evaluate(() => window.__rw)) === false);
    // 實際從結算頁按「看廣告拆紅包」：顯示多少就入帳多少
    await p.evaluate(() => { window.__NM_AUTOAPPROVE = false; const S = NMGame.S; Object.assign(S, { day: 6, xp: 3000, coins: 1000 }); NMGame.save(); NMGame.startDay(true); });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s?.sys.isActive() && s.mode === 'day' && s.st && s.st.time > 0; }, null, { timeout: 60000 });
    await p.evaluate(() => { const s = NMPlay.scene(); s.st.earned = 2000; s.st.served = 6; s.closeDay('測試'); });
    await p.waitForSelector('#scr-result.active', { timeout: 20000 }); await p.waitForTimeout(600);
    const r0 = await p.evaluate(() => { const bt = document.querySelector('#scr-result [data-act=double]'); return { btn: bt ? bt.innerText.replace(/\s+/g, ' ') : null, env: NMGame.lastResult ? NMGame.lastResult().envAmt : null, coins: NMGame.S.coins }; });
    const shown = r0.btn && /\+\$([\d,]+)/.test(r0.btn) ? +RegExp.$1.replace(/,/g, '') : 0;
    if (shown > 0) {
      await p.evaluate(() => document.querySelector('#scr-result [data-act=double]').click()); await p.waitForTimeout(300);
      const c = await dlg();
      await p.waitForTimeout(2400); await p.evaluate(() => { const ok = document.getElementById('mk-ok'); if (ok && !ok.disabled) ok.click(); }); await p.waitForTimeout(600);
      const coins1 = await p.evaluate(() => NMGame.S.coins);
      check('結算頁紅包：對話框沒有測試字樣，入帳金額＝按鈕上顯示的金額', c.open && !TESTY.test(c.text) && coins1 - r0.coins === shown, { btn: r0.btn, gain: coins1 - r0.coins, dialog: c.text });
    } else check('結算頁有紅包按鈕可測', false, r0);
    // ---- 測試頻道：維持標示 ----
    if (URL_TEST) {
      await gotoReady(p, URL_TEST);
      await open(); await p.waitForTimeout(250);
      const t = await dlg();
      check('測試頻道：仍標示「（測試模式）」', (await p.evaluate(() => Monet.channel)) === 'test' && t.open && /測試模式/.test(t.text), t.text);
      await p.evaluate(() => document.getElementById('mk-no').click());
    } else check('有測試頻道網址（URL_TEST）', false);
  } catch (e) { console.log('CRASH', e.stack || e); res.push({ ok: false }); }
  console.log('pageErrors=' + errs.length + (errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close(); process.exit(res.every((r) => r.ok) && !errs.length ? 0 : 1);
})();
