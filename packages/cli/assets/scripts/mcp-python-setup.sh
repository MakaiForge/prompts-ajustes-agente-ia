#!/usr/bin/env bash
# Makai: prepara CPython 3.10 gerenciado (uv) + venv isolado para MCPs Python (gdb/linux/ghidra).
# Não usa Python global do sistema; prefere runtime gerenciado por uv (python-build-standalone).
set -euo pipefail
exec 1>&2

ROOT="${MAKAICODE_MCP_PYTHON_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
VENV="$ROOT/venv"
LOCK="$ROOT/setup.lock"
DATA="${MAKAICODE_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/makai}"

# Keep uv-managed python/cache inside Makai data dir when not explicitly configured.
export UV_PYTHON_INSTALL_DIR="${UV_PYTHON_INSTALL_DIR:-$DATA/python/runtimes}"
export UV_CACHE_DIR="${UV_CACHE_DIR:-$DATA/python/cache}"
mkdir -p "$UV_PYTHON_INSTALL_DIR" "$UV_CACHE_DIR" "$ROOT"

# Ensure common user bin is visible (uv installer default: ~/.local/bin).
export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"

if command -v flock >/dev/null 2>&1; then
  exec 9>"$LOCK"
  flock 9
fi

if [[ -x "$VENV/bin/python" ]]; then
  if ! "$VENV/bin/python" -c 'import sys; assert sys.version_info[:2] == (3, 10), sys.version' 2>/dev/null; then
    rm -rf "$VENV"
  fi
elif [[ -e "$VENV" ]]; then
  rm -rf "$VENV"
fi

if [[ -x "$VENV/bin/python" && -f "$VENV/.makai_coder-python-tools" ]]; then
  if [[ -z "${1:-}" || -x "$VENV/bin/${1:-}" ]]; then
    exit 0
  fi
fi

find_uv() {
  if [[ -n "${MAKAICODE_UV:-}" && -x "${MAKAICODE_UV}" ]]; then echo "$MAKAICODE_UV"; return 0; fi
  if command -v uv >/dev/null 2>&1; then command -v uv; return 0; fi
  for c in "$HOME/.local/bin/uv" "$HOME/.pyenv/bin/uv" "$HOME/.cargo/bin/uv"; do
    [[ -x "$c" ]] && { echo "$c"; return 0; }
  done
  return 1
}

UV="$(find_uv || true)"
if [[ -z "$UV" ]]; then
  echo "MCP Python: uv não encontrado. Instale uv (bootstrap/componente uv) ou defina MAKAICODE_UV." >&2
  exit 127
fi

find_python310() {
  if [[ -n "${MAKAICODE_PYTHON310:-}" && -x "${MAKAICODE_PYTHON310}" ]]; then echo "$MAKAICODE_PYTHON310"; return 0; fi
  # Prefer uv-managed python first (portable, per-user).
  local found
  found="$("$UV" python find 3.10 --managed-python --system 2>/dev/null || true)"
  if [[ -n "$found" && -x "$found" ]]; then echo "$found"; return 0; fi
  found="$("$UV" python find 3.10 2>/dev/null || true)"
  if [[ -n "$found" && -x "$found" ]]; then echo "$found"; return 0; fi
  # Legacy pyenv layout fallback.
  for candidate in "$HOME/.pyenv/versions"/*/bin/python3.10; do
    if [[ -x "$candidate" ]]; then echo "$candidate"; return 0; fi
  done
  return 1
}

PY="$(find_python310 || true)"
if [[ -z "$PY" ]]; then
  echo "MCP Python: CPython 3.10 não encontrado; instalando runtime gerenciado via uv..." >&2
  "$UV" python install 3.10 --managed-python >/dev/null
  PY="$(find_python310 || true)"
fi

if [[ -z "$PY" || ! -x "$PY" ]]; then
  echo "MCP Python: CPython 3.10 portátil não encontrado. Abra o MakaiCode para instalar o runtime." >&2
  exit 127
fi

trap 'rm -rf "$VENV"' EXIT
if [[ ! -x "$VENV/bin/python" ]]; then
  "$UV" venv --quiet --python "$PY" "$VENV"
fi
if ! "$VENV/bin/python" -c 'import sys; assert sys.version_info[:2] == (3, 10), sys.version'; then
  echo "MCP Python: o venv criado não é 3.10; abortando." >&2
  exit 1
fi

PACKAGES=()
if [[ -f "$ROOT/gdb-src/pyproject.toml" ]]; then
  PACKAGES+=(-e "$ROOT/gdb-src")
else
  PACKAGES+=(gdb-mcp)
fi
PACKAGES+=(linux-mcp-server)
if [[ -f "$ROOT/ghidra-src/pyproject.toml" ]]; then
  PACKAGES+=(-e "$ROOT/ghidra-src")
fi
"$UV" pip install --quiet --python "$VENV/bin/python" "${PACKAGES[@]}"
touch "$VENV/.makai_coder-python-tools"

trap - EXIT
echo "MCP Python 3.10 pronto em $VENV (python=$PY, uv=$UV)" >&2
