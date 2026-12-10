#!/usr/bin/env python3
"""Parse GrandFantasia custom formats: SMP2.0 (map material/terrain grid) and FSM (HM0 chunks).

SMP layout (little-endian):
  u16 len + "SMP2.0"
  u16 len + name ("S040.smp")
  u32 zero
  u16 width
  u16 height
  u16 0x1000 (constant)
  u16 kind
  width*height raw bytes (grid, 0x55 = default material id)

FSM layout:
  char[4] "FSM "
  char[9] "V20090320"
  ...zeros up to 0x54
  u32 chunk_count at 0x54
  chunk_count x { char[4] tag; u32 len; len bytes }
Usage: smp_fsm.py file...
"""
import struct, sys

def parse_smp(d):
    o = 0
    ml, = struct.unpack_from("<H", d, o); o += 2
    magic = d[o:o+ml].decode("latin-1"); o += ml
    nl, = struct.unpack_from("<H", d, o); o += 2
    name = d[o:o+nl].decode("latin-1"); o += nl
    zero, w, h, const, kind = struct.unpack_from("<IHHHH", d, o); o += 12
    return dict(magic=magic, name=name, zero=zero, width=w, height=h,
                const=hex(const), kind=kind, header=o, data=len(d) - o,
                expected=w * h)

def parse_fsm(d):
    magic = d[:4]; ver = d[4:13]
    count, = struct.unpack_from("<I", d, 0x54)   # header count (2), only 1st is a real chunk
    o = 0x58
    chunks = []
    for _ in range(count):
        tag = d[o:o+4]; ln, = struct.unpack_from("<I", d, o + 4)
        if tag != b"HM0 " or o + 8 + ln > len(d):
            break                                     # 2nd header entry is not a chunk
        chunks.append((tag.decode("latin-1"), ln, o))
        o += 8 + ln                                   # HM0 chunk = heightmap
    # After HM0: u32 record_count, then record_count fixed-size records,
    # each = material-layer table (diffuse .dds + alpha .bmp pairs) + placed props/entities.
    rec_count, = struct.unpack_from("<I", d, o); o += 4
    rec_size = (len(d) - o) // rec_count
    records = []
    for i in range(rec_count):
        r = d[o + i * rec_size: o + (i + 1) * rec_size]
        strings = [s.decode("latin-1") for s in r.split(b"\0")
                   if len(s) >= 3 and all(32 <= c < 127 for c in s)]
        records.append(strings[:20])
    return dict(magic=magic, ver=ver, count=count, chunks=chunks,
                rec_count=rec_count, rec_size=rec_size, records=records, size=len(d))

for p in sys.argv[1:]:
    d = open(p, "rb").read()
    if d[2:8] == b"SMP2.0":
        r = parse_smp(d)
        status = "OK" if r["data"] == r["expected"] else "MISMATCH"
        print(f"{p}: SMP {r['name']} {r['width']}x{r['height']} kind={r['kind']} data={r['data']} expected={r['expected']} {status}")
    elif d[:4] == b"FSM ":
        r = parse_fsm(d)
        print(f"{p}: FSM {r['ver'].decode('latin-1')} chunks={[c[0] for c in r['chunks']]} records={r['rec_count']}x{r['rec_size']} size={r['size']}")
        for i, s in enumerate(r["records"]):
            print(f"  rec{i}: {s[:8]}")
    else:
        print(f"{p}: unknown")
