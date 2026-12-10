#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OLD_ROOT="${MAKAICODE_LEGACY_ROOT:-}"

if [[ $# -eq 0 && ! -t 0 && ! -t 1 &&
    ( -n "${DISPLAY:-}" || -n "${WAYLAND_DISPLAY:-}" ) ]] &&
    command -v konsole >/dev/null 2>&1; then
  exec konsole --separate --hold -e "$ROOT/abrir-novo-fork.sh"
fi

BUN="$(command -v -- "${MAKAICODE_BUN:-bun}" || true)"
if [[ -z "$BUN" && -z "${MAKAICODE_BUN:-}" ]]; then
  for candidate in "$HOME/.bun/bin/bun" "$HOME/.local/bin/bun" "$HOME/.local/opt/makai-runtime/bin/bun"; do
    if [[ -f "$candidate" && -x "$candidate" ]]; then
      BUN="$candidate"
      break
    fi
  done
fi
if [[ -n "${MAKAICODE_BUN:-}" && ( ! -f "$BUN" || ! -x "$BUN" ) ]]; then
  printf 'Bun inválido em MAKAICODE_BUN: %s\n' "$MAKAICODE_BUN" >&2
  exit 1
fi
if [[ -z "$BUN" ]]; then
  echo "bun não encontrado" >&2
  exit 1
fi
BUN_DIR="$(cd "$(dirname "$BUN")" && pwd)"
BUN="$BUN_DIR/${BUN##*/}"
export PATH="$BUN_DIR:$PATH"

export XDG_CONFIG_HOME="$ROOT/runtime/config"
export XDG_DATA_HOME="$ROOT/runtime/data"
export XDG_STATE_HOME="$ROOT/runtime/state"
export XDG_CACHE_HOME="$ROOT/runtime/cache"
export TMPDIR="$ROOT/runtime/tmp"

APPDATA="$ROOT/runtime"
export MAKAICODE_CONFIG_DIR="$XDG_CONFIG_HOME/makai_coder"
export MAKAICODE_TOOLS_DIR="$APPDATA/tools"
export MAKAICODE_PORTABLE=1
export MAKAICODE_PORTABLE_ROOT="$ROOT"
export MAKAICODE_FILEWATCHER_DISABLE=1
export MAKAI_CODER_PROCESS=1
export MAKAI_STATE_ROOT="$XDG_STATE_HOME/makai_coder"
export THATCH_OPENCODE_STATE_ROOT="$MAKAI_STATE_ROOT"
export THATCH_RECALL_THRESHOLD="${THATCH_RECALL_THRESHOLD:-0.70}"
export THATCH_DEDUP_AUTO="${THATCH_DEDUP_AUTO:-0}"
export THATCH_EXTRACTION_AUTO="${THATCH_EXTRACTION_AUTO:-0}"
export LOOPWATCH_MODE="${LOOPWATCH_MODE:-block}"
export LOOPWATCH_REPEAT="${LOOPWATCH_REPEAT:-5}"
export LOOPWATCH_CYCLE="${LOOPWATCH_CYCLE:-4}"
export LOOPWATCH_RETRY="${LOOPWATCH_RETRY:-3}"
export LOOPWATCH_STALL="${LOOPWATCH_STALL:-6}"
export LOOPWATCH_COOLDOWN="${LOOPWATCH_COOLDOWN:-4}"
export LOOPWATCH_MAX_CALLS="${LOOPWATCH_MAX_CALLS:-500}"

mkdir -p "$XDG_CONFIG_HOME/makai" "$XDG_CONFIG_HOME/makai_coder" "$XDG_DATA_HOME" "$XDG_STATE_HOME" "$XDG_CACHE_HOME" "$TMPDIR" "$MAKAICODE_TOOLS_DIR" "$MAKAI_STATE_ROOT"

# Tema makai embutido no fonte: reaplica mesmo se as pastas temporarias forem apagadas.
THEME_SRC="$ROOT/packages/tui/src/theme/assets/mytheme.json"
if [[ -f "$THEME_SRC" ]]; then
  mkdir -p "$MAKAICODE_CONFIG_DIR/themes" "$XDG_CONFIG_HOME/makai/themes"
  cp -f "$THEME_SRC" "$MAKAICODE_CONFIG_DIR/themes/mytheme.json"
  cp -f "$THEME_SRC" "$MAKAICODE_CONFIG_DIR/themes/makai.json"
  cp -f "$THEME_SRC" "$XDG_CONFIG_HOME/makai/themes/mytheme.json"
  cp -f "$THEME_SRC" "$XDG_CONFIG_HOME/makai/themes/makai.json"
