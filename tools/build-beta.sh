#!/bin/bash
# v6 試玩版：把 www 複製到 $1（例如 ../nmc-v532/docs/beta），改成獨立存檔、不註冊 service worker、加「試玩版」標籤
set -e; cd "$(dirname "$0")/.."
DEST="${1:?usage: build-beta.sh DEST}"
rm -rf "$DEST"; mkdir -p "$DEST"; cp -a www/. "$DEST/"; rm -f "$DEST/sw.js"
python3 - "$DEST" <<'PY'
import sys, re
d = sys.argv[1]
p = f'{d}/js/meta.js'; s = open(p).read()
assert "const KEY = 'nmchef_save_v3';" in s
s = s.replace("const KEY = 'nmchef_save_v3';", "const KEY = 'nmchef_save_v6beta';   // 試玩版獨立存檔，不動正式版")
open(p, 'w').write(s)
p = f'{d}/index.html'; s = open(p).read()
s = s.replace('<title>台式熱炒王</title>', '<title>台式熱炒王 試玩版</title>')
i = s.index("  if ('serviceWorker' in navigator && !isNativeCap()) {"); j = s.index('})();\n</script>\n</body>')
s = s[:i] + "  // 試玩版：不註冊 service worker（不碰正式版快取）\n" + s[j:]
badge = '<div id="beta-badge" style="position:fixed;right:6px;top:calc(env(safe-area-inset-top,0px) + 3px);z-index:9999;pointer-events:none;background:#168c46;color:#fff;font:700 11px/1 sans-serif;padding:3px 7px;border-radius:4px;box-shadow:0 0 0 1.5px #fff,0 2px 6px rgba(0,0,0,.5);opacity:.92">試玩版 v6</div>\n'
s = s.replace('<body data-theme="lantern">\n', '<body data-theme="lantern">\n' + badge, 1)
assert 'beta-badge' in s and 'serviceWorker.register' not in s
open(p, 'w').write(s)
PY
# 試玩版自己的快取版本號（沒有 SW，靠網址 ?v= 讓瀏覽器拿新檔）
BV="${BETA_V:-6b3}"
grep -rl "v=534" "$DEST" --include=*.html --include=*.css --include=*.js | xargs sed -i "s/v=534/v=$BV/g"
sed -i "s/NM.ASSET_V = '534'/NM.ASSET_V = '$BV'/" "$DEST/js/data.js"
grep -q "NM.ASSET_V = '$BV'" "$DEST/js/data.js"
echo "beta built in $DEST (v=$BV)"
