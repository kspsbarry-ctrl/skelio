#!/bin/bash
# 素樞 SKELIO 自動測試（Playwright + 無頭 Chromium）
#   bash tests/run.sh            跑全部
#   bash tests/run.sh smoke room 只跑指定的
# 需要：node、playwright（npm i -D playwright 或全域安裝）。截圖輸出在 tests/out/。
set -u
cd "$(dirname "$0")"
ROOT=$(cd .. && pwd)
mkdir -p out/ux
if ! curl -s -o /dev/null http://localhost:8123/; then
  (cd "$ROOT" && python3 -m http.server 8123 >/dev/null 2>&1 &) ; sleep 1
fi
ALL="smoke taiwan room breed lighttrap quiz-sumo pin-guide explore cabinet-cards dex-content backup english memory"
LIST=${*:-$ALL}
fail=0
for t in $LIST; do
  printf '%-14s ' "$t"
  out=$(cd out && timeout 300 node ../$t.js ip13 2>&1 | tail -1)
  echo "$out"
  case "$out" in *"[]"*|*" 0"|0) ;; *) fail=1;; esac
done
exit $fail
