#!/bin/bash
cd /workspace/qa-ui/v722
for spec in "0 1" "1 1,2" "2 1,2,3,4" "3 1,2,3,4,5,6"; do set -- $spec; for m in browse eat order; do for n in $(echo $2 | tr , ' '); do f=lv$1_n${n}_$m; if [ -f $f.png ] && [ $f.png -nt /workspace/nmc-ui/www/js/play.js ]; then continue; fi; node shot.js $1 $f $m $n,$n,$n > $f.log 2>&1; done; done; done
for nt in 4 5; do for lv in 0 1 2 3; do for m in eat order browse; do f=t${nt}_lv${lv}_max_$m; if [ -f $f.png ] && [ $f.png -nt /workspace/nmc-ui/www/js/play.js ]; then continue; fi; NT=$nt node shot.js $lv $f $m > $f.log 2>&1; done; done; done
echo DONE
