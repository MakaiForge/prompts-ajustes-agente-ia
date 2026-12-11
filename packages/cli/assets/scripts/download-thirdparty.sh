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
def dl(url, out, sha, label):
    if not url or str(url).startswith("TODO"):
        print(f"SKIP {label} (url ausente/TODO)"); return
    pathlib.Path(os.path.dirname(out)).mkdir(parents=True, exist_ok=True)
    if os.path.exists(out):
        if sha and not str(sha).startswith(("TODO","RELEASE_FILL_REQUIRED")):
            h=hashlib.sha256(open(out,"rb").read()).hexdigest()
            if h.lower()==sha.lower():
                print(f"OK {label} (cached)"); return
        else:
            print(f"OK {label} (cached,no-sha)"); return
    print(f"DL {label} {url}")
    r = subprocess.run(["curl","-L","--fail","--retry","3","-o",out,url])
    if r.returncode != 0: raise SystemExit(r.returncode)
    if sha and not str(sha).startswith(("TODO","RELEASE_FILL_REQUIRED")):
        h=hashlib.sha256(open(out,"rb").read()).hexdigest()
        if h.lower()!=sha.lower(): raise SystemExit(f"SHA256 mismatch for {label}: {h} != {sha}")
        print(f"SHA OK {label}")

for p in pkgs:
    pid=p.get("id","pkg")
    if isinstance(p.get("files"), list):
        for f in p["files"]:
            url=f.get("url"); sha=f.get("sha256","")
            name=os.path.basename(str(url).split("?")[0]) or "file.bin"
            out=os.path.join(dest, pid, name)
            dl(url,out,sha,f"{pid}:{f.get('dest',name)}")
        continue
    url = p.get("url")
    if not url or str(url).startswith("TODO"):
        print(f"SKIP {pid} (url ausente/TODO)")
        continue
    name = os.path.basename(url.split("?")[0]) or (pid + ".bin")
    out = os.path.join(dest, pid, name)
    dl(url,out,p.get("sha256",""),pid)
print('DONE')
PY
