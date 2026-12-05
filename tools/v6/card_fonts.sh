#!/bin/bash
# 分享卡字型：Noto Sans CJK TC Bold（SIL OFL 1.1）只取卡片會出現的字 → www/assets/fonts/card_sans.woff2
# 菜名、常客、店面、評語、金句有改時重跑：bash tools/v6/card_fonts.sh
set -e; cd "$(dirname "$0")/../.."
node -e "
global.window=global; require('./www/js/data.js'); const D=window.NM; const fs=require('fs');
const m=fs.readFileSync('www/js/meta.js','utf8'); const QUOTES=eval('('+m.match(/const QUOTES = (\{[\s\S]*?\});/)[1]+')');
const quotes=Object.values(QUOTES).flat().join('');
const fixed='台式熱炒王第天評分營業額鑊氣次完美出菜道今日招牌賣出常客來訪0123456789\$,.·:：、「」！？%+-×()（）SABCD★ 　';
const uniq=(s)=>[...new Set(s.split(''))].join('');
fs.writeFileSync('/tmp/card_sans.txt', uniq(D.DISHES.map(d=>d.name).join('')+D.REGULARS.map(r=>r.name).join('')+D.LOCS.map(l=>l.name).join('')+D.RATING.grades.map(g=>g.text).join('')+quotes+fixed));"
pyftsubset /usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc --font-number=3 --text-file=/tmp/card_sans.txt --flavor=woff2 --output-file=www/assets/fonts/card_sans.woff2
ls -la www/assets/fonts/card_sans.woff2
