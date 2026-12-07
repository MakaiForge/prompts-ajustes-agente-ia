#!/usr/bin/env bash
set -euo pipefail
ROOT="${MAKAICODE_PORTABLE_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"
BASE="${MAKAICODE_TOOLS_DIR:-$ROOT/runtime/tools}"
DEFAULT="$BASE/.local/share/makai_coder/extras"
EXTRAS="${MAKAICODE_EXTRAS_HOME:-$DEFAULT}"
[ -f "$EXTRAS/gsd/bin/gsd-mcp-server.js" ] || EXTRAS="$DEFAULT"
export MAKAICODE_EXTRAS_HOME="$EXTRAS"
if [ ! -f "$EXTRAS/gsd/bin/gsd-mcp-server.js" ]; then
  echo "gsd-mcp: extras ausente em $EXTRAS (reinstale as ferramentas do MakaiCode)" >&2
  exit 69
fi
exec env BUN_BE_BUN=1 /usr/bin/bun "$EXTRAS/gsd/bin/gsd-mcp-server.js" "$@"
