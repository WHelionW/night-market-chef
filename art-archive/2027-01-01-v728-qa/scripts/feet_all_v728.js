const {chromium}=require('/workspace/nmc-ui/node_modules/playwright-core');
const fs=require('fs');
const ver=process.argv[2]||'v727';
const base=process.env.BASE||'http://127.0.0.1:8765';
const out='/workspace/qa-ui/v728/feet_all_'+ver+'.json';
(async()=>{
 const b=await chromium.launch({executablePath:require('/workspace/nmc-ui/tests/chrome_path'),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--preserve-drawing-buffer']});
 const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:'block'});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e.message)));
 const all=[];
 for(const NT of (process.env.TABLES||'3,4,5').split(',').map(Number)){
  await p.goto(base+'/index.html');
  await p.evaluate(()=>localStorage.clear());await p.reload();
  await p.waitForFunction(()=>window.NMPlay&&NMPlay.ready,null,{timeout:120000});
  await p.evaluate(NT=>{const S=NMGame.S;S.day=6;S.xp=4000;S.coins=9000;S.up=S.up||{};S.up.tables=2;S.up.tableN=NT-3;S.loc=NT===5?2:0;NMGame.save();NMGame.startDay(true);},NT);
  await p.waitForFunction(()=>{const s=NMPlay.scene();return s&&s.st&&s.mode==='day';},null,{timeout:30000});
  const r=await p.evaluate(async()=>{
   const s=NMPlay.scene();s.paused=true;
   const chars=Object.keys(NM.CHAR_FIG);
   await NMPlay.ensure(chars.flatMap(c=>['walk','sit','eat'].map(q=>'c_'+c+'_'+q)));
   const rows=[];
   for(const c of chars)for(const pose of ['sit','eat']){
    const m=s.mkPerson(c,360);m.seatRank=0;m.seatBack=false;
    s.setPose(m,pose);s.alignSeatFeet(m);
    const src=m.texture.getSourceImage();
    const cv=document.createElement('canvas');cv.width=src.width;cv.height=src.height;
    const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0);
    const d=g.getImageData(0,0,cv.width,cv.height).data;
    let bot=-1,bx=-1;
    for(let y=cv.height-1;y>=0&&bot<0;y--)for(let x=0;x<cv.width;x++){const o=(y*cv.width+x)*4;if(d[o+3]>128){bot=y;bx=x;break;}}
    const mat=m.getWorldTransformMatrix();
    const world=mat.getY(bx+.5-m.displayOriginX,bot+1-m.displayOriginY);
    rows.push({c,pose,key:m.texture.key,bot,bx,world:+world.toFixed(3),diff:+(world-(s.L.stallBot-s.L.counterH)).toFixed(3),scale:m.scaleY,pad:s.footPad(m.texture.key),visible:m.visible,alpha:m.alpha,cropped:!!m.isCropped,mask:!!m.mask});
    m.destroy();
   }
   return rows;
  });
  r.forEach(x=>all.push({NT,...x}));
 }
 fs.writeFileSync(out,JSON.stringify(all,null,1));
 for(const x of all.filter(x=>x.NT===all[0].NT))console.log([x.c,x.pose,x.bot,x.bx,x.world,x.diff,x.scale.toFixed(3),x.pad,x.cropped,x.mask].join(' '));
 console.log('total',all.length,'range',Math.min(...all.map(x=>x.diff)),Math.max(...all.map(x=>x.diff)),'errs',errs);
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
