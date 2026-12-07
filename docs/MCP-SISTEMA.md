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

## O que falta para “MCP pronto”

- Empacotar binários por OS/arch com checksum/assinatura/licença.
- Gerenciador de lifecycle (start/stop/health/logs/restart/backoff).
- UI/CLI para instalar, habilitar, desabilitar, atualizar.
- Isolamento de falhas.
- Atualização de catálogo/artefatos via canal de release.
- Testes E2E por plataforma com MCPs reais.
