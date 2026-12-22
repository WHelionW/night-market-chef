#!/bin/bash
# v7 測試網頁版（Beta／試玩版）建置：把 docs/（正式版內容）複製到 DEST，只改四件事：
#   1. store-config.js 的 NM_CHANNEL 改成 'test'：保留模擬購買，畫面標示「測試用途，非正式交易」
#   2. index.html 開頭加 localStorage 前綴 nmchef_v7preview__：存檔、收據與正式版分開（同網域 whelionw.github.io）
#   3. sw.js 快取名改成 v7preview-…：不以 nmchef- 開頭，正式版與測試版互相清快取時不會刪到對方
#   4. 右上角「測試版」小標籤（不擋點擊）
# 正式版不需要任何改寫：www/ 與 docs/ 預設就是 'production'。不要拿這支腳本改 docs/beta（v6 試玩版已凍結）。
# 用法：tools/build-test-web.sh ../nmc-preview   （之後在該 repo 自行 commit／push）
set -e; cd "$(dirname "$0")/.."
DEST="$1"; [ -n "$DEST" ] || { echo "usage: build-test-web.sh DEST"; exit 2; }
ABS="$(mkdir -p "$DEST" && cd "$DEST" && pwd)"
case "$ABS" in "$PWD"|"$PWD"/*) echo "拒絕：DEST 不可以在本 repo 裡（docs、docs/beta、www 都不行）"; exit 2;; esac
find "$DEST" -mindepth 1 -maxdepth 1 ! -name .git ! -name README.md ! -name .nojekyll -exec rm -rf {} +
cp -a docs/. "$DEST/"; rm -rf "$DEST/beta"
python3 - "$DEST" <<'PY'
import sys, re
d = sys.argv[1]
p = f'{d}/js/store-config.js'; s = open(p).read()
a = "Object.defineProperty(window, 'NM_CHANNEL', { value: 'production',"
assert s.count(a) == 1, 'store-config.js 找不到 NM_CHANNEL'
open(p, 'w').write(s.replace(a, a.replace("'production'", "'test'")))
p = f'{d}/sw.js'; s = open(p).read()
s, n = re.subn(r"const VER = 'nmchef-([^']+)';", r"const VER = 'v7preview-nmchef-\1';   // 測試版專用快取名", s)
assert n == 1, 'sw.js 找不到 VER'
open(p, 'w').write(s)
p = f'{d}/index.html'; s = open(p).read()
pre = """<script>
(function () {   // 測試版：localStorage 一律加前綴，存檔與收據不會跟正式版混在一起
  try {
    var P = 'nmchef_v7preview__', S = Storage.prototype;
    var g = S.getItem, s = S.setItem, r = S.removeItem;
    S.getItem = function (k) { return this === window.localStorage ? g.call(this, P + k) : g.call(this, k); };
    S.setItem = function (k, v) { return this === window.localStorage ? s.call(this, P + k, v) : s.call(this, k, v); };
    S.removeItem = function (k) { return this === window.localStorage ? r.call(this, P + k) : r.call(this, k); };
    window.NM_PREVIEW = 'v7';
  } catch (e) {}
})();
<\/script>
"""
i = s.index('<head>') + len('<head>\n')
s = s[:i] + pre + s[i:]
badge = '<div id="test-badge" style="position:fixed;right:6px;top:calc(env(safe-area-inset-top,0px) + 3px);z-index:9999;pointer-events:none;background:#168c46;color:#fff;font:700 11px/1 sans-serif;padding:3px 7px;border-radius:4px;opacity:.92">測試版</div>\n'
s = re.sub(r'(<body[^>]*>\n)', lambda m: m.group(1) + badge, s, count=1)
assert 'test-badge' in s and 'nmchef_v7preview__' in s
open(p, 'w').write(s)
PY
grep -q "value: 'test'" "$DEST/js/store-config.js"
echo "test web built in $DEST (NM_CHANNEL=test)"
