#!/usr/bin/env bash
set -euo pipefail

# Makai Bootstrap installer (Linux). Category A payload only.
# - does NOT bundle external tool payloads
# - shows system packages before asking for elevation
# - uses native sudo (never captures passwords)
# - creates isolated Python venv for bootstrap helpers

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_HOME="${MAKAICODE_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/makai}"
VENV_DIR="${MAKAI_BOOTSTRAP_VENV:-$DATA_HOME/bootstrap/venv}"
LOG_DIR="$DATA_HOME/logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/bootstrap-install-$(date +%Y%m%d-%H%M%S).log"
exec > >(tee -a "$LOG_FILE") 2>&1

echo "== Makai Bootstrap install =="
echo "root: $ROOT"
echo "data: $DATA_HOME"
echo "venv: $VENV_DIR"
echo "log:  $LOG_FILE"

OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"
echo "system: os=$OS arch=$ARCH"

if [[ "$OS" != "linux" ]]; then
  echo "This script is for Linux. Use bootstrap-install.ps1 on Windows." >&2
  exit 2
fi

detect_manager() {
  for m in apt-get dnf pacman zypper; do
    if command -v "$m" >/dev/null 2>&1; then echo "$m"; return 0; fi
  done
  echo ""; return 1
}

MANAGER="$(detect_manager || true)"
echo "package_manager: ${MANAGER:-unknown}"

need_pkgs=()
command -v python3 >/dev/null 2>&1 || need_pkgs+=(python3)
python3 -m venv --help >/dev/null 2>&1 || need_pkgs+=(python3-venv)
command -v curl >/dev/null 2>&1 || need_pkgs+=(curl)
command -v unzip >/dev/null 2>&1 || need_pkgs+=(unzip)
command -v tar >/dev/null 2>&1 || need_pkgs+=(tar)

# de-dup
if ((${#need_pkgs[@]} > 0)); then
  mapfile -t need_pkgs < <(printf '%s\n' "${need_pkgs[@]}" | awk '!seen[$0]++')
fi

if ((${#need_pkgs[@]} > 0)); then
  echo
  echo "System packages required (Category A bootstrap prerequisites):"
  for p in "${need_pkgs[@]}"; do echo "  - $p"; done
  echo
  echo "Reason:"
  echo "  - python3/python3-venv: isolated Python environment for bootstrap helpers"
  echo "  - curl/unzip/tar: download and extract external dependencies when needed"
  echo
  echo "No packages will be installed silently. Native sudo will be used only if you confirm."
  if [[ -z "$MANAGER" ]]; then
    echo "No supported package manager found (apt-get/dnf/pacman/zypper). Install manually and re-run." >&2
    exit 3
  fi
  read -r -p "Install missing system packages now? [y/N] " ans
  if [[ ! "$ans" =~ ^[Yy]$ ]]; then
    echo "Skipped system package installation. Cannot continue without prerequisites." >&2
    exit 4
  fi
  case "$MANAGER" in
    apt-get)
      sudo apt-get update
      sudo apt-get install -y "${need_pkgs[@]}"
      ;;
    dnf)
      sudo dnf install -y "${need_pkgs[@]}"
      ;;
    pacman)
      sudo pacman -S --needed --noconfirm "${need_pkgs[@]}"
      ;;
    zypper)
      sudo zypper --non-interactive install "${need_pkgs[@]}"
      ;;
  esac
else
  echo "system prerequisites: ok"
fi

PYTHON_BIN="${MAKAI_PYTHON:-$(command -v python3 || command -v python || true)}"
if [[ -z "$PYTHON_BIN" ]]; then
  echo "Python not found after prerequisite check." >&2
  exit 5
fi

echo "python: $($PYTHON_BIN --version 2>&1)"

mkdir -p "$(dirname "$VENV_DIR")"
if [[ ! -x "$VENV_DIR/bin/python" ]]; then
  echo "creating venv: $VENV_DIR"
  "$PYTHON_BIN" -m venv "$VENV_DIR"
else
  echo "venv exists: $VENV_DIR"
fi

"$VENV_DIR/bin/python" -m pip install --upgrade pip >/dev/null

# Install bootstrap helper requirements if present (small/local only)
REQ="$ROOT/bootstrap/requirements.txt"
if [[ -f "$REQ" ]]; then
  echo "installing bootstrap python requirements: $REQ"
  "$VENV_DIR/bin/python" -m pip install -r "$REQ"
else
  echo "no bootstrap requirements.txt (ok)"
fi

echo
echo "Verifying package..."
"$VENV_DIR/bin/python" "$ROOT/bootstrap/bootstrap.py" verify-package --path "$ROOT" || true

echo
echo "Detecting system..."
"$VENV_DIR/bin/python" "$ROOT/bootstrap/bootstrap.py" detect || true

echo
echo "Bootstrap install completed (Category A)."
echo "Next: use 'makai bootstrap status' and 'makai bootstrap external --action plan' to install external dependencies selectively."
