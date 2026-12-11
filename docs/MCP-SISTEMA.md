# Sistema MCP — Makai

## Objetivo

Ter catálogo e fluxo padrão para adicionar/empacotar/atualizar MCPs no fork, com paths portáteis e diagnóstico.

## Estado atual

- **Runtime MCP cliente**: `packages/core/src/mcp/` (no binário).
- **Catálogo**: `packages/cli/assets/mcp/catalog.json`.
- **Bootstrap**: `packages/cli/src/bootstrap.ts` gera `<DATA_HOME>/state/mcp/managed.json`.
- **Manifesto**: `packages/cli/assets/manifest.json`.
- **Build**: embute assets por plataforma e copia `assets/` para `dist/<target>/assets`.
- **Doctor**: `makai mcp doctor` reporta `managed present/missing` por MCP catalogado.

## Limitação atual

O catálogo lista os MCPs do fork, mas **não há binário/artefato real empacotado** para todos. IDs normalmente `missing` até instalação real:
`fork-tools, makaicode-tools, electron-tools, system-tools, traducao, web-tools, computer, rea, gdb, linux, makai-forger-system, makai-forger-proton, makai-forger-download, forge-tools, wine-tools, ghidra`.

## Como adicionar um MCP ao catálogo

1. Adicionar entrada em `packages/cli/assets/mcp/catalog.json`:
   - `id`, `name`, `description`, `type`, `default_enabled`, `homepage`, `platforms`.
2. Se for MCP gerenciado com binário:
   - colocar artefato em `packages/cli/assets/<id>/<platform>/...` ou definir download verificável
   - declarar em `packages/cli/assets/manifest.json`
3. Se for MCP externo stdio/http:
   - fornecer template de config e documentação; não embutir segredo.
4. Adicionar smoke/doctor e doc.

## Tipos

- `managed-stdio`: binário/script empacotado, iniciado pelo Makai.
- `managed-http`: serviço local (ex.: opencode2api) com lifecycle gerenciado.
- `external-stdio`: comando instalado pelo usuário.
- `external-http/sse`: endpoint remoto configurado pelo usuário.

## Como adicionar mais MCPs (guia prático)

### 1. Escolha o tipo
- **Novo MCP do fork (stdio, empacotado)**: criar em `packages/cli/assets/mcps/<id>/<id>-mcp.ts`.
- **Externo (usuário instala)**: declarar no `.opencode/opencode.jsonc` com `command` absoluto ou `hex` do PATH.
- **HTTP local/remoto**: `"type": "remote"` + `url` (+ OAuth se exigir).

### 2. Prefira o SDK oficial ao JSON-RPC à mão
O SDK (`@modelcontextprotocol/server`) já negocia o protocolo moderno e é o caminho recomendado:

```ts
import { McpServer } from "@modelcontextprotocol/server"
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio"

const server = new McpServer({ name: "meu-mcp", version: "1.0.0" })
server.registerTool("minha_tool", { description: "..." }, async (input) => ({ content: [{ type: "text", text: JSON.stringify(input) }] }))
await StdioServerTransport.start(server)
```

Referência mínima funcionando: `packages/core/test/fixture/mcp-modern.ts`.

### 3. Por que o protocolo importa (pool)
`packages/core/src/mcp/pool.ts` só **compartilha** uma conexão entre diretórios/sessões quando o servidor
negocia **`2026-07-28`**. Um servidor que responde só `2024-11-05` no `initialize` abre **um processo por
diretório** (foi a causa das duplicatas de MCP, ver `docs/OTIMIZACOES.md` item 13).

Se o MCP for hand-rolled (sem SDK), implemente:
- resposta ao probe `server/discover`: `{ supportedVersions: ["2026-07-28", ...], capabilities, ttlMs, cacheScope }`
- aceitar requisições modernas sem `initialize`, validando `_meta["io.modelcontextprotocol/protocolVersion"]`
- manter o caminho legado (`initialize` + `2024-11-05`) intacto

Exemplo real: `packages/cli/assets/mcps/system-tools/system-tools-mcp.ts`.

### 3.1 Falhas de conexão conhecidas (2026-12-11)

- `Module not found .../mcps/web-dev/bin/*-mcp.js`: launcher de extras clobberado pelo bootstrap;
  ver `docs/OTIMIZACOES.md` (2026-12-11). O bundle real vive em `mcps/extras/bin/`.
- `missing required resultType`: o servidor anuncia `2026-07-28` mas responde no formato legado.
  Incluir `resultType:"complete"` (e `ttlMs`/`cacheScope` em `tools/list`).
- `Received a response for an unknown message ID: notifications/initialized`: o servidor respondeu a
  uma notificação; ignorar métodos `notifications/*` (sem `id`).

### 4. Registrar no catálogo
1. `packages/cli/assets/mcp/catalog.json`: `id`, `name`, `description`, `type`, `default_enabled`, `platforms`.
2. `packages/cli/src/bootstrap.ts`: adicionar o par id → binário/script no catálogo de install (como
   `["system-tools", "system-tools-mcp", ...]`).
