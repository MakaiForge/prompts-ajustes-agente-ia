#!/usr/bin/env python3
import json, sys
p = sys.argv[1] if len(sys.argv) > 1 else 'manifests/prompts-pack.json'
m = json.load(open(p))
for k in ['schemaVersion','product','channel','version','publishedAt','artifacts']:
    assert k in m, k
assert isinstance(m['artifacts'], list) and m['artifacts']
for a in m['artifacts']:
    for k in ['id','kind','os','arch','url','sha256','size']:
        assert k in a, k
print('ok', p)
