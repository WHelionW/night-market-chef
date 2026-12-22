// 原生存檔的寫入結果回報（P1-01）與存檔救援（P1-04）。Chromium + Preferences／商店替身，不能代替實機的儲存空間、背景終止與系統清除測試。
// 重新整理頁面等同關閉後再開：localStorage 是 App 內的主存檔，sessionStorage 的 P: 鍵是原生 Preferences。
const { launchProfile, profileFromEnv, gotoReady } = require('./lib/pw');
const assert = require('node:assert/strict');
const KEY = 'nmchef_save_v3';
let n = 0;
const ok = (cond, msg) => { n++; assert(cond, msg); };
(async () => {
  const { browser, page, errs } = await launchProfile(profileFromEnv());
  try {
    await page.addInitScript(() => {
      const SKU = id => 'tw.nightmarket.chef.' + id;
      const flags = () => JSON.parse(sessionStorage.getItem('F') || '{}');
      const fixture = window.fixture = { sets: 0, sales: 0, set: patch => sessionStorage.setItem('F', JSON.stringify({ ...flags(), ...patch })),
        prefs: k => sessionStorage.getItem('P:' + (k || 'nmchef_save_v3')) };
      const info = () => ({ requestDate: new Date().toISOString(), entitlements: { verification: 'VERIFIED',
        active: Object.fromEntries((flags().owned || []).map(id => [id, { isActive: true, productIdentifier: SKU(id) }])) } });
      // 模擬裝置儲存空間問題：指定的 localStorage 鍵寫入時丟出配額錯誤
      const realSet = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (this === localStorage && (flags().lsFail || []).some(part => part === '*' || k === part || (part.endsWith('*') && k.startsWith(part.slice(0, -1))))) throw new DOMException('quota', 'QuotaExceededError');
        return realSet.call(this, k, v);
      };
      window.NMStoreConfig = { android: { publicKey: 'fixture' } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {
        Preferences: {
          get: async ({ key }) => { if (flags().failGet) throw Error('prefs read failed'); return { value: sessionStorage.getItem('P:' + key) }; },
          set: async ({ key, value }) => { fixture.sets++; if (flags().failSet) throw Error('prefs write failed'); if (!flags().lieSet) realSet.call(sessionStorage, 'P:' + key, value); }
        },
        Purchases: {
          configure: async () => {},
          getProducts: async ({ productIdentifiers }) => ({ products: productIdentifiers.map(identifier => ({ identifier, priceString: 'NT$90', currencyCode: 'TWD' })) }),
          getCustomerInfo: async () => ({ customerInfo: info() }),
          addCustomerInfoUpdateListener: async () => {},
          purchaseStoreProduct: async ({ product: { identifier } }) => {
            fixture.sales++;
            fixture.set({ owned: [...(flags().owned || []), identifier.split('.').pop()], ...(flags().breakAfterPay || {}) });
            return { customerInfo: info(), productIdentifier: identifier, transaction: { productIdentifier: identifier, transactionIdentifier: 'tx-' + fixture.sales } };
          },
          restorePurchases: async () => ({ customerInfo: info() }),
          getAppUserID: async () => ({ appUserID: 'fixture' })
        }
      } };
    });
    const boot = async () => { await page.waitForFunction(() => !!window.NMGame && !!window.fixture); await page.evaluate(() => NMGame.storeSync); };
    // 以指定的 localStorage／Preferences 內容重新開啟。值為 null 表示移除。
    const reopen = async ({ local, prefs, flags } = {}) => {
      await page.evaluate(async ({ local, prefs, flags }) => {
        try { await NMStorage.flush(); } catch {}
        const set = Object.getPrototypeOf(Object.getPrototypeOf(sessionStorage)) && sessionStorage.setItem.bind(sessionStorage);
        sessionStorage.setItem('F', JSON.stringify(flags || {}));
        if (local) { localStorage.clear(); for (const [k, v] of Object.entries(local)) if (v !== null) localStorage.setItem(k, v); }
        if (prefs) for (const [k, v] of Object.entries(prefs)) v === null ? sessionStorage.removeItem('P:' + k) : set('P:' + k, v);
      }, { local, prefs, flags });
      await page.reload(); await boot();
    };
    const st = () => page.evaluate(() => NMGame.saveState());
    const toast = () => page.evaluate(() => { const t = document.querySelector('#toast'); return t && t.classList.contains('show') ? t.textContent : ''; });
    const modalText = () => page.evaluate(() => { const m = document.querySelector('#modal:not(.hidden), .modal:not(.hidden)'); return m ? m.textContent : ''; });
    const clickText = text => page.evaluate(text => { const b = [...document.querySelectorAll('button')].filter(x => x.offsetParent !== null && x.textContent.trim() === text).pop(); if (!b) throw Error('找不到按鈕：' + text + '；現有：' + [...document.querySelectorAll('button')].filter(x => x.offsetParent !== null).map(x => x.textContent.trim()).join('｜')); b.click(); }, text);
    const bump = () => page.evaluate(() => { NMGame.S.coins += 10; return NMGame.save(); });
    const prefCoins = () => page.evaluate(() => { try { return JSON.parse(JSON.parse(fixture.prefs()).data[0]).coins; } catch { return null; } });

    await gotoReady(page, process.env.URL);
    await boot();

    // ---- 1. 正常寫入：主存檔與裝置備援都回報成功 ----
    ok(await bump() === true, 'save() 回傳 true');
    let r = await page.evaluate(() => NMStorage.flush(true));
    let s = await st();
    ok(r.ok && s.primary === 'ok' && s.native === 'ok' && !s.blocked, '主存檔 ok、裝置備援 ok ' + JSON.stringify(s));
    ok(await prefCoins() === await page.evaluate(() => NMGame.S.coins), '裝置備援內容是最新進度');

    // ---- 2. 裝置備援寫入失敗：不再回報成功，提示玩家，保留待寫內容 ----
    await page.evaluate(() => { window.__nmSaveFail = 0; fixture.set({ failSet: true }); });
    ok(await bump() === true, '主存檔仍然寫入成功');
    r = await page.evaluate(() => NMStorage.flush(true));
    s = await st();
    ok(r.ok === false && s.primary === 'ok' && s.native === 'failed' && s.fails >= 1 && /write failed/.test(s.error), '裝置備援失敗被如實回報 ' + JSON.stringify(s));
    ok(await page.evaluate(() => window.__nmSaveFail === 1) && (await toast()).includes('存檔失敗'), '第一次失敗時提示玩家：' + await toast());
    await page.evaluate(() => NMGame.rescueMenu());
    ok((await modalText()).includes('寫入失敗，重試中'), '存檔狀態畫面顯示裝置備援失敗：' + await modalText());
    await clickText('返回');

    // ---- 3. 自動重試（退避 2 秒起）：恢復後不需玩家操作就補寫 ----
    const stale = await prefCoins(), live = await page.evaluate(() => NMGame.S.coins);
    ok(stale !== live, '失敗期間裝置備援仍是舊內容');
    await page.evaluate(() => fixture.set({ failSet: false }));
    await page.waitForFunction(() => NMStorage.state().native === 'ok', null, { timeout: 15000 });
    ok(await prefCoins() === live && (await st()).fails === 0, '恢復後自動補寫最新進度');

    // ---- 4. 假成功：寫入呼叫沒有報錯，但資料沒有落地 → 讀回比對才算數 ----
    await page.evaluate(() => fixture.set({ lieSet: true }));
    await bump();
    r = await page.evaluate(() => NMStorage.flush());
    ok(r.ok === true, '不讀回時無從得知（這就是原本的假成功）');
    r = await page.evaluate(() => NMStorage.flush(true));
    ok(r.ok === false && r.native !== 'ok', '讀回比對發現沒有落地，回報失敗 ' + JSON.stringify(r));
    await page.evaluate(() => fixture.set({ lieSet: false }));
    await page.waitForFunction(() => NMStorage.state().native === 'ok', null, { timeout: 15000 });
    r = await page.evaluate(() => NMStorage.flush(true));
    ok(r.ok === true && await prefCoins() === await page.evaluate(() => NMGame.S.coins), '之後自動重寫並通過讀回比對');

    // ---- 5. 購買：存檔空間已滿時在付款前停止；裝置備援失敗時如實告知 ----
    await page.evaluate(() => { fixture.set({ lsFail: ['nmchef_save_v3'] }); NMGame.renderShop('iap'); document.querySelector('[data-iap=starter]').click(); });
    await page.waitForFunction(() => { const t = document.querySelector('#toast'); return t.classList.contains('show') && t.textContent.includes('目前無法交易'); });
    ok(await page.evaluate(() => fixture.sales === 0 && NMGame.S.ent.pending === null), '主存檔寫不進去時不進入付款，也不留購買意圖');
    await page.evaluate(() => { fixture.set({ lsFail: [], failSet: true }); NMGame.renderShop('iap'); document.querySelector('[data-iap=starter]').click(); });
    await page.waitForFunction(() => { const t = document.querySelector('#toast'); return t.classList.contains('show') && t.textContent.includes('購買成功'); });
    ok((await toast()).includes('裝置備援尚未寫入'), '購買成功但備援未寫入時明確告知：' + await toast());
    ok(await page.evaluate(() => NMGame.S.iap.starter === true && JSON.parse(localStorage.getItem('nmchef_save_v3')).iap.starter === true), '權益已寫入主存檔');
    await page.evaluate(() => fixture.set({ failSet: false }));
    await page.waitForFunction(() => NMStorage.state().native === 'ok', null, { timeout: 15000 });

    // ---- 6. 付款後主存檔寫入失敗：告知玩家；重開後向商店確認，補發一次 ----
    const coins6 = await page.evaluate(() => NMGame.S.coins);
    await page.evaluate(() => { fixture.set({ breakAfterPay: { lsFail: ['*'] } }); NMGame.renderShop('iap'); document.querySelector('[data-iap=pack_fry]').click(); });
    await page.waitForFunction(() => { const t = document.querySelector('#toast'); return t.classList.contains('show') && t.textContent.includes('付款成功'); });
    ok((await toast()).includes('無法存檔') && (await toast()).includes('匯出'), '付款成功但無法存檔：' + await toast());
    ok(await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('nmchef_save_v3')); return d.iap.pack_fry === false && d.ent.pending.id === 'pack_fry'; }), '磁碟上只有付款前的購買意圖');
    await page.evaluate(() => { sessionStorage.setItem('F', JSON.stringify({ owned: JSON.parse(sessionStorage.getItem('F')).owned })); });
    await page.reload(); await boot();
    s = await page.evaluate(() => ({ fry: NMGame.S.iap.pack_fry, fryer: NMGame.S.up.fryer, pending: NMGame.S.ent.pending, coins: NMGame.S.coins, src: NMGame.S.ent.paid.pack_fry && NMGame.S.ent.paid.pack_fry.src }));
    ok(s.fry === true && s.fryer >= 1 && s.pending === null && s.src === 'store' && s.coins === coins6, '重開後由商店確認並補發，沒有重複發放 ' + JSON.stringify(s));

    // ---- 7. 裝置備援快照內容不正確：暫停寫入，不覆蓋原文；玩家可匯出、可確認後繼續 ----
    const good = await page.evaluate(async () => { await NMStorage.flush(); return localStorage.getItem('nmchef_save_v3'); });
    await reopen({ prefs: { [KEY]: '{"rev":"oops"' } });
    s = await st();
    ok(s.blocked && s.why === 'invalid' && s.native === 'blocked', '快照損毀：暫停寫入 ' + JSON.stringify(s));
    ok(await bump() === false && (await st()).primary === 'blocked', 'save() 回報 false，不假裝成功');
    ok(await page.evaluate(() => fixture.prefs()) === '{"rev":"oops"' && await page.evaluate(() => localStorage.getItem('nmchef_save_v3')) === good, '原生快照原文與主存檔都沒有被改動');
    ok((await toast()).includes('存檔已暫停寫入') && (await toast()).includes('存檔救援'), '提示指向存檔救援：' + await toast());
    await page.evaluate(() => NMGame.settings());
    ok(await page.evaluate(() => [...document.querySelectorAll('button')].some(b => b.offsetParent !== null && /存檔救援/.test(b.textContent))), '設定頁出現存檔救援入口');
    await page.evaluate(() => NMGame.rescueMenu());
    ok((await modalText()).includes('快照內容不正確') && (await modalText()).includes('原始資料不會被刪除'), '救援畫面說明原因');
    await clickText('匯出原始資料（交給客服）');
    const raw7 = JSON.parse(await page.evaluate(() => document.querySelector('#save-text').value));
    ok(raw7.native === '{"rev":"oops"' && raw7.local[KEY] === good && raw7.state.why === 'invalid', '原始資料包含未修改的原生快照與主存檔');
    await clickText('返回');
    // 另存失敗時不解除、不覆寫
    await page.evaluate(() => fixture.set({ failSet: true }));
    await clickText('改用畫面上的進度繼續'); await clickText('確定');
    await page.waitForFunction(() => { const t = document.querySelector('#toast'); return t.classList.contains('show') && t.textContent.includes('沒有變更任何資料'); });
    ok((await st()).blocked && await page.evaluate(() => fixture.prefs()) === '{"rev":"oops"', '另存原文失敗：維持暫停，原文仍在');
    await page.evaluate(() => fixture.set({ failSet: false }));
    await clickText('改用畫面上的進度繼續'); await clickText('確定');
    await page.waitForFunction(() => !NMGame.saveState().blocked);
    ok(await page.evaluate(() => fixture.prefs('nmchef_save_v3_rescue')) === '{"rev":"oops"', '解除前已把原文另存到救援鍵');
    ok(await prefCoins() === await page.evaluate(() => NMGame.S.coins) && (await st()).primary === 'ok', '之後恢復正常存檔');

    // ---- 8. 讀不到裝置備援：同樣暫停，不當成「沒有備援」而直接覆寫 ----
    const snap8 = await page.evaluate(() => fixture.prefs());
    await reopen({ flags: { failGet: true } });
    s = await st();
    ok(s.blocked && s.why === 'unreadable', '讀取失敗：暫停寫入 ' + JSON.stringify(s));
    await bump();
    await page.evaluate(() => fixture.set({ failGet: false }));
    ok(await page.evaluate(() => fixture.prefs()) === snap8, '沒有覆寫讀不到的快照');
    await page.evaluate(() => NMGame.rescueMenu());
    ok((await modalText()).includes('讀不到裝置備援'), '救援畫面說明原因');
    await clickText('重新讀取存檔');
    await boot();
    ok(!(await st()).blocked, '重新讀取成功後恢復正常');

    // ---- 9. 較新版本的存檔：不覆寫、不提供「繼續」 ----
    const future = JSON.stringify({ ...JSON.parse(good), sv: 999, coins: 424242 });
    await reopen({ local: { [KEY]: future }, prefs: { [KEY]: null, [KEY + '_rescue']: null } });
    s = await st();
    ok(s.blocked && s.why === 'future', '未來版本：暫停寫入 ' + JSON.stringify(s));
    await bump();
    ok(await page.evaluate(() => localStorage.getItem('nmchef_save_v3')) === future && await page.evaluate(() => fixture.prefs()) === null, '主存檔原文未被覆寫，也沒有寫出原生快照');
    await page.evaluate(() => NMGame.rescueMenu());
    ok((await modalText()).includes('較新的遊戲版本') && !(await modalText()).includes('改用畫面上的進度繼續'), '只能匯出或更新，沒有覆寫選項');
    await clickText('返回');
    // 原生快照是未來版本（本機沒有存檔）
    await reopen({ local: {}, prefs: { [KEY]: JSON.stringify({ rev: Date.now() + 1e6, data: [future, null, null, null, null] }) } });
    s = await st();
    ok(s.blocked && s.why === 'future' && await page.evaluate(() => NMStorage.release()) === false, '原生快照為未來版本：不可解除 ' + JSON.stringify(s));
    ok(await page.evaluate(() => JSON.parse(JSON.parse(fixture.prefs()).data[0]).coins) === 424242, '未來版本的原生快照原封不動');

    // ---- 10. 主存檔與備份都毀損，且裝置沒有空間保留原文 ----
    await reopen({ local: { [KEY]: 'broken-primary', [KEY + '_bak']: 'broken-backup' }, prefs: { [KEY]: null }, flags: { lsFail: ['nmchef_save_v3_corrupt*'] } });
    s = await st();
    ok(s.blocked && s.why === 'preserve', '無法保留毀損原文：暫停寫入 ' + JSON.stringify(s));
    await bump();
    ok(await page.evaluate(() => [localStorage.getItem('nmchef_save_v3'), localStorage.getItem('nmchef_save_v3_bak')].join()) === 'broken-primary,broken-backup', '唯一的原文沒有被覆寫');
    await page.evaluate(() => NMGame.rescueMenu());
    ok((await modalText()).includes('無法在裝置上保留毀損的原文'), '救援畫面說明原因');
    await clickText('改用畫面上的進度繼續'); await clickText('確定');
    ok((await modalText()).includes('無法另存原始資料') && !await page.evaluate(() => [...document.querySelectorAll('#modal button')].some(b => b.textContent.includes('放棄裝置上的原文'))), '還沒匯出原始資料前，不提供放棄原文的按鈕');
    await clickText('回存檔救援');
    await clickText('匯出原始資料（交給客服）');
    const raw10 = JSON.parse(await page.evaluate(() => document.querySelector('#save-text').value));
    ok(raw10.local[KEY] === 'broken-primary' && raw10.local[KEY + '_bak'] === 'broken-backup', '原始資料包含毀損的主存檔與備份原文');
    await clickText('返回');
    await clickText('改用畫面上的進度繼續'); await clickText('確定');
    await clickText('我已匯出，放棄裝置上的原文');
    await page.waitForFunction(() => !NMGame.saveState().blocked);
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('nmchef_save_v3')).coins === NMGame.S.coins) && (await st()).primary === 'ok', '玩家明確同意後才用畫面上的進度覆寫');
    // 空間恢復的情況：能保留原文就直接保留，不需要放棄
    await reopen({ local: { [KEY]: 'broken-primary', [KEY + '_bak']: 'broken-backup' }, prefs: { [KEY]: null }, flags: { lsFail: ['nmchef_save_v3_corrupt*'] } });
    await page.evaluate(() => { fixture.set({ lsFail: [] }); NMGame.rescueMenu(); });
    await clickText('改用畫面上的進度繼續'); await clickText('確定');
    await page.waitForFunction(() => !NMGame.saveState().blocked);
    ok(await page.evaluate(() => [localStorage.getItem('nmchef_save_v3_corrupt'), localStorage.getItem('nmchef_save_v3_corrupt_bak')].join()) === 'broken-primary,broken-backup', '空間恢復後原文被完整保留到毀損副本');

    // ---- 11. 匯入：格式錯誤、過大、較新版本一律拒絕且不動現有進度；權益不隨文字帶入 ----
    const cur = await page.evaluate(async () => { NMGame.S.coins = 5000; NMGame.save(); await NMStorage.flush(); return localStorage.getItem('nmchef_save_v3'); });
    const tries = await page.evaluate(() => {
      const enc = o => { const b = btoa(unescape(encodeURIComponent(JSON.stringify(o)))); let h = 5381; for (let i = 0; i < b.length; i++) h = (Math.imul(h, 33) ^ b.charCodeAt(i)) >>> 0; return 'NMSAVE1.' + b + '.' + h.toString(36); };
      const base = JSON.parse(JSON.stringify(NMGame.S));
      const bad = { 空白: '', 亂碼: 'hello', 檢查碼不符: NMGame.exportSave().slice(0, -2) + 'zz', 未來版本: enc({ ...base, sv: 999 }), 負金幣: enc({ ...base, coins: -5 }),
        不存在的店面: enc({ ...base, loc: 99 }), 過大: enc({ ...base, hints: { pad: 'x'.repeat(1100000) } }), 原型污染: '{"__proto__":{"polluted":1},"coins":1,"day":1,"up":{}}'.replace('{"__proto__"', '{"constructor":{"prototype":{"polluted":1}},"__proto__"') };
      const out = {};
      for (const [name, text] of Object.entries(bad)) { const d = NMGame.decodeSave(text); out[name] = d.ok ? (NMGame.importSave(d.save) ? 'imported' : 'refused') : 'rejected'; }
      out.polluted = {}.polluted;
      return out;
    });
    ok(['空白', '亂碼', '檢查碼不符', '未來版本', '負金幣', '不存在的店面', '過大'].every(k => tries[k] === 'rejected'), '不合格的匯入文字全部拒絕 ' + JSON.stringify(tries));
    ok(tries.polluted === undefined && await page.evaluate(() => ({}).polluted === undefined && NMGame.S.polluted === undefined), '匯入不會污染物件原型 ' + JSON.stringify(tries));
    ok(await page.evaluate(() => NMGame.S.coins) === 5000 || tries['原型污染'] === 'imported', '被拒絕的匯入不改動現有進度');
    const imp = await page.evaluate(() => {
      const enc = o => { const b = btoa(unescape(encodeURIComponent(JSON.stringify(o)))); let h = 5381; for (let i = 0; i < b.length; i++) h = (Math.imul(h, 33) ^ b.charCodeAt(i)) >>> 0; return 'NMSAVE1.' + b + '.' + h.toString(36); };
      const mine = JSON.parse(JSON.stringify({ iap: NMGame.S.iap, ent: NMGame.S.ent, tx: NMGame.S.transactions }));
      const forged = { ...JSON.parse(JSON.stringify(NMGame.S)), coins: 6000, day: 3,
        iap: { starter: true, deluxe: true, pack_fry: true, pack_harbor: true, decor: ['neon', 'retro'] }, theme: 'neon',
        ent: { v: 1, paid: { deluxe: { src: 'store', state: 'active', at: 1 }, pack_harbor: { src: 'legacy', state: 'active', at: 1 } }, bonus: {}, earned: { neon: 'shards' }, pending: null, checked: 0 }, transactions: ['forged-1'] };
      const d = NMGame.decodeSave(enc(forged));
      const done = d.ok && NMGame.importSave(d.save);
      const S = NMGame.S;
      return { done, coins: S.coins, day: S.day, same: JSON.stringify({ iap: S.iap, ent: { ...S.ent, checked: mine.ent.checked }, tx: S.transactions }) === JSON.stringify(mine), iap: S.iap, theme: S.theme, pre: !!localStorage.getItem('nmchef_save_v3_preimport') };
    });
    ok(imp.done && imp.coins === 6000 && imp.day === 3 && imp.pre, '合格的進度可以匯入，匯入前的進度另存一份 ' + JSON.stringify(imp));
    ok(imp.same && imp.iap.deluxe === false && imp.iap.pack_harbor === false && !imp.iap.decor.includes('neon') && imp.theme === 'lantern', '文字裡夾帶的付費權益、裝潢與交易紀錄不被採信 ' + JSON.stringify(imp.iap));
    void cur;

    assert.deepEqual(errs.filter(e => !/quota|QuotaExceeded/i.test(e)), []);
    console.log(`native storage result / rescue fixtures OK（${n} 項）`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
