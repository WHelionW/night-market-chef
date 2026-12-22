const assert = require('node:assert/strict');
const { simulate, profiles, current, proposed } = require('../tools/economy_sim');
const D = global.window.NM;
const run = (...args) => simulate(120, profiles[1], current, 634, ...args);
const baseline = run();
assert.deepEqual(run(), baseline);
assert.equal(baseline.branch, 0);
assert(run(true, true, true, 'branch').branch > 0);
assert(run(true, true, false, 'specialist').taps <= run(true, true, false).taps);
assert.deepEqual(current, D.LOCS.map(l => l.cost));
assert.notDeepEqual(current, proposed);
assert.equal(simulate(2, profiles[1], current, 634).taps, 0);
assert(run(true, true, false).taps < run(true, false, false).taps);
for (const player of profiles) {
  for (const prices of [current, proposed]) {
    const s = simulate(120, player, prices, 642);
    let spent = prices.slice(0, s.loc + 1).reduce((a,b) => a + b, 0);
    for (const [k, lv] of Object.entries(s.up)) {
      const u = D.UPGRADES[k];
      assert(lv <= u.max);
      if (lv && u.needs) assert(s.up[u.needs]);
      for (let i = 0; i < lv; i++) spent += u.cost(i);
    }
    assert.equal(s.coins, s.total - spent);
    assert(s.gross > 0 && s.total >= s.gross);
    assert(s.critic >= D.CRITIC_GATE[s.loc]);
  }
}
console.log('economy OK');
