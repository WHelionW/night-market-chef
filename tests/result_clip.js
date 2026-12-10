// Result / modal overflow clip: iPhone-sized WebKit (fallback Chromium).
// Usage: TAG=before|after node tests/result_clip.js
const fs = require('fs');
const path = require('path');
const pw = require('playwright-core');

const URL = process.env.URL || 'http://localhost:8765/index.html';
const TAG = process.env.TAG || 'after';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
const VPS = [[390, 664], [390, 844]];
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
fs.mkdirSync(OUT, { recursive: true });

function engine() {
  if (process.env.ENGINE === 'chromium') return { name: 'chromium', browserType: pw.chromium, executablePath: require('./chrome_path') };
  try { return { name: 'webkit', browserType: pw.webkit }; }
  catch (e) { return { name: 'chromium', browserType: pw.chromium, executablePath: require('./chrome_path') }; }
}

async function openResult(p) {
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 60000 });
  await p.evaluate(() => {
    const S = NMGame.S;
    S.day = 8; S.xp = 2400; S.coins = 8000;
    NM.DISHES.slice(0, 18).forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    S.up.fryer = 1; S.up.tables = 1;
    NMGame.save();
    NMGame.startDay(true);
  });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.evaluate(() => {
    const s = NMPlay.scene();
    s.st.earned = 2460; s.st.served = 12; s.st.ordered = 14; s.st.xp = 420;
    s.st.tipIn = 180; s.st.wasteN = 2; s.st.waste = 80; s.st.wasteScore = 6;
    s.st.wrongN = 1; s.st.perfect = 4; s.st.wokhei = 3; s.st.maxCombo = 4;
    s.st.mist = { clam: { burnt: 1, wrong: 0, meh: 1, waste: 1 }, veg: { burnt: 0, wrong: 1, meh: 0, waste: 1 } };
    s.st.regVisits = [{ id: 'azhong', good: true, ch: 'fast', chOk: true }];
    s.closeDay('打烊囉');
  });
  await p.waitForSelector('#scr-result.active .panel.result', { timeout: 20000 });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.classList.remove('show'); });
}

async function metrics(p) {
  return p.evaluate(() => {
    const panel = document.querySelector('.panel.result');
    const body = document.querySelector('.result .rbody');
    const foot = document.querySelector('.result .rfoot');
    const money = document.querySelector('.result .big-money');
    const sign = document.querySelector('.result .sign');
    if (!panel || !body) return { ok: false };
    const pr = panel.getBoundingClientRect();
    const br = body.getBoundingClientRect();
    const fr = foot ? foot.getBoundingClientRect() : null;
    const mr = money ? money.getBoundingClientRect() : null;
    const sr = sign ? sign.getBoundingClientRect() : null;
    const cs = getComputedStyle(panel);
    const bcs = getComputedStyle(body);
    const radius = parseFloat(cs.borderRadius) || parseFloat(cs.borderTopLeftRadius) || 0;
    return {
      ok: true,
      panel: { t: pr.top, b: pr.bottom, l: pr.left, r: pr.right, w: pr.width, h: pr.height, radius, overflow: cs.overflow + '/' + cs.overflowY, mask: cs.webkitMaskImage || cs.maskImage || '' },
      body: { t: br.top, b: br.bottom, scrollTop: body.scrollTop, scrollH: body.scrollHeight, clientH: body.clientHeight, overflow: bcs.overflowY, webkit: bcs.webkitOverflowScrolling },
      foot: fr ? { t: fr.top, b: fr.bottom } : null,
      money: mr ? { t: mr.top, b: mr.bottom, l: mr.left, r: mr.right } : null,
      sign: sr ? { t: sr.top, b: sr.bottom } : null,
      moneyAbovePanel: !!(mr && mr.bottom > 0 && mr.top + 2 < pr.top),
      moneyBelowFoot: !!(mr && fr && mr.top < fr.bottom && mr.bottom > fr.top + 4 && body.scrollTop > 8),
      bodyAbovePanel: br.top + 0.5 < pr.top,
      bodyBelowPanel: br.bottom - 0.5 > pr.bottom,
    };
  });
}

async function shotAt(p, name, w, h) {
  const file = path.join(OUT, `${TAG}_${w}x${h}_${name}.png`);
  await p.screenshot({ path: file });
  const buf = fs.readFileSync(file);
  // screenshot() already wrote; also return clip metrics via page
  return file;
}

