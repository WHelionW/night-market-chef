const E = require('./economy_sim.js');
const D = window.NM;
const SEEDS = Array.from({length:50},(_,i)=>634+i);
const med = a => { const b=a.slice().sort((x,y)=>x-y), n=b.length; return n%2?b[(n>>1)]:(b[n/2-1]+b[n/2])/2; };
const LP = D.LOCS.map(l=>l.price);
let BIG=false;
function sinks(which){
  const items=[];
  if (which.includes('A')) for (const job of ['cook2','helper','waiter']) for (let L=0;L<10;L++) items.push([Math.round(60000*1.3**L/1000)*1000, 0.003]);
  if (which.includes('B')) for (const st of ['woks','fryer','steamer','stew','cold']) [150000,300000,600000].forEach(c=>items.push([c,0.004]));
  if (which.includes('C')) LP.forEach((pr,i)=>{ for(let k=0;k<6;k++){ items.push([Math.round(10000*pr/100)*100,0]); items.push([Math.round(25000*pr/100)*100,0]); if (BIG) items.push([Math.round(50000*pr/100)*100,0]); } for(let e=0;e<5;e++) items.push([Math.round(40000*pr*(1+0.5*e)/100)*100, 0]); if (BIG) for(let e=5;e<10;e++) items.push([Math.round(40000*pr*(1+0.5*e)/100)*100, 0]); });
  if (which.includes('D')) D.DISHES.filter(d=>!d.beer&&!d.drink).forEach(d=>items.push([20000*(2+(d.rank||0)),0]));
  return items.sort((a,b)=>a[0]-b[0]);
}
// festival limited decor: every 28 days from day 29, 3 items costing 1.0/1.5/2.5 days of recent income, pure cosmetic
function apply(s, which, festival){
  const H=s.history, items = which? sinks(which):[];
  let coins=0, fx=0, doneDay, sinkSpent=0, festSpent=0, lastSpendDay=0;
  const start = s.first.all ?? Infinity;
  const rows=[];
  for (const h of H){
    const inc = h.income*(1+fx);
    const prev = H[h.day-2]? H[h.day-2].coins : 0;
    const baseSpend = prev + h.income - h.coins;
    coins += inc - baseSpend;
    let sp=0;
    if (h.day >= start) while(items.length && coins - items[0][0] >= inc){ const [c,f]=items.shift(); coins-=c; sp+=c; fx+=f; }
    if (festival && h.day>=Math.max(29,start) && (h.day-29)%28 < 7) {
      // during a 7-day festival window, buy up to 3 limited items once each
      s._fest = s._fest || {};
      const key = Math.floor((h.day-29)/28);
      const bought = s._fest[key] || 0;
      const costs=[1.0,1.5,2.5];
      let b=bought;
      while(b<3 && coins - costs[b]*inc >= inc){ coins -= costs[b]*inc; festSpent += costs[b]*inc; sp += costs[b]*inc; b++; }
      s._fest[key]=b;
    }
    if (STAR && which && !items.length && h.day >= start) {
      s._star = s._star || 0;
      while (true) { const c = Math.round(STAR * inc * (1 + 0.12 * s._star) / 1000) * 1000; if (coins - c >= inc) { coins -= c; sp += c; s._star++; } else break; }
    }
    sinkSpent+=sp;
    if (baseSpend+sp > 0.05*inc) lastSpendDay = h.day;
    if (which && !items.length && doneDay===undefined && h.day>=start) doneDay=h.day;
    rows.push({day:h.day, inc, coins, spend: baseSpend+sp});
  }
  return {rows, doneDay, sinkSpent, festSpent, lastSpendDay};
}
let STAR=0;
const DAYS=+(process.argv[2]||365);
const PCT = process.env.PCT || 'small';
BIG = process.env.BIG === '1'; STAR = +(process.env.STAR || 0);
const scen = {
  base: {},
  pkg: {pctRewards: PCT === 'none' ? false : PCT, banquetScale:true, banquet:{every:7, success:0.8}},
};
const out={};
for (const [name,opt] of Object.entries(scen)) for (const pi of [0,1,2]) {
  const runs = SEEDS.map(seed=>E.simulate(DAYS, E.profiles[pi], E.current, seed, true, true, true, 'standard', {history:true, decor:1, ...opt}));
  const r = {stores:[1,2,3,4,5].map(i=>med(runs.map(s=>s.first[i]??Infinity))), all: med(runs.map(s=>s.first.all??Infinity))};
  for (const [lab, which, fest] of [['none',null,false],['ACD+fest','ACD',true],['ALL+fest','ABCD',true]]) {
    const per = runs.map(s=>{ s._fest=null; return apply(s, which, fest); });
    const end = med(per.map(x=>x.rows[x.rows.length-1].coins));
    const tot = med(per.map(x=>x.rows.reduce((a,y)=>a+y.inc,0)));
    const idle = med(per.map(x=>x.rows[x.rows.length-1].coins / x.rows.reduce((a,y)=>a+y.inc,0)));
    const c = d => med(per.map(x=>x.rows[d-1].coins));
    r[lab] = {end:Math.round(end), idle:+(idle*100).toFixed(1), done: med(per.map(x=>x.doneDay??Infinity)), lastSpend: med(per.map(x=>x.lastSpendDay)), c180:Math.round(c(Math.min(180,DAYS))), c365:Math.round(c(DAYS)), festSpent: Math.round(med(per.map(x=>x.festSpent)))};
  }
  // banquet ratios
  if (opt.banquet){ const ratios={}; for (const s of runs) s.history.forEach((h,i)=>{ if(h.feast && i>0 && !s.history[i-1].feast) (ratios[h.loc] ||= []).push(h.income/s.history[i-1].income); }); r.banquetRatio = Object.fromEntries(Object.entries(ratios).map(([k,v])=>[k,+med(v).toFixed(2)])); }
  r.total = Math.round(med(runs.map(s=>s.total)));
  out[name+'/'+E.profiles[pi].name]=r;
}
console.log(JSON.stringify(out,null,0).replace(/\},"/g,'},\n"'));
