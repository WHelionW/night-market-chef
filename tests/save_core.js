// 存檔核心（www/js/save-core.js）純邏輯測試：結構驗證、版本遷移、語意修復、匯入資料的限制。
const assert = require('node:assert/strict');
global.window = {};
require('../www/js/data');
require('../www/js/operations');
require('../www/js/entitlements');
require('../www/js/save-core');
const D = window.NM, SV = D.saves, E = D.ent;
const NOW = 1_800_000_000_000;
let n = 0;
const ok = (c, m) => { n++; assert(c, m); };
const base = () => JSON.parse(JSON.stringify(SV.open(null, NOW).save));
const open = patch => SV.open({ ...base(), ...patch }, NOW);
const fixed = (patch, field) => { const r = open(patch); ok(r.notes.some(x => x === field || x.startsWith(field + '.')), '應修正 ' + field + '，實際 ' + r.notes); ok(SV.valid(r.save), field + ' 修正後仍有效'); return r.save; };

// 1. 新存檔：有效、已是最新格式、不需修復、可重複開啟
{
  const r = SV.open(null, NOW);
  ok(SV.valid(r.save) && r.save.sv === SV.SV && r.notes.length === 0, '新存檔');
  ok(E.valid(r.save.ent) && r.save.prefs.haptics === true, '含權益帳本與偏好設定');
  const again = SV.open(JSON.parse(JSON.stringify(r.save)), NOW);
  ok(again.notes.length === 0 && JSON.stringify(again.save) === JSON.stringify(r.save), '重複開啟結果相同');
}
// 2. 版本遷移：sv 缺少（v6.3.5 以前）、sv 1（v6.3.6～v6.6）都升到目前版本並建立帳本
for (const sv of [undefined, 0, 1]) {
  const old = { v: 3, coins: 4321, xp: 900, day: 12, up: { woks: 1, fryer: 1 }, owned: { veg: 1 }, learned: { veg: 1 }, locs: [0, 1], loc: 1,
    iap: { starter: true, deluxe: false, pack_fry: false, pack_harbor: false, decor: ['retro'] }, theme: 'retro' };
  if (sv !== undefined) old.sv = sv;
  const r = SV.open(old, NOW);
  ok(r.save.sv === SV.SV && r.save.coins === 4321 && r.save.day === 12 && r.save.loc === 1 && r.save.up.fryer === 1, 'sv ' + sv + ' 進度保留');
  ok(r.save.ent.paid.starter?.src === 'legacy' && r.save.ent.earned.retro === 'legacy' && r.save.theme === 'retro', 'sv ' + sv + ' 權益轉入帳本');
  ok(r.save.iap.starter === true && r.save.iap.deluxe === false && r.save.iap.decor.join() === 'retro', 'sv ' + sv + ' 生效結果不變');
}
ok(Object.keys(SV.MIGRATIONS).length === SV.SV, '每一版都有遷移步驟');
ok(SV.future(JSON.stringify({ sv: SV.SV + 1 })) && !SV.future(JSON.stringify({ sv: SV.SV })) && !SV.future('x'), '未來版本判斷');
ok(!SV.valid({ ...base(), sv: SV.SV + 1 }), '未來版本不可當成有效存檔載入');

