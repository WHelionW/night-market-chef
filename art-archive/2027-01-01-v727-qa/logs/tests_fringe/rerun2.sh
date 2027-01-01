#!/bin/bash
T=/workspace/qa-ui/v727/tests_fringe
cd /workspace/nmc-ui
echo "start ui_polish_rerun2 $(date +%T)" >> "$T/status.txt"
URL=http://127.0.0.1:8765/index.html OUT="$T/ui_polish_rerun2/" node tests/ui_polish.js > "$T/ui_polish_rerun2.log" 2>&1
rc=$?
echo "end ui_polish_rerun2 $rc $(date +%T)" >> "$T/status.txt"
