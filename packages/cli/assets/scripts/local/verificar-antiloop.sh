#!/usr/bin/env bash
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PLUGINS="$ROOT/runtime/config/makai_coder/plugins"
CFG="$ROOT/runtime/config/makai_coder/makai.jsonc"
SERVICE="$ROOT/runtime/config/makai_coder/service-local.json"
# O launcher vive em scripts/local/ no layout instalado e pode ter um wrapper na raiz em dev.
LAUNCHER="$ROOT/abrir-novo-fork.sh"
[ -f "$LAUNCHER" ] && grep -qF 'LOOPWATCH_MODE' "$LAUNCHER" || LAUNCHER="$ROOT/script/local/abrir-novo-fork.sh"
[ -f "$LAUNCHER" ] || LAUNCHER="$ROOT/scripts/local/abrir-novo-fork.sh"
FAIL=0

check() {
  if "$@"; then printf 'OK   %s\n' "$*"; else printf 'FALHA %s\n' "$*"; FAIL=1; fi
}

file_has() { grep -qF "$2" "$1"; }

check test -f "$PLUGINS/loopwatch/index.ts"
check test -f "$PLUGINS/loopwatch/detect.ts"
check test -f "$PLUGINS/loopwatch/test.ts"
check test -f "$PLUGINS/anti-killswitch/index.js"
check grep -qE 'loopwatch' "$CFG"
check grep -qE 'anti-killswitch' "$CFG"
check file_has "$LAUNCHER" 'export LOOPWATCH_MODE="${LOOPWATCH_MODE:-block}"'
check file_has "$LAUNCHER" 'export THATCH_DEDUP_AUTO="${THATCH_DEDUP_AUTO:-0}"'
check file_has "$LAUNCHER" 'export THATCH_EXTRACTION_AUTO="${THATCH_EXTRACTION_AUTO:-0}"'

if bash -n "$LAUNCHER"; then printf 'OK   bash -n launcher\n'; else printf 'FALHA bash -n launcher\n'; FAIL=1; fi

if python3 - "$CFG" "$SERVICE" <<'PY'
import json, re, sys
cfg = json.loads(re.sub(r'^\s*//.*$', '', open(sys.argv[1]).read(), flags=re.M))
plugins = [str(p) for p in cfg.get('plugins', [])]
assert any('loopwatch' in p for p in plugins), plugins
assert any('anti-killswitch' in p for p in plugins), plugins
env = json.load(open(sys.argv[2]))['env']
for key, value in {
    'LOOPWATCH_MODE': 'block',
    'LOOPWATCH_CYCLE': '4',
    'LOOPWATCH_STALL': '6',
    'LOOPWATCH_COOLDOWN': '4',
    'THATCH_DEDUP_AUTO': '0',
    'THATCH_EXTRACTION_AUTO': '0',
}.items():
    assert env.get(key) == value, (key, env.get(key))
PY
then printf 'OK   json/jsonc validos e env corretos\n'; else printf 'FALHA json/jsonc ou env\n'; FAIL=1; fi

BUN="$(command -v bun || true)"
if [[ -n "$BUN" ]]; then
  if "$BUN" test "$PLUGINS/loopwatch/test.ts" >"$ROOT/runtime/tmp/loopwatch-test.log" 2>&1; then
    printf 'OK   bun test loopwatch\n'
    tail -4 "$ROOT/runtime/tmp/loopwatch-test.log"
  else
    printf 'FALHA bun test loopwatch\n'
    tail -20 "$ROOT/runtime/tmp/loopwatch-test.log"
    FAIL=1
  fi
  if [[ -f "$PLUGINS/loopwatch/selftest.ts" ]]; then
    if "$BUN" run "$PLUGINS/loopwatch/selftest.ts" >"$ROOT/runtime/tmp/loopwatch-selftest.log" 2>&1; then
      printf 'OK   loopwatch selftest\n'
      tail -2 "$ROOT/runtime/tmp/loopwatch-selftest.log"
    else
      printf 'FALHA loopwatch selftest\n'
      tail -20 "$ROOT/runtime/tmp/loopwatch-selftest.log"
      FAIL=1
    fi
  fi
else
  printf 'FALHA bun nao encontrado\n'
  FAIL=1
fi

if (( FAIL == 0 )); then echo "RESULTADO: anti-loop e anti-pausa configurados"; else echo "RESULTADO: falha na verificacao"; fi
exit "$FAIL"
