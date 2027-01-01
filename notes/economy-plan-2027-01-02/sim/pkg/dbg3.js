const E=require('./economy_sim.js');
const s=E.simulate(365,E.profiles[1],E.current,634,true,true,true,'standard',{history:true,decor:1,pctRewards:'small',banquetScale:true,banquet:{every:7,success:0.8}});
const H=s.history;
for(let d=86; d<94; d++){const prev=H[d-1].coins; console.log(H[d].day, H[d].loc, H[d].feast||'', 'inc',H[d].income,'coins',H[d].coins,'spend',prev+H[d].income-H[d].coins);}
