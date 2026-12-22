const assert = require('node:assert/strict');
global.window = {};
require('../www/js/data');
const D = window.NM;
for (const loc of D.LOCS) for (let day = 1; day <= 365; day++) {
  for (const r of [0, .5, .999]) {
    const {times, gap, capacity} = D.arrivalPlan(day, loc.rate * (1 + r), 180, () => r);
    assert(times.length <= capacity && capacity <= 26);
    assert(times.at(-1) <= 156);
    times.slice(1).forEach((v,i) => assert(v - times[i] >= gap - 1e-6));
  }
}
assert.equal(D.arrivalPlan(120,1.6).times.length,26);
assert.deepEqual(D.flow({totalParties:26, parties:22, completed:18, lost:1}),{planned:26,arrived:22,served:18,lost:1,pending:4,unfinished:3});
const foods = D.DISHES.filter(d => !d.beer).map(d => d.id);
const featured = foods.slice(0,3);
const menu = D.pickMenu(foods, 100, {featured,cap:7,newest:foods.at(-1)});
assert(menu.length === 7 && [...featured, foods.at(-1)].every(k => menu.includes(k)));
for (const key of ['veg','f_shrimp_pepsalt','s_clam','st_clam_garlic','c_cucumber_sesame','d_draft','beer']) {
  const technique = +D.technique({key, q:'完美', tosses:5, draft:'perfect'}, 10);
  assert.equal(technique,1,key);
  assert.equal(D.rate({served:1, ordered:1, lost:0,burnt:0,technique},0).score,100);
}
assert(!D.technique({key:'f_shrimp_pepsalt',q:'完美',greasy:true},10));
assert(!D.technique({key:'d_draft',draft:'low'},10));
console.log('flow, station technique and menu OK');