async function pixelLeaks(p, m) {
  // Sample 2px above the panel top across its width. Overlay is dark; leaked cream/gold/red is bright.
  const shot = await p.screenshot({ type: 'png' });
  const { chromium: _c } = pw; // unused; decode via page canvas
  return p.evaluate(async ({ pngB64, panel, dpr }) => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/png;base64,' + pngB64; });
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const c = cv.getContext('2d'); c.drawImage(img, 0, 0);
    const scaleX = img.width / window.innerWidth;
    const scaleY = img.height / window.innerHeight;
    const px = (x, y) => {
      const d = c.getImageData(Math.round(x * scaleX), Math.round(y * scaleY), 1, 1).data;
      return { r: d[0], g: d[1], b: d[2], lum: 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2] };
    };
    const isContent = (p) => {
      const chroma = Math.max(p.r, p.g, p.b) - Math.min(p.r, p.g, p.b);
      if (p.lum < 85) return true;                 // ink / dark text
      if (chroma > 55 && p.lum > 40 && p.lum < 210) return true; // gold coin, red waste, buttons
      return false;
    };
    const leaks = [];
    const yAbove = panel.t - 2;
    if (yAbove >= 0) {
      for (let x = panel.l + 10; x < panel.r - 10; x += 4) {
        const pxl = px(x, yAbove);
        if (isContent(pxl)) leaks.push({ where: 'above-top', x: Math.round(x), y: Math.round(yAbove), ...pxl });
      }
    }
    const yBelow = panel.b + 2;
    if (yBelow < window.innerHeight) {
      for (let x = panel.l + 10; x < panel.r - 10; x += 4) {
        const pxl = px(x, yBelow);
        if (isContent(pxl)) leaks.push({ where: 'below-bottom', x: Math.round(x), y: Math.round(yBelow), ...pxl });
      }
    }
    const corner = px(panel.l + 1, panel.t + 1);
    const bodyInset = Math.round((window.__rbodyTop || 0));
    return { n: leaks.length, leaks: leaks.slice(0, 8), corner, dpr, scaleX, scaleY, bodyInset };
  }, { pngB64: shot.toString('base64'), panel: m.panel, dpr: 2 });
}

