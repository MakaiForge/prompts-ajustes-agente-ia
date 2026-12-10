#!/usr/bin/env python3
"""Parse GrandFantasia BSG (BSGBLIB) container. Read-only, defensive.
Observed (UD112.bsg): 34 chunks. Chunk boundary = next 'BSG\x01' offset.
Layout (heuristic, confirmed on UD112.bsg):
  File header: 'BSGBLIB'(7) + ver(u8) + u32(0) + u32(field) + ... until first BSG\x01
  Per chunk:
    'BSG\x01' (4) + 10 bytes (u32,u32,u16 observed as 0,0,0,1)  => 14 bytes before BLIB
    'BLIB'    (4) + 7*u32 header (28 bytes)
    payload   = remaining bytes until next BSG\x01 (or EOF)
BLIB u32[1] looked like a size in some samples but does NOT match chunk boundary; real payload
extends to next chunk. Parser reports both values and marks mismatch. No semantic decode yet.
"""
import json, struct, sys

def parse_bsg(path):
    d=open(path,'rb').read()
    r={"file":path,"size":len(d)}
    if not d.startswith(b'BSGBLIB') and b'BSG' not in d[:32]:
        r.update(ok=False,error="not BSG/BSGBLIB"); return r
    r["magic"]="BSGBLIB" if d.startswith(b'BSGBLIB') else "BSG?"
    offs=[]
    i=0
    while True:
        i=d.find(b'BSG\x01', i)
        if i<0: break
        offs.append(i); i+=1
    r["first_chunk_offset"]=d.find(b'BSG\x01')
    r["file_header_hex"]=d[:min(r["first_chunk_offset"] if r["first_chunk_offset"]>=0 else 64, 64)].hex()
    chunks=[]
    for k,off in enumerate(offs):
        nxt = offs[k+1] if k+1 < len(offs) else len(d)
        chunk=d[off:nxt]
        blib = chunk.find(b'BLIB')
        item={"index":k,"bsg_offset":off,"chunk_size":len(chunk)}
        if blib >= 0:
            item["blib_offset_in_chunk"]=blib
            hdr_off = blib+4
            if hdr_off+28 <= len(chunk):
                hdr = list(struct.unpack_from('<7I', chunk, hdr_off))
                item["blib_hdr_u32"]=hdr
                item["blib_u32_1"]=hdr[1]
                payload_off = blib+32
                payload = chunk[payload_off:]
                item["payload_offset"]=off+payload_off
                item["payload_size"]=len(payload)
                item["blib_u32_1_matches_payload"]= (hdr[1] == len(payload))
                strings=[]; cur=b''
                for by in payload[:4096]:
                    if 32 <= by < 127: cur += bytes([by])
                    else:
                        if len(cur)>=4: strings.append(cur.decode('latin-1','ignore'))
                        cur=b''
                if len(cur)>=4: strings.append(cur.decode('latin-1','ignore'))
                item["strings"]=strings[:8]
                subs=[]
                pl=payload.lower()
                for sig in [b'gamebryo', b'nif', b'niobject', b'dds ', b'.nif', b'.dds', b'.kf', b'.tga']:
                    if sig in pl: subs.append(sig.decode('latin-1','ignore').strip())
                item["subsignatures"]=subs
            else:
                item["error"]="truncated blib header"
        else:
            item["error"]="no BLIB"
        chunks.append(item)
    r["chunk_count"]=len(chunks)
    r["items"]=chunks
    r["ok"]=True
    return r

if __name__=='__main__':
    res=parse_bsg(sys.argv[1])
    print(json.dumps(res, ensure_ascii=False))
