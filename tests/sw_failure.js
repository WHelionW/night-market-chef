const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const events = {};
let activated = false, batches = 0;
const self = {
  location: new URL('https://example.org/game/sw.js'),
  addEventListener(name, handler) { events[name] = handler; },
  skipWaiting() { activated = true; }
};
const cache = {
  async addAll() { if (++batches === 2) throw Error('incomplete'); },
  async match(key) { if (key === './index.html') return new Response('home'); }
};
vm.runInNewContext(fs.readFileSync(require.resolve('../www/sw.js'),'utf8'), {
  self, caches: { open: async () => cache }, URL, Request, Response,
  fetch: async () => { throw Error('offline'); }
});
(async () => {
  let result;
  events.install({waitUntil(p) { result = p; }});
  await assert.rejects(result, /incomplete/);
  assert.equal(activated, false);
  for (const mode of ['cors','navigate']) {
    events.fetch({request: {url: 'https://example.org/game/missing', method:'GET', mode}, respondWith(p) { result = p; }});
    const response = await result;
    assert.equal(response.ok, mode === 'navigate');
    assert.equal(await response.text(), mode === 'navigate' ? 'home' : '');
  }
  console.log('SW incomplete install and offline fallback OK');
})().catch(e => { console.error(e); process.exitCode = 1; });
