const { simulate, profiles, current } = require('./simtools/economy_sim.js');
const med=a=>{const b=a.slice().sort((x,y)=>x-y),n=b.length;return n%2?b[(n>>1)]:(b[n/2-1]+b[n/2])/2};
for (const pi of [1,2]) {
  const base=[], feast=[];
  for (let seed=634; seed<684; seed++) {
    base.push(simulate(150, profiles[pi], current, seed, true, true, true, 'standard', {history:true, decor:1}));
    feast.push(simulate(150, profiles[pi], current, seed, true, true, true, 'standard', {history:true, decor:1, banquet:{every:7, success:0.8}}));
  }
  const st=rs=>[1,2,3,4,5].map(i=>med(rs.map(r=>r.first[i] ?? 999)));
  console.log(profiles[pi].name,'base stores',st(base),'total',Math.round(med(base.map(r=>r.total))),'coins150',Math.round(med(base.map(r=>r.history[149].coins))));
  console.log(profiles[pi].name,'banquet/7 stores',st(feast),'total',Math.round(med(feast.map(r=>r.total))),'banquet days',feast[0].history.filter(h=>h.feast).length);
  // banquet day income vs previous day
  const ratios={};
  for (const r of feast) r.history.forEach((h,i)=>{ if(h.feast && i>0){ (ratios[h.loc] ||= []).push(h.income / r.history[i-1].income);} });
  console.log(' ratio by loc', Object.fromEntries(Object.entries(ratios).map(([k,v])=>[k, +(med(v).toFixed(2))])));
}
