// Measure time-to-home and time-to-開店 under throttled Chrome.
// Usage: PROFILE=fast3g|4g TAG=before URL=http://localhost:8765/index.html node tests/v51load.js
const { chromium } = require('playwright-core');
const fs = require('fs');
const PATH = require('./chrome_path');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const TAG = process.env.TAG || 'run';
const PROFILE = process.env.PROFILE || 'fast3g';
const OUT = process.env.OUT || '/workspace/night-market-chef-shots/v5_1/';
const PROFILES = {
  fast3g: { latency: 150, downloadThroughput: Math.round(1.6 * 1024 * 1024 / 8), uploadThroughput: Math.round(750 * 1024 / 8), connectionType: 'cellular3g' },
  '4g': { latency: 20, downloadThroughput: Math.round(4 * 1024 * 1024 / 8), uploadThroughput: Math.round(3 * 1024 * 1024 / 8), connectionType: 'cellular4g' },
};
(async () => {
  const b = await chromium.launch({ executablePath: PATH, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message || e)));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const net = PROFILES[PROFILE];
  await cdp.send('Network.emulateNetworkConditions', { offline: false, ...net });
  const t0 = Date.now();
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 180000 });
  const tDom = Date.now() - t0;
  await p.waitForFunction(() => {
    const l = document.querySelector('.logo-img');
    const c = document.querySelector('img.chef');
    const scr = document.getElementById('scr-title');
    return l && l.complete && l.naturalWidth > 0 && c && c.complete && c.naturalWidth > 0 && scr && scr.classList.contains('active');
  }, null, { timeout: 180000 });
  const tHome = Date.now() - t0;
  await p.screenshot({ path: `${OUT}load_${TAG}_${PROFILE}_home.png` });
  await p.waitForFunction(() => {
    const bs = document.getElementById('btn-start');
    return bs && !bs.disabled && window.NMPlay && NMPlay.ready;
  }, null, { timeout: 300000 });
  const tReady = Date.now() - t0;
  await p.screenshot({ path: `${OUT}load_${TAG}_${PROFILE}_ready.png` });
  const extra = await p.evaluate(() => ({
    ready: !!(window.NMPlay && NMPlay.ready),
    nTex: window.NMPlay && NMPlay.game ? Object.keys(NMPlay.game.textures.list).length : 0,
    sw: !!navigator.serviceWorker.controller,
  }));
  const rec = { tag: TAG, profile: PROFILE, tDom, tHome, tReady, errs, ...extra, at: new Date().toISOString() };
  fs.writeFileSync(`${OUT}load_${TAG}_${PROFILE}.json`, JSON.stringify(rec, null, 2));
  console.log(JSON.stringify(rec));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
