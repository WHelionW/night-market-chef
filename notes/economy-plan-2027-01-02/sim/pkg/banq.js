const E=require('./economy_sim.js');
const med=a=>{const b=a.slice().sort((x,y)=>x-y),n=b.length;return n%2?b[(n>>1)]:(b[n/2-1]+b[n/2])/2};
for (const [lab,opt] of [['now',{}],['scale',{banquetScale:true,pctRewards:'small'}]]) for (const pi of [1,2]) {
  const runs=[]; for(let seed=634;seed<684;seed++) runs.push(E.simulate(365,E.profiles[pi],E.current,seed,true,true,true,'standard',{history:true,decor:1,banquet:{every:7,success:1},...opt}));
  const r={};
  for (const s of runs) s.history.forEach((h,i)=>{ if(h.feast && i>0){ const k=h.feast+'@'+h.loc; (r[k] ||= []).push(h.income/s.history[i-1].income);} });
  console.log(lab, E.profiles[pi].name, Object.entries(r).map(([k,v])=>k+':'+med(v).toFixed(2)+'(n'+v.length+')').join(' '));
}
