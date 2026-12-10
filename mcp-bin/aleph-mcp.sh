#!/usr/bin/env bash
set -euo pipefail
# Self-locating wrapper for an MCP "extras" bundle entry (aleph-mcp, gsd-mcp).
# The real bundles live at <DATA>/mcps/extras/bin (aleph-mcp.js, gsd-mcp.js); this file is
# copied into several dirs (mcp-bin/, scripts/mcp-bin/, scripts/local/mcp-bin/), so every path
# is derived from MAKAICODE_DATA_DIR instead of assuming a fixed depth from the repo root.
NAME="$(basename "${BASH_SOURCE[0]}")"
BASE_NAME="${NAME%.sh}"
ROOT="${MAKAICODE_PORTABLE_ROOT:-}"
DH="${MAKAICODE_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/makai}"

CANDIDATES=()
if [ -n "${MAKAICODE_EXTRAS_HOME:-}" ]; then CANDIDATES+=("$MAKAICODE_EXTRAS_HOME"); fi
CANDIDATES+=("$DH/mcps/extras" "$DH/extras")
if [ -n "${MAKAICODE_TOOLS_DIR:-}" ]; then CANDIDATES+=("$MAKAICODE_TOOLS_DIR/mcps/extras" "$MAKAICODE_TOOLS_DIR/extras"); fi
if [ -n "$ROOT" ]; then CANDIDATES+=("$ROOT/runtime/tools/mcps/extras" "$ROOT/.local/share/makai_coder/extras"); fi

EXTRAS=""
for c in "${CANDIDATES[@]}"; do
  if [ -f "$c/bin/$BASE_NAME.js" ] || [ -x "$c/bin/$BASE_NAME" ] || [ -f "$c/bin/$BASE_NAME.sh" ]; then
    EXTRAS="$c"
    break
  fi
done

if [ -z "$EXTRAS" ]; then
  echo "$NAME: extras ausente (procurei: ${CANDIDATES[*]}) (reinstale as ferramentas do MakaiCode)" >&2
  exit 69
fi
export MAKAICODE_EXTRAS_HOME="$EXTRAS"

if [ -f "$EXTRAS/bin/$BASE_NAME.js" ]; then
  exec "${MAKAICODE_BUN:-bun}" run "$EXTRAS/bin/$BASE_NAME.js" "$@"
elif [ -x "$EXTRAS/bin/$BASE_NAME" ]; then
  exec "$EXTRAS/bin/$BASE_NAME" "$@"
else
  exec bash "$EXTRAS/bin/$BASE_NAME.sh" "$@"
fi
