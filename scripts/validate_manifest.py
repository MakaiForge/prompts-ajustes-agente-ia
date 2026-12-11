#!/usr/bin/env python3
import json, sys, re
path = sys.argv[1] if len(sys.argv) > 1 else 'manifests/prompts-pack.json'
m = json.load(open(path))
for k in ['schemaVersion','product','channel','version','publishedAt','artifacts']:
    assert k in m, f'missing {k}'
assert isinstance(m['artifacts'], list)
if not m['artifacts']:
    print('ok (no artifacts yet)', path); sys.exit(0)
for a in m['artifacts']:
    for k in ['id','os','arch','url','sha256','size']:
        assert k in a, f'missing {k} in artifact'
    assert a['os'] in ('linux','windows','macos')
    assert a['arch'] in ('x64','arm64')
    assert re.fullmatch(r'[a-fA-F0-9]{64}', a['sha256'])
    assert isinstance(a['size'], int) and a['size'] > 0
print('ok', path)
