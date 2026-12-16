// HANDOFF item 2 runner: migrate + premium + 10-day soak on iPhone WebKit (390×844, 390×664) and Android Chromium (360×800)
// 用法：URL=http://localhost:8080/index.html DAYS=10 node tests/run_handoff2.js
const { spawnSync } = require('child_process');
const path = require('path');
const { PROFILES, profileFromEnv } = require('./lib/pw');

const URL = process.env.URL || 'http://localhost:8080/index.html';
const DAYS = process.env.DAYS || '10';
const TESTS = (process.env.TESTS || 'v534_migrate,premium_iap,v6auntie_wash,full_soak').split(',');
const files = {
  v534_migrate: 'v534_migrate.js',
  premium_iap: 'premium_iap.js',
  v6auntie_wash: 'v6auntie_wash.js',
  full_soak: 'full_soak.js',
};

const results = [];
let failed = 0;
for (const prof of process.env.PROFILE ? [profileFromEnv()] : PROFILES) {
  for (const t of TESTS) {
    const file = files[t];
    if (!file) throw new Error('Unknown TESTS entry: ' + t);
    console.log('\n========', prof.name, t, '========');
    const env = Object.assign({}, process.env, {
      URL, DAYS, PROFILE: prof.name, ENGINE: prof.engine, VW: String(prof.vw), VH: String(prof.vh), UA: prof.ua,
    });
    const r = spawnSync(process.execPath, [path.join(__dirname, file)], { stdio: 'inherit', env });
    const code = r.status == null ? 1 : r.status;
    results.push({ profile: prof.name, test: t, code });
    if (code) failed++;
  }
}
console.log('\n======== SUMMARY ========');
console.log(JSON.stringify({ failed, results }, null, 2));
process.exit(failed ? 1 : 0);
