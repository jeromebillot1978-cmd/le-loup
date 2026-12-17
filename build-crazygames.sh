#!/usr/bin/env bash
# Construit les versions CrazyGames du jeu dans dist/ :
#  - le-loup-crazygames-basic.zip : Basic Launch (CrazyGames y désactive les pubs → aucun bouton « ▶ pub »)
#  - le-loup-crazygames-full.zip  : Full Launch, avec pubs récompensées et midgame
# Même game.js et style.css que Playgama ; seul index.html change : le SDK CrazyGames v3 remplace Playgama Bridge.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf dist/crazygames* dist/le-loup-crazygames*.zip
build() { # $1 = basic|full
  local OUT="dist/crazygames-$1" FLAG=""
  [ "$1" = basic ] && FLAG='<script>window.LOUP_NO_ADS = true;</script>'
  mkdir -p "$OUT"
  cp game.js style.css "$OUT"/
  [ -d img ] && cp -r img "$OUT"/
  sed -e 's#<!-- Playgama Bridge.*-->#<!-- CrazyGames SDK v3 : chargé en premier, avant tout le reste du jeu -->#' \
      -e "s#<script src=\"playgama-bridge.js\"></script>#<script src=\"https://sdk.crazygames.com/crazygames-sdk-v3.js\"></script>${FLAG}#" \
      index.html > "$OUT/index.html"
  grep -q 'crazygames-sdk-v3.js' "$OUT/index.html" || { echo "SDK CrazyGames absent de index.html" >&2; exit 1; }
  if grep -qi 'playgama' "$OUT/index.html"; then echo "Mention de Playgama restante dans index.html" >&2; exit 1; fi
  (cd "$OUT" && zip -q -9 -r "../le-loup-crazygames-$1.zip" index.html game.js style.css $( [ -d img ] && echo img ))
}
build basic; build full
echo "OK : dist/le-loup-crazygames-basic.zip et dist/le-loup-crazygames-full.zip"
