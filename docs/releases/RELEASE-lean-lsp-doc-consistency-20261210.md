# Release note — consistência lean-lsp-mcp / docs / assets (2026-12-10)

## Resumo
Correção de inconsistências entre documentação e assets distribuídos para o MCP Lean (`lean-lsp-mcp`) e guia de nomes de ferramentas.

## O que foi corrigido
- `packages/cli/assets/opencode-defaults/mcp-index.json`: adicionada entrada `lean-lsp` (uvx lean-lsp-mcp, opcional, `always_on:false`, tags lean/proof/lsp).
- `packages/cli/assets/opencode-defaults/opencode.jsonc`: adicionado server MCP `lean-lsp` (`type: local`, `command: ["uvx","lean-lsp-mcp"]`, `enabled:false`), consistente com o runtime.
- `docs/PENDENCIAS-LEAN-AUDITOR.md`: item lean-lsp atualizado para refletir registro real (defaults distribuídos + runtime makai.jsonc); nota que não há dir local em `assets/mcps/` (MCP externo via uvx).
- `AGENTS.md` (raiz): "catalog + 3 mcp-index" corrigido para `opencode-defaults/mcp-index.json` (+ opencode.jsonc quando houver server MCP) + knowledge.
- `packages/cli/assets/unrestricted/knowledge/protocols/tool-usage.md` (+ espelho runtime): adicionada seção "Nomes corretos de ferramentas" (usar `shell`/`execute`, não `bash`; não emitir pseudo-XML; não repetir chamada idêntica).

## O que NÃO foi rebaixado (evidência)
- `audit.scan_repo`, `audit.grep_evidence`, `audit.knowledge_consistency`, `audit.make_report` permanecem `[x]` no doc: existem no código (`packages/core/src/tool/plugin/audit.ts`) e são referenciados por comandos/agentes.

## Causa raiz
- Registro do lean-lsp existia no runtime `runtime/config/makai_coder/makai.jsonc`, mas faltava nos defaults distribuídos (`opencode-defaults/mcp-index.json` e `opencode-defaults/opencode.jsonc`), causando inconsistência doc/assets/build.
- AGENTS.md mencionava "3 mcp-index" inexistentes.

## Validação
- `rg -n "lean-lsp" packages/cli/assets/opencode-defaults/mcp-index.json packages/cli/assets/opencode-defaults/opencode.jsonc` => entradas presentes.
- `rg -n "3 mcp-index|catalog \+ 3" AGENTS.md` => sem ocorrência.
- `rg -n "NÃO use \`bash\`|nomes corretos" .../tool-usage.md` => presente (assets + runtime).
- Build oficial linux-x64 disparado (`packages/cli/script/build.ts --skip-install`); confirmar dist após conclusão.

## Limitações / riscos
- lean-lsp é MCP externo via `uvx` (não há pacote local em `assets/mcps/`); requer `uvx` + Lean instalados no ambiente do usuário.
- Timeout global de MCP já é 120000ms; não foi adicionado timeout per-server 30s no defaults (o formato defaults é mínimo e 30s é curto para primeiro `lake serve`). Runtime mantém 120000ms.
- Conexão/execução real do lean-lsp não validada aqui (depende de uvx+lean no host).
