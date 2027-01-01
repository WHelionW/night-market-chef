
const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const fs = require('fs');
const ver = process.argv[2] || 'v726';
const OUT = '/workspace/qa-ui/v727/fringe/ingame_' + ver;
fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:require('/workspace/nmc-ui/tests/chrome_path'),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});
 await ctx.addInitScript(()=>{let a=12345;Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};});
const loaded=new Set();
 if(ver==='before'){
   await ctx.route('**/assets/c_*_v727_clean.webp*',route=>{
     const name=new URL(route.request().url()).pathname.split('/').pop().replace('_v727_clean','_v726_clean');
     route.fulfill({path:'/workspace/nmc-ui/www/assets/'+name,contentType:'image/webp'});
   });
 }
 let p;
 const errs=[];
 async function newPage(){
   if(p)await p.close();
   p=await ctx.newPage();
   p.on('pageerror',e=>errs.push(String(e.message)));
   p.on('response',r=>{loaded.add(new URL(r.url()).pathname+' '+r.status());});
   await p.goto('http://127.0.0.1:8765/index.html');
 }
 const all=[];
 const mode='eat',sizes=[];
 for(const NT of [3,4,5])for(const lv of [0,1,2,3]){
   if(process.env.ONLY && !process.env.ONLY.split(',').includes(NT+'-'+lv))continue;
   await newPage();
   await p.evaluate(()=>localStorage.clear());await p.reload();
   await p.waitForFunction(()=>window.NMPlay&&NMPlay.ready,null,{timeout:120000});
   await p.evaluate(({lv,NT})=>{const S=NMGame.S;S.day=6;S.xp=4000;S.coins=9000;S.up=S.up||{};S.up.tables=lv;S.up.tableN=NT-3;S.loc=NT===5?2:0;NM.DISHES.forEach(d=>{S.owned[d.id]=1;S.learned[d.id]=1;});NMGame.save();NMGame.startDay(true);},{lv,NT});
   await p.waitForFunction(()=>{const s=NMPlay.scene();return s&&s.st&&s.mode==='day';},null,{timeout:30000});
   await p.evaluate(async({lv,NT})=>{
    const s = NMPlay.scene();
const mode="eat"; const sizes=[];
    s.paused = true;
    const pool = ['kid','granny','coach','office','uncle','auntie','lady','rguard'];
    const cap = s.tableCap();
    const want = sizes.length ? sizes : [Math.min(2, cap), Math.min(cap, 4) === 1 ? 1 : Math.min(cap, 4), Math.min(2, cap)];
    while (want.length < s.tables.length) want.push(want[want.length % Math.max(1, sizes.length)] || 1);
    if (!sizes.length && cap === 1) { want[0] = 1; want[1] = 1; want[2] = 1; }
    const groups = want.map((n, ti) => Array.from({ length: n }, (_, i) => pool[(ti * 3 + i) % pool.length]));
    const ids = [...new Set(groups.flat())];
    if (NMPlay.ensure) await NMPlay.ensure(ids.flatMap(c => ['walk','sit','eat'].map(q => 'c_' + c + '_' + q)));
    (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); if (pt.head) pt.head.destroy(); if (pt.ticket) pt.ticket.destroy(); if (pt.sizeTag) pt.sizeTag.destroy(); });
    s.parties = [];
    (s.queue || []).forEach(q => (q.members||[]).forEach(m => m.destroy()));
    s.queue = [];
    s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
    s.children.list.filter(o => o.texture && /^c_/.test(o.texture.key)).forEach(o => o.destroy());
    groups.forEach((G, ti) => {
      if (ti >= s.tables.length) return;
      const t = s.tables[ti];
      const shown = s.shownChars({ chars: G, size: G.length });
      const seats = s.seatLayout(shown.length, t.x);
      const members = shown.map((c) => s.mkPerson(c, t.x));
      const ht = (c) => NM.charHt(c);
      const order = shown.map((c, i) => i).sort((a, b) => ht(shown[a]) - ht(shown[b]) || a - b);
      members.forEach((m, i) => {
        const rank = order.indexOf(i);
        const seat = seats[rank];
        m.x = seat.x; s.setPose(m, 'sit'); m.y = seat.y; m.seatBack = !!seat.back; m.seatRank = rank; s.alignSeatFeet(m);
        m.setDepth(s.seatDepth(m, { members }));
        s.ensureLegClone(m);
      });
      const made = s.makeParty();
      const party = Object.assign(made, { members, chars: G, size: G.length, t: ti, state: 'browse' });
      s.partySeated(party);
      party.browseT = 999;
    });
    
      s.parties.forEach(pt => s.placeOrder(pt));

     s.parties.forEach(pt=>{
       s.placeOrder(pt);
       const table=s.tables[pt.t];
       const dishes=NM.DISHES.filter(d=>!d.beer&&!d.drink);
       const drinks=Object.keys(NM.DISH||{}).filter(k=>NM.DISH[k].beer);
       let order=[];
       const n=Math.min(6,Math.max(2,pt.members.length+1));
       const dp=dishes.length?dishes[0].id:null;
       const orig=(pt.order||[]).slice();
       order=orig.slice();
       const dishKeys=NM.DISHES.filter(d=>!d.beer&&!d.drink).map(d=>d.id);
       const drinkKeys=NM.DISHES.filter(d=>d.beer||d.drink).map(d=>d.id);
       while(drinkKeys.length===0)break;
       order=[];
       for(let i=0;i<n;i++){
         if(i===1 && drinkKeys.length) order.push(drinkKeys[(pt.t+lv)%drinkKeys.length]);
         else if(i===4 && drinkKeys.length && pt.t%2===0) order.push(drinkKeys[(pt.t+lv+1)%drinkKeys.length]);
         else order.push(dishKeys[(pt.t*3+i*5+lv)%dishKeys.length]);
       }
       // keep original order and supplement if needed
       pt.order=order;
       pt.got=order.map(()=>false);
       order.forEach(key=>{try{const d=NM.DISH[key];s.serve(table,{key,beer:!!d.beer},()=>{},{x:table.x,y:s.L.tableY+180});}catch(e){console.error(e);}});
     });
   },{lv,NT});
   await p.waitForTimeout(650);
   const r=await p.evaluate(()=>{
     const s=NMPlay.scene(),L=s.L;
     const hide=o=>{if(o.name==='nmBanner')o.setVisible(false);if(o.list)o.list.forEach(hide);};
     s.children.list.forEach(hide);
     s.tables.forEach(t=>{if(t.party)t.party.members.forEach(m=>{s.tweens.killTweensOf(m);s.alignSeatFeet(m);});(t.food||[]).forEach(f=>s.tweens.getTweensOf(f).forEach(tw=>tw.complete()));});
     window.__bounds=window.__bounds||{};
     const local=(src)=>{const key=src;return null;};
     const cache=window.__bounds;
     // measure unique texture/source bounds
     const tbCache=new WeakMap();
     function pixels(q){
       const src=q.texture.getSourceImage();
       if(tbCache.has(src))return tbCache.get(src);
       const c=document.createElement('canvas');c.width=src.width;c.height=src.height;
       const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0);
       const d=g.getImageData(0,0,c.width,c.height).data;
       let a0=c.width,b0=c.height,a1=-1,b1=-1;
       for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>40){if(x<a0)a0=x;if(x>a1)a1=x;if(y<b0)b0=y;if(y>b1)b1=y;}
       const v={a0,b0,a1,b1};tbCache.set(src,v);return v;
     }
     const r1=v=>Math.round(v*10)/10;
     function ob(o){
       let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
       const walk=q=>{if(!q.visible)return;if(q.list){q.list.forEach(walk);return;}if(!q.texture)return;
         const key=q.texture.key;
         let v=cache[key];
         if(!v){v=pixels(q);cache[key]=v;}
         if(v.a1<0)return;
         const m=q.getWorldTransformMatrix();
         for(const [px,py] of [[v.a0,v.b0],[v.a1+1,v.b0],[v.a0,v.b1+1],[v.a1+1,v.b1+1]]){
           const wx=m.getX(px-q.displayOriginX,py-q.displayOriginY),wy=m.getY(px-q.displayOriginX,py-q.displayOriginY);
           x0=Math.min(x0,wx);x1=Math.max(x1,wx);y0=Math.min(y0,wy);y1=Math.max(y1,wy);
         }
       };walk(o);return [r1(x0),r1(x1),r1(y0),r1(y1)];
     }
     return {asset:NM.ASSET_V,topY:r1(L.tableTopY),lipY:r1(L.tableLipY),tableW:L.tableW,tableH:L.tableH,ledge:L.stallBot-L.counterH,tableBottom:L.tableBottomY,
       tables:s.tables.map((t,ti)=>({i:ti,x:t.x,tex:t.img.texture.key,imgY:t.img.y,imgW:t.img.displayWidth,imgH:t.img.displayHeight,
         members:(t.party?t.party.members:[]).map(m=>{
           const H=m.height,W=m.width,fb=s.faceBoxRows(m.charId);
           const fy=rr=>m.y+(rr-H*m.originY)*m.scaleY,fx=c=>m.x+(c-W*m.originX)*m.scaleX;
           return {c:m.charId,pose:m.texture.key,x:r1(m.x),soles:r1(m.y-s.footPad(m.texture.key)*m.scaleY),scale:m.scaleY,depth:m.depth,
             face:[r1(fx(fb[0])),r1(fx(fb[1])),r1(fy(fb[2])),r1(fy(fb[3]))],
             mouth:[r1(fx(132)),r1(fx(180)),r1(fy(194)),r1(fy(222))]};
         }),
         order:t.party&&t.party.order,
         food:t.food.filter(f=>f.active).map(f=>{const b=f.getBounds();return {beer:!!f.beer,vis:f.visible,depth:f.depth,k:+(f.scaleX/(f.baseSX||1)).toFixed(3),x:r1(f.x),y:r1(f.y),op:f.visible?ob(f):null,raw:f.visible?[r1(b.left),r1(b.right),r1(b.top),r1(b.bottom)]:null};})
       }))};
   });
   r.NT=NT;r.lv=lv;
   r.geometry=await p.evaluate(()=>{
     const s=NMPlay.scene(),cr=s.game.canvas.getBoundingClientRect();
     return {canvas:[cr.x,cr.y,cr.width,cr.height,s.game.canvas.width,s.game.canvas.height],
       members:s.parties.flatMap(pt=>pt.members.map(m=>({c:m.charId,key:m.texture.key,x:m.x,y:m.y,originX:m.originX,originY:m.originY,scaleX:m.scaleX,scaleY:m.scaleY,flipX:!!m.flipX})))};
   });
   all.push(r);
   fs.writeFileSync(OUT+'/t'+NT+'_lv'+lv+'_'+ver+'.json',JSON.stringify(r,null,1));
   await p.waitForTimeout(100);
   await p.screenshot({path:OUT+'/t'+NT+'_lv'+lv+'_'+ver+'.png'});
   console.log(ver,NT,lv,'food',r.tables.map(t=>t.food.filter(f=>f.vis).length+'/'+t.food.length).join(' '));
 }
 fs.writeFileSync(OUT+'/scene_'+ver+'.json',JSON.stringify(all,null,1));
 console.log('assets',JSON.stringify([...loaded].filter(x=>x.includes('/assets/c_')||!x.endsWith(' 200'))));
 console.log('errs',JSON.stringify(errs));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
