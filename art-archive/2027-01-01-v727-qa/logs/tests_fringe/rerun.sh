#!/bin/bash
T=/workspace/qa-ui/v727/tests_fringe
cd /workspace/nmc-ui
while kill -0 1686609 2>/dev/null; do sleep 5; done
export URL=http://127.0.0.1:8765/index.html
run() {
 t=$1; name=$2
 echo "start $name $(date +%T)" >> "$T/status.txt"
 OUT="$T/$t/" node tests/$t.js > "$T/$name.log" 2>&1
 rc=$?
 echo "end $name $rc $(date +%T)" >> "$T/status.txt"
 return $rc
}
if ! grep -q '^end vessel_e2e 0 ' "$T/status.txt"; then
 run vessel_e2e vessel_e2e_rerun
fi
run ui_polish ui_polish_rerun
echo done_rerun >> "$T/status.txt"
