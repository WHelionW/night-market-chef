const OUT_DIR = process.env.SIM_OUT || require("path").join(require("os").tmpdir(), "nmc-economy-sim");
require("fs").mkdirSync(OUT_DIR, { recursive: true });
const { simulate, profiles, current } = require('./simtools/economy_sim.js');
const fs=require('fs');
for (const pi of [0,1,2]) for (const ads of [true,false]) {
  const runs=[];
  for (let seed=634; seed<684; seed++) runs.push(simulate(150, profiles[pi], current, seed, ads, true, true, 'standard', {history:true, decor:1}));
  fs.writeFileSync(`${OUT_DIR}/log_${profiles[pi].name}_${ads?'ads':'noads'}.json`, JSON.stringify(runs.map(r=>({log:r.log, first:r.first, history:r.history, src:r.src, total:r.total}))));
}
