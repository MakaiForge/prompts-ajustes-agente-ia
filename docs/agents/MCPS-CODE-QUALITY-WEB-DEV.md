# MCPs de code-quality e web-dev (pack)

Dois MCPs embutidos no fork para preencher as lacunas de "correcao de codigo" e
"web dev". Ambos sao pacotes Node vendorizados em `packages/cli/assets/mcps/<id>/node_modules`
(copiados para `<MAKAICODE_DATA_DIR>/mcps/<id>` no primeiro boot), iniciados por
`bin/<id>-mcp` com um `bin/node` portavel (acha o node do sistema ou `MAKAICODE_NODE`).

## code-quality (ESLint MCP)
- Pacote: `@eslint/mcp` 0.3.17 (https://eslint.org/docs/latest/use/mcp).
- Entrypoint: `node_modules/@eslint/mcp/src/mcp-cli.js`.
- Tool exposta: `lint-files` (recebe caminhos absolutos, retorna violacoes de regra).
- Uso: deixar o agente rodar o lint e corrigir o que ele aponta. Nao substitui `tsc`.
- Requisito: Node >= 20.19 / 22.13 / 24.

## web-dev (Lighthouse MCP)
- Pacote: `lighthouse-mcp` 0.1.23 (https://github.com/danielsogl/lighthouse-mcp-server).
- Entrypoint: `node_modules/lighthouse-mcp/build/index.js`.
- Tools expostas: `run_audit` (performance, accessibility, best-practices, seo) e `get_performance_score`.
- Uso: auditar uma URL de site antes/depois de mexer no frontend.
- Requisito: Node >= 22.19 e Chrome/Chromium instalado (Lighthouse abre o Chrome).

## Registro (onde aparece)
- `packages/cli/assets/manifest.json`: componentes `code-quality` e `web-dev` (`kind: mcp-bundle`).
- `packages/cli/assets/mcp/catalog.json`: entradas do catalogo.
- `packages/cli/assets/opencode-defaults/mcp-index.json`: descricao e tags.
- `packages/cli/assets/inventory.json`: inventario de distribuicao.
- `packages/cli/src/bootstrap.ts`: `managedBins` gera o servidor em `managed.json` com caminho simbolico
  (`{env:MAKAICODE_DATA_DIR}/mcps/<id>/bin/<id>-mcp`), nunca um caminho absoluto da maquina que gerou.

## Verificacao real (o que foi testado)
- Handshake MCP (initialize + tools/list) dos dois wrappers: OK (ESLint 0.3.17, lighthouse-mcp 0.1.23).
- JSON do manifesto/catalogo/indice/inventario: valido.
- `bun script/preflight.ts`: OK.
- `tsc` do pacote cli: EXIT 0.

## Limite honesto
- Lighthouse precisa de Chrome no sistema; sem ele `run_audit` falha com erro claro.
- ESLint usa a config do projeto que esta sendo lindo (eslint.config.*); sem config ele reclama.
- Os dois sao Node: o binario Makai nao embute o Node, so o wrapper `bin/node` que procura no PATH.
