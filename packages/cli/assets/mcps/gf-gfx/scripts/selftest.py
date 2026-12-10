#!/usr/bin/env python3
"""Self-test for gf-gfx MCP (no external client needed beyond bun+python3).
Runs JSON-RPC smoke calls against gf-gfx-mcp.ts and verifies outputs.
Usage: python3 selftest.py [GF_CLIENT_ROOT]
Exit 0 = all pass, 1 = failures.
"""
import json, os, subprocess, sys, tempfile, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
MCP = os.path.join(HERE, "..", "gf-gfx-mcp.ts")
if not os.path.exists(MCP):
    MCP = os.path.join(HERE, "gf-gfx-mcp.ts")
GF = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("GF_CLIENT", "")

def rpc(msgs, timeout=120, env=None):
    inp = "".join(json.dumps(m)+"\n" for m in msgs)
    e = os.environ.copy()
    if env: e.update(env)
    p = subprocess.run(["bun", MCP], input=inp, text=True, capture_output=True, timeout=timeout, env=e)
    lines = []
    for l in p.stdout.splitlines():
        l=l.strip()
        if l.startswith("{"):
            try: lines.append(json.loads(l))
            except: pass
    return lines, p.stderr

def ok(name, cond, detail=""):
    status = "PASS" if cond else "FAIL"
    print(f"[{status}] {name}" + (f" :: {detail}" if detail else ""))
    return 0 if cond else 1

def main():
    fails = 0
    init = {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"selftest","version":"1"}}}
    listreq = {"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}

    lines, err = rpc([init, listreq])
    tools = []
    for l in lines:
        if l.get("id")==2:
            tools = [t["name"] for t in l.get("result",{}).get("tools",[])]
    fails += ok("initialize+tools/list", "gf_gfx_scan" in tools and "gf_gfx_bsg_info" in tools, f"tools={len(tools)}")

    if not GF or not os.path.isdir(GF):
        print(f"[SKIP] GF client not found (pass path arg or GF_CLIENT). Skipping data tests.")
        print(f"SUMMARY fails={fails} skipped=data")
        return 1 if fails else 0

    smp = fsm = nif = bsg = None
    xmf = os.path.join(GF, "cltax.xmf")
    for root,_,files in os.walk(os.path.join(GF,"map","model")):
        for fn in files:
            p=os.path.join(root,fn)
            fl=fn.lower()
            if not smp and fl.endswith('.smp'): smp=p
            if not fsm and fl.endswith('.fsm'): fsm=p
        if smp and fsm: break
    for root,_,files in os.walk(os.path.join(GF,"char","model")):
        for fn in files:
            if fn.lower().endswith('.nif'): nif=os.path.join(root,fn); break
        if nif: break
    for root,_,files in os.walk(os.path.join(GF,"map","model","object")):
        for fn in files:
            p=os.path.join(root,fn)
            if fn.lower().endswith('.bsg') and os.path.getsize(p)>0: bsg=p; break
        if bsg: break

    tmp = tempfile.mkdtemp(prefix="gf-gfx-test-")
    try:
        if smp:
            lines,_ = rpc([init, {"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"gf_gfx_smp_info","arguments":{"file":smp}}}])
            txt = lines[-1]["result"]["content"][0]["text"] if lines else ""
            fails += ok("smp_info", '"ok": true' in txt.lower() or '"ok":true' in txt.lower(), os.path.basename(smp))
        else:
            print("[SKIP] smp_info")
        if fsm:
            lines,_ = rpc([init, {"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gf_gfx_fsm_info","arguments":{"file":fsm}}}])
            txt = lines[-1]["result"]["content"][0]["text"] if lines else ""
            fails += ok("fsm_info", '"ok": true' in txt.lower() or '"ok":true' in txt.lower(), os.path.basename(fsm))
        else:
            print("[SKIP] fsm_info")
        scan_root = os.path.dirname(smp) if smp else os.path.join(GF,"map","model")
        out = os.path.join(tmp,"scan.jsonl"); ck = out+".ck"
        lines,_ = rpc([init, {"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"gf_gfx_scan","arguments":{"root":scan_root,"ext":[".smp",".fsm"],"out":out,"checkpoint":ck,"limit":5}}}])
        txt = lines[-1]["result"]["content"][0]["text"] if lines else ""
        fails += ok("scan", os.path.exists(out) and '"summary"' in txt, f"out={os.path.exists(out)}")
        if os.path.exists(xmf):
            lines,_ = rpc([init, {"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"gf_gfx_probe_container","arguments":{"file":xmf}}}])
            txt = lines[-1]["result"]["content"][0]["text"] if lines else ""
            fails += ok("probe_xmf", '"ok": true' in txt.lower() or '"ok":true' in txt.lower(), "cltax.xmf")
        if bsg:
            lines,_ = rpc([init, {"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"gf_gfx_bsg_info","arguments":{"file":bsg}}}])
            txt = lines[-1]["result"]["content"][0]["text"] if lines else ""
            fails += ok("bsg_info", '"chunk_count"' in txt and ('"ok":true' in txt.lower().replace(' ','')), os.path.basename(bsg))
        pyffi = os.environ.get("GF_GFX_PYFFI","")
        if nif and pyffi and os.path.isdir(pyffi):
            env={"GF_GFX_PYFFI":pyffi}
            lines,_ = rpc([init, {"jsonrpc":"2.0","id":8,"method":"tools/call","params":{"name":"gf_gfx_nif_info","arguments":{"file":nif}}}], env=env)
            txt = lines[-1]["result"]["content"][0]["text"] if lines else ""
            fails += ok("nif_info", '"blocks"' in txt and not txt.lower().startswith('pyffi não configurado'), os.path.basename(nif))
            lines,_ = rpc([init, {"jsonrpc":"2.0","id":9,"method":"tools/call","params":{"name":"gf_gfx_nif_deep_batch","arguments":{"pattern":os.path.join(os.path.dirname(nif),"*.nif"),"limit":3,"out":os.path.join(tmp,"deep.jsonl"),"checkpoint":os.path.join(tmp,"deep.ck")}}}], env=env, timeout=180)
            txt = lines[-1]["result"]["content"][0]["text"] if lines else ""
            fails += ok("nif_deep_batch", ('"summary":true' in txt.lower().replace(' ','')) and ('"fail":0' in txt.lower().replace(' ','')), "limit=3")
            lines,_ = rpc([init, {"jsonrpc":"2.0","id":10,"method":"tools/call","params":{"name":"gf_gfx_nif_export_obj","arguments":{"file":nif,"outdir":os.path.join(tmp,"obj")}}}], env=env, timeout=180)
            txt = lines[-1]["result"]["content"][0]["text"] if lines else ""
            has_obj = any(fn.endswith('.obj') for fn in os.listdir(os.path.join(tmp,'obj')) ) if os.path.isdir(os.path.join(tmp,'obj')) else False
            fails += ok("nif_export_obj", has_obj or '.obj' in txt, txt[:100])
        else:
            print(f"[SKIP] nif_info/deep/export (pyffi={bool(pyffi)} nif={bool(nif)})")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    print(f"SUMMARY fails={fails}")
    return 1 if fails else 0

if __name__=='__main__':
    sys.exit(main())
