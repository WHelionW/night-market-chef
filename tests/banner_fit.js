// 開店橫幅（第 N 天／特殊日說明）必須落在 Phaser 畫布內：換行 + 必要時縮小字
// 用法：URL=http://localhost:8765/index.html OUT=/tmp/banner-after node tests/banner_fit.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
if (OUT) fs.mkdirSync(OUT, { recursive: true });

const VIEWS = [
  { w: 390, h: 664, name: 'iphone-390' },
  { w: 430, h: 932, name: 'iphone-430' },
  { w: 360, h: 740, name: 'android-360' },
  { w: 900, h: 800, name: 'desktop' },
];

const freezeBanner = ({ text, color }) => {
  const s = window.NMPlay.scene();
  s.children.list.filter((o) => o.type === 'Text' && (o.depth === 230 || o.name === 'nmBanner')).forEach((t) => {
    s.tweens.killTweensOf(t); t.destroy();
  });
  s.banner(String(text), color);
  const t = s.children.list.find((o) => o.type === 'Text' && (o.name === 'nmBanner' || o.depth === 230));
  if (!t) return { err: 'no banner' };
  s.tweens.killTweensOf(t);
  t.setScale(1).setAlpha(1);
  const b = t.getBounds();
  const W = NMPlay.game.config.width, H = NMPlay.game.config.height;
  const canvas = document.querySelector('#stage canvas');
  const cr = canvas.getBoundingClientRect();
  const k = cr.width / W;
  const pad = 1;
  const sl = cr.left + b.x * k, sr = cr.left + (b.x + b.width) * k;
  const st = cr.top + b.y * k, sb = cr.top + (b.y + b.height) * k;
  const pop = 1.08;
  const popL = t.x - (t.width * pop) / 2, popR = t.x + (t.width * pop) / 2;
  const popT = t.y - (t.height * pop) / 2, popB = t.y + (t.height * pop) / 2;
  const fs = parseFloat(t.style.fontSize) || 60;
  return {
    text: t.text,
    font: t.style.fontSize,
    x: +b.x.toFixed(2), y: +b.y.toFixed(2), w: +b.width.toFixed(2), h: +b.height.toFixed(2),
    W, H, lines: Math.max(1, Math.round(t.height / Math.max(1, fs * 1.25))),
    inWorld: b.x >= -pad && b.x + b.width <= W + pad && b.y >= -pad && b.y + b.height <= H + pad,
    inCanvas: sl >= cr.left - pad && sr <= cr.right + pad && st >= cr.top - pad && sb <= cr.bottom + pad,
    popFits: popL >= -pad && popR <= W + pad && popT >= -pad && popB <= H + pad,
  };
};

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const fails = [];
  const rows = [];
  for (const v of VIEWS) {
    const ctx = await b.newContext({
      viewport: { width: v.w, height: v.h },
      deviceScaleFactor: v.w >= 800 ? 1 : 2,
      isMobile: v.w < 800, hasTouch: true, serviceWorkers: 'block',
    });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL);
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
    await p.evaluate(() => {
      const S = NMGame.S;
      S.day = 10; S.xp = 4000; S.coins = 1000;
      S.hints = { drag: 1, oil: 1, toss: 1, plate: 1, tab: 1, season: 1 };
      NM.DISHES.slice(0, 12).forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
      NMGame.save();
      NMGame.startDay(true);
    });
    await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day' && typeof s.banner === 'function'; }, null, { timeout: 30000 });
    await p.waitForTimeout(300);

    const events = await p.evaluate(() => NM.EVENTS.map((e) => ({ id: e.id, text: `${e.name}：${e.fx}` })));
    const cases = [
      { tag: 'plain_day1', text: '第 1 天　開店囉！', color: '#ffd166' },
      { tag: 'plain_day134', text: '第 134 天　開店囉！', color: '#ffd166' },
      { tag: 'plain_day9999', text: '第 9999 天　開店囉！', color: '#ffd166' },
      ...events.map((e) => ({ tag: e.id, text: e.text, color: '#fff7e0' })),
    ];
    for (const c of cases) {
      const r = await p.evaluate(freezeBanner, c);
      const ok = r && r.inWorld && r.inCanvas && r.popFits && !r.err;
      const row = { view: v.name, vw: v.w, vh: v.h, tag: c.tag, ok, errs: errs.length, ...r };
      rows.push(row);
      if (!ok) fails.push(row);
      if (OUT) await p.screenshot({ path: `${OUT}/${v.name}_${c.tag}.png` });
    }
    if (errs.length) fails.push({ view: v.name, pageErrors: errs });
    await ctx.close();
  }
  const summary = { fail: fails.length, n: rows.length, fails, sample: rows.filter((r) => r.view === 'iphone-390') };
  console.log(JSON.stringify(summary, null, 2));
  if (OUT) fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify({ fails, rows }, null, 2));
  await b.close();
  if (fails.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
