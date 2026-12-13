const assert = require('node:assert/strict');
global.window={};
require('../www/js/data');
require('../www/js/operations');
const D=window.NM, O=D.ops;
const s={ops:O.make(),up:{helper:2,waiter:1,cook2:1},locs:[0,1,2,3,4],loc:4,day:30,coins:0,regulars:{}};
const config=()=>({day:s.day,tableLv:0,menu:['veg'],tipMul:1+D.helperTip(s.up),...s.up});
assert(O.valid(s.ops));
assert(!O.configure(s,config(),[],'unknown'));
for (const patch of [{rooms:{0:{wall:2}}},{jobs:{cook2:4}},{invite:'missing'},{branches:{waiter:-1}},{stories:{night:5}}])
  assert(!O.valid({...s.ops,...patch}));
for(const [id,b] of Object.entries(O.banquets)){
  assert(!O.configure(s,config(),b.menu.slice(1),id));
  assert(!O.configure({...s,day:b.days-1},config(),b.menu,id));
  assert(!O.configure({...s,boost:{}},config(),b.menu,id));
  const cfg=config();
  assert(O.configure(s,cfg,b.menu,id));
  assert.deepEqual(cfg.menu,b.menu);
  assert(b.menu.every(k=>D.DISH[k]));
  assert((b.tables-1)*b.interval < cfg.dayLen);
  const close=served=>O.settle(s,cfg,{flow:{served}});
  assert.equal(close(b.tables-1).bonus,0);
  assert.equal(close(b.tables).bonus,b.reward);
  assert.equal(s.ops.medals[id],1);
}
const seasons = D.DISHES.filter(d=>d.quarter!==undefined);
assert.equal(seasons.length,4);
for (let i=0; i<4; i++) {
  const d=seasons[i];
  assert.equal(D.seasonAt(1+7*i),i);
  assert.equal(D.seasonAt(7+7*i),i);
  assert.equal(D.matchDish('wok',d.ing,[d.season],[]),d.id);
}
assert.equal(D.seasonAt(29),0);
for(const [id,t] of Object.entries(O.stories)){
  s.ops.invite=id;
  assert(!O.affinity(s,t));
  t.pair.forEach(k=>s.regulars[k]={aff:3});
  const cfg=config();
  assert(O.configure(s,cfg,t.menu));
  assert.equal(cfg.invite.id,id);
  O.settle(s,cfg,{storyDone:false});
  assert.equal(s.ops.invite,id);
  O.settle(s,cfg,{storyDone:true});
  assert.equal(s.ops.invite,null);
  assert(s.ops.stories[id]);
}
s.ops.branches.helper=1;
const cfg=config();
assert(O.configure(s,cfg,[]));
assert.equal(cfg.helper,0);
assert.equal(cfg.dispatch.length,1);
assert.equal(O.settle(s,cfg,{earned:0,served:0}).bonus,0);
assert(O.settle(s,cfg,{earned:2000,served:10}).bonus>0);
assert(O.valid(s.ops));
console.log('banquet gates, seasons, staff, souvenirs and save validation OK');
