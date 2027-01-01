#!/bin/sh
# Puts the compiled game and its page together in dist/. Needs no compiler.
set -e
cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist
cp release/shatterdrift.wasm dist/
v=$(cat release/shatterdrift.wasm web/*.js web/index.html | cksum | cut -d' ' -f1)
sed -e "s/{v}/$v/g" -e '/^{mixer.js}$/{r web/mixer.js
d
}' -e '/^{host.js}$/{r web/host.js
d
}' web/index.html > dist/index.html
