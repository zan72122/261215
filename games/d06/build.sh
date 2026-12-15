#!/bin/sh
# src/main.js を three.js と一緒に1ファイル(game.js)へまとめる。
# 使い方: NODE_PATH=<three と esbuild を入れた node_modules> sh build.sh
cd "$(dirname "$0")"
ESBUILD="${ESBUILD:-$NODE_PATH/.bin/esbuild}"
"$ESBUILD" src/main.js --bundle --minify --format=iife --target=es2020 --outfile=game.js
