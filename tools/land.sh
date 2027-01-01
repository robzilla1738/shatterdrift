#!/bin/sh
# Lands your files in the shared project if the whole still compiles. If someone else changed a file since you took it, the two
# are merged line by line; a clash is refused and shown.  usage, from your private copy: sh tools/land.sh "message" file ...
set -e
R=/home/user/shatterdrift; B=/tmp/claude-0/s/709440207132/scratchpad; W="$(pwd)"; S=$B/stage; O=$B/base/$(basename "$W"); msg=$1; shift
[ "$W" != "$R" ] || { echo "run this from your private copy"; exit 1; }
exec 9>$B/land.lock; flock 9
mkdir -p $S; rm -rf $S/src $S/web $S/tools; git -C $R archive HEAD | tar x -C $S
for f in "$@"; do mkdir -p "$S/$(dirname $f)"
  if [ -f "$S/$f" ] && [ -f "$O/$f" ] && ! cmp -s "$S/$f" "$O/$f"; then
    cp "$W/$f" "$S/.mine"; if ! git merge-file -L yours -L base -L landed "$S/.mine" "$O/$f" "$S/$f"; then echo "NOT LANDED: $f was changed by someone else in the same lines:"; grep -n '^<<<<<<<\|^=======\|^>>>>>>>' "$S/.mine"; cp "$S/.mine" "$W/$f.clash"; echo "see $f.clash; fix your file, run ws.sh, land again"; exit 1; fi
    cp "$S/.mine" "$S/$f"; echo "merged $f with others' changes"
  else cp "$W/$f" "$S/$f"; fi; done
cd $S; . ./env.sh; if ! blood check --all-errors > $S.log 2>&1; then echo "NOT LANDED: with everyone's latest work it does not compile"; head -60 $S.log; exit 1; fi
cd $R; for f in "$@"; do mkdir -p "$(dirname $f)" "$O/$(dirname $f)"; cp "$S/$f" "$f"; cp "$S/$f" "$W/$f"; cp "$S/$f" "$O/$f"; git add "$f"; done
git commit -q -m "$msg

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01CzvG3QGkLfG4c3At9S1vaa" && echo "landed $(git log -1 --format=%h)"
