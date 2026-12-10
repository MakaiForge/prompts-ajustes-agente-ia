#!/usr/bin/env python3
"""Resilient NIF/KF deep batch check (PyFFI). Never stops on bad file.
Streams JSONL; supports checkpoint resume.
Usage: nif_batch_check.py --pattern GLOB|DIR [--limit N] [--out F.jsonl] [--checkpoint F.ck] [--progress-every N]
"""
import sys, glob, os, json, warnings, argparse
warnings.filterwarnings("ignore")

def iter_files(pat):
    if os.path.isdir(pat):
        for dp, _, fns in os.walk(pat):
            for fn in sorted(fns):
                if fn.lower().endswith(('.nif','.kf','.kfm')):
                    yield os.path.join(dp, fn)
        return
    if "**" in pat:
        base = pat.split("**")[0].rstrip("/") or "."
        ext = os.path.splitext(pat)[1].lower()
        exts = ('.nif','.kf','.kfm') if not ext else (ext,)
        if os.path.isdir(base):
            for dp, _, fns in os.walk(base):
                for fn in sorted(fns):
                    if fn.lower().endswith(exts):
                        yield os.path.join(dp, fn)
            return
    for p in sorted(glob.glob(pat, recursive=True)):
        yield p

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pattern_pos", nargs="?", default="")
    ap.add_argument("limit_pos", nargs="?", type=int, default=0)
    ap.add_argument("--pattern", default="")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--out")
    ap.add_argument("--checkpoint")
    ap.add_argument("--progress-every", type=int, default=500)
    a = ap.parse_args()
    pat = a.pattern or a.pattern_pos
    lim = a.limit or a.limit_pos or 0
    if not pat:
        print("usage: nif_batch_check.py <glob|dir> [limit] [--out F --checkpoint F]", file=sys.stderr); sys.exit(2)
    pyffi = os.environ.get("PYFFI_PATH") or os.environ.get("GF_GFX_PYFFI") or ""
    if pyffi: sys.path.insert(0, pyffi)
    from pyffi.formats.nif import NifFormat
    done=set()
    if a.checkpoint and os.path.exists(a.checkpoint):
        done=set(l.strip() for l in open(a.checkpoint,errors='ignore') if l.strip())
    out = open(a.out, "a", buffering=1) if a.out else sys.stdout
    ok=fail=skipped=total=0
    try:
        for p in iter_files(pat):
            if lim and total >= lim: break
            if p in done: skipped+=1; continue
            total += 1
            rec = {"file": p}
            try:
                d = NifFormat.Data()
                with open(p, "rb") as f: d.read(f)
                rec.update(ok=True, version=int(d.header.version), blocks=len(d.blocks), roots=len(d.roots))
                ok += 1
            except Exception as e:
                rec.update(ok=False, error=f"{type(e).__name__}: {e}")
                fail += 1
            out.write(json.dumps(rec, ensure_ascii=False) + "\n")
            if a.checkpoint:
                with open(a.checkpoint,"a") as ck: ck.write(p+"\n")
            if total % a.progress_every == 0:
                print(f"progress total={total} ok={ok} fail={fail} skipped={skipped}", file=sys.stderr, flush=True)
    finally:
        if a.out: out.close()
    summary={"summary":True,"total":total,"ok":ok,"fail":fail,"skipped":skipped}
    line = json.dumps(summary, ensure_ascii=False)
    print(line, file=sys.stderr, flush=True)
    print(line)
if __name__ == "__main__":
    main()
