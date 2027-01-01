#!/bin/sh
# Lands your files in the shared project if the whole still compiles. usage, from your private copy: sh tools/land.sh "message" file ...
set -e
R=/home/user/shatterdrift; W="$(pwd)"; S=/tmp/claude-0/s/709440207132/scratchpad/stage; msg=$1; shift
[ "$W" != "$R" ] || { echo "run this from your private copy"; exit 1; }
exec 9>/tmp/claude-0/s/709440207132/scratchpad/land.lock; flock 9
mkdir -p $S; rm -rf $S/src $S/web $S/tools; git -C $R archive HEAD | tar x -C $S
for f in "$@"; do mkdir -p "$S/$(dirname $f)"; cp "$W/$f" "$S/$f"; done
cd $S; . ./env.sh; if ! blood check --all-errors > $S.log 2>&1; then echo "NOT LANDED: with everyone's latest work it does not compile"; head -60 $S.log; exit 1; fi
cd $R; for f in "$@"; do mkdir -p "$(dirname $f)"; cp "$W/$f" "$f"; git add "$f"; done
git commit -q -m "$msg

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01CzvG3QGkLfG4c3At9S1vaa" && echo "landed $(git log -1 --format=%h)"
