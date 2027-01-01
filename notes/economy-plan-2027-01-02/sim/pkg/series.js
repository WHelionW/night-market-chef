const E=require('./economy_sim.js');
const D=window.NM;
const med=a=>{const b=a.slice().sort((x,y)=>x-y),n=b.length;return n%2?b[(n>>1)]:(b[n/2-1]+b[n/2])/2};
const LP=D.LOCS.map(l=>l.price);
function sinks(which){const items=[];
  if (which.includes('A')) for (const job of ['cook2','helper','waiter']) for (let L=0;L<10;L++) items.push([Math.round(60000*1.3**L/1000)*1000, 0.003]);
  if (which.includes('B')) for (const st of ['woks','fryer','steamer','stew','cold']) [150000,300000,600000].forEach(c=>items.push([c,0.004]));
  if (which.includes('C')) LP.forEach(pr=>{ for(let k=0;k<6;k++){ items.push([Math.round(10000*pr/100)*100,0]); items.push([Math.round(25000*pr/100)*100,0]); items.push([Math.round(50000*pr/100)*100,0]); } for(let e=0;e<10;e++) items.push([Math.round(40000*pr*(1+0.5*e)/100)*100, 0]); });
  if (which.includes('D')) D.DISHES.filter(d=>!d.beer&&!d.drink).forEach(d=>items.push([20000*(2+(d.rank||0)),0]));
  return items.sort((a,b)=>a[0]-b[0]);}
function apply(s, which, fest, star){const H=s.history, items=which?sinks(which):[];let coins=0,fx=0;const start=s.first.all??Infinity;const rows=[];let st=0;const fm={};
  for(const h of H){const inc=h.income*(1+fx);const prev=H[h.day-2]?H[h.day-2].coins:0;const baseSpend=prev+h.income-h.coins;coins+=inc-baseSpend;
    if(h.day>=start) while(items.length && coins-items[0][0]>=inc){const [c,f]=items.shift();coins-=c;fx+=f;}
    if(fest && h.day>=Math.max(29,start) && (h.day-29)%28<7){const key=Math.floor((h.day-29)/28);let b=fm[key]||0;const costs=[1,1.5,2.5];while(b<3 && coins-costs[b]*inc>=inc){coins-=costs[b]*inc;b++;}fm[key]=b;}
    if(star && which && !items.length && h.day>=start){while(true){const c=Math.round(star*inc*(1+0.12*st)/1000)*1000;if(coins-c>=inc){coins-=c;st++;}else break;}}
    rows.push(Math.round(coins)); if (process.env.DBG && h.day>=88 && h.day<=92) console.error(h.day, Math.round(coins), Math.round(h.coins), start, h.income, baseSpend, prev);}
  return {rows, stars:st};}
const out={};
for (const pi of [1,2]) for (const [lab,opt,which,fest,star] of [['base',{},null,false,0],['pkg',{pctRewards:'small',banquetScale:true,banquet:{every:7,success:0.8}},'ABCD',true,2]]) {
  const runs=[]; for(let seed=634;seed<684;seed++) runs.push(E.simulate(365,E.profiles[pi],E.current,seed,true,true,true,'standard',{history:true,decor:1,...opt}));
  const per=runs.map(s=>apply(s,which,fest,star));
  const ser=[]; for(let d=10; d<=365; d+=10) ser.push(Math.round(med(per.map(x=>x.rows[d-1]))));
  out[E.profiles[pi].name+'/'+lab]={ser, stars: med(per.map(x=>x.stars))};
  if (lab==='pkg') { // income by stage
    const inc=d=>Math.round(med(runs.map(s=>s.history[d-1].income)));
    out[E.profiles[pi].name+'/inc']=[7,30,60,120,240,365].map(d=>d+':'+inc(d));
    out[E.profiles[pi].name+'/checkinShare']=[7,30,60,120].map(d=>{const s=runs[0];return d;});
  }
}
console.log(JSON.stringify(out));
