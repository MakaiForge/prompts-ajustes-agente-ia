#!/usr/bin/env bash
set -euo pipefail
# Package MCP/component dirs into per-pack zips + manifest fragment (Linux/Windows targets).
# Usage: scripts/package-mcp-packs.sh [assets/mcps] [out-dir]
SRC=${1:-packages/cli/assets/mcps}
OUT=${2:-dist/mcp-packs}
VER=${MAKAI_PACK_VERSION:-0.0.1}
mkdir -p "$OUT"
if [ ! -d "$SRC" ]; then echo "missing $SRC" >&2; exit 1; fi
for d in "$SRC"/*; do
  [ -d "$d" ] || continue
  name=$(basename "$d")
  zip="$OUT/mcp-${name}-${VER}.zip"
  echo "pack $name -> $zip"
  (cd "$SRC" && zip -qr "../$(realpath --relative-to="$SRC" "$zip" 2>/dev/null || echo "$PWD/../$zip")" "$name") || (cd "$SRC" && zip -qr "$OLDPWD/$zip" "$name")
done
echo "done: $OUT"
