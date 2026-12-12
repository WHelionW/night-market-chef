// 在頁面裡跑的「虛擬雙手」：直接呼叫場景的動作（拖食材、翻炒、裝盤、上菜、開瓶、收桌）
// 目的：讓整天都有客人、有火、有油煙、有粒子，才量得到真實的效能；不是測遊戲平衡
(function () {
  if (window.__bot) return;
  const B = (window.__bot = { on: false, t: 0, served: 0, washed: 0, drinks: 0, errors: [], ticks: 0 });
  const D = () => window.NM;
  function tick() {
    const s = window.NMPlay && NMPlay.scene();
    B.ticks++;
    if (!s || !s.st || s.st.over || s.paused || !s.sys.isActive() || !s.woks) return;
    try { act(s); } catch (e) { B.errors.push(String(e && e.stack || e).slice(0, 300)); }
  }
  function act(s) {
    const d = D();
    // 0) 洗碗：第 3 天起乾淨盤子有限，不洗會卡住裝盤
    if (s.dishes && s.dishes.dirty > 0) {
      const need = (s.dishes.clean || 0) < 2 || s.dishes.dirty >= 3;
      if (need || Math.random() < 0.45) { s.washPlate(); B.washed++; }
    }
    // 1) 收桌／收錢
    s.tables.forEach((t) => { if (t.dirty > 0 && Math.random() < 0.7) s.cleanTable(t); });
    // 2) 上菜
    for (const pl of s.plates) {
      if (!pl.dish) continue;
      const party = s.parties.find((x) => x.state === 'wait' && x.order.some((o, i) => o === pl.dish.key && !x.got[i]));
      if (party) { if (s.serve(s.tables[party.t], pl.dish, () => s.clearPlate(pl), pl)) B.served++; }
      else if (pl.dish.unknown || Math.random() < 0.02) s.trashPlate(pl);
    }
    // 3) 想做的菜（還沒上、還沒在做）
    const making = {};
    const mark = (k) => { making[k] = (making[k] || 0) + 1; };
    s.plates.forEach((p) => p.dish && mark(p.dish.key));
    s.woks.forEach((w) => { if (w.food) mark(d.dishKey('wok', w.food.ing, w.food.season) in d.DISH ? d.dishKey('wok', w.food.ing, w.food.season) : d.dishKey('wok', w.food.ing, null)); });
    (s.fryers || []).forEach((fr) => fr.food && mark(d.dishKey('fryer', fr.food.ing, fr.food.season)));
    ['steamer', 'stew'].forEach((st) => ((s.pots && s.pots[st]) || []).forEach((u) => u.food && mark(d.dishKey(st, u.food.ing, u.food.season))));
    if (s.coldBoard && s.coldBoard.food) mark(d.dishKey('cold', s.coldBoard.food.ing, s.coldBoard.food.season));
    if (s.draft && s.draft.pouring && s.draft.f >= d.DRAFT.ok[0]) s.pourEnd();
    s.beerSlots.forEach((b) => b.state === 'open' && mark(b.draft ? 'd_draft' : 'beer'));
    const wants = [];
    s.parties.filter((x) => x.state === 'wait').forEach((x) => x.order.forEach((o, i) => { if (!x.got[i]) wants.push(o); }));
    for (const k of wants) {
      if (making[k] > 0) { making[k]--; continue; }
      const dd = d.DISH[k]; if (!dd) continue;
      if (dd.tap) {
        if (s.draft && !s.draft.pouring && s.beerSlots.some(b => !b.state)) s.pourStart();
        continue;
      }
      if (dd.beer && !dd.drink) {
        const b = s.beerSlots.find((q) => !q.state); if (b && s.placeBeer(b)) { if (!s.cfg.beertower) s.openBeer(b); }
        continue;
      }
      if (dd.drink) { const x = s.parties.find((q) => q.state === 'wait' && q.order.some((o, i) => o === k && !q.got[i])); if (x && s.serve(s.tables[x.t], { key: k, beer: true }, () => {}, { x: 360, y: 700 })) { B.served++; B.drinks++; } continue; }
      if (dd.station === 'fryer') { const fr = (s.fryers || []).find((q) => !q.food); if (fr) s.fryLoad(dd.ing, fr); continue; }
      if (dd.station === 'steamer' || dd.station === 'stew') { const u = ((s.pots && s.pots[dd.station]) || []).find((q) => !q.food); if (u) s.potLoad(u, dd.ing); continue; }
      if (dd.station === 'cold') { if (s.coldBoard && !s.coldBoard.food) s.coldLoad(dd.ing); continue; }
      const w = s.woks.find((q) => !q.food && !q.npc && !q.burnt);
      if (w) s.addIng(w, dd.ing);
    }
    // 開好的啤酒送去
    s.beerSlots.forEach((b) => {
      if (b.state === 'closed') s.openBeer(b);
      if (b.state === 'open') { const key = b.draft ? 'd_draft' : 'beer'; const x = s.parties.find((q) => q.state === 'wait' && q.order.some((o, i) => o === key && !q.got[i])); if (x && s.serve(s.tables[x.t], { key, beer: true, draft: b.draft }, () => s.clearBeer(b), b)) { B.served++; B.drinks++; } else if (Math.random() < 0.01) s.trashBeer(b); }
    });
    // 4) 推進炒鍋
    s.woks.forEach((w) => {
      if (!w.food || w.npc) return;
      if (w.burnt) { s.dumpWok(w); return; }
      const f = w.food, key0 = d.dishKey('wok', f.ing, f.season);
      const wantSeason = wants.map((k) => d.DISH[k]).find((q) => q && q.station === 'wok' && q.ing === f.ing && q.season);
      if (f.ing === 'rice' && !f.add) { const wa = wants.map((k) => d.DISH[k]).find((q) => q && q.ing === 'rice' && q.add); if (wa) s.addIng(w, wa.add); }
      if (wantSeason && !f.season && f.p > 0.25) s.addSeason(w, wantSeason.season);
      if (Math.random() < 0.6 && f.p < 1.1) s.toss(w);
      if (f.p >= 1 && f.p <= f.pEnd * 0.97) { const p = s.plates.find((q) => !q.dish); if (p) s.plateFood(w, p); }
      else if (f.p > f.pEnd * 1.1 && Math.random() < 0.3) s.dumpWok(w);
    });
    (s.fryers || []).forEach((fr) => {
      if (!fr.food) return;
      const f = fr.food;
      if (fr.burnt) s.dumpFry(fr);
      else if (fr.state === 'loaded') s.fryTap(fr);
      else if (fr.state === 'frying' && f.p >= 1) s.fryTap(fr);
      else if (fr.state === 'up') {
        const ws = wants.map((k) => d.DISH[k]).find((q) => q && q.station === 'fryer' && q.ing === f.ing && q.season);
        if (ws && !f.season) s.frySeason(ws.season, fr);
        else if (f.shakes < 3) s.fryTap(fr);
        else { const p = s.plates.find((q) => !q.dish); if (p) s.plateFry(p, fr); }
      }
    });
    // 5) 蒸籠／燉鍋
    ['steamer', 'stew'].forEach((st) => ((s.pots && s.pots[st]) || []).forEach((u) => {
      if (!u.food) return;
      const f = u.food;
      if (u.burnt) { s.dumpPot(u); return; }
      const ws = wants.map((k) => d.DISH[k]).find((q) => q && q.station === st && q.ing === f.ing && q.season);
      if (ws && !f.season) s.potSeason(u, ws.season);
      if (f.p >= 1 && f.p <= f.pEnd) { const p = s.plates.find((q) => !q.dish); if (p) s.platePot(u, p); }
    }));
    if (s.coldBoard && s.coldBoard.food) {
      const f = s.coldBoard.food;
      const ws = wants.map((k) => d.DISH[k]).find((q) => q && q.station === 'cold' && q.ing === f.ing && q.season);
      if (ws && !f.season) s.coldSeason(ws.season);
      else { const p = s.plates.find((q) => !q.dish); if (p) s.plateCold(s.coldBoard, p); }
    }
  }
  B.resetDay = () => { B.served = 0; B.washed = 0; B.drinks = 0; };
  B.start = () => { if (B.on) return; B.on = true; B.iv = setInterval(tick, 150); };
  B.stop = () => { B.on = false; clearInterval(B.iv); };
})();
