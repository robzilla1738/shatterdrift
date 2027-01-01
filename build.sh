#!/bin/sh
# Compiles Shatterdrift to WebAssembly, then gathers the page into dist/.
set -e
cd "$(dirname "$0")"
. ./env.sh
mkdir -p release
blood build shatterdrift --emit cdylib --target wasm32-unknown-unknown -o release/shatterdrift.wasm
rm -f release/shatterdrift.html
sh gather.sh
