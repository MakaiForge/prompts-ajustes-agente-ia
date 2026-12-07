#!/usr/bin/env bash
set -euo pipefail
ROOT="${MAKAICODE_PORTABLE_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"
BASE="${MAKAICODE_TOOLS_DIR:-$ROOT/runtime/tools}"
DEFAULT="$BASE/.local/share/makai_coder/extras"
EXTRAS="${MAKAICODE_EXTRAS_HOME:-$DEFAULT}"
[ -f "$EXTRAS/bin/aleph-mcp.sh" ] || EXTRAS="$DEFAULT"
export MAKAICODE_EXTRAS_HOME="$EXTRAS"
if [ ! -f "$EXTRAS/bin/aleph-mcp.sh" ]; then
  echo "aleph-mcp: extras ausente em $EXTRAS (reinstale as ferramentas do MakaiCode)" >&2
  exit 69
fi
exec bash "$EXTRAS/bin/aleph-mcp.sh" "$@"
