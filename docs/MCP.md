# MCP — Model Context Protocol

## Onde está no código

- **Core**: `packages/core/src/mcp/`
  - `client.ts`, `connection.ts`, `pool.ts`, `oauth.ts`, `stdio.ts`, `socket-client.ts`, `event-stream.ts`, `instructions.ts`, `lazy.ts`, `index.ts`
- **Bootstrap/gerenciamento**: `packages/cli/src/bootstrap.ts` (gera `state/mcp/managed.json` a partir do catálogo)
- **Catálogo**: `packages/cli/assets/mcp/catalog.json`
- **Diagnóstico CLI**: `packages/cli/src/commands/handlers/mcp/` (`status`, `logs`, `doctor`)

## Estado atual

- Runtime MCP cliente está no binário.
- O bootstrap gera config gerenciada de MCPs com paths portáteis (`<DATA_HOME>/mcps/<id>/...`) e marca `_managed.present/missing`.
- Nem todos os MCPs do catálogo têm binário/artefato real empacotado no repo. Os ausentes aparecem como `missing` no `makai mcp doctor`.

## Configuração

Cada servidor MCP precisa, em geral, de:
- identificador/nome
- tipo/transporte (stdio/http/sse conforme suporte)
- comando/URL/args/env/cwd quando aplicável
- auth/OAuth quando exigido

Arquivos relevantes:
- `packages/cli/assets/mcp/catalog.json` (catálogo)
- `<DATA_HOME>/state/mcp/managed.json` (gerado pelo bootstrap)
- `.opencode/mcp-index.json` e `.opencode/opencode.jsonc` (fontes/config do fork; podem conter entradas legadas — portabilizar)

## Comandos

```bash
makai mcp status
makai mcp logs
makai mcp doctor
```

## Troubleshooting

- **`missing` no doctor**: artefato não instalado em `<DATA_HOME>/mcps/<id>/bin/...` (ou path esperado).
- **Servidor não conecta**: validar comando/URL, permissões, dependências e rede.
- **OAuth falha**: conferir callback, credenciais e estado armazenado.
- **Ferramentas não aparecem**: checar status do servidor MCP, logs e handshake/capabilities.
- **Funciona local mas não em outro OS**: revisar paths absolutos, binários, env vars e diferenças de shell.

## Boas práticas

- Não hardcodar paths absolutos; usar `${MAKAICODE_DATA_DIR}`/paths gerenciados.
- Isolar servidores MCP por ambiente.
- Tratar MCP como dependência opcional: falha de um servidor não deve derrubar o app inteiro.
- Registrar estado/erro/log para diagnóstico.
