#!/bin/bash
cd /workspace/nmc-ui
T=/workspace/qa-ui/v727/tests_fringe
export URL=http://127.0.0.1:8765/index.html
for t in static_check version_sync ui_polish v7_lineup v6cold_labels interactions counter_edges vessel_e2e; do
 mkdir -p "$T/$t"
 echo "start $t $(date +%T)" >> "$T/status.txt"
 OUT="$T/$t/" node tests/$t.js > "$T/$t.log" 2>&1
 rc=$?
 echo "end $t $rc $(date +%T)" >> "$T/status.txt"
done
echo done >> "$T/status.txt"
