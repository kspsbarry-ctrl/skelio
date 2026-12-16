#!/bin/bash
# 產生正式版用的壓縮檔（index.html 載入的是 .min 檔）
#   game.js  → game.min.js   game.css → game.min.css
#   lib/three/GLTFLoader.js + DRACOLoader.js + RoomEnvironment.js → lib/three/loaders.min.js
# 改了 game.js / game.css 之後要跑一次：  bash build.sh
set -e
cd "$(dirname "$0")"
ES="npx --yes esbuild@0.24.0"
$ES game.js --minify --target=es2019 --legal-comments=none --log-level=warning --outfile=game.min.js
$ES i18n.js --minify --target=es2019 --legal-comments=none --log-level=warning --outfile=i18n.min.js
$ES game.css --minify --log-level=warning --outfile=game.min.css
cat lib/three/GLTFLoader.js lib/three/DRACOLoader.js lib/three/RoomEnvironment.js | $ES --minify --target=es2019 --legal-comments=none --log-level=warning > lib/three/loaders.min.js
echo "built: $(stat -c%s game.min.js) $(stat -c%s game.min.css) $(stat -c%s lib/three/loaders.min.js)"
