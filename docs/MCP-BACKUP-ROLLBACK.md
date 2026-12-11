# MCP — backup, rastreabilidade e rollback (máquina do operador)

> **Escopo:** runbook pessoal desta máquina. Não é documentação upstream e não serve para outros
> usuários: os caminhos, exclusões de segredo e decisões abaixo são do operador. O fork já
> reprovisiona o runtime via bootstrap (e via Debootstrap numa instalação limpa), então este
> documento existe para responder **onde** e **por que** configurar cada peça e **como reverter**
> sem derrubar o sistema MCP que já funciona.

Regra de ouro: **backup é garantia de reversibilidade, não autorização para mudança destrutiva.**
Nenhuma alteração em MCP, ferramentas, agentes, plugins ou ativação contextual começa sem um ponto
de restauração verificável, esta documentação e um plano de rollback.

## 1. Fonte de verdade vs. estado gerado

| Camada | O que é | Fonte de verdade? |
|---|---|---|
| Fork (`packages/cli/assets/mcps/**`, `catalog.json`, `bootstrap.ts`, `manifest.json`) | Código e catálogo dos MCPs | **Sim** |
| Config do fork (`.opencode/opencode.jsonc`, `.opencode/mcp-index.json`) | Registro/ativação por projeto | **Sim** |
| Config do usuário (`$MAKAICODE_CONFIG_DIR`, padrão `~/.config/makai`) | Config efetiva, agentes, skills, knowledge, plugins | **Sim** (customizações locais) |
| Runtime (`$MAKAICODE_DATA_DIR`, padrão `~/.local/share/makai`) | `mcps/<id>/bin`, `scripts/local/mcp-bin`, `mcp/managed.json`, `state/*.json` | **Gerado** pelo bootstrap |
| Descoberta/ativação | `mcp-intelligence/registry.json`, `mcp-sessions/<sessão>.json` | **Cache/estado** por sessão |

Consequência prática: `managed.json` e `state/mcps.json` **não** são editados à mão nem tratados como
fonte; reinstalação limpa os regenera. O backup preserva o que é difícil de recriar (customizações,
knowledge, configs, fontes), não o que o bootstrap refaz.

## 2. Mapa real do sistema MCP

### 2.1 Fontes no fork

| Peça | Caminho | Papel |
|---|---|---|
| Catálogo | `packages/cli/assets/mcp/catalog.json` | Lista canônica de MCPs (`id`, `type`, `default_enabled`, `platforms`) |
| Fontes dos MCPs | `packages/cli/assets/mcps/<id>/` | Código/bundle/launcher de cada MCP do fork |
| Bootstrap | `packages/cli/src/bootstrap.ts` | Instala componentes e gera `state/mcp/managed.json` |
| Manifesto | `packages/cli/assets/manifest.json` | Componentes/artefatos instaláveis |
| Runtime MCP | `packages/core/src/mcp/` | Cliente, pool, lazy, focus, intelligence |
| Router | `packages/core/src/tool/plugin/mcp-router.ts` | `mcp_status/activate/deactivate/focus/search_tools/get_tool_details/call_tool` |
| Config do projeto | `.opencode/opencode.jsonc` + `.opencode/mcp-index.json` | Servidores e metadados de ativação por projeto |

### 2.2 Runtime instalado

| Peça | Caminho (dentro de `$MAKAICODE_DATA_DIR`) | Papel |
|---|---|---|
| Binários/launchers | `mcps/<id>/bin/` | Executáveis chamados pelo `command` do config |
| Wrappers extras | `scripts/local/mcp-bin/` | Launchers de `aleph`, `gsd`, `gf-tools` |
| Registro gerenciado | `mcp/managed.json` | Servidores instalados + `_managed.present/bin` |
| Estado do bootstrap | `state/bootstrap.json`, `state/runtimes.json` | Componentes e versões de runtime |
| Fingerprint MCP | `state/mcps.json` | Hash/timestamp do último inventário |

### 2.3 Config e descoberta

