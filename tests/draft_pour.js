// 生啤拉霸：按住不同秒數應對 perfect／ok／low／overflow；液面要對準綠帶。
// 用法：OUT=/opt/cursor/artifacts URL=http://localhost:8765/index.html node tests/draft_pour.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });

  await p.evaluate(() => {
    const S = NMGame.S, D = NM;
    D.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    S.day = 8; S.xp = 800; S.menuAll = true; S.coins = 5000; S.hints = {};
    NMGame.save(); NMGame.startDay(true);
  });
  await p.waitForFunction(() => {
    const s = NMPlay.scene();
    return s && s.st && s.st.time > 0.2 && s.draft && s.beerSlots && s.beerSlots.length;
  }, null, { timeout: 30000 });
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.switchView('drinks', true);
    NMPlay.setSpeed(0);
  });
  await p.waitForTimeout(250);

  const meta = await p.evaluate(() => {
    const D = NM;
    const before = { fillSec: 2.4, perfect: [0.8, 0.92], ok: [0.62, 1.0] };
    const P = D.DRAFT;
    const linBefore = (before.perfect[1] - before.perfect[0]) * before.fillSec;
    const linAfter = (P.perfect[1] - P.perfect[0]) * P.fillSec;
    const slowAfter = linAfter / (P.slowMul || 1);
    return { P, linBefore, linAfter, slowAfter };
  });

  const pourFor = (sec) => p.evaluate((sec) => {
    const s = NMPlay.scene();
    s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
    const waste0 = (s.st.wasteN || 0) + (s.st.waste || 0);
    const perf0 = (s.st.draftPerfect || 0);
    s.pourStart();
    let left = sec;
    while (left > 0 && s.draft.pouring) {
      const step = Math.min(1 / 60, left);
      s.stepDraft(step);
      left -= step;
    }
    const f = +s.draft.f.toFixed(4);
    const pouring = s.draft.pouring;
    const gradeFn = s.draftGrade(f);
    if (s.draft.pouring) s.pourEnd();
    const slot = s.beerSlots.find((b) => b.draft);
    return {
      holdSec: sec,
      f,
      autoEnded: !pouring,
      gradeFn,
      slot: slot ? slot.draft : null,
      overflow: ((s.st.wasteN || 0) + (s.st.waste || 0)) > waste0,
      perfectInc: (s.st.draftPerfect || 0) > perf0,
    };
  }, sec);

  // 液面對準綠帶：perfect[0] 的泡沫頂 = 綠帶底，perfect[1] = 綠帶頂
  const align = await p.evaluate(() => {
    const s = NMPlay.scene(), P = NM.DRAFT;
    s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
    const check = (f) => {
      s.draft.pouring = true; s.draft.f = f; s.drawDraft();
      const B = s.draftBody();
      const fillTop = B.bottomY - f * B.bodyH;
      return { f, fillTop: +fillTop.toFixed(2), y0: +B.y0.toFixed(2), y1: +(B.y0 + B.bh).toFixed(2), bodyH: +B.bodyH.toFixed(2) };
    };
    const lo = check(P.perfect[0]);
    const hi = check(P.perfect[1]);
    const mid = check((P.perfect[0] + P.perfect[1]) / 2);
    return {
      lo, hi, mid,
      loOk: Math.abs(lo.fillTop - lo.y1) < 1.5,
      hiOk: Math.abs(hi.fillTop - hi.y0) < 1.5,
      midIn: mid.fillTop < mid.y1 && mid.fillTop > mid.y0,
    };
  });

  // 截圖：液面停在綠帶中間（390×844）——先拍再倒，避免評語疊在杯子上
  await p.evaluate(() => {
    const s = NMPlay.scene(), P = NM.DRAFT;
    s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
    s.children.list.slice().forEach((o) => { if (o.depth === 220 && o.destroy) o.destroy(); });
    s.draft.pouring = true;
    s.draft.f = (P.perfect[0] + P.perfect[1]) / 2;
    s.drawDraft();
  });
  await p.waitForTimeout(80);
  const fullPath = `${OUT}/draft_pour_band_390x844.png`;
  await p.screenshot({ path: fullPath });

  const clip = await p.evaluate(() => {
    const s = NMPlay.scene();
    const c = document.querySelector('#stage canvas').getBoundingClientRect();
    const k = c.width / 720;
    const t = s.draft;
    const pad = 12;
    return {
      x: Math.max(0, Math.floor(c.left + (t.x - t.w / 2) * k - pad)),
      y: Math.max(0, Math.floor(c.top + (t.y - t.h / 2) * k - pad)),
      width: Math.ceil(t.w * k + pad * 2),
      height: Math.ceil(t.h * k + pad * 2),
    };
  });
  const closePath = `${OUT}/draft_pour_band_closeup_390x844.png`;
  await p.screenshot({ path: closePath, clip });

  const holds = [0.80, 1.20, 1.60, 2.40, 3.10, 3.70];
  const results = [];
  for (const sec of holds) results.push(await pourFor(sec));

  // 用真實 update 迴圈按住到綠帶（timeScale=1）
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.beerSlots.forEach((b) => { if (b.state) s.clearBeer(b); });
    s.draft.pouring = false; s.draft.f = 0; s.holdR = null; s.drawDraft();
    NMPlay.setSpeed(1);
    s.pourStart();
  });
  await p.waitForTimeout(Math.round(1960 + meta.slowAfter * 1000 * 0.5));
  const liveHold = await p.evaluate(() => {
    const s = NMPlay.scene();
    const f = +s.draft.f.toFixed(4);
    const pouring = s.draft.pouring;
    if (s.draft.pouring) s.pourEnd();
    const slot = s.beerSlots.find((b) => b.draft);
    return { f, pouring, slot: slot ? slot.draft : null, grade: slot ? slot.draft : null };
  });
  await p.screenshot({ path: `${OUT}/draft_pour_after_hold_390x844.png` });

  const expectMap = [
    { sec: 0.80, want: null, note: 'too short, ignored' },
    { sec: 1.20, want: 'low', note: 'below ok' },
    { sec: 1.60, want: 'ok', note: 'ok below band' },
    { sec: 2.40, want: 'perfect', note: 'in green band' },
    { sec: 3.10, want: 'ok', note: 'past band, before overflow' },
    { sec: 3.70, want: 'overflow', note: 'past 1.08 grace' },
  ];
  let fail = 0;
  const lines = [];
  lines.push(`DRAFT ${JSON.stringify(meta.P)}`);
  lines.push(`perfect window seconds: before ${meta.linBefore.toFixed(3)}s  after linear ${meta.linAfter.toFixed(3)}s  after slow ${meta.slowAfter.toFixed(3)}s`);
  lines.push(`align loOk=${align.loOk} hiOk=${align.hiOk} midIn=${align.midIn} ${JSON.stringify({ lo: align.lo, hi: align.hi, mid: align.mid })}`);
  results.forEach((r, i) => {
    const exp = expectMap[i];
    const got = r.overflow ? 'overflow' : (r.slot || r.gradeFn);
    const ok = got === exp.want || (exp.want === null && got == null);
    if (!ok) fail++;
    lines.push(`${ok ? 'OK' : 'FAIL'} hold ${r.holdSec.toFixed(2)}s → f=${r.f} grade=${got} auto=${r.autoEnded} want=${exp.want} (${exp.note})`);
  });
  const liveOk = liveHold.slot === 'perfect' || liveHold.slot === 'ok';
  if (!liveOk) fail++;
  lines.push(`${liveOk ? 'OK' : 'FAIL'} live mouse hold → ${JSON.stringify(liveHold)}`);
  if (errs.length) { fail++; lines.push('pageErrors ' + errs.join(' | ')); }
  else lines.push('pageErrors=0');
  lines.push(`shots ${fullPath} ${closePath}`);
  const summary = { fail, meta, results, align, liveHold, errs, shots: [fullPath, closePath, `${OUT}/draft_pour_after_hold_390x844.png`] };
  fs.writeFileSync(`${OUT}/draft_pour_log.json`, JSON.stringify(summary, null, 2));
  console.log(lines.join('\n'));
  console.log(JSON.stringify(summary));
  await b.close();
  if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
