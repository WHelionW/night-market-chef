// node tools/release.js 6.4.0，組合場景並同步正式版，保留獨立的 docs/beta。
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
process.chdir(path.join(__dirname, '..'));
const v = process.argv[2];
if (!/^\d\.\d\.\d$/.test(v)) throw Error('Expected x.y.z');
const av = v.replaceAll('.', '');
function update(file, transform) {
  fs.writeFileSync(file, transform(fs.readFileSync(file, 'utf8')));
}
for (const f of ['www/index.html','www/css/style.css']) update(f, s => s.replace(/\?v=\d+/g, '?v=' + av));
for (const f of ['tests/v6cold_labels.js','tests/vessel_e2e.js']) update(f, s => s.replace(/(asset !== '|ASSET_V not )\d+/g, '$1' + av));
update('www/js/data.js', s => s.replace(/ASSET_V = '\d+'/, "ASSET_V = '" + av + "'"));
update('www/sw.js', s => s.replace(/nmchef-v[\d-]+/, 'nmchef-v' + v.replaceAll('.', '-')).replace(/const AV = '\d+'/, "const AV = '" + av + "'"));
update('android/app/build.gradle', s => s.replace(/versionName "[\d.]+"/, 'versionName "' + v + '"'));
update('ios/App/App.xcodeproj/project.pbxproj', s => s.replace(/MARKETING_VERSION = [\d.]+;/g, 'MARKETING_VERSION = ' + v + ';'));
for (const f of ['package.json','package-lock.json']) update(f, s => {
  const json = JSON.parse(s);
  json.version = v;
  if (json.packages) json.packages[''].version = v;
  return JSON.stringify(json, null, 2) + '\n';
});
cp.execFileSync('sh', ['tools/build-play.sh'], {stdio:'inherit'});
fs.cpSync('www', 'docs', {recursive:true});
cp.execFileSync(process.execPath, ['tests/version_sync.js'], {stdio:'inherit'});