| Peça | Caminho | Papel |
|---|---|---|
| Config efetiva | `$MAKAICODE_CONFIG_DIR/opencode.jsonc` (ou `.json`) | Provedores, modelos, plugins, `mcp.servers` |
| Índice de ativação | `$MAKAICODE_CONFIG_DIR/mcp-index.json` | Descrição/tags/`always_on` por servidor |
| Compat OpenCode | `~/.config/opencode/opencode.json` | Espelho/compatibilidade |
| Registry do motor | `Global.Path.state/mcp-intelligence/registry.json` | Cache de tools/hashes/métricas |
| Sessões MCP | `.../mcp-sessions/<session>.json` | Ativação isolada por sessão |

## 3. Onde e por que configurar (mapa de decisão)

| Objetivo | Onde mexer | Por quê |
|---|---|---|
| Adicionar um MCP do fork | `catalog.json` + `packages/cli/assets/mcps/<id>/` + `bootstrap.ts` | Catálogo declara; bootstrap instala o artefato |
| Corrigir tool/schema de um MCP | `packages/cli/assets/mcps/<id>/` | É a fonte; runtime é cópia gerada |
| Alterar comando/env/timeout/pool | `.opencode/opencode.jsonc` (projeto) e config do usuário | O cliente lê `mcp.servers`; `pool` exige protocolo moderno |
| Ajustar ativação/roteamento por tags | `.opencode/mcp-index.json` e `mcp-index.json` do usuário | O router/intelligence usa descrição+tags |
| Criar/ajustar agente que usa MCP | `$MAKAICODE_CONFIG_DIR/agents/` | Permissões e escopo por agente |
| Descoberta progressiva | `packages/core/src/mcp/intelligence*.ts` + router | Catalog → Inspect → Execute; evita despejar schemas |
| Diagnosticar instalação | `makai mcp doctor` / `makai mcp status` | Compara catálogo vs. `managed.json` |

Regra de precedência: **fonte no fork > config do projeto > config do usuário > estado gerado.**
Nunca "conserte" um MCP editando o binário em `$MAKAICODE_DATA_DIR`: a próxima instalação sobrescreve.

## 4. O que entra e o que não entra no backup

### Entra (preserva customização e reprodutibilidade)

- Fork: `packages/cli/assets/mcps/**`, `packages/cli/assets/mcp/catalog.json`,
  `packages/cli/assets/manifest.json`, `packages/cli/src/bootstrap.ts`,
  `packages/core/src/mcp/**`, `packages/core/src/tool/plugin/mcp-router.ts`.
- Config do projeto: `.opencode/opencode.jsonc`, `.opencode/mcp-index.json`, `.opencode/agent/`,
  `.opencode/skills/`, `.opencode/tool/`.
- Config do usuário: `$MAKAICODE_CONFIG_DIR` (`AGENTS.md`, `agents/`, `commands/`, `knowledge/`,
  `skills/`, `plugins/` fonte, `mcp-index.json`, `opencode.jsonc`).
- Runtime relevante: `mcps/**` (sem `node_modules`), `scripts/local/mcp-bin/`, `mcp/managed.json`,
  `state/bootstrap.json`, `state/runtimes.json`, `state/mcps.json`.
- Documentação: `docs/MCP*.md`, `docs/INDEX.md`, `docs/CONFIG-MAP.md`.
- Dependências/versões: `package.json`, `bun.lock`, `requirements.txt`, `state/runtimes.json`.

### Não entra (segredo, cache ou descartável)

- `$MAKAICODE_DATA_DIR/opencode2api/connection.json` e qualquer `*secret*`/`*token*`.
- Chaves inline em configs (`apiKey`, `headers.Authorization`) — ver §5.
- Logs (`*.log`, `tool-output/`), bancos/WAL (`*.db*`), sessões (`mcp-sessions/`), caches,
  `node_modules/`, `.git/`, `dist/`, `runtime/`, `downloads/`, browsers/agent profiles.

## 5. Segredos

