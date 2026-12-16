#!/bin/sh
# 把 tools/play-src/p1..p7.js（p7 插在 p6 的「對外介面」之前） 依序串成 www/js/play.js（Phaser 遊戲場景）
out=${1:-../../www/js/play.js}
cd "$(dirname "$0")/play-src" && { cat p1.js p2.js p3.js p4.js p5.js; awk '/對外介面/ && !d { while ((getline l < "p7.js") > 0) print l; while ((getline l < "p8.js") > 0) print l; while ((getline l < "p9.js") > 0) print l; d=1 } { print }' p6.js; } > "$out" && node --check "$out" && echo "play.js OK"
