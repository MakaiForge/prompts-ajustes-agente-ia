#!/usr/bin/env bash
set -euo pipefail
# Self-locating: this file is copied into several directories (mcp-bin/, scripts/local/mcp-bin/,
# .../local/mcp-bin/), so it must not assume a fixed depth from the repo root.
NAME="$(basename "${BASH_SOURCE[0]}")"
ROOT="${MAKAICODE_PORTABLE_ROOT:-}"
BASE="${MAKAICODE_TOOLS_DIR:-${ROOT:+$ROOT/runtime/tools}}"
[ -n "$BASE" ] || BASE="${MAKAICODE_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/makai}"
DEFAULT="$BASE/.local/share/makai_coder/extras"
EXTRAS="${MAKAICODE_EXTRAS_HOME:-$DEFAULT}"
[ -f "$EXTRAS/bin/$NAME" ] || EXTRAS="$DEFAULT"
export MAKAICODE_EXTRAS_HOME="$EXTRAS"
if [ ! -f "$EXTRAS/bin/$NAME" ]; then
  echo "$NAME: extras ausente em $EXTRAS (reinstale as ferramentas do MakaiCode)" >&2
  exit 69
fi
exec bash "$EXTRAS/bin/$NAME" "$@"