// 3. 結構錯誤：一律拒絕
for (const [why, patch] of Object.entries({
  '金幣為負': { coins: -1 }, '金幣非整數': { coins: 1.5 }, '金幣非數字': { coins: '9' }, '金幣無限大': { coins: Infinity }, '天數為 0': { day: 0 }, 'XP 為負': { xp: -3 }, 'XP 非數字': { xp: NaN },
  '店面超出範圍': { loc: 99 }, '店面清單為空': { locs: [] }, '店面清單含無效值': { locs: [0, 9] }, '升級超過上限': { up: { ...base().up, woks: 99 } }, '升級為負': { up: { ...base().up, woks: -1 } },
  '付費旗標為字串': { iap: { ...base().iap, deluxe: 'true' } }, '付費旗標為物件': { iap: { ...base().iap, starter: {} } }, '外觀清單非陣列': { iap: { ...base().iap, decor: 'neon' } }, '外觀清單含非字串': { iap: { ...base().iap, decor: [1] } },
  '交易清單含非字串': { transactions: [1] }, '難度未知': { difficulty: 'god' }, '主打菜未知': { plan: { day: 1, ids: ['nope'] } }, '主打菜重複': { plan: { day: 1, ids: ['veg', 'veg'] } }, '主打菜格式錯': { plan: 'veg' },
  '任務未知': { daily: { ...base().daily, missions: [{ key: 'hack', target: 1, coins: 1, xp: 1 }] } }, '行銷未知': { boost: { id: 'x', mul: 9 } }, '主題含符號': { theme: 'a b' },
  '標記字元': { hints: { a: '<img>' } }, '店務資料錯誤': { ops: { ...D.ops.make(), jobs: { cook2: 9 } } }, '偏好非物件': { prefs: 'x' }, '熟練度為負': { dishStats: { veg: { n: -1, perfect: 0 } } },
})) ok(!SV.valid({ ...base(), ...patch }), '應拒絕：' + why);
ok(SV.parse('{"__proto__":{"x":1},"coins":0,"day":1,"up":{}}') === null, '拒絕原型污染鍵');
ok(SV.parse('{"coins":0,"day":1,"up":{},"hints":{"constructor":{"x":1}}}') === null, '拒絕巢狀 constructor 鍵');
ok(SV.parse(JSON.stringify({ ...base(), hints: { a: 'x'.repeat(SV.MAX_CHARS) } })) === null, '拒絕過大的存檔');
ok(SV.parse('not json') === null && SV.parse(null) === null && SV.parse('[]') === null && SV.parse('7') === null, '拒絕非存檔內容');
ok({}.x === undefined && !Object.hasOwn(SV.merge({}, JSON.parse('{"__proto__":{"polluted":1}}')), 'polluted') && {}.polluted === undefined, 'merge 不污染原型');

