#!/usr/bin/env bash
set -euo pipefail
# Falha se o sidecar do desktop estiver ausente ou suspeitamente menor que o CLI completo.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLI="${1:-$ROOT/packages/cli/dist/cli-linux-x64/bin/makai}"
SIDECAR="${2:-$ROOT/packages/desktop/resources/makai-cli}"
[ -f "$CLI" ] || { echo "CLI não encontrado: $CLI"; exit 2; }
[ -f "$SIDECAR" ] || { echo "Sidecar não encontrado: $SIDECAR"; exit 2; }
CLI_SIZE=$(stat -c%s "$CLI")
SIDE_SIZE=$(stat -c%s "$SIDECAR")
echo "cli:     $CLI_SIZE  $CLI"
echo "sidecar: $SIDE_SIZE  $SIDECAR"
# sidecar não pode ser muito menor que CLI completo (margem 20%)
MIN=$((CLI_SIZE * 80 / 100))
if [ "$SIDE_SIZE" -lt "$MIN" ]; then
  echo "ERRO: sidecar muito menor que CLI completo. Possível build com --skip-mcps ou sidecar antigo."
  exit 1
fi
echo "OK: sidecar compatível com CLI completo."
