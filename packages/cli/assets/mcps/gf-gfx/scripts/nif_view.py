#!/usr/bin/env python3
"""Minimal NIF viewer prototype: extract triangle meshes + textures to Wavefront OBJ.

Reads GrandFantasia (Gamebryo NIF 20.2.0.8) geometry blocks (NiTriShape/NiTriStrips)
via PyFFI and writes one .obj per file. Reproducible: pyffi + nif.xml (official).
Usage: nif_view.py <file.nif> [outdir]
"""
import sys, os, warnings
warnings.filterwarnings("ignore")
PYFFI = os.environ.get("PYFFI_PATH") or os.environ.get("GF_GFX_PYFFI") or ""
if PYFFI:
    sys.path.insert(0, PYFFI)
from pyffi.formats.nif import NifFormat

TEX_SLOTS = ("base_texture", "dark_texture", "detail_texture", "gloss_texture",
             "glow_texture", "bump_map_texture", "normal_texture",
             "decal_0_texture", "decal_1_texture", "decal_2_texture", "decal_3_texture")

def tex_names(prop):
    out = []
    for slot in TEX_SLOTS:
        try:
            t = getattr(prop, slot, None)
            if t is not None and t.source is not None and t.source.file_name:
                fn = t.source.file_name
                if isinstance(fn, bytes):
                    fn = fn.decode("latin-1")
                out.append(fn)
        except Exception:
            pass
    return out

def extract(path, outdir):
    data = NifFormat.Data()
    with open(path, "rb") as f:
        data.read(f)
    base = os.path.splitext(os.path.basename(path))[0]
    obj = []
    vtx_off = 0
    nverts = nfaces = 0
    texs = set()
    for b in data.blocks:
        if not isinstance(b, NifFormat.NiTriBasedGeom):
            continue
        d = b.data
        if d is None or getattr(d, "num_vertices", 0) == 0:
            continue
        for v in d.vertices:
            obj.append(f"v {v.x:.6f} {v.y:.6f} {v.z:.6f}")
        if d.has_normals:
            for n in d.normals:
                obj.append(f"vn {n.x:.6f} {n.y:.6f} {n.z:.6f}")
        has_uv = d.has_uv and d.uv_sets
        if has_uv:
            for uv in d.uv_sets[0]:
                obj.append(f"vt {uv.u:.6f} {1.0 - uv.v:.6f}")
        tris = d.get_triangles()
        for tri in tris:
            a, b2, c = tri
            if has_uv:
                obj.append(f"f {a+vtx_off+1}/{a+vtx_off+1} {b2+vtx_off+1}/{b2+vtx_off+1} {c+vtx_off+1}/{c+vtx_off+1}")
            else:
                obj.append(f"f {a+vtx_off+1} {b2+vtx_off+1} {c+vtx_off+1}")
        nverts += d.num_vertices
        nfaces += len(tris)
        vtx_off += d.num_vertices
        for prop in b.properties:
            if isinstance(prop, NifFormat.NiTexturingProperty):
                for tn in tex_names(prop):
                    texs.add(tn.replace(chr(92), "/").split("/")[-1])
    os.makedirs(outdir, exist_ok=True)
    op = os.path.join(outdir, base + ".obj")
    with open(op, "w") as f:
        f.write("# " + path + chr(10))
        for t in sorted(texs):
            f.write("# texture: " + t + chr(10))
        f.write(chr(10).join(obj))
        f.write(chr(10))
    return op, nverts, nfaces, sorted(texs)

if __name__ == "__main__":
    p = sys.argv[1]
    od = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.getcwd(), 'gf-gfx-out', 'obj')
    op, nv, nf, tx = extract(p, od)
    print(f"{op}: verts={nv} tris={nf} textures={tx}")
