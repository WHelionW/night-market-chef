const E=require('./economy_sim.js');
const s=E.simulate(120,E.profiles[1],E.current,634,true,true,true,'standard',{history:true,decor:1,pctRewards:'small',banquetScale:true,banquet:{every:7,success:0.8}});
const H=s.history;
for(let d=80; d<100; d++){const prev=d>0?H[d-1].coins:0; console.log(H[d].day, H[d].loc, H[d].feast||'', 'inc',H[d].income,'coins',H[d].coins,'spend',prev+H[d].income-H[d].coins);}
let bad=0;
for (let seed=634; seed<684; seed++){ const s=E.simulate(365,E.profiles[1],E.current,seed,true,true,true,'standard',{history:true,decor:1,pctRewards:'small',banquetScale:true,banquet:{every:7,success:0.8}});
 const H=s.history; for(let d=1; d<365; d++){ const sp=H[d-1].coins+H[d].income-H[d].coins; if(sp< -1){bad++; if(bad<6) console.log('neg',seed,H[d].day,H[d].feast,sp);} } }
console.log('bad',bad);
