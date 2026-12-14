// 3x zoom crops: 4 clam look-alikes, 5 steamers, stir-fry compare, recipe book.
const { chromium } = require('playwright-core');
const fs = require('fs');
const { spawnSync } = require('child_process');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });

const TARGETS = [
  { id: 'clam', name: 'clam_stirfry' },
  { id: 'clam_basil', name: 'clam_basil' },
  { id: 's_clam', name: 'clam_steam' },
  { id: 'st_clam_garlic', name: 'clam_soup' },
  { id: 's_lobster_garlic', name: 'steam_lobster' },
  { id: 's_shrimp_garlic', name: 'steam_shrimp' },
  { id: 's_squid_wuwei', name: 'steam_squid' },
  { id: 's_crab', name: 'steam_crab' },
  { id: 'st_oyster', name: 'oyster' },
  { id: 'st_lamb', name: 'lamb' },
  { id: 'st_lamb_sesame', name: 'lamb_sesame' },
  { id: 'veg', name: 'stirfry' },
];

(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(async () => {
    localStorage.clear();
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }); await p.reload();
  await p.waitForFunction(() => window.NMPlay && NMPlay.ready, null, { timeout: 90000 });
  await p.evaluate(() => {
    const S = NMGame.S;
    NM.DISHES.forEach((d) => { S.owned[d.id] = 1; S.learned[d.id] = 1; });
    Object.assign(S.up, { fryer: 1, steamer: 1, stew: 1, cold: 1, plates: 2, porcelain: 0, dishwasher: 1, woks: 2 });
    S.xp = 8000; S.day = 12; S.menuAll = true; S.locs = NM.LOCS.map((_, i) => i); S.iap.pack_harbor = true;
    NMGame.save();
  });
  await p.evaluate(() => { if (NMPlay.stop) NMPlay.stop(); NMGame.startDay(true); });
  await p.waitForFunction(() => { const s = NMPlay.scene(); return s && s.mode === 'day' && s.plates && s.plates.length === 4 && s.st && s.st.time > 0.3; }, null, { timeout: 30000 });

  const plateClip = async (id) => p.evaluate((id) => {
    const s = NMPlay.scene();
    const rec = NM.DISH[id];
    s.switchView((rec.station === 'wok' ? 'wok' : rec.station) || 'wok', true);
    s.paused = true; s.time.timeScale = 0;
    try { s.tweens.killAll(); } catch (e) {}
    s.clearHint && s.clearHint();
    s.plates.forEach((q) => q.dish && s.clearPlate(q));
    s.putOnPlate(s.plates[0], { key: id, ing: rec.ing, season: rec.season, q: '好', tosses: 3, wokhei: false, img: NM.dishImg(rec) });
    try { s.tweens.killAll(); } catch (e) {}
    try { s.glitter && s.glitter.stop(); } catch (e) {}
    (s.children.list || []).slice().forEach((o) => { if (o && o.text && /開店|完美/.test(String(o.text))) o.destroy(); });
    const q = s.plates[0];
    const canvas = s.game.canvas;
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width / s.game.config.width;
    const sy = rect.height / s.game.config.height;
    return {
      x: Math.max(0, rect.x + (q.x - q.pw / 2) * sx - 3),
      y: Math.max(0, rect.y + (q.y - q.ph / 2) * sy - 20),
      width: q.pw * sx + 6,
      height: q.ph * sy + 24,
    };
  }, id);

  for (const t of TARGETS) {
    const clip = await plateClip(t.id);
    await p.screenshot({ path: `${OUT}/zoom3x_pass_${t.name}.png`, clip });
    console.log('pass', t.id);
  }

  await p.evaluate(() => { if (NMPlay.stop) NMPlay.stop(); const b = document.querySelector('[data-act="recipes"]'); if (b) b.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const tab = [...document.querySelectorAll('button')].find((el) => /食譜/.test(el.textContent || ''));
    if (tab) tab.click();
  });
  await p.waitForTimeout(400);

  for (const t of TARGETS) {
    const name = await p.evaluate((id) => (NM.DISH[id] && NM.DISH[id].name) || id, t.id);
    const loc = await p.evaluate((name) => {
      const cards = [...document.querySelectorAll('.card')];
      const card = cards.find((c) => (c.textContent || '').includes(name));
      if (!card) return null;
      card.scrollIntoView({ block: 'center' });
      const dimg = card.querySelector('.dimg');
      if (!dimg) return null;
      const r = dimg.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }, name);
    if (!loc) { console.error('missing recipe', t.id); continue; }
    await p.screenshot({
      path: `${OUT}/zoom3x_recipe_${t.name}.png`,
      clip: { x: Math.max(0, loc.x - 6), y: Math.max(0, loc.y - 6), width: loc.width + 12, height: loc.height + 12 },
    });
    console.log('recipe', t.id);
  }
  await b.close();

  const py = `
from PIL import Image, ImageDraw, ImageFont
import os
OUT = ${JSON.stringify(OUT)}
# clam 4-up pass
names = ['clam_stirfry','clam_basil','clam_steam','clam_soup']
imgs = [Image.open(os.path.join(OUT, f'zoom3x_pass_{n}.png')).convert('RGBA') for n in names]
h = max(i.height for i in imgs)
imgs = [i.resize((int(i.width*h/i.height), h), Image.Resampling.LANCZOS) for i in imgs]
gap=8
w=sum(i.width for i in imgs)+gap*3
sheet=Image.new('RGBA',(w,h),(26,13,8,255))
x=0
for i in imgs:
    sheet.paste(i,(x,0)); x+=i.width+gap
sheet.save(os.path.join(OUT,'zoom3x_pass_clams4.png'))
print('clams4 ok')
# steamer 5-up pass
names = ['steam_lobster','steam_shrimp','steam_squid','steam_crab','clam_steam']
imgs = [Image.open(os.path.join(OUT, f'zoom3x_pass_{n}.png')).convert('RGBA') for n in names]
h = max(i.height for i in imgs)
imgs = [i.resize((int(i.width*h/i.height), h), Image.Resampling.LANCZOS) for i in imgs]
gap=8
w=sum(i.width for i in imgs)+gap*4
sheet=Image.new('RGBA',(w,h),(26,13,8,255))
x=0
for i in imgs:
    sheet.paste(i,(x,0)); x+=i.width+gap
sheet.save(os.path.join(OUT,'zoom3x_pass_steamers5.png'))
print('steamers5 ok')
# stew 4-up pass
names = ['clam_soup','oyster','lamb','lamb_sesame']
imgs = [Image.open(os.path.join(OUT, f'zoom3x_pass_{n}.png')).convert('RGBA') for n in names]
h = max(i.height for i in imgs)
imgs = [i.resize((int(i.width*h/i.height), h), Image.Resampling.LANCZOS) for i in imgs]
gap=8
w=sum(i.width for i in imgs)+gap*3
sheet=Image.new('RGBA',(w,h),(26,13,8,255))
x=0
for i in imgs:
    sheet.paste(i,(x,0)); x+=i.width+gap
sheet.save(os.path.join(OUT,'zoom3x_pass_stew_row.png'))
print('stewrow ok')
`;
  const r = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
  process.stderr.write(r.stderr || '');
  if (r.status) process.exit(r.status);
})().catch((e) => { console.error(e); process.exit(1); });
