#!/usr/bin/env python3
"""Gallery prototype: render extracted OBJ previews + texture list into an HTML index.

For each NIF: extract mesh via nif_view, list textures, and emit a card with
vertex/tri counts, texture names and a link to the OBJ (openable in Blender).
Usage: gallery.py <outdir-obj> <index.html>
"""
import sys, os, glob, html

def main(objdir, out):
    items = sorted(glob.glob(os.path.join(objdir, "*.obj")))
    rows = []
    for p in items:
        texs, nv, nf = [], 0, 0
        with open(p, errors="ignore") as f:
            for line in f:
                if line.startswith("# texture: "):
                    texs.append(line[len("# texture: "):].strip())
                elif line.startswith("v "):
                    nv += 1
                elif line.startswith("f "):
                    nf += 1
        tex = ", ".join(texs) or "(sem textura)"
        rows.append(
            f'<div class="card"><h3>{html.escape(os.path.basename(p))}</h3>'
            f'<p>verts={nv} tris={nf}</p><p class="tex">{html.escape(tex)}</p>'
            f'<a href="{html.escape(os.path.basename(p))}">OBJ</a></div>')
    doc = ("<!doctype html><meta charset=utf-8><title>GF Gallery</title>"
           "<style>body{background:#111;color:#ddd;font-family:sans-serif}"
           ".grid{display:flex;flex-wrap:wrap;gap:8px}.card{background:#222;padding:8px;"
           "border-radius:6px;width:260px}.tex{color:#8cf}h3{margin:0 0 4px}"
           "a{color:#fc6}</style>"
           f"<h1>GrandFantasia Assets ({len(items)})</h1><div class=grid>{''.join(rows)}</div>")
    with open(out, "w") as f:
        f.write(doc)
    print(f"{out}: {len(items)} cards")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
