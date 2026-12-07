# Desenvolvimento Local / Artefatos Locais

## Objetivo

Separar o que é **código portátil do fork** do que é **estado local de máquina** (runtime, caches, backups, envs, credenciais).

## Artefatos locais (não portáveis)

Ignorados por padrão no `.gitignore`:

- `/runtime/` — dados/config/cache/tmp locais do ambiente
- `/downloads/` — downloads locais
- `/backup-freebridge/` — backup local
- `/.update-backup-*` — backups de update
- `/zen-proxy-env/` — ambiente local
- `.opencode/*.bak*` — backups de config local
- `dist/`, `.turbo/`, `.cache/` — gerados

## Scripts locais

Wrappers na raiz (compatibilidade) apontam para `script/local/`:

- `abrir-novo-fork.sh` → `script/local/abrir-novo-fork.sh`
- `verificar-antiloop.sh` → `script/local/verificar-antiloop.sh`
- `mcp-bin/*.sh` → `script/local/mcp-bin/*.sh`

Veja `script/local/README.md`.

## Convenções

- Não commitar segredos, tokens, credenciais ou paths absolutos de máquina.
- Preferir variáveis de ambiente e paths relativos ao root do repo.
- Configs de máquina devem ficar em diretórios ignorados ou fora do repo.
- Antes de compartilhar patch/fork, rodar `bun run check`.

## Builds/binários locais

- Builds geram artefatos grandes em `packages/cli/dist/` e bundles em `/home/cas/Área de trabalho/` (quando empacotado manualmente).
- Não commitar binários >2GB/payloads gerados no repo.
- Para teste limpo de bootstrap, use `MAKAICODE_DATA_DIR=/tmp/makai-test`.

## Limpeza segura

Revisar antes de apagar. Exemplos geralmente seguros (se regeneráveis):

- `dist/`, `.turbo/`, `.cache/`
- backups `.opencode/*.bak*`

Evite apagar `/runtime/` sem entender o impacto no seu ambiente local.
