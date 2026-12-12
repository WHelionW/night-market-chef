// Shared Playwright launch: WebKit iPhone UA / Chromium Android UA
const pw = require('playwright-core');
const chromePath = require('../chrome_path');
const path = require('path');
const fs = require('fs');

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36';

const PROFILES = [
  { name: 'iphone-844', engine: 'webkit', vw: 390, vh: 844, ua: IPHONE_UA, hasTouch: true },
  { name: 'iphone-664', engine: 'webkit', vw: 390, vh: 664, ua: IPHONE_UA, hasTouch: true },
  { name: 'android-800', engine: 'chromium', vw: 360, vh: 800, ua: ANDROID_UA, hasTouch: true },
];

function profileFromEnv() {
  const name = process.env.PROFILE;
  if (name) {
    const p = PROFILES.find((x) => x.name === name);
    if (!p) throw new Error('unknown PROFILE ' + name);
    return p;
  }
  const engine = process.env.ENGINE || 'chromium';
  const vw = +(process.env.VW || 390), vh = +(process.env.VH || 844);
  const ua = process.env.UA || (engine === 'webkit' ? IPHONE_UA : ANDROID_UA);
  return { name: `${engine}-${vw}x${vh}`, engine, vw, vh, ua, hasTouch: true };
}

function engineOf(name) {
  if (name === 'webkit') {
    if (!pw.webkit) throw new Error('playwright-core has no webkit');
    return { name: 'webkit', type: pw.webkit, launch: { } };
  }
  return {
    name: 'chromium',
    type: pw.chromium,
    launch: {
      executablePath: process.env.CHROME || (fs.existsSync(chromePath) ? chromePath : pw.chromium.executablePath()),
      args: [...(process.env.CANVAS ? ['--disable-webgl'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']), '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'],
    },
  };
}

async function launchProfile(prof) {
  const eng = engineOf(prof.engine);
  const browser = await eng.type.launch(eng.launch);
  const ctx = await browser.newContext({
    viewport: { width: prof.vw, height: prof.vh },
    deviceScaleFactor: +(process.env.DSF || 2),
    hasTouch: !!prof.hasTouch,
    isMobile: true,
    userAgent: prof.ua,
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  const errs = [];
  const noise = (s) => /Failed to start the audio device|The play\(\) request was interrupted|NotAllowedError:.*sound|NotSupportedError:.*audio/i.test(s || '');
  page.on('pageerror', (e) => { const m = 'PAGEERROR ' + (e && e.message || e); if (!noise(m)) errs.push(m); });
  page.on('console', (m) => { if (m.type() === 'error') { const t = m.text(); if (!noise(t)) errs.push('console.error: ' + t); } });
  await page.addInitScript(() => {
    window.__NM_AUTOAPPROVE = true;
    // Headless WebKit has no audio device; keep SFX from throwing InvalidStateError
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        const orig = AC.prototype.resume;
        AC.prototype.resume = function () { return orig.apply(this, arguments).catch(() => this); };
      }
    } catch (e) {}
  });
  return { browser, ctx, page, errs, eng: eng.name, prof };
}

async function gotoReady(page, url, timeout = 90000) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
  await page.waitForFunction(() => window.NMPlay && NMPlay.ready && NMPlay.bgLoaded && window.NMGame, null, { timeout });
}

function shotDir(tag) {
  const dir = process.env.OUT || path.join(require('os').tmpdir(), tag || 'handoff2');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function screenshotFail(page, dir, name) {
  try {
    const f = path.join(dir, name + '.png');
    await page.screenshot({ path: f, fullPage: true });
    return f;
  } catch (e) { return null; }
}

module.exports = {
  pw, IPHONE_UA, ANDROID_UA, PROFILES, profileFromEnv, engineOf, launchProfile, gotoReady, shotDir, screenshotFail,
};
