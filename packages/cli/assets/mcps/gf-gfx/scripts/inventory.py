#!/usr/bin/env python3
import os, sys, json, collections

def scan(root, out_path=None):
    exts = collections.Counter()
    sizes = collections.Counter()
    biggest = []
    for dp, _, fns in os.walk(root):
        for fn in fns:
            p = os.path.join(dp, fn)
            try:
                st = os.stat(p)
            except Exception:
                continue
            ext = os.path.splitext(fn)[1].lower() or "<none>"
            exts[ext] += 1
            sizes[ext] += st.st_size
            biggest.append((st.st_size, os.path.relpath(p, root)))
    biggest.sort(reverse=True)
    out = {
        "root": root,
        "total_bytes": sum(sizes.values()),
        "files": sum(exts.values()),
        "by_extension": {k: {"count": exts[k], "bytes": sizes[k]} for k,_ in exts.most_common()},
        "by_top_dir_bytes": dict(sizes.most_common()),
        "largest_files": [{"bytes": b, "path": p} for b, p in biggest[:50]],
    }
    text = json.dumps(out, ensure_ascii=False, indent=2)
    if out_path:
        os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
        with open(out_path, 'w') as f: f.write(text)
    print(text)

if __name__ == "__main__":
    root = sys.argv[1] if len(sys.argv) > 1 else "."
    out = sys.argv[2] if len(sys.argv) > 2 else None
    scan(root, out)
