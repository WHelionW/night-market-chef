const OUT_DIR = process.env.SIM_OUT || require("path").join(require("os").tmpdir(), "nmc-economy-sim");
require("fs").mkdirSync(OUT_DIR, { recursive: true });
const { simulate, profiles, current } = require(require('path').join(__dirname, '../../..', 'tools/economy_sim'));
const fs=require('fs');
const med=a=>{const b=a.slice().sort((x,y)=>x-y),n=b.length;return n%2?b[(n>>1)]:(b[n/2-1]+b[n/2])/2};
const out={};
for (const pi of [0,1,2]) {
  const runs=[];
  for (let seed=634; seed<684; seed++) runs.push(simulate(150, profiles[pi], current, seed, true, true, true, 'standard', {history:true, decor:1}));
  const days=[];
  for (let d=0; d<150; d++) {
    const inc=med(runs.map(r=>r.history[d].income)), coins=med(runs.map(r=>r.history[d].coins));
    days.push({day:d+1, income:Math.round(inc), coins:Math.round(coins), loc:med(runs.map(r=>r.history[d].loc))});
  }
  const first={};
  for (let i=1;i<=5;i++){ const v=runs.map(r=>r.first[i] ?? Infinity); first[i]=med(v); }
  const all=med(runs.map(r=>r.first.all ?? Infinity));
  // last purchase day
  const lastBuy=med(runs.map(r=>{let last=0; for(let d=1;d<150;d++){ if(false){} } return 0;}));
  out[profiles[pi].name]={days, first, all, spent:runs.map(r=>r.spent)[0], keys:Object.keys(runs[0]), decor: med(runs.map(r=>r.ops.unlocks.length))};
  fs.writeFileSync(`${OUT_DIR}/${profiles[pi].name}.json`, JSON.stringify(runs.map(r=>({history:r.history, first:r.first, up:r.up, spent:r.spent, src:r.src, coins:r.coins, total:r.total, ops:r.ops}))));
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k,v])=>[k,{first:v.first, all:v.all, keys:v.keys, decor:v.decor}])),null,1));
