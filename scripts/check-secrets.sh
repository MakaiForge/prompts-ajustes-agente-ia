#!/usr/bin/env bash
set -euo pipefail
# Scan tracked/staged files for obvious secrets. No secrets are printed.
ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
cd "$ROOT"
PAT='(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (RSA|EC|OPENSSH|PGP) PRIVATE KEY-----|xox[baprs]-[A-Za-z0-9-]{10,})'
# exclude tests/fixtures and binaries/docs noise where fake keys appear
EXCLUDES=(--glob '!.git' --glob '!*.png' --glob '!*.jpg' --glob '!*.zip' --glob '!*.pdf' --glob '!**/test/**' --glob '!**/*.test.*' --glob '!**/*.spec.*' --glob '!**/fixtures/**')
if command -v rg >/dev/null 2>&1; then
  if rg -n --hidden "${EXCLUDES[@]}" -e "$PAT" . >/tmp/makai-secret-scan.txt 2>/dev/null; then
    echo "POSSIVEIS SEGREDOS ENCONTRADOS (conteudo oculto):"
    cut -d: -f1,2 /tmp/makai-secret-scan.txt | sed 's/.*/  - &/' | head -20
    exit 1
  fi
else
  if grep -RInE "$PAT" . --exclude-dir=.git --exclude-dir=test --exclude='*.test.*' --exclude='*.spec.*' >/tmp/makai-secret-scan.txt 2>/dev/null; then
    echo "POSSIVEIS SEGREDOS ENCONTRADOS (conteudo oculto):"
    cut -d: -f1,2 /tmp/makai-secret-scan.txt | sed 's/.*/  - &/' | head -20
    exit 1
  fi
fi
echo "ok: nenhum padrão óbvio de segredo encontrado"