(async () => {
  const eng = engine();
  let b;
  try {
    b = await eng.browserType.launch(eng.executablePath
      ? { executablePath: eng.executablePath, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }
      : {});
  } catch (e) {
    if (eng.name !== 'chromium') {
      console.log('webkit launch failed, falling back to chromium:', e.message.split('\n')[0]);
      b = await pw.chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
      eng.name = 'chromium';
    } else throw e;
  }
  const report = { engine: eng.name, tag: TAG, vps: [] };
  for (const [w, h] of VPS) {
    const ctx = await b.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
      userAgent: UA,
    });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => localStorage.clear());
    await p.reload({ waitUntil: 'domcontentloaded' });
    await openResult(p);

    const positions = [
      ['top', (body) => 0],
      ['mid', (body) => Math.round(body.scrollH * 0.45)],
      ['bottom', (body) => 99999],
    ];
    const vp = { w, h, positions: {}, shop: {}, help: {}, errs };
    for (const [name, fn] of positions) {
      await p.evaluate((name) => {
        const body = document.querySelector('.result .rbody');
        if (!body) return;
        const max = Math.max(0, body.scrollHeight - body.clientHeight);
        body.scrollTop = name === 'top' ? 0 : name === 'mid' ? Math.round(max * 0.45) : max;
      }, name);
      await p.waitForTimeout(350);
      const file = await shotAt(p, 'result_' + name, w, h);
      const m = await metrics(p);
      const pix = await pixelLeaks(p, m);
      vp.positions[name] = { file, metrics: m, pixels: pix };
    }

    // shop / recipes
    await p.evaluate(() => { const b = document.querySelector('#scr-result [data-act="shop"]'); b && b.click(); });
    await p.waitForSelector('#scr-shop.active .scroll', { timeout: 10000 });
    await p.waitForTimeout(400);
    vp.shop.upgrade = path.join(OUT, `${TAG}_${w}x${h}_shop.png`);
    await p.screenshot({ path: vp.shop.upgrade });
    await p.evaluate(() => {
      const s = document.querySelector('#scr-shop .scroll');
      if (s) s.scrollTop = Math.min(s.scrollHeight, 400);
    });
    await p.waitForTimeout(250);
    vp.shop.upgradeScrolled = path.join(OUT, `${TAG}_${w}x${h}_shop_scrolled.png`);
    await p.screenshot({ path: vp.shop.upgradeScrolled });
    vp.shop.clip = await p.evaluate(() => {
      const screen = document.getElementById('scr-shop');
      const bar = document.querySelector('#scr-shop .topbar');
      const sc = document.querySelector('#scr-shop .scroll');
      const sr = screen.getBoundingClientRect(), br = bar.getBoundingClientRect(), cr = sc.getBoundingClientRect();
      const cs = getComputedStyle(screen), scs = getComputedStyle(sc);
      return {
        screenOverflow: cs.overflow + '/' + cs.overflowY,
        scrollMinH: cs.minHeight,
        scroller: { overflow: scs.overflowY, minH: scs.minHeight, t: cr.top, b: cr.bottom },
        bar: { t: br.top, b: br.bottom },
        scrollOverBar: cr.top + 1 < br.bottom && cr.top + 8 < br.top,
      };
    });
    await p.evaluate(() => NMGame.renderShop('recipes'));
    await p.waitForTimeout(400);
    await p.evaluate(() => { const s = document.querySelector('#scr-shop .scroll'); if (s) s.scrollTop = 500; });
    await p.waitForTimeout(250);
    vp.shop.recipes = path.join(OUT, `${TAG}_${w}x${h}_recipes_scrolled.png`);
    await p.screenshot({ path: vp.shop.recipes });

    // help modal
    await p.evaluate(() => { const b = document.querySelector('[data-act="home"]'); b && b.click(); });
    await p.waitForTimeout(300);
    await p.evaluate(() => { const b = document.querySelector('[data-act="settings"]'); b && b.click(); });
    await p.waitForTimeout(300);
    await p.evaluate(() => {
      const btns = [...document.querySelectorAll('#modal .btn')];
      const h = btns.find((x) => /玩法說明/.test(x.textContent));
      h && h.click();
    });
    await p.waitForTimeout(400);
    const helpBox = await p.$('.modal-box');
    if (helpBox) {
      await p.evaluate(() => { const m = document.querySelector('.modal-box .mbody'); if (m) m.scrollTop = Math.min(m.scrollHeight, 280); });
      await p.waitForTimeout(250);
      vp.help.file = path.join(OUT, `${TAG}_${w}x${h}_help_scrolled.png`);
      await p.screenshot({ path: vp.help.file });
      vp.help.clip = await p.evaluate(() => {
        const box = document.querySelector('.modal-box');
        const body = document.querySelector('.modal-box .mbody');
        const cs = getComputedStyle(box);
        const br = box.getBoundingClientRect();
        const mr = body.getBoundingClientRect();
        return {
          overflow: cs.overflow + '/' + cs.overflowY,
          mask: cs.webkitMaskImage || cs.maskImage || '',
          box: { t: br.top, b: br.bottom, radius: parseFloat(cs.borderRadius) || 0 },
          body: { t: mr.top, b: mr.bottom },
          bodyOutside: mr.top + 0.5 < br.top || mr.bottom - 0.5 > br.bottom,
        };
      });
    } else {
      vp.help.missing = true;
    }

    vp.errs = errs;
    report.vps.push(vp);
    await ctx.close();
  }
  await b.close();

  const fail = [];
  for (const vp of report.vps) {
    for (const [name, pos] of Object.entries(vp.positions)) {
      // getBoundingClientRect is unclipped; a scrolled-off .big-money still reports y<0.
      // Visual leak is the pixel sample just outside the frame.
      if (pos.metrics.bodyAbovePanel) fail.push(`${vp.w}x${vp.h} ${name}: rbody above panel`);
      if (pos.metrics.bodyBelowPanel) fail.push(`${vp.w}x${vp.h} ${name}: rbody below panel`);
      if (pos.pixels.n) fail.push(`${vp.w}x${vp.h} ${name}: ${pos.pixels.n} content pixels outside frame`);
      if (pos.metrics.body && pos.metrics.panel && pos.metrics.body.t + 0.5 < pos.metrics.panel.t + 5)
        fail.push(`${vp.w}x${vp.h} ${name}: rbody not inset from frame (t=${pos.metrics.body.t.toFixed(1)} panel=${pos.metrics.panel.t.toFixed(1)})`);
      if (pos.metrics.foot && pos.metrics.panel && pos.metrics.foot.b - 0.5 > pos.metrics.panel.b - 4)
        fail.push(`${vp.w}x${vp.h} ${name}: rfoot overlaps bottom frame (foot.b=${pos.metrics.foot.b.toFixed(1)} panel.b=${pos.metrics.panel.b.toFixed(1)})`);
    }
    if (vp.help.clip && vp.help.clip.bodyOutside) fail.push(`${vp.w}x${vp.h} help: mbody outside modal-box`);
  }
  report.fail = fail;
  console.log(JSON.stringify(report, null, 2));
  if (fail.length) {
    console.error('CLIP FAIL', fail);
    process.exitCode = 1;
  } else {
    console.log('CLIP OK', eng.name, TAG);
  }
})().catch((e) => { console.error(e); process.exit(1); });
