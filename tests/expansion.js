// 走完整店務與結算流程。以遊戲內的 serve 方法隔離接單規則，真實料理拖放另由 e2e_dishes 驗收。
const {launchProfile,profileFromEnv,gotoReady,shotDir}=require('./lib/pw');
const assert=require('node:assert/strict');
(async()=>{
  const {browser,page,prof,errs}=await launchProfile(profileFromEnv());
  const shot=name=>page.screenshot({path:shotDir('expansion')+'/'+name+'-'+prof.name+'.png',scale:'css'});
  const click=selector=>page.locator(selector).click({timeout:10000});
  const tab=t=>click('[data-book='+t+']');
  const serve=async banquet=>page.evaluate(banquet=>{
    const s=NMPlay.scene(), p=s.parties.find(p=>p.state==='wait'), table=s.tables[p.t];
    const give=key=>{
      const d=NM.DISH[key],before=s.st.served;
      s.serve(table,{key,ing:d.ing,station:d.station,q:'完美',tosses:5,img:NM.dishImg(d)},()=>{},s.plates[0]);
      return s.st.served-before;
    };
    if(banquet && s.pendingDish(p.order.slice(1))) throw Error('worker started a later course');
    if(banquet && (give(p.order[1])!==0 || p.got.some(Boolean))) throw Error('out-of-order course');
    for(const k of p.order) if(give(k)!==1) throw Error('serve '+k);
    if(!banquet){
      const bill=p.bill;
      s.closeDay('收工');
      s.closeDay('重複收工');
      return bill;
    }
    return p.order.length;
  },banquet);
  const ready=async()=> {
    await page.waitForFunction(()=>NMPlay.scene()?.sys.isActive() && NMPlay.scene().st.time>.1);
    await page.evaluate(()=>NMPlay.setSpeed(5));
  };
  const party=()=>page.waitForFunction(()=>NMPlay.scene()?.parties.some(p=>p.state==='wait'));
  try {
    await gotoReady(page,process.env.URL);
    await page.evaluate(()=>{
      const s=NMGame.S;
      Object.assign(s,{day:31,xp:40000,coins:12000,loc:4,locs:[0,1,2,3,4]});
      for(const d of NM.DISHES) s.owned[d.id]=s.learned[d.id]=1;
      Object.assign(s.up,{helper:1,waiter:1,woks:1,fryer:1,steamer:1,stew:1});
      s.regulars.ahsheng={visits:3,aff:3}; s.regulars.azhong={visits:4,aff:4};
      const seasonal = NM.DISHES.filter(d=>d.quarter!==undefined);
      for (const day of [1,2,7,8,14,15,21,22,28,29]) {
        s.day=day;
        const served=seasonal.filter(d=>NMGame.menuDishes().includes(d.id));
        if (day === 1 ? served.length : served.length!==1 || served[0].quarter!==NM.seasonAt(day)) {
          throw Error('seasonal menu day '+day);
        }
      }
      s.day=31;
      NMGame.renderHome();
    });
    await shot('home');
    await click('#open-book');
    await shot('feast');
    await tab('room');
    assert.deepEqual(await page.evaluate(()=>{
      const proto=Storage.prototype, orig=proto.setItem;
      try {
        proto.setItem=()=>{throw Error('full');};
        document.querySelector('[data-room=wall][data-style="2"]').click();
        return [NMGame.S.coins,NMGame.S.ops.unlocks.length];
      } finally { proto.setItem=orig; }
    }),[12000,0]);
    await click('[data-room=wall][data-style="2"]');
    await click('[data-room=wall][data-style="2"]');
    await click('[data-room=lamp][data-style="1"]');
    await click('[data-room=ornament][data-style="1"]');
    await shot('room');
    await tab('staff');
    await page.selectOption('[data-job=helper]','1');
    await page.selectOption('[data-post=waiter]','1');
    await tab('story');
    await click('[data-invite=night]');
    await tab('season');
    assert.equal(await page.locator('.book-card').count(),5);
    await tab('feast');
    assert.deepEqual(await page.evaluate(()=>{
      NMGame.load();
      const c=NMGame.dayConfig();
      return [NMGame.S.coins,c.room.wall,c.specialties.helper,c.waiter,c.invite.id,c.dispatch.length];
    }),[10200,2,1,0,'night',1]);
    await click('[data-feast=temple]');
    await ready();
    for(let i=0;i<3;i++){
      await party();
      if(!i) await shot('playing');
      assert.equal(await serve(true),3);
      if(i<2) await page.evaluate(()=>{
        const s=NMPlay.scene();
        s.st.time=Math.max(s.schedule[0],s.st.nextArrival);
      });
    }
    await page.waitForSelector('#scr-result.active .ops-result');
    await shot('settled');
    assert.deepEqual(await page.evaluate(()=>[NMGame.S.ops.medals.temple,NMGame.S.day,NMGame.lastResult().r.flow.served,NMGame.S.ops.invite]),[1,32,3,'night']);
    await click('#scr-result [data-act=home]');
    await page.evaluate(()=>NMGame.startDay(true));
    await ready(); await party(); const finalBill=await serve(false);
    await page.waitForSelector('#scr-result.active .ops-result');
    assert.deepEqual(await page.evaluate(()=>{ NMGame.load(); const x=NMGame.S.ops; return [x.stories.night,x.invite,NMGame.S.day]; }),[true,null,33]);
    assert(finalBill>0);
    assert.equal(await page.evaluate(()=>NMGame.lastResult().r.earned),finalBill,'last bill collected exactly once');
    // 延長驗收：在同一分頁連續營業，額外檢查囍宴、尾牙、超時和場景釋放。
    if(process.env.LONG_RUN==='1'){
      const samples=[];
      for(let day=33;day<=42;day++){
        const kind=day===33?'wedding':day===34?'yearend':'temple';
        const spec=await page.evaluate(k=>NM.ops.banquets[k],kind);
        await click('#scr-result [data-act=home]');
        await page.evaluate(k=>NMGame.startDay(true,k),kind);
        await ready();
        const timeout=day>=35;
        for(let i=0;i<(timeout?1:spec.tables);i++){
          await party();
          if(timeout) {
            await page.evaluate(()=>{NMPlay.scene().parties.find(x=>x.state==='wait').pat=.01;});
            await page.waitForFunction(()=>NMPlay.scene().st.lost===1);
            await page.evaluate(()=>NMPlay.scene().closeDay('逾時測試'));
          } else {
            assert.equal(await serve(true),spec.menu.length);
            if(i+1<spec.tables) await page.evaluate(()=>{
              const s=NMPlay.scene();
              s.st.time=Math.max(s.schedule[0],s.st.nextArrival);
            });
          }
        }
        await page.waitForSelector('#scr-result.active .ops-result');
        const sample=await page.evaluate(kind=>{
          window.gc?.();
          const s=NMPlay.scene(),r=NMGame.lastResult();
          return {day:NMGame.S.day,medals:NMGame.S.ops.medals[kind],served:r.r.flow.served,
            objects:s.children.list.length,canvases:document.querySelectorAll('#stage canvas').length,
            heap:performance.memory?.usedJSHeapSize};
        },kind);
        assert.equal(sample.day,day+1);
        assert.equal(sample.canvases,1);
        assert.equal(sample.medals,1);
        assert.equal(sample.served,timeout?0:spec.tables);
        samples.push(sample);
      }
      console.log('Repeated scenes',samples);
    }
    assert.deepEqual(await page.evaluate(()=>window.__nmErrors||[]),[]);
    assert.deepEqual(errs,[]);
    console.log(prof.name,'operations UI, ordered feast, branch and regular story OK');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
