// 分享卡多組資料渲染：URL=… OUT=dir/ TAG=before|after node tests/v6share.js
const { chromium } = require('playwright-core'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: require('./chrome_path'), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 }, serviceWorkers: 'block' })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.URL || 'http://localhost:8765/index.html'); await p.waitForFunction(() => window.NMShare && window.NM);
  const cases = [['S', 5, 'kf_crab', ['azhong', 'xiulan']], ['A', 3, 'hardclam_basil', ['haibo']], ['B', 1, 'f_shrimp_pepsalt', []], ['C', 0, 'st_oyster', ['luo', 'dege', 'akai']], ['D', 2, 'rice_squid_basil', ['xiaofang']], ['S', 4, 'kf_sanbei', ['lin', 'azhe']]];
  for (const [i, [g, loc, dish, regs]] of cases.entries()) {
    const data = await p.evaluate(async ([g, loc, dish, regs]) => {
      const grade = NM.RATING.grades.find((x) => x.g === g) || NM.RATING.grades[0];
      const okDish = NM.DISH[dish] ? dish : Object.keys(NM.DISH)[3];
      const x = { cfg: { day: 23, loc: NM.LOCS[Math.min(loc, NM.LOCS.length - 1)] }, earned: 12840, rt: { grade, score: 92, tips: [] }, r: { wokhei: 9, perfect: 14, dishStats: { [okDish]: { n: 7, perfect: 5 } }, regVisits: regs.filter((id) => NM.REGULARS.find((q) => q.id === id)).map((id) => ({ id })) } };
      const { blob } = await NMShare.makeShareCard(x);
      return await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
    }, [g, loc, dish, regs]);
    fs.writeFileSync(`${process.env.OUT}${process.env.TAG}_card${i + 1}_${g}.png`, Buffer.from(data.split(',')[1], 'base64'));
  }
  console.log('pageErrors', errs.length, errs.slice(0, 3)); await b.close();
})();