- Backup em diretório `0700` e arquivos `0600`; nunca em local compartilhado/sincronizado aberto.
- Se o backup precisar viajar, **não** inclua `connection.json` nem chaves: preserve apenas as
  referências (nome da variável, caminho do arquivo, comando de regeneração).
- As chaves inline no config podem ser reemitidas por `makai opencode2api setup --force` /
  `password --set`; o backup deve registrar *que* existe chave, não o valor em claro.
- Ao restaurar, reaplique credenciais pelo fluxo seguro, não copiando blobs antigos.

## 6. Procedimento de backup (referência — não executar por rotina)

> Nesta máquina o Debootstrap reprovisiona o runtime; o backup abaixo serve para preservar
> customizações antes de uma alteração de MCP. O backup é independente: não é diretório de trabalho.

```bash
set -euo pipefail
STAMP=$(date +%Y%m%d-%H%M%S)
BKP="$HOME/.local/share/makai/backups/mcp-$STAMP"
install -d -m 700 "$BKP"

DATA="${MAKAICODE_DATA_DIR:-$HOME/.local/share/makai}"
CFG="${MAKAICODE_CONFIG_DIR:-$HOME/.config/makai}"
FORK="/caminho/do/fork/Makai_coder"

# 1) Runtime MCP (sem caches/segredos)
tar -czf "$BKP/data-mcp.tar.gz" -C "$DATA" \
  --exclude='*/node_modules' --exclude='opencode2api/connection.json' \
  --exclude='*.log' --exclude='tool-output' --exclude='*.db*' \
  mcps scripts/local/mcp-bin mcp state

# 2) Config do usuário e do projeto
tar -czf "$BKP/config-makai.tar.gz" -C "$(dirname "$CFG")" \
  --exclude='*/node_modules' --exclude='*/plugins/*/node_modules' "$(basename "$CFG")"
tar -czf "$BKP/project-opencode.tar.gz" -C "$FORK" \
  --exclude='*/node_modules' .opencode

# 3) Fontes MCP do fork
tar -czf "$BKP/fork-mcp-src.tar.gz" -C "$FORK" \
  packages/cli/assets/mcp packages/cli/assets/mcps \
  packages/cli/src/bootstrap.ts packages/cli/assets/manifest.json \
  packages/core/src/mcp packages/core/src/tool/plugin/mcp-router.ts \
  docs/MCP.md docs/MCP-SISTEMA.md docs/MCP-INTELLIGENCE-ENGINE.md \
  docs/MCP-BACKUP-ROLLBACK.md docs/INDEX.md docs/CONFIG-MAP.md \
  AGENTS.md package.json bun.lock

# 4) Hashes + manifesto de integridade
( cd "$BKP" && sha256sum ./*.tar.gz > SHA256SUMS )
( cd "$BKP" && find . -type f -printf '%P\t%s\n' | sort > MANIFEST.tsv )
chmod 600 "$BKP"/* 2>/dev/null || true
echo "backup: $BKP"
```

Verificação imediata:

```bash
( cd "$BKP" && sha256sum -c SHA256SUMS )
for f in "$BKP"/*.tar.gz; do tar -tzf "$f" >/dev/null && echo "ok: $f"; done
```

## 7. Plano de rollback (somente o necessário)

1. **Identificar o que mudou.** `git -C "$FORK" status --short` e `git -C "$FORK" diff`; comparar
   `MANIFEST.tsv`/hashes com o estado atual. Listar só os componentes afetados (um MCP, um config,
   um agente), nunca "restaurar tudo".
2. **Interromper só o necessário.** Ver o que está vivo:
   `pgrep -af 'mcps/|scripts/local/mcp-bin/'`. Encerrar apenas os PIDs do servidor afetado; para o
   gateway, `makai opencode2api stop`. Não derrubar o app inteiro sem necessidade.
