const E=require('./economy_sim.js');
const med=a=>{const b=a.slice().sort((x,y)=>x-y),n=b.length;return n%2?b[(n>>1)]:(b[n/2-1]+b[n/2])/2};
const runs=[]; for(let seed=634;seed<684;seed++) runs.push(E.simulate(365,E.profiles[1],E.current,seed,true,true,true,'standard',{history:true,decor:1,pctRewards:'small',banquetScale:true,banquet:{every:7,success:0.8}}));
console.log([90,100].map(d=>med(runs.map(s=>s.history[d-1].coins))));
