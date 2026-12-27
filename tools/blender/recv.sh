#!/bin/sh
# recv.sh: collect flyC_*.tar bundles dropped from the laptop and put models, previews and build
# scripts where they belong.
cd "$(dirname "$0")"
inbox=../cache/inbox; tmp=../cache/flyC; mkdir -p "$tmp"
tailscale file get --wait=false --conflict=overwrite "$inbox/" 2>/dev/null
for t in "$inbox"/flyC_*.tar; do
  [ -f "$t" ] || continue
  tar xf "$t" -C "$tmp" && rm "$t"
done
find "$tmp" -name "._*" -delete
for f in $(find "$tmp" -type f); do
  case "$f" in
    *.glb) mv "$f" ../../public/assets/models/ ;;
    *.jpg) mv "$f" preview/ ;;
    *.py) mv "$f" . ;;
    *.json|*.log) mv "$f" "$tmp/../" 2>/dev/null ;;
  esac
done
node ../models-index.mjs
