# Makai Development Intelligence (integração real — fase 1)

Data: 2026-12-10
Status: **integrado no fork (MCP + catálogo + bootstrap + knowledge)**. UI dedicada "Makai Development Intelligence" (TUI/web) **não criada** (sem botões decorativos); exposição real via MCP `dev-intel` + CLI/MCP existentes.

## Auditoria (o que já existia / reutilizado)
- **MCPs/Tooling**: `packages/cli/assets/mcps/*` (gf-gfx, port-tools, code-quality, web-dev, fork-tools, makaicode-tools, gf-tools, etc.), padrão stdio JSON-RPC/Bun (`*-mcp.ts` + `server.json`).
- **Catálogo/registro**: `packages/cli/assets/mcp/catalog.json`, `packages/cli/assets/opencode-defaults/mcp-index.json`, `runtime/config/makai*/mcp-index.json`, `packages/cli/assets/manifest.json` (componentes bootstrap, kind `mcp-bundle`).
- **Bootstrap**: `packages/cli/src/bootstrap.ts` instala componentes/managed MCPs, gera `mcp/managed.json`, mescla em config; copia `assets/mcps` embutidos para data dir.
- **CLI MCP**: `packages/cli/src/commands/handlers/mcp/{list,status,add,auth,logout,doctor,...}` + `opencode2api`/bootstrap doctor.
- **Build**: `packages/cli/script/build.ts` empacota `assets/mcps` no bootstrap (com nota GF-GFX, `--skip-mcps`, assinatura/cache, hardlink). `bunfig.toml` ignora `**/assets/**` nos testes.
- **Conhecimento/roteamento**: `packages/cli/assets/unrestricted/knowledge/{selector,INDEX,protocols/mcp-contextual}.md` (+ runtime mirror).
- **Agentes/modelos**: infraestrutura de agentes/provedores já existe (OpenCode/Makai runtime); **não** foi criado gerenciador de modelos paralelo.

## Implementado (real, testado)

### MCP `dev-intel` (novo)
- Caminho: `packages/cli/assets/mcps/dev-intel/` (`dev-intel-mcp.ts`, `server.json`, `README.md`, `scripts/selftest.py`).
- Ferramentas (14): `dev_audit_project`, `dev_repo_map`, `dev_search_code`, `dev_search_symbols`, `dev_diagnostics`, `dev_fix_preview`, `dev_memory_put/get/list/search`, `dev_learning_record/list`, `dev_tool_registry`, `dev_tool_status`.
- Comportamento:
  - read-only sobre o projeto; escrita **somente** em `$MAKAICODE_DATA_DIR/dev-intel/` (memory/learning JSONL).
  - diagnósticos executam ferramentas locais disponíveis (rg/git/ruff/pyright/biome/eslint/tsc/semgrep) com timeout e reportam `missing|ok|issues` + saída (evidência); **não afirma correção sem reexecução**.
  - `dev_fix_preview` gera diff unificado e **não aplica**.
  - learning: `confirmed` só com `evidence`; sem evidência é rebaixado para `proposed` (`validated=false`).

### Registro/integração (fork)
- `packages/cli/assets/manifest.json`: componente `dev-intel` (`mcp-bundle`).
- `packages/cli/assets/mcp/catalog.json`: entrada `dev-intel`.
- índices MCP: `packages/cli/assets/opencode-defaults/mcp-index.json`, `runtime/config/makai/mcp-index.json`, `runtime/config/makai_coder/mcp-index.json`.
- `packages/cli/src/bootstrap.ts`: `dev-intel` nos `managedBins` (bin `dev-intel-mcp`, env `MAKAICODE_DATA_DIR/CONFIG_DIR`).
- knowledge: `protocols/mcp-contextual.md` + `selector.md` + `INDEX.md` (distribuído e runtime makai_coder) mapeiam `dev-intel`.
- `.gitignore`: whitelista source/docs de `packages/cli/assets/mcps/dev-intel/**` (ignora `__pycache__`).

## Testes executados (evidência)
- `bun build packages/cli/assets/mcps/dev-intel/dev-intel-mcp.ts --outfile=/tmp/makai/dev-intel-mcp.mjs --target=bun` => OK (20.81 KB).
- Smoke JSON-RPC (bun + MCP): `tools/list` = 14 tools; `dev_tool_status` ok (rg/python3 presentes); `dev_memory_put/get` ok; `dev_learning_record` confirmed+evidence => `confirmed/validated=true`; confirmed sem evidência => `proposed/validated=false`; `dev_fix_preview` retorna diff e `applied=false`; `dev_audit_project` executou.
- `python3 packages/cli/assets/mcps/dev-intel/scripts/selftest.py` => **SUMMARY fails=0** (6 PASS).
- `bunx tsc --noEmit -p packages/cli/tsconfig.json` => EXIT 0.

## Lacunas honestas (não fingidas / fases seguintes)
- **UI "Makai Development Intelligence"** (painéis Code Fixer/Repo Explorer/Memory/Learning/Agent Workspace/Tool Registry visual): não implementada (evitado botão decorativo). Uso real hoje: MCP + comandos MCP/bootstrap existentes.
- **Code Intelligence profundo**: sem indexação tree-sitter incremental/AST persistente, sem LSP/pyright server integrado, sem semgrep ruleset do projeto; diagnósticos rodam ferramentas locais quando instaladas.
- **Code Fixer auto-apply**: só preview de diff (seguro); não aplica/branch/testa automaticamente.
- **Repository Intelligence**: mapa/busca/símbolos por rg (real) — sem grafo de dependências completo/DB schema inspector/impact analyzer persistente.
- **Memory Engine avançado**: JSONL local por projeto/categoria (real, buscável) — sem embedding DB/versões/GC/dedup semântica.
- **Learning Agent**: registros com evidência/validação (real) — sem UI de revisão, sem métricas agregadas automáticas.
- **Multi-agent workspace dedicado**: agentes especializados não criados como novos perfis de runtime além do existente; reutiliza infra atual.
- **MCP Manager UI**: já existe CLI/mcp doctor/status; sem tela nova.
- **OpenTelemetry/difftastic/polylint**: não integrados (dependência/compatibilidade não avaliadas nesta fase).
- **build-node.ts**: não empacota `assets/mcps` como `build.ts` (gap pré-existente observado; não alterado para evitar regressão).

## Como usar
```bash
# listar/diagnosticar MCPs (inclui dev-intel quando instalado)
bun packages/cli/src/index.ts mcp status
bun packages/cli/src/index.ts mcp doctor

# selftest do MCP dev-intel
python3 packages/cli/assets/mcps/dev-intel/scripts/selftest.py

# smoke JSON-RPC manual (exemplo)
printf '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"t","version":"1"}}}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
' | MAKAICODE_DATA_DIR=/tmp/makai/devintel-data bun packages/cli/assets/mcps/dev-intel/dev-intel-mcp.ts
```

## Próximas fases recomendadas (incrementais, reais)
1. Comando CLI `makai dev audit|search|diag|memory` chamando o núcleo dev-intel (sem UI falsa).
2. Indexação incremental (rg/ctags/tree-sitter opcional) + cache por projeto.
3. Fix flow: preview -> aplicar via patch explícito -> re-run diagnostics/test -> registrar evidência.
4. UI TUI: painel read-only de status (registry/memory/learning) ligado a dados reais.
5. Alinhar `build-node.ts` com empacotamento `assets/mcps` (com teste).
