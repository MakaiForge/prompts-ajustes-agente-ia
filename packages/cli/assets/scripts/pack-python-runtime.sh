#!/usr/bin/env bash
# Empacota o CPython 3.10 gerenciado por uv (runtime local) em tar.gz + sha256 + manifest.
# Uso: MAKAICODE_DATA_DIR=... ./pack-python-runtime.sh [dest-dir]
# Não baixa nada; apenas empacota um runtime já instalado localmente.
set -euo pipefail

DATA="${MAKAICODE_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/makai}"
UV="${MAKAICODE_UV:-$(command -v uv || true)}"
DEST="${1:-$PWD/dist/runtime-packages}"
PY="${MAKAICODE_PYTHON310:-}"

if [[ -z "$UV" && -x "$HOME/.local/bin/uv" ]]; then UV="$HOME/.local/bin/uv"; fi
if [[ -z "$UV" ]]; then echo "uv não encontrado" >&2; exit 1; fi
if [[ -z "$PY" ]]; then PY="$($UV python find 3.10 --managed-python --system 2>/dev/null || true)"; fi
if [[ -z "$PY" || ! -x "$PY" ]]; then echo "CPython 3.10 gerenciado não encontrado (instale: uv python install 3.10)" >&2; exit 1; fi

PY_REAL="$(readlink -f "$PY")"
# uv managed layout: .../cpython-3.10.*-<platform>/bin/python3.10
RUNTIME_DIR="$(cd "$(dirname "$PY_REAL")/.." && pwd)"
RUNTIME_NAME="$(basename "$RUNTIME_DIR")"
PLATFORM="$(uname -s | tr '[:upper:]' '[:lower:]')-$(uname -m)"
ARCHIVE="makai-python310-${PLATFORM}.tar.gz"
mkdir -p "$DEST"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -a "$RUNTIME_DIR" "$TMP/$RUNTIME_NAME"
tar -C "$TMP" -czf "$DEST/$ARCHIVE" "$RUNTIME_NAME"
SHA="$(sha256sum "$DEST/$ARCHIVE" | awk '{print $1}')"
SIZE="$(stat -c%s "$DEST/$ARCHIVE")"
cat > "$DEST/makai-python310-${PLATFORM}.manifest.json" <<JSON
{
  "name": "makai-python310",
  "version": "3.10",
  "provider": "uv-managed-python/python-build-standalone",
  "platform": "$PLATFORM",
  "archive": "$ARCHIVE",
  "sha256": "$SHA",
  "size": $SIZE,
  "runtime_dir": "$RUNTIME_NAME",
  "python": "$PY_REAL",
  "packaged_at": "$(date -Is)"
}
JSON
echo "ok $DEST/$ARCHIVE"
echo "sha256 $SHA"
echo "manifest $DEST/makai-python310-${PLATFORM}.manifest.json"