fi

# O fork renomeou os imports para @makai/*, mas os pacotes do workspace ainda
# se chamam @opencode/*. Liga os aliases antes de iniciar (sobrevive a bun install).
mkdir -p "$ROOT/node_modules/@makai"
for pkg in util tui client protocol; do
  link="$ROOT/node_modules/@makai/$pkg"
  if [[ ! -e "$link" && ! -L "$link" ]]; then
    ln -s "../../packages/$pkg" "$link"
  fi
done
mkdir -p "$ROOT/node_modules/@makaicode"
link="$ROOT/node_modules/@makaicode/plugin"
if [[ ! -e "$link" && ! -L "$link" ]]; then
  ln -s "../../packages/plugin" "$link"
fi

if [[ -n "$OLD_ROOT" ]]; then
  LEGACY_CONFIG="$OLD_ROOT/runtime/appdata/config/makai"
  if [[ ! -f "$XDG_CONFIG_HOME/makai/makai.jsonc" && -f "$LEGACY_CONFIG/makai.jsonc" ]]; then
    cp -a "$LEGACY_CONFIG/." "$XDG_CONFIG_HOME/makai/"
    cp -f "$LEGACY_CONFIG/makai.jsonc" "$XDG_CONFIG_HOME/makai/makai.jsonc"
    [[ -f "$LEGACY_CONFIG/makai.json" ]] && cp -f "$LEGACY_CONFIG/makai.json" "$XDG_CONFIG_HOME/makai/makai.json"
  fi
fi
if [[ -f "$XDG_CONFIG_HOME/makai/makai.jsonc" && ! -f "$MAKAICODE_CONFIG_DIR/makai.jsonc" ]]; then
  cp -f "$XDG_CONFIG_HOME/makai/makai.jsonc" "$MAKAICODE_CONFIG_DIR/makai.jsonc"
fi

if [[ -n "$OLD_ROOT" ]]; then
  LEGACY_EXTRAS="$OLD_ROOT/runtime/appdata/config/makai_coder"
  if [[ ! -f "$MAKAICODE_CONFIG_DIR/makai_coder.jsonc" && -f "$LEGACY_EXTRAS/makai_coder.jsonc" ]]; then
    cp -a "$LEGACY_EXTRAS/." "$MAKAICODE_CONFIG_DIR/"
  fi
fi

PANEL_THEME_FILE="$XDG_CONFIG_HOME/makai/panel-theme.json"
if [[ -f "$PANEL_THEME_FILE" ]]; then
  PANEL_THEME="$(sed -n 's/.*"theme"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$PANEL_THEME_FILE" | head -n 1)"
  case "$PANEL_THEME" in
    marinho|meia-noite|cyberpunk|vaporwave) export MAKAICODE_PANEL_THEME="$PANEL_THEME" ;;
  esac
fi

# Áudio: prefere o diretório portátil (XDG data); só usa o legado se o novo não existir.
export MAKAICODE_DATA_DIR="${MAKAICODE_DATA_DIR:-$XDG_DATA_HOME/makai}"
TTS_PORTABLE="$XDG_DATA_HOME/makai/tts"
STT_PORTABLE="$XDG_DATA_HOME/makai/stt"
if [[ -d "$TTS_PORTABLE" ]]; then
  export MAKAICODE_TTS_DIR="$TTS_PORTABLE"
elif [[ -n "$OLD_ROOT" && -d "$OLD_ROOT/runtime/appdata/tools/tts" ]]; then
  export MAKAICODE_TTS_DIR="$OLD_ROOT/runtime/appdata/tools/tts"
fi
if [[ -d "$STT_PORTABLE" ]]; then
  export MAKAICODE_STT_DIR="$STT_PORTABLE"
elif [[ -n "$OLD_ROOT" && -d "$OLD_ROOT/runtime/appdata/tools/stt" ]]; then
  export MAKAICODE_STT_DIR="$OLD_ROOT/runtime/appdata/tools/stt"
fi

exec "$BUN" run --cwd "$ROOT/packages/cli" src/index.ts "$@"
