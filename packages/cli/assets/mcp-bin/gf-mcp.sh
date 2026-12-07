#!/usr/bin/env bash
set -euo pipefail
CONFIG="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
DH="${MAKAICODE_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/makai_coder}"
CH="${MAKAICODE_CONFIG_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/opencode}"
TOOLS="${MAKAICODE_TOOLS_DIR:-$DH}"
SCRIPT=""
for BASE in "$CONFIG" "$CH" "$DH"; do
  for DIRECTORY in skills skill; do
    CANDIDATE="$BASE/$DIRECTORY/gf-server-toolkit/scripts/gf_mcp.py"
    if [ -f "$CANDIDATE" ]; then SCRIPT="$CANDIDATE"; break 2; fi
  done
done
# fallback: look for gf_mcp.py inside embedded grandfantasia payload
if [ -z "$SCRIPT" ]; then
  for CANDIDATE in \
    "$DH/mcps/grandfantasia/tools/gf_mcp.py" \
    "$DH/mcps/grandfantasia/gf_mcp.py" \
    "$DH/grandfantasia/tools/gf_mcp.py" \
    "$DH/.local/share/makai_coder/grandfantasia/tools/gf_mcp.py" \
    "$TOOLS/.local/share/makai_coder/grandfantasia/tools/gf_mcp.py"; do
    if [ -f "$CANDIDATE" ]; then SCRIPT="$CANDIDATE"; break; fi
  done
fi
if [ -z "$SCRIPT" ]; then
  echo "gf-tools: skill missing; restart MakaiCode to install embedded files" >&2
  exit 69
fi
if [ -n "${GF_MCP_PYTHON:-}" ]; then
  if [ ! -x "$GF_MCP_PYTHON" ]; then
    echo "gf-tools: GF_MCP_PYTHON does not point to an executable interpreter" >&2
    exit 69
  fi
  exec "$GF_MCP_PYTHON" "$SCRIPT" "$@"
fi
for PYTHON in \
  "$DH/mcps/grandfantasia/tools/python3.14/bin/python3.14" \
  "$DH/mcps/grandfantasia/tools/python3/bin/python3" \
  "$DH/grandfantasia/tools/python3.14/bin/python3.14" \
  "$DH/.local/share/makai_coder/grandfantasia/tools/python3.14/bin/python3.14" \
  "$TOOLS/.local/share/makai_coder/grandfantasia/tools/python3.14/bin/python3.14" \
  "$TOOLS/.local/share/uv/python/cpython-3.13.17-linux-x86_64-gnu/bin/python3.13" \
  "$TOOLS/.local/share/uv/python/cpython-3.13-linux-x86_64-gnu/bin/python3.13" \
  "$TOOLS/.local/opt/rea-pwntools/bin/python"; do
  if [ -x "$PYTHON" ]; then exec "$PYTHON" "$SCRIPT" "$@"; fi
done
if command -v python3 >/dev/null 2>&1; then exec python3 "$SCRIPT" "$@"; fi
echo "gf-tools: Python unavailable; wait for bundle extraction or set GF_MCP_PYTHON" >&2
exit 69
