const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/workspace/nmc-t32/www', ARC = '/workspace/nmc-t32/art-archive/2026-12-28-t32-hud-bg-counter', OUT = '/workspace/qa-t32';
const TAG = process.env.TAG || 'calbase';
const BG = process.env.BG || 'final/bg_dining_warm_v1.webp';
const NT = Number(process.env.NT || 3);
(async () => {
  const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; let f = u.startsWith('/__arc/') ? path.join(ARC, u.slice(7)) : path.join(ROOT, u); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200); fs.createReadStream(f).pipe(r); });
  await new Promise((res) => srv.listen(0, '127.0.0.1', res));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage(); p.on('console', m => { if (m.text().startsWith('POS')) console.log(m.text()); }); p.on('console', m => { if (m.text().startsWith('BTNPOS')) console.log(m.text()); }); const errs = []; p.on('pageerror', e => errs.push(String(e.message)));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate(({ NT }) => { const S = NMGame.S; S.day = 19; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.porcelain = 2; S.loc = NT >= 5 ? 2 : 0; S.up.tableN = NT - 3; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); }, { NT });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.waitForTimeout(1800);
  
  const geo = await p.evaluate(async ({ BG }) => {
    const s = NMPlay.scene(); s.paused = true;
    const pool = ['rguard','coach','kid','uncle','granny','office','auntie','lady','student'];
    if (NMPlay.ensure) await NMPlay.ensure(pool.flatMap(c => ['walk','sit','eat'].map(q => 'c_' + c + '_' + q)));
    const swap = async (key, rel) => { const img = new Image(); img.src = '/__arc/' + rel; await img.decode(); const t = s.textures.get(key); const src = t.source[0]; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); const gl = s.game.renderer.gl; src.image = c; if (src.glTexture && gl) { gl.bindTexture(gl.TEXTURE_2D, src.glTexture.webGLTexture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); } src.update(); s.children.list.forEach(o => { if (o.texture && o.texture.key === key) { const k = o.texture.key; o.setTexture('__DEFAULT'); o.setTexture(k); } }); };
    const load = async (key, rel) => { if (s.textures.exists(key)) return; const img = new Image(); img.src = '/__arc/' + rel; await img.decode(); s.textures.addImage(key, img); };
    const bgObj = s.children.list.find(o => o.texture && /^bg_/.test(o.texture.key)); console.log('bgkey', bgObj.texture.key);
    
    await load('t32_pass', 'candidates/counter_pass_steel_v2.webp'); await load('t32_work', 'candidates/counter_work_steel_v2.webp');
    const L = s.L;
    if (false) s.add.image(0, L.passTop, 't32_pass').setOrigin(0, 0).setDisplaySize(720, L.passH).setDepth(5.5);
    if (false) s.add.image(0, L.workTop, 't32_work').setOrigin(0, 0).setDisplaySize(720, L.workBot - L.workTop).setDepth(5.5);
    // seat
    (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); if (pt.head) pt.head.destroy(); if (pt.ticket) pt.ticket.destroy(); });
    s.parties = [];
    s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
    s.children.list.filter(o => o.texture && (/^c_/.test(o.texture.key) || o.texture.key === 'soft') && o.depth >= 29 && o.depth <= 31).forEach(o => o.destroy());
    s.tables.forEach((t, ti) => {
      const n = 1;
      const G = [pool[ti % pool.length]];
      const seats = s.seatLayout(G.length, t.x);
      const members = G.map((c) => s.mkPerson(c, t.x));
      members.forEach((m, i) => { const seat = seats[i] || seats[0]; m.x = seat.x; m.seatBack = !!seat.back; m.seatRank = i; s.setPose(m, 'sit'); m.y = seat.y; s.alignSeatFeet(m); m.setDepth(s.seatDepth(m, null)); });
      const party = Object.assign(s.makeParty(), { members, chars: G, size: G.length, t: ti, state: 'browse' });
      s.partySeated(party); party.browseT = 999;
    });
    s.parties.forEach(pt => s.placeOrder(pt));
    s.parties.forEach(pt => { const table = s.tables[pt.t]; (pt.order || []).slice(0, 2).forEach(key => { try { s.serve(table, { key }, () => {}, { x: table.x, y: s.L.tableY + 180 }); } catch (e) {} }); });
    s.parties.forEach(pt => { try { s.startEating(pt); } catch(e) { console.log('eat', e.message); } });
    s.tweens.getTweens().forEach(tw => { try { tw.complete(); } catch(e) {} }); s.tables.forEach(t => { if (t.food && t.food.length) s.layoutTableFood(t); });
    s.parties.forEach(pt => (pt.members||[]).forEach(m => { try { s.setPose(m, 'eat'); } catch(e){} }));
    s.drawGoal();
    if (s.comboTxt) s.comboTxt.setVisible(false);
    s.children.list.filter(o => o.type === 'Text' && o.depth >= 205).forEach(o => o.setVisible(false));
    const f = (t) => { const bb = t.getBounds(); return { text: t.text, y: t.y, l: +bb.left.toFixed(1), r: +bb.right.toFixed(1), t: +bb.top.toFixed(1), b: +bb.bottom.toFixed(1) }; };
    const softs = [];
    const walk = (o) => { if (o.texture && o.texture.key === 'soft' && o.visible && o.y < 500) softs.push({ x: Math.round(o.x), y: Math.round(o.y), d: o.depth }); if (o.list) o.list.forEach(walk); };
    s.scene.pause();
    s.children.list.forEach(walk);
    const heads = [];
    s.tables.forEach((t, ti) => { const pt = t.party; if (!pt) return; (pt.members || []).forEach(m => { const bb = m.getBounds(); heads.push({ ti, c: m.charId, key: m.texture.key, x: Math.round(m.x), top: Math.round(bb.top), bot: Math.round(bb.bottom), l: Math.round(bb.left), r: Math.round(bb.right) }); }); });
    
    const bg2 = s.children.list.find(o => o.texture && /^bg_/.test(o.texture.key));
    const bgi = { key: bg2.texture.key, l: bg2.getBounds().left, t: bg2.getBounds().top, dw: bg2.displayWidth, dh: bg2.displayHeight };
    return { bgi, tables: s.tables.length, hud: L.hud, muteY: s.btnMute.y, pauseY: s.btnPause.y, day: f(s.hudDay), loc: f(s.hudLoc), time: f(s.hudTime), money: f(s.hudMoney), goal: f(s.hudGoal), softs, heads, ordered: s.st.ordered };
  }, { BG });
  console.log(JSON.stringify(geo));
  await p.waitForTimeout(300);
  
  await p.evaluate(() => {
    const s = NMPlay.scene();
    const walk = (o) => {
      if (o.texture && o.texture.key === 'soft' && o.depth < 100) o.setVisible(false);
      if (o.type === 'ParticleEmitter') o.setVisible(false);
      if (o.list) o.list.forEach(walk);
    };
    s.children.list.forEach(walk);
    (s.parties || []).forEach(pt => { if (pt.qRing) pt.qRing.setVisible(false); });
    s.children.list.filter(o => o.type === 'Graphics' && o.depth === 36).forEach(o => o.setVisible(false));
  });

  await p.screenshot({ path: OUT + '/rt_before_' + TAG + '.png' });
  await p.evaluate(async ({ BG }) => {
    const s = NMPlay.scene();
    const swap = async (key, rel) => { const img = new Image(); img.src = '/__arc/' + rel; await img.decode(); const t = s.textures.get(key); const src = t.source[0]; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); const gl = s.game.renderer.gl; src.image = c; if (src.glTexture && gl) { gl.bindTexture(gl.TEXTURE_2D, src.glTexture.webGLTexture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); } src.update(); s.children.list.forEach(o => { if (o.texture && o.texture.key === key) { const k = o.texture.key; o.setTexture('__DEFAULT'); o.setTexture(k); } }); };
    const load = async (key, rel) => { if (s.textures.exists(key)) return; const img = new Image(); img.src = '/__arc/' + rel; await img.decode(); s.textures.addImage(key, img); };
    const bgObj = s.children.list.find(o => o.texture && /^bg_/.test(o.texture.key)); await swap(bgObj.texture.key, BG);
    await swap('plate', 'final/plate_porcelain_v1.webp');
    await load('t32_pass', 'candidates/counter_pass_steel_v2.webp'); await load('t32_work', 'candidates/counter_work_steel_v2.webp');
    const L = s.L;
    s.add.image(0, L.passTop, 't32_pass').setOrigin(0, 0).setDisplaySize(720, L.passH).setDepth(5.5);
    s.add.image(0, L.workTop, 't32_work').setOrigin(0, 0).setDisplaySize(720, L.workBot - L.workTop).setDepth(5.5);
    await load('t32_strip', 'final/hud_strip_green_v4.png');
    await load('t32_plaque', 'candidates/hud_plaque_parchment_v5.png');
    
    
    s.add.image(0, 0, 't32_strip').setOrigin(0, 0).setDepth(200.2);
    const pl = s.add.image(8, 3, 't32_plaque').setOrigin(0, 0).setDepth(200.4);
    const pbb = pl.getBounds();
    const pcy = (pbb.top + pbb.bottom) / 2;
    const DX = 6.5; for (const btn of [s.btnMute, s.btnPause]) { btn.y = pcy; btn.x -= DX; }
    console.log('BTNPOS', JSON.stringify([s.btnMute, s.btnPause].map(b => { const bb=b.getBounds(); return {x:b.x,y:b.y,l:bb.left,r:bb.right,t:bb.top,b:bb.bottom}; })));
    window.__btn = [s.btnMute, s.btnPause].map(b => { const bb = b.getBounds(); return { x: b.x, y: b.y, l: bb.left, r: bb.right, t: bb.top, b: bb.bottom }; });
    window.__pl = { l: pbb.left, r: pbb.right, t: pbb.top, b: pbb.bottom, pcy };
    const dark = '#4a2412';
    [s.hudDay, s.hudLoc, s.hudTime, s.hudMoney, s.hudGoal].forEach(t => { if (t) { t.setColor(dark); t.setStroke && t.setStroke('#4a2412', 0); } });
    [s.hudDay, s.hudLoc, s.hudTime, s.hudMoney, s.hudGoal, s.goal].forEach(o => o && o.setDepth(201));
    s.drawGoal = function () {
      if (this.mode !== 'day') return;
      const st = this.st, g = this.goal;
      const r = st.ordered ? NM.rate(st, this.cfg.locIdx || 0) : null;
      const n = r ? r.grade.stars : 0;
      g.clear(); g.fillStyle(0x8a4a26, 0.14); g.fillRoundedRect(322, 50, 270, 20, 10);
      g.lineStyle(1.5, 0x8a4a26, 0.55); g.strokeRoundedRect(322, 50, 270, 20, 10);
      for (let i = 0; i < 3; i++) { g.fillStyle(i < n ? 0xd8901a : 0xb59a78, 1); this.star(g, 512 + i * 26, 60, 8); }
      this.hudGoal.setText(r ? `評價 ${r.grade.g} ${r.score}分` : '評價 —').setPosition(400, 60).setColor('#4a2412');
    };
    s.drawGoal();
    window.__hud = { muteY: s.btnMute.y, pauseY: s.btnPause.y };
  }, { BG });

  await p.waitForTimeout(400);
  await p.evaluate(() => { const s = NMPlay.scene(); const rows=[]; s.tables.forEach(t => { const pt=t.party; if(!pt) return; pt.members.forEach(m => rows.push({c:m.charId, key:m.texture.key, x:+m.x.toFixed(1), y:+m.y.toFixed(1), sy:+m.scaleY.toFixed(3), dh:+m.displayHeight.toFixed(1), d:m.depth, rank:m.seatRank, pad:s.footPad(m.texture.key)})); }); console.log('POS', JSON.stringify({floorY:s.L.floorY, tableTopY:s.L.tableTopY, tableLipY:s.L.tableLipY, rows})); });
  await p.evaluate(() => { const s = NMPlay.scene(); s.hudDay.setVisible(false); s.hudLoc.setVisible(false); }); await p.waitForTimeout(200); await p.screenshot({ path: OUT + '/rt_' + TAG + '.png' });
  await p.evaluate(() => { const s = NMPlay.scene(); const cs = []; const walk = (o) => { if (o.texture && /^c_/.test(o.texture.key) && o.visible) cs.push(o); if (o.list) o.list.forEach(walk); }; s.children.list.forEach(walk); cs.forEach(o => o.setVisible(false)); window.__cs = cs; });
  await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + '/rt_' + TAG + '_nocust.png' });
  console.log('errs', JSON.stringify(errs));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
