#!/usr/bin/env bash
set -euo pipefail
# Makai bootstrap update helper (Linux).
# Applies an already-downloaded and verified package by extracting it to a target dir atomically.
# Usage: bootstrap-update.sh --package /path/to/makai-bootstrap-*.zip --target /opt/makai-bootstrap [--sha256 <hex>]

PACKAGE=""
TARGET=""
EXPECTED_SHA=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --package) PACKAGE="$2"; shift 2;;
    --target) TARGET="$2"; shift 2;;
    --sha256) EXPECTED_SHA="$2"; shift 2;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done

if [[ -z "$PACKAGE" || -z "$TARGET" ]]; then
  echo "usage: $0 --package <zip> --target <dir> [--sha256 <hex>]" >&2
  exit 2
fi
if [[ ! -f "$PACKAGE" ]]; then echo "package not found: $PACKAGE" >&2; exit 3; fi

echo "== Makai Bootstrap update =="
echo "package: $PACKAGE"
echo "target:  $TARGET"

if [[ -n "$EXPECTED_SHA" ]]; then
  GOT_SHA="$(sha256sum "$PACKAGE" | awk '{print $1}')"
  echo "sha256 expected: $EXPECTED_SHA"
  echo "sha256 got:      $GOT_SHA"
  if [[ "$GOT_SHA" != "$EXPECTED_SHA" ]]; then
    echo "SHA256 mismatch" >&2
    exit 4
  fi
fi

TMP="$(mktemp -d)"
cleanup(){ rm -rf "$TMP"; }
trap cleanup EXIT

unzip -q "$PACKAGE" -d "$TMP/extract"
# pick single root if present
shopt -s dotglob
entries=("$TMP"/extract/*)
if [[ ${#entries[@]} -eq 1 && -d "${entries[0]}" ]]; then
  SRC="${entries[0]}"
else
  SRC="$TMP/extract"
fi

mkdir -p "$(dirname "$TARGET")"
BACKUP="${TARGET}.backup-$(date +%Y%m%d-%H%M%S)"
STAGING="${TARGET}.staging"
rm -rf "$STAGING"
mkdir -p "$STAGING"
cp -a "$SRC"/. "$STAGING"/

if [[ -d "$TARGET" ]]; then
  echo "backup: $BACKUP"
  mv "$TARGET" "$BACKUP"
fi
mv "$STAGING" "$TARGET"

echo "update applied: $TARGET"
echo "backup: ${BACKUP:-none}"
echo "verify: run $TARGET/scripts/bootstrap-verify.sh"
