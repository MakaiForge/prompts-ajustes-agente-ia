#!/usr/bin/env python3
import json, os, subprocess, sys, tempfile
root = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("GF_CLIENT", "")
here = os.path.dirname(os.path.abspath(__file__))
scan = os.path.join(here, "gf_scan.py")
# smoke on synthetic SMP/FSM bytes is not here; just validate scan runs on provided root small dir
if not root:
    print("usage: smoke.py <dir-with-smp-or-fsm>")
    sys.exit(2)
out = os.path.join(tempfile.gettempdir(), "gf_scan_smoke.jsonl")
ck = out + ".ck"
for f in (out, ck):
    try: os.remove(f)
    except: pass
r = subprocess.run([sys.executable, scan, "--root", root, "--ext", ".smp", ".fsm", "--out", out, "--checkpoint", ck, "--limit", "5"], capture_output=True, text=True)
print(r.stdout.strip())
print(r.stderr.strip())
sys.exit(r.returncode)
