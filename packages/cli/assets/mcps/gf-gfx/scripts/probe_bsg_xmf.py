#!/usr/bin/env python3
"""Quick probe for GF BSG/XMF containers (read-only, header-only)."""
import json, os, struct, sys
p=sys.argv[1]
d=open(p,'rb').read()
r={"file":p,"size":len(d)}
if d[:3] == b"BSG" or b"BSGBLIB" in d[:16]:
    r["magic"]="BSGBLIB"
    tags=[]
    for tag in [b"BSGBLIB", b"BSG\x01", b"BLIB"]:
        pos=0
        while True:
            pos=d.find(tag,pos)
            if pos<0: break
            tags.append({"tag":tag.decode('latin-1','ignore').replace('\x01','\\x01'),"offset":pos})
            pos+=1
            if len(tags)>20: break
    r["tags"]=tags[:20]
    r["ok"]=len(d)>0
elif p.lower().endswith('.xmf') or (len(d)>=8 and len(d)%4==0 and len(d)>0):
    vals=list(struct.unpack_from('<'+str(min(len(d)//4,16))+'I', d, 0))
    r["magic"]="XMF?"
    r["u32_le_head"]=vals
    r["ok"]=True
else:
    r["magic"]=d[:8].hex()
    r["ok"]=False
print(json.dumps(r, ensure_ascii=False))
