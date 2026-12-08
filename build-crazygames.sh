#!/usr/bin/env bash
# Construit la version CrazyGames du jeu dans dist/crazygames/ + dist/le-loup-crazygames.zip
# Même game.js et style.css que Playgama ; seul index.html change : le SDK CrazyGames v3 remplace Playgama Bridge.
set -euo pipefail
cd "$(dirname "$0")"
OUT=dist/crazygames
rm -rf "$OUT" dist/le-loup-crazygames.zip
mkdir -p "$OUT"
cp game.js style.css "$OUT"/
sed -e 's#<!-- Playgama Bridge.*-->#<!-- CrazyGames SDK v3 : chargé en premier, avant tout le reste du jeu -->#' \
    -e 's#<script src="playgama-bridge.js"></script>#<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>#' \
    index.html > "$OUT/index.html"
grep -q 'crazygames-sdk-v3.js' "$OUT/index.html" || { echo "SDK CrazyGames absent de index.html" >&2; exit 1; }
if grep -qi 'playgama' "$OUT/index.html"; then echo "Mention de Playgama restante dans index.html" >&2; exit 1; fi
(cd "$OUT" && zip -q -9 ../le-loup-crazygames.zip index.html game.js style.css)
echo "OK : $OUT et dist/le-loup-crazygames.zip"
