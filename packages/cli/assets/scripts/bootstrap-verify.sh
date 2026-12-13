#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_HOME="${MAKAICODE_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/makai}"
VENV_DIR="${MAKAI_BOOTSTRAP_VENV:-$DATA_HOME/bootstrap/venv}"
PY="${VENV_DIR}/bin/python"
if [[ ! -x "$PY" ]]; then
  PY="$(command -v python3 || command -v python || true)"
fi
if [[ -z "$PY" ]]; then echo "python not found" >&2; exit 1; fi

echo "== Makai Bootstrap verify =="
echo "root: $ROOT"
echo "python: $($PY --version 2>&1)"
"$PY" "$ROOT/bootstrap/bootstrap.py" detect
echo
"$PY" "$ROOT/bootstrap/bootstrap.py" verify-package --path "$ROOT"
echo
if [[ -f "$ROOT/tools/registry.json" ]]; then
  echo "registry: $ROOT/tools/registry.json"
fi
if [[ -f "$ROOT/release.json" ]]; then
  echo "release: $(grep -o '"version"[^,]*' "$ROOT/release.json" | head -1)"
fi
echo "verify: OK"
