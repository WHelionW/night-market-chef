  if (process.env.FEET) { const ft = await p.evaluate(async () => {
    const s = NMPlay.scene();
    const load = (k) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = 'assets/' + k + '.webp'; });
    const cache = {};
    const opaqueBottom = async (key) => { if (cache[key]) return cache[key]; const im = await load(key); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let bot = -1; for (let y = c.height - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { bot = y; break; } return (cache[key] = { bot: bot + 1, h: c.height }); };
    const timg = s.children.list.find(o => o.texture && /^tbl/.test(o.texture.key));
    const tb = await opaqueBottom(timg.texture.key);
    const tableBottom = timg.y - timg.displayHeight * (1 - tb.bot / tb.h);
    const rows = [];
    for (const t of s.tables) { const pt = t.party; if (!pt) continue; for (const m of pt.members) { const ob = await opaqueBottom(m.texture.key); const soles = m.y - m.displayHeight * (1 - ob.bot / ob.h); rows.push({ t: t.i, c: m.charId, pose: m.texture.key.split('_').pop(), soles: +soles.toFixed(1), tableBottom: +tableBottom.toFixed(1), diff: +(soles - tableBottom).toFixed(1) }); } }
    return { tex: timg.texture.key, nT: s.tables.length, rows };
  }); console.log('FEET', JSON.stringify(ft)); }
