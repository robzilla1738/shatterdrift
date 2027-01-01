#!/bin/sh
# A private copy of the project to work in: sh tools/ws.sh <name>. Run it again, naming the files you are changing,
# to pull in what others have landed while keeping yours.  usage: sh tools/ws.sh <name> [file ...]
set -e
R=/home/user/shatterdrift; B=/tmp/claude-0/s/709440207132/scratchpad; W=$B/w/$1; K=$B/keep/$1; shift
mkdir -p "$W"; rm -rf "$K"; mkdir -p "$K"
for f in "$@"; do if [ -f "$W/$f" ]; then mkdir -p "$K/$(dirname $f)"; cp "$W/$f" "$K/$f"; fi; done
rm -rf "$W/src" "$W/web" "$W/tools"; git -C $R archive HEAD | tar x -C "$W"; cp -r "$K/." "$W/"; echo "$W"
