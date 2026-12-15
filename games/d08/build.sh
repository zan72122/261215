#!/usr/bin/env bash
# game.js を作り直す：three.js r187 と esbuild を一時フォルダに入れ、src/ を 1 ファイルに束ねる
set -euo pipefail
cd "$(dirname "$0")"
DEPS="${BUILD_DEPS:-${TMPDIR:-/tmp}/d08-build}"
if [ ! -d "$DEPS/node_modules/three" ] || [ ! -x "$DEPS/node_modules/.bin/esbuild" ]; then
  mkdir -p "$DEPS"
  (cd "$DEPS" && npm init -y >/dev/null && npm i --no-audit --no-fund three@0.187.0 esbuild@0.28.2 >/dev/null)
fi
NODE_PATH="$DEPS/node_modules" "$DEPS/node_modules/.bin/esbuild" src/main.js \
  --bundle --format=esm --minify --target=es2020,safari15 --legal-comments=none --outfile=game.js