// 4. 語意修復：只動矛盾的欄位，其餘進度保留
{
  let s = fixed({ locs: [2, 0, 2, 1], loc: 1 }, 'locs');
  ok(s.locs.join() === '0,1,2' && s.loc === 1, '店面去重排序');
  s = fixed({ locs: [1, 2], loc: 2 }, 'locs');
  ok(s.locs.join() === '0,1,2', '補回路邊攤');
  s = fixed({ locs: [0, 1], loc: 3 }, 'loc');
  ok(s.loc === 1, '營業中的店不是自己的：改到最大的自有店面');
  s = fixed({ xp: 12.7 }, 'xp');
  ok(s.xp === 12, 'XP 取整');
  s = fixed({ dishStats: { veg: { n: 3, perfect: 9 }, cabbage: { n: 2.5, perfect: 1 } } }, 'dishStats');
  ok(s.dishStats.veg.perfect === 3 && s.dishStats.cabbage.n === 2 && s.learned.cabbage === 1, '完美不多於總數、做過的菜一定學過');
  s = fixed({ regulars: { luo: { aff: 99, visits: 2 } } }, 'regulars');
  ok(s.regulars.luo.aff === 10, '好感上限 10');
  s = fixed({ daily: { date: '2026-12-14', missions: [{ key: 'serve', target: 8, coins: 999999, xp: 10 }], prog: { serve: 8 }, claimed: {}, ads: { env: 1, reward: 0 } } }, 'daily');
  ok(s.daily.missions.length === 0 && s.daily.date === '' && s.daily.ads.env === 1, '獎勵不在任務表內：整組作廢，紅包次數保留');
  s = open({ daily: { date: '2026-12-14', missions: [{ key: 'serve', target: 8, coins: 90, xp: 10 }], prog: { serve: 5 }, claimed: {}, ads: { env: 0, reward: 0 } } });
  ok(s.notes.length === 0 && s.save.daily.missions.length === 1 && s.save.daily.prog.serve === 5, '合格的任務原樣保留');
  s = fixed({ daily: { date: '2026-12-14', missions: [{ key: 'serve', target: 8, coins: 90, xp: 10 }], prog: { serve: -4 }, claimed: { 0: true, 5: true }, ads: { env: 0, reward: 0 } } }, 'daily');
  ok(s.daily.prog.serve === undefined && s.daily.claimed[0] === true && s.daily.claimed[5] === undefined, '負進度與不存在的領獎紀錄被移除');
  s = fixed({ boost: { id: 'flyer', mul: 50, tip: 9 } }, 'boost');
  ok(s.boost.mul === 1.15 && s.boost.tip === 0, '行銷倍率取自定義表');
  s = fixed({ transactions: ['a', 'a', '', 'b', 'x'.repeat(300)] }, 'transactions');
  ok(s.transactions.join() === 'a,b', '交易識別碼去重、去空、去超長');
  s = fixed({ transactions: Array.from({ length: 700 }, (_, i) => 't' + i) }, 'transactions');
  ok(s.transactions.length === 500 && s.transactions[499] === 't699', '只留最近 500 筆');
  s = fixed({ theme: 'neon' }, 'theme');
  ok(s.theme === 'lantern', '沒有持有的主題改回預設');
  s = open({ theme: 'neon', themeTrial: { id: 'neon', day: base().day } }).save;
  ok(s.theme === 'neon', '當天試用中的主題保留');
  s = fixed({ theme: 'neon', themeTrial: { id: 'neon', day: 99 } }, 'theme');
  s = fixed({ themeTrial: { id: 'lantern', day: 1 } }, 'themeTrial');
  s = fixed({ shards: 1e9 }, 'shards');
  ok(s.shards === 1000, '碎片上限');
  s = fixed({ owned: { veg: true, clam: 0 }, learned: { veg: 'yes' } }, 'owned');
  ok(s.owned.veg === 1 && s.owned.clam === undefined && s.learned.veg === 1, '食譜旗標正規化');
  s = fixed({ prefs: { motion: 'spin', fx: 'low' } }, 'prefs');
  ok(s.prefs.motion === 'auto' && s.prefs.fx === 'low' && s.prefs.haptics === true, '偏好設定補齊');
}
// 5. 店務：員工專精、派駐與自有店面一致
{
  const ops = { ...D.ops.make(), jobs: { cook2: 1, waiter: 2 }, branches: { helper: 3, waiter: 2 }, stories: { night: true }, invite: 'night' };
  const s = fixed({ ops, up: { ...base().up, waiter: 1, helper: 2 }, locs: [0, 1, 2], loc: 2 }, 'ops');
  ok(s.ops.jobs.cook2 === undefined && s.ops.jobs.waiter === 2, '沒聘的二廚不可有專精');
  ok(Object.keys(s.ops.branches).length === 0, '沒有連鎖分店：派駐全部取消');
  ok(s.ops.invite === null, '已完成的故事不可仍在邀約');
  const t = open({ ops: { ...D.ops.make(), branches: { helper: 3, waiter: 5 } }, up: { ...base().up, waiter: 1, helper: 2 }, locs: [0, 1, 2, 3, 4], loc: 4 }).save;
  ok(t.ops.branches.helper === 3 && t.ops.branches.waiter === undefined, '只能派到自己的店');
}
// 6. 匯入不可信的權益：結構合格的旗標會被當成舊資料保留在「該存檔」，但匯入流程一律改用本機權益（見 guards／save_safety 的瀏覽器測試）
{
  const forged = open({ iap: { starter: true, deluxe: true, pack_fry: true, pack_harbor: true, decor: ['neon', 'retro', 'nope'] }, ent: { v: 1, paid: { deluxe: { src: 'store', state: 'active', at: 1 } }, bonus: {}, earned: {}, pending: null, checked: 0 } }).save;
  ok(forged.iap.decor.join() === 'neon,retro', '未知主題被濾掉');
  ok(E.valid(forged.ent), '帳本維持有效');
}
// 7. 修復具冪等性：修過的存檔再開一次不再有任何修正
{
  const messy = open({ locs: [3, 3, 1], loc: 5, xp: 7.9, shards: -4, theme: 'retro', transactions: ['', 'a', 'a'], boost: { id: 'checkin', mul: 2 },
    dishStats: { veg: { n: 1.2, perfect: 8 } }, regulars: { luo: { aff: 10.5, visits: 1 } }, daily: { date: 5, missions: [], prog: {}, claimed: {}, ads: {} } });
  ok(messy.notes.length >= 8, '多處修正 ' + messy.notes.length);
  const again = SV.open(JSON.parse(JSON.stringify(messy.save)), NOW);
  ok(again.notes.length === 0, '第二次開啟不再修正，實際 ' + again.notes);
}
console.log(`save core OK（${n} 項）`);
