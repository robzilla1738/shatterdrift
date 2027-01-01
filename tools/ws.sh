#!/bin/sh
# A private copy of the project to work in: sh tools/ws.sh <name>. Run it again, naming the files you are changing,
# to pull in what others have landed while keeping yours.  usage: sh tools/ws.sh <name> [file ...]
set -e
R=/home/user/shatterdrift; B=/tmp/claude-0/s/709440207132/scratchpad; N=$1; W=$B/w/$N; K=$B/keep/$N; O=$B/base/$N; shift
mkdir -p "$W" "$O"; rm -rf "$K"; mkdir -p "$K/w" "$K/o"
for f in "$@"; do d=$(dirname "$f"); if [ -f "$W/$f" ]; then mkdir -p "$K/w/$d" "$K/o/$d"; cp "$W/$f" "$K/w/$f"; if [ -f "$O/$f" ]; then cp "$O/$f" "$K/o/$f"; fi; fi; done
rm -rf "$W/src" "$W/web" "$W/tools" "$O/src" "$O/web" "$O/tools"
git -C $R archive HEAD | tar x -C "$W"; git -C $R archive HEAD | tar x -C "$O"
# What your files were based on is remembered, so landing can merge with what others changed since.
cp -r "$K/w/." "$W/"; cp -r "$K/o/." "$O/"; echo "$W"
