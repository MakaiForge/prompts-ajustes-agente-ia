#!/usr/bin/env python3
import json, subprocess, os, sys
p = sys.argv[1] if len(sys.argv) > 1 else 'packages/cli/assets/mcps/dev-intel/dev-intel-mcp.ts'
env = os.environ.copy(); env['MAKAICODE_DATA_DIR']='/tmp/makai/devintel-selftest'
msgs=[
 {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"t","version":"1"}}},
 {"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}},
 {"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"dev_tool_status","arguments":{}}},
 {"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"dev_memory_put","arguments":{"project":"selftest","category":"project","key":"k","value":"v"}}},
 {"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"dev_memory_get","arguments":{"project":"selftest","category":"project","key":"k"}}},
 {"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"dev_learning_record","arguments":{"project":"selftest","problem":"p","attempt":"a","result":"confirmed","evidence":"ok"}}},
 {"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"dev_learning_record","arguments":{"project":"selftest","problem":"p2","attempt":"a2","result":"confirmed","evidence":""}}},
]
inp="".join(json.dumps(m)+"\n" for m in msgs)
proc=subprocess.run(['bun',p], input=inp, text=True, capture_output=True, timeout=90, env=env)
lines=[json.loads(l) for l in proc.stdout.splitlines() if l.strip().startswith('{')]
byid={l.get('id'):l for l in lines}
fails=0
def ok(name,cond,detail=""):
    global fails
    print(("[PASS]" if cond else "[FAIL]")+" "+name+(" :: "+str(detail) if detail else ""))
    if not cond: fails+=1
tools=byid[2]['result']['tools']
ok('tools_list', len(tools)==14, len(tools))
s=json.loads(byid[3]['result']['content'][0]['text'])
ok('tool_status', isinstance(s.get('tools'),dict) and 'rg' in s['tools'])
m=json.loads(byid[4]['result']['content'][0]['text']); ok('memory_put', m.get('ok') is True)
mg=json.loads(byid[5]['result']['content'][0]['text']); ok('memory_get', mg.get('latest',{}).get('value')=='v')
lr=json.loads(byid[6]['result']['content'][0]['text']); ok('learning_confirmed_with_evidence', lr['stored']['result']=='confirmed' and lr['stored']['validated'] is True)
lb=json.loads(byid[7]['result']['content'][0]['text']); ok('learning_downgrade_without_evidence', lb['stored']['result']=='proposed' and lb['stored']['validated'] is False)
print("SUMMARY fails="+str(fails))
sys.exit(1 if fails else 0)
