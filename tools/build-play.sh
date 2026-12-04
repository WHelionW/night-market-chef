#!/bin/sh
# 把 tools/play-src/p1..p6.js 依序串成 www/js/play.js（Phaser 遊戲場景）
cd "$(dirname "$0")/play-src" && cat p1.js p2.js p3.js p4.js p5.js p6.js > ../../www/js/play.js && node --check ../../www/js/play.js && echo "play.js OK"
