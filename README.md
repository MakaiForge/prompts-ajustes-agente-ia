# prompts-ajustes-agente-ia

Repositório público de **prompts, agentes, knowledge e documentação** do MakaiCode.

Objetivo: histórico auditável + fonte de atualização (manifesto/SHA256) para bootstrap/update.

## Uso rápido
```bash
python3 scripts/validate_manifest.py manifests/prompts-pack.json
```

## Conteúdo
Ver `INDEX.md`.

## Regras
- Sem segredos/tokens/chaves privadas.
- Sem binários grandes/dist/caches.
- Publicação de atualização = artefato + manifesto pinado (sha256/size/origem).
