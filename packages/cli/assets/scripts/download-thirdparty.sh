#!/usr/bin/env bash
# Baixa pacotes de terceiros listados em um catálogo JSON (gerado/selecionado pelo bootstrap).
# Uso: download-thirdparty.sh <catalog.json> <dest-dir>
set -euo pipefail
CATALOG="${1:?catalog.json}"
DEST="${2:?dest-dir}"
mkdir -p "$DEST"
python3 - "$CATALOG" "$DEST" <<'PY'
import json, os, sys, subprocess, pathlib, hashlib
catalog = json.load(open(sys.argv[1]))
dest = sys.argv[2]
pkgs = catalog.get('packages', [])
for p in pkgs:
    url = p.get('url')
    if not url or url.startswith('TODO'): 
        print(f"SKIP {p.get('id')} (url ausente/TODO)")
        continue
    name = os.path.basename(url.split('?')[0]) or (p.get('id','pkg') + '.bin')
    out = os.path.join(dest, p.get('id','pkg'), name)
    pathlib.Path(os.path.dirname(out)).mkdir(parents=True, exist_ok=True)
    if os.path.exists(out):
        sha = p.get('sha256','')
        if sha and not sha.startswith('TODO'):
            h=hashlib.sha256(open(out,'rb').read()).hexdigest()
            if h.lower()==sha.lower():
                print(f"OK {p.get('id')} (cached)")
                continue
        else:
            print(f"OK {p.get('id')} (cached,no-sha)")
            continue
    print(f"DL {p.get('id')} {url}")
    r = subprocess.run(['curl','-L','--fail','--retry','3','-o',out,url])
    if r.returncode != 0:
        raise SystemExit(r.returncode)
    sha = p.get('sha256','')
    if sha and not sha.startswith('TODO'):
        h=hashlib.sha256(open(out,'rb').read()).hexdigest()
        if h.lower()!=sha.lower():
            raise SystemExit(f"SHA256 mismatch for {p.get('id')}: {h} != {sha}")
        print(f"SHA OK {p.get('id')}")
print('DONE')
PY
