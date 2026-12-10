#!/usr/bin/env python3
"""Resilient GF asset scanner (no full-buffer, no silent stall).
- Reads file list from --list (one path per line) or walks --root by --ext.
- Header-only checks (never reads whole big files unless needed).
- Streams JSONL to --out incrementally; flushes every line.
- Checkpoint (--checkpoint): resumes after last completed path.
- Never stops on a bad file: records {"ok":false,"error":...}.

Usage:
  gf_scan.py --root GF --ext .smp --out out/smp.jsonl --checkpoint out/smp.ck
  gf_scan.py --list out/dds.txt --mode dds --out out/dds.jsonl --checkpoint out/dds.ck
Modes: auto (by ext), smp, fsm, nif-header, dds
"""
import argparse, json, os, struct, sys

def iter_paths(args):
    if args.list:
        with open(args.list, "r", errors="ignore") as f:
            for line in f:
                p = line.rstrip("\n")
                if p:
                    yield p
        return
    exts = tuple(e.lower() for e in args.ext)
    for dp, _, fns in os.walk(args.root):
        for fn in fns:
            if fn.lower().endswith(exts):
                yield os.path.join(dp, fn)

def load_done(ck):
    done = set()
    if ck and os.path.exists(ck):
        with open(ck, "r", errors="ignore") as f:
            for line in f:
                line = line.strip()
                if line:
                    done.add(line)
    return done

def append_ck(ck, path):
    if not ck:
        return
    with open(ck, "a") as f:
        f.write(path + "\n")

def scan_smp(p):
    with open(p, "rb") as f:
        d = f.read(64)
    o = 0
    ml, = struct.unpack_from("<H", d, o); o += 2
    magic = d[o:o+ml].decode("latin-1", "ignore"); o += ml
    nl, = struct.unpack_from("<H", d, o); o += 2
    name = d[o:o+nl].decode("latin-1", "ignore"); o += nl
    zero, w, h, const, kind = struct.unpack_from("<IHHHH", d, o); o += 12
    size = os.path.getsize(p)
    rest = size - o
    return {"magic": magic, "name": name, "width": w, "height": h, "kind": kind, "expected": w*h, "actual": rest, "ok_format": (rest == w*h and zero == 0 and magic == "SMP2.0")}

def scan_fsm(p):
    with open(p, "rb") as f:
        head = f.read(0x80)
    magic = head[:4].decode("latin-1", "ignore")
    ver = head[4:13].decode("latin-1", "ignore")
    size = os.path.getsize(p)
    # Variant A: standard "FSM V20090320"
    if magic == "FSM ":
        count, = struct.unpack_from("<I", head, 0x54)
        o = 0x58
        chunks = []
        for _ in range(count):
            if o + 8 > len(head): break
            tag = head[o:o+4]; ln, = struct.unpack_from("<I", head, o+4)
            if tag != b"HM0 ": break
            chunks.append({"tag": tag.decode("latin-1","ignore"), "len": ln})
            o += 8 + ln
            break
        rec_count = rec_size = None
        if chunks:
            hm0_end = 0x58 + 8 + chunks[0]["len"]
            with open(p, "rb") as f:
                f.seek(hm0_end); b = f.read(4)
            if len(b) == 4:
                rec_count, = struct.unpack_from("<I", b)
                if rec_count:
                    rec_size = (size - (hm0_end + 4)) // rec_count
        return {"magic": magic, "version": ver, "chunks": chunks, "record_count": rec_count, "record_size": rec_size, "size": size, "ok_format": True, "variant": "FSM"}
    # Variant B: "Exported Using MapEditor..." (contains HM0 chunk later)
    if head.startswith(b"Exported Using MapEd"):
        with open(p, "rb") as f:
            probe = f.read(256)
        idx = probe.find(b"HM0 ")
        return {"magic": "MAPED", "version": None, "chunks": ([{"tag":"HM0 ","offset":idx}] if idx>=0 else []), "size": size, "ok_format": idx >= 0, "variant": "MapEditor"}
    return {"magic": magic, "version": ver, "size": size, "ok_format": False, "variant": "unknown"}

def scan_dds(p):
    with open(p, "rb") as f:
        h = f.read(128)
    if len(h) < 128 or h[:4] != b"DDS ":
        return {"ok_format": False, "reason": "bad_magic"}
    height, width = struct.unpack_from("<II", h, 12)
    mip = struct.unpack_from("<I", h, 28)[0]
    pf_flags = struct.unpack_from("<I", h, 80)[0]
    fourcc = h[84:88].decode("latin-1", "ignore").strip("\x00").strip() or "uncompressed"
    return {"ok_format": True, "width": width, "height": height, "mips": mip, "fourcc": fourcc, "pf_flags": pf_flags}

def scan_nif_header(p):
    with open(p, "rb") as f:
        line = f.readline(128)
    s = line.decode("latin-1", "ignore").strip()
    ver = None
    if "Version" in s:
        ver = s.split("Version", 1)[1].strip()
    ok = s.startswith("Gamebryo File Format") or s.startswith("NetImmerse File Format") or s.startswith(";Gamebryo KFM File Version")
    return {"ok_format": ok, "header": s[:80], "version": ver}

MODES = {
    ".smp": scan_smp,
    ".fsm": scan_fsm,
    ".dds": scan_dds,
    ".nif": scan_nif_header,
    ".kf": scan_nif_header,
    ".kfm": scan_nif_header,
}

def pick_mode(path, forced):
    if forced and forced != "auto":
        return {"smp":scan_smp,"fsm":scan_fsm,"dds":scan_dds,"nif-header":scan_nif_header}[forced]
    ext = os.path.splitext(path)[1].lower()
    return MODES.get(ext, scan_nif_header)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--ext", nargs="*", default=[".smp",".fsm",".dds",".nif",".kf"])
    ap.add_argument("--list")
    ap.add_argument("--out", required=True)
    ap.add_argument("--checkpoint")
    ap.add_argument("--mode", default="auto")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--progress-every", type=int, default=500)
    a = ap.parse_args()

    done = load_done(a.checkpoint)
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    total = ok = bad = skipped = 0
    # line-buffered output
    out = open(a.out, "a", buffering=1)
    try:
        for p in iter_paths(a):
            if a.limit and total >= a.limit:
                break
            if p in done:
                skipped += 1
                continue
            total += 1
            rec = {"file": p}
            try:
                rec.update(pick_mode(p, a.mode)(p))
                rec["ok"] = True
                ok += 1
            except Exception as e:
                rec["ok"] = False
                rec["error"] = f"{type(e).__name__}: {e}"
                bad += 1
            out.write(json.dumps(rec, ensure_ascii=False) + "\n")
            append_ck(a.checkpoint, p)
            if total % a.progress_every == 0:
                print(f"progress total={total} ok={ok} bad={bad} skipped={skipped}", file=sys.stderr, flush=True)
    finally:
        out.close()
    summary = {"summary": True, "total": total, "ok": ok, "bad": bad, "skipped": skipped, "out": a.out}
    print(json.dumps(summary, ensure_ascii=False), flush=True)
    print(json.dumps(summary, ensure_ascii=False), file=sys.stderr, flush=True)

if __name__ == "__main__":
    main()
