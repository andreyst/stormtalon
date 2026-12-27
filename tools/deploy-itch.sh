#!/bin/sh
# Pushes the game to itch.io as an HTML5 build:   tools/deploy-itch.sh
#
#   Target    andreyst/stormtalon (override with ITCH_TARGET=user/game)
#   Channel   main. Keep the name: a new channel would add a second upload to the page, not replace this one.
#   Uploads   public/ as it is (butler pushes the directory, and only what changed since the last push).
#   Version   the VERSION file, a plain counter. This script adds one to it when the push succeeds;
#             commit the file afterwards.
#
# butler logs in from ~/.config/itch/butler_creds (`butler login`, once per machine).
#
# The page itself is set up by hand on itch.io, once: kind of project HTML; on the uploaded build tick
# "This file will be played in the browser"; embed 1280 x 720 with the fullscreen button, "mobile
# friendly" and landscape. butler cannot create the page: it has to exist before the first push.
#
# itch serves a build from a sub-folder (html-classic.itch.zone/html/<id>/), so every path in the
# game is relative. Limits for an HTML5 build: 1000 files, 500 MB unpacked, 200 MB a file.
set -e
cd "$(dirname "$0")/.."
TARGET=${ITCH_TARGET:-andreyst/stormtalon}

[ -f public/index.html ] || { echo "public/index.html is missing"; exit 1; }
files=$(find public -type f | wc -l); mb=$(du -sm public | cut -f1)
echo "public/: $files files, $mb MB"
[ "$files" -le 1000 ] || { echo "more than 1000 files: itch will refuse the build"; exit 1; }
[ "$mb" -le 500 ] || { echo "more than 500 MB: itch will refuse the build"; exit 1; }
if grep -rnE "(src|href)=\"/|from '/|fetch\('/" public/index.html public/src; then echo "absolute paths above would break on itch"; exit 1; fi
if [ -n "$(git status --porcelain public)" ]; then echo "public/ has uncommitted changes: commit first, so the build matches a commit"; exit 1; fi

next=$(( $(cat VERSION) + 1 ))
butler push public "$TARGET:main" --userversion "$next"
echo "$next" > VERSION
butler status "$TARGET"
echo "Pushed build $next ($(git rev-parse --short HEAD)). Commit VERSION."
