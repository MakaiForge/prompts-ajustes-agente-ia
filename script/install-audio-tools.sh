#!/usr/bin/env bash
# Instala os motores de audio offline do Makai: Piper (TTS) + whisper.cpp (STT).
# Idempotente: so baixa/compila o que estiver faltando.
#
#   ./script/install-audio-tools.sh            # instala tudo
#   ./script/install-audio-tools.sh --check    # so verifica o estado
#   ./script/install-audio-tools.sh --mic 59   # tambem define o microfone padrao
#
# Variaveis: MAKAICODE_DATA_DIR (default: <repo>/runtime/data/makai)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Default: repo dev usa <repo>/runtime/data/makai; layout instalado (~/.local/share/makai/scripts/..)
# usa o próprio data dir. MAKAICODE_DATA_DIR sempre vence.
DEFAULT_DATA="$ROOT/runtime/data/makai"
if [ -z "${MAKAICODE_DATA_DIR:-}" ] && [ ! -f "$ROOT/package.json" ] && [ -d "$ROOT/scripts" ]; then
  DEFAULT_DATA="$ROOT"
fi
DATA="${MAKAICODE_DATA_DIR:-$DEFAULT_DATA}"
TTS="$DATA/tts"
STT="$DATA/stt"

PIPER_BASE="https://github.com/OHF-Voice/piper1-gpl/releases/download/v1.8.0"
PIPER_WHEEL=""
case "$(uname -s):$(uname -m)" in
  Linux:x86_64|Linux:amd64)
    PIPER_WHEEL="$PIPER_BASE/piper_tts-1.8.0-cp39-abi3-manylinux_2_17_x86_64.manylinux2014_x86_64.manylinux_2_28_x86_64.whl" ;;
  Linux:aarch64|Linux:arm64)
    PIPER_WHEEL="$PIPER_BASE/piper_tts-1.8.0-cp39-abi3-manylinux_2_17_aarch64.manylinux2014_aarch64.manylinux_2_28_aarch64.whl" ;;
  Darwin:arm64)
    PIPER_WHEEL="$PIPER_BASE/piper_tts-1.8.0-cp39-abi3-macosx_11_0_arm64.whl" ;;
  Darwin:x86_64)
    PIPER_WHEEL="$PIPER_BASE/piper_tts-1.8.0-cp39-abi3-macosx_10_9_x86_64.whl" ;;
esac
VOICE_ONNX="https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx"
VOICE_JSON="${VOICE_ONNX}.json"
WHISPER_SRC="https://github.com/ggerganov/whisper.cpp"
WHISPER_MODEL="https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin"

say() { printf '[audio] %s\n' "$*" >&2; }
need() { command -v "$1" >/dev/null 2>&1 || { say "faltando: $1"; exit 1; }; }
jobs_count() { nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 2; }

artifacts_missing() {
  local missing=0
  for p in "$TTS/piper/piper" "$TTS/pt_BR-faber-medium.onnx" "$TTS/pt_BR-faber-medium.onnx.json" \
           "$STT/whisper-cli" "$STT/ggml-small.bin"; do
    if [ -e "$p" ]; then say "OK   $p"; else say "MISS $p"; missing=1; fi
  done
  return "$missing"
}

install_tts() {
  if [ -z "$PIPER_WHEEL" ]; then
    say "sem wheel Piper para $(uname -s)/$(uname -m); pulando TTS"
    return 0
  fi
  need python3
  mkdir -p "$TTS"
  if [ ! -f "$TTS/pt_BR-faber-medium.onnx" ]; then
    say "baixando voz pt_BR-faber-medium..."
    curl -L --fail -o "$TTS/pt_BR-faber-medium.onnx" "$VOICE_ONNX"
    curl -L --fail -o "$TTS/pt_BR-faber-medium.onnx.json" "$VOICE_JSON"
  fi
  if [ ! -x "$TTS/piper-venv/bin/piper" ]; then
    say "instalando piper 1.8 em venv..."
    rm -rf "$TTS/piper-venv"
    python3 -m venv "$TTS/piper-venv"
    "$TTS/piper-venv/bin/pip" install -q --disable-pip-version-check "$PIPER_WHEEL"
  fi
  mkdir -p "$TTS/piper"
  # Wrapper: o app executa <tts>/piper/piper; o piper novo (1.8) aceita dicionarios com multi-codepoint.
  printf '#!/usr/bin/env bash\nexec "%s/piper-venv/bin/piper" "$@"\n' "$TTS" > "$TTS/piper/piper"
  chmod +x "$TTS/piper/piper"
  say "piper pronto: $(printf 'teste\n' | "$TTS/piper/piper" -m "$TTS/pt_BR-faber-medium.onnx" -f /tmp/.makai-audio-probe.wav 2>/dev/null && echo sim || echo nao)"
  rm -f /tmp/.makai-audio-probe.wav
}

install_stt() {
  mkdir -p "$STT"
  if [ ! -x "$STT/whisper-cli" ]; then
    need git; need cmake; need gcc; need g++
    local work=/tmp/makai-whisper-build
    say "compilando whisper.cpp..."
    rm -rf "$work"; mkdir -p "$work"
    git clone --depth 1 "$WHISPER_SRC" "$work/src"
    cmake -S "$work/src" -B "$work/src/build" -DCMAKE_BUILD_TYPE=Release \
      -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_EXAMPLES=ON >/dev/null
    cmake --build "$work/src/build" --config Release -j"$(jobs_count)" --target whisper-cli >/dev/null
    install -m 0755 "$work/src/build/bin/whisper-cli" "$STT/whisper-cli"
  fi
  if [ ! -f "$STT/ggml-small.bin" ]; then
    say "baixando modelo ggml-small.bin (~466MB)..."
    curl -L --fail -o "$STT/ggml-small.bin.part" "$WHISPER_MODEL"
    mv "$STT/ggml-small.bin.part" "$STT/ggml-small.bin"
  fi
  say "whisper pronto: $("$STT/whisper-cli" --version 2>&1 | head -1)"
}

set_mic() {
  local want="$1"
  if command -v wpctl >/dev/null 2>&1; then wpctl set-default "$want" || true; fi
  if command -v pactl >/dev/null 2>&1; then pactl set-default-source "$want" 2>/dev/null || true; fi
  say "microfone padrao -> $want"
}

MODE=install
MIC=""
while [ $# -gt 0 ]; do
  case "$1" in
    --check) MODE=check ;;
    --mic) MIC="${2:-}"; shift ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) say "argumento desconhecido: $1"; exit 2 ;;
  esac
  shift
done

say "DATA=$DATA"
if [ "$MODE" = check ]; then
  artifacts_missing
  exit $?
fi

install_tts
install_stt
[ -n "$MIC" ] && set_mic "$MIC"
say "estado final:"
artifacts_missing
say "concluido."