3. `.opencode/opencode.jsonc`: entrada em `mcp.servers` com `type: "local"`, `command`, `codemode`,
   `timeout`, `pool: true`, `disabled: false` (ou `true` para lazy).

### 5. Testar
- Manual: envie o probe `server/discover` via stdin, depois `tools/list`.
- Pool: adicione um teste em `packages/core/test/mcp.test.ts` (modelo: "shares one stdio connection
  between Locations") que prova 1 único spawn para 2 diretórios.
- `bun test packages/core/test/mcp.test.ts -t "shares one stdio connection"`

### 6. Documentar
- Atualizar este arquivo e `docs/MCP.md` (comando, env, paths, troubleshooting).
- Registrar correções em `docs/OTIMIZACOES.md` no formato sintoma/causa/correção/verificação.

## Backup, rastreabilidade e rollback (operador)

Antes de alterar MCP, ferramentas, agentes ou ativação contextual, o runbook pessoal desta máquina
está em `docs/MCP-BACKUP-ROLLBACK.md`. Ele cobre:

- mapa **fonte vs. gerado**: `catalog.json`/`mcps/**`/`bootstrap.ts` são fonte; `managed.json` e
  `state/*.json` são gerados e não devem ser editados à mão;
- o que preservar (fontes, configs, knowledge, `AGENTS.md`) e o que excluir (segredos, logs, caches,
  `node_modules`, bancos/WAL);
- hashes/manifesto, plano de rollback em 6 passos (identificar → parar só o afetado → restaurar
  caminhos → verificar perms/deps/integridade → confirmar MCPs → validar descoberta/execução) e
  teste em cópia isolada.

Regra: backup garante reversibilidade, não autoriza mudança destrutiva. Reinstalação limpa via
Debootstrap reprovisiona o runtime; o backup preserva customizações, não substitui o bootstrap.

## O que falta para “MCP pronto”

- Empacotar binários por OS/arch com checksum/assinatura/licença.
- Gerenciador de lifecycle (start/stop/health/logs/restart/backoff).
- UI/CLI para instalar, habilitar, desabilitar, atualizar.
- Isolamento de falhas.
- Atualização de catálogo/artefatos via canal de release.
- Testes E2E por plataforma com MCPs reais.

## MCPs extras (aleph, gsd)

O pacote original `extras` não existe em lugar nenhum (disco, lixeira, git history, npm). Os dois
MCPs foram **recriados do zero** no fork, com o SDK oficial `@modelcontextprotocol/server` (2.4.0):

| Peça | Onde |
|---|---|
| Fonte | `packages/cli/assets/extras/aleph/aleph-mcp.ts` e `packages/cli/assets/extras/gsd/gsd-mcp.ts` |
| Bundle | `packages/cli/assets/mcps/extras/bin/{aleph,gsd}-mcp.js` (SDK+zod embutidos, ~0,8 MB) |
| Launcher | `packages/cli/assets/mcps/extras/bin/{aleph,gsd}-mcp` (wrapper bash) |
| Componente | `extras` no `manifest.json`/`inventory.json` (`kind: mcp-bundle`) |
| Instalação | `installMcpBundle()` em `bootstrap.ts` → `<DATA>/mcps/extras/bin/` + wrapper em `<DATA>/scripts/local/mcp-bin/` |

### Ferramentas

**aleph** (contexto de projetos grandes; raízes em `MAKAI_ALEPH_ROOTS`, padrão o cwd):
`aleph_tree`, `aleph_search`, `aleph_read`, `aleph_write`, `aleph_context` (carrega trechos
relevantes com orçamento), `aleph_action` (shell com lista branca dentro das raízes).

**gsd** (planejamento por fases; projeto em `MAKAI_GSD_PROJECT` ou parâmetro):
`gsd_status`, `gsd_phase` (list/next/start/complete em `.planning/`), `gsd_state` (read/write/append
de arquivos de estado), `gsd_command` (whitelist `plan/execute/verify/status/roadmap/phase`;
dry-run sem `confirm: true`).

### Adicionar outro MCP extras

1. Crie `packages/cli/assets/extras/<id>/<id>-mcp.ts` usando `McpServer` + `serveStdio`.
2. Faça o bundle a partir de `packages/core` (tem as deps):
   `bun build <stage>/<id>-mcp.ts --target=bun --outfile=packages/cli/assets/mcps/extras/bin/<id>-mcp.js`
3. Adicione `<id>-mcp`/`<id>-mcp.js` ao `bins` do componente `extras` no manifest.
4. Inclua `<id>` na lista de wrappers do `installMcpBundle()` e a entrada no config.

### Verificação

Handshake real via stdio (initialize + notifications/initialized + tools/list) contra
`$MAKAICODE_DATA_DIR/scripts/local/mcp-bin/aleph-mcp.sh`.

Resultado testado em 2026-12-07: aleph lista 6 tools e gsd 4, tanto no data dir de teste quanto no real.