3. **Restaurar os arquivos correspondentes.** Extrair o tar para um diretório temporário e aplicar
   só os caminhos afetados com `cp`/`rsync --backup`; **nunca** `rm -rf` do data dir nem sobrescrever
   alterações legítimas posteriores. Se houver mudança local mais nova, fazer merge manual.
4. **Verificar permissões, dependências e integridade.** `chmod` esperado nos launchers (`+x`),
   `sha256sum -c`, `bun install`/`pip` só se a mudança tocou dependências, e validar JSON:
   `python3 -m json.tool mcp/managed.json >/dev/null`.
5. **Confirmar que os MCPs originais voltaram.** `makai mcp status` e `makai mcp doctor`; comparar
   `present/missing` com o esperado.
6. **Validar descoberta e execução.** Fazer o fluxo real: `mcp_search_tools` →
   `mcp_get_tool_details` → `mcp_call_tool` para uma tool inofensiva do servidor restaurado; para
   stdio puro, handshake `initialize` + `tools/list`.

Se o rollback não restaurar o comportamento, **pare**: não encadeie restaurações destrutivas; colete
`makai mcp logs`, o PID/launcher e o erro exato.

## 8. Testar o rollback numa cópia isolada

```bash
TEST="/tmp/makai/restore-test-$(date +%Y%m%d-%H%M%S)"
install -d -m 700 "$TEST/data" "$TEST/config"
tar -xzf "$BKP/data-mcp.tar.gz"   -C "$TEST/data"
tar -xzf "$BKP/config-makai.tar.gz" -C "$TEST/config"
( cd "$BKP" && sha256sum -c SHA256SUMS )

# doctor/status isolados (não aponta o app real para a cópia)
MAKAICODE_DATA_DIR="$TEST/data" MAKAICODE_CONFIG_DIR="$TEST/config/$(basename "$CFG")" \
  makai mcp doctor

# integridade dos JSONs restaurados
python3 -m json.tool "$TEST/data/mcp/managed.json" >/dev/null && echo "managed.json ok"
```

Limite honesto: alguns launchers/bundles podem ter caminho do data dir embutido. Nesse caso, a
validação isolada cobre estrutura, permissões, hashes e JSON; o handshake real de um servidor deve
ser feito após restaurar no local correto (passo 6), não contra a cópia.

## 9. Compatibilidade

- Compatível: trocar fontes em `packages/cli/assets/mcps/` e regenerar via bootstrap; mudar
  `catalog.json`; ajustar config/index preservando `mcp.servers`.
- Incompatível/perigoso: editar `managed.json`/`state/*.json` à mão (o bootstrap sobrescreve);
  trocar protocolo sem manter o caminho legado (`initialize`/`2024-11-05`) — quebra pool e abre um
  processo por diretório; apontar `command` para caminho absoluto de máquina no código versionado.
- Reinstalação limpa (Debootstrap) recria runtime; só as customizações do backup precisam ser
  reaplicadas. Não copie `node_modules`, bancos ou logs antigos por cima de uma instalação nova.

## 10. Registro desta documentação

| Arquivo | Ação |
|---|---|
| `docs/MCP-BACKUP-ROLLBACK.md` | criado (este runbook operacional) |
| `docs/INDEX.md` | linha de índice adicionada |
| `docs/MCP-SISTEMA.md` | seção de backup/rollback + link |
| `docs/CONFIG-MAP.md` | resumo MCP + link |

Nenhuma alteração de runtime, MCP, plugin ou agente foi feita por esta documentação; nenhum backup
foi executado (o Debootstrap reprovisiona a máquina). O ponto de restauração, quando necessário, sai
do procedimento §6.

## 11. Referências

- `docs/MCP.md` — onde está no código, config e troubleshooting.
- `docs/MCP-SISTEMA.md` — catálogo, bootstrap, tipos e como adicionar MCP.
- `docs/MCP-INTELLIGENCE-ENGINE.md` — descoberta progressiva, registry e sessões.
- `docs/CONFIG-MAP.md` — paths reais de config/dados e regras.
- `AGENTS.md` — regras de execução, build e documentação do fork.
