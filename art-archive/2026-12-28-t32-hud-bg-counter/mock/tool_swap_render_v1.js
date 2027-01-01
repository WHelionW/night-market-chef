const { chromium } = require('/workspace/nmc-ui/node_modules/playwright-core');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/workspace/nmc-t32/www', ARC = '/workspace/nmc-t32/art-archive/2026-12-28-t32-hud-bg-counter', OUT = '/workspace/qa-t32';
const TAG = process.env.TAG || 'v1';
const SWAP = JSON.parse(process.env.SWAP || '{}'); // textureKey -> archive relative path
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
(async () => {
  const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; let f; if (u.startsWith('/__arc/')) f = path.join(ARC, u.slice(7)); else f = path.join(ROOT, u); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise((res) => srv.listen(0, '127.0.0.1', res));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message)));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 120000 });
  await p.evaluate((porcelain) => { const S = NMGame.S; S.day = 6; S.xp = 4000; S.coins = 9000; S.up = S.up || {}; S.up.porcelain = porcelain; NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; }); NMGame.save(); NMGame.startDay(true); }, Number(process.env.PORC || 0));
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.st && s.mode === 'day'; }, null, { timeout: 30000 });
  await p.waitForTimeout(2500);
  
  if (process.env.SEAT) {
  await p.evaluate(async ({ mode }) => {
    const s = NMPlay.scene();
    s.paused = true;
    const pool = ['rguard','coach','kid','uncle','granny','office','auntie','lady'];
    const groups = [[2],[3],[2]];
    const ids = [...new Set(groups.flat())];
    if (NMPlay.ensure) await NMPlay.ensure(ids.flatMap(c => ['walk','sit','eat'].map(q => 'c_' + c + '_' + q)));
    (s.parties || []).forEach(pt => { if (pt.menuIcon) pt.menuIcon.destroy(); (pt.members||[]).forEach(m => m.destroy()); if (pt.head) pt.head.destroy(); if (pt.ticket) pt.ticket.destroy(); });
    s.parties = [];
    s.tables.forEach(t => { t.party = null; t.reserved = false; if (t.food) { t.food.forEach(f => f.destroy()); t.food = []; } });
    s.children.list.filter(o => o.texture && /^c_/.test(o.texture.key)).forEach(o => o.destroy());
    groups.forEach((G, ti) => {
      const t = s.tables[ti];
      const seats = s.seatLayout(G.length, t.x);
      const members = G.map((c) => s.mkPerson(c, t.x));
      members.forEach((m, i) => { const seat = seats[i]; m.x = seat.x; s.setPose(m, 'sit'); m.y = seat.y; m.seatBack = !!seat.back; m.seatRank = i; s.ensureLegClone(m); });
      const party = Object.assign(s.makeParty(), { members, chars: G, size: G.length, t: ti, state: 'browse' });
      s.partySeated(party); party.browseT = 999;
    });
    if (mode === 'eat') { s.parties.forEach(pt => s.placeOrder(pt)); s.parties.forEach(pt => { const table = s.tables[pt.t]; (pt.order || []).slice().forEach(key => { try { s.serve(table, { key }, () => {}, { x: table.x, y: s.L.tableY + 180 }); } catch (e) {} }); }); }
  }, { mode: process.env.SEAT });
  await p.waitForTimeout(1500);
  }
  const info = await p.evaluate(async (SWAP) => {
    const s = NMPlay.scene();
    for (const [key, rel] of Object.entries(SWAP)) {
      const img = new Image(); img.src = '/__arc/' + rel; await img.decode();
      const t = s.textures.get(key); const src = t.source[0];
      // replace pixels in place keeping size
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const gl = s.game.renderer.gl;
      src.image = c; if (src.glTexture && gl) { gl.bindTexture(gl.TEXTURE_2D, src.glTexture.webGLTexture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); }
      t.source[0].update();
    }
    s.children.list.forEach(o => { if (o.texture && SWAP[o.texture.key]) { const k = o.texture.key; o.setTexture('__missing'); o.setTexture(k); } });
    return { swapped: Object.keys(SWAP), plates: s.plates.map(p => p.img && p.img.texture.key) };
  }, SWAP);
  if (process.env.STEEL) {
    await p.evaluate(async (st) => {
      const s = NMPlay.scene(), L = s.L;
      for (const [rel, y0, hh] of st) { const key = 'steel_' + rel; s.textures.addImage ? 0 : 0; const img = new Image(); img.src = '/__arc/' + rel; await img.decode(); if (!s.textures.exists(key)) s.textures.addImage(key, img); s.add.image(0, y0, key).setOrigin(0, 0).setDisplaySize(720, hh).setDepth(5.5); }
    }, JSON.parse(process.env.STEEL));
  }
  if (process.env.PLATE_DISH) {
    console.log('plate', JSON.stringify(await p.evaluate(async (keys) => {
      const s = NMPlay.scene(); const out = [];
      for (const k of keys) { const p = s.plates.find(p => !p.dish); if (!p) break; try { /* put dish image on plate like plating */ const d = NM.DISH[k]; p.dish = { key: k }; const img = NM.dishImg(d); if (!s.textures.exists(img) && NMPlay.ensure) await NMPlay.ensure([img]); const fi = s.add.image(p.x, p.y, img).setDepth((p.img.depth||40) + 1); const well = NM.VESSEL_WELL.plate; const fw = (p.pw||112) * (well.inset || 0.7); const sc = Math.min(fw / fi.width, fw * 0.72 / fi.height); fi.setScale(sc); fi.y = p.y + (well.dy||0) * (p.ph||80); p.food = fi; out.push([k, img, p.pw, p.ph]); } catch (e) { out.push([k, String(e)]); } }
      return out;
    }, process.env.PLATE_DISH.split(','))));
  }
  await p.waitForTimeout(600);
  console.log(JSON.stringify(info));
  await p.screenshot({ path: OUT + '/render_' + TAG + '.png' });
  console.log('errs', JSON.stringify(errs));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
