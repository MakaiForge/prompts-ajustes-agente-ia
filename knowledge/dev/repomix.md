# Repomix — Contexto de Repositório

## O que é
- Repo: https://github.com/yamadashy/repomix (MIT).
- Empacota repositório em arquivo único para LLM (XML/MD/plain), conta tokens, filtra por include/exclude, compressão Tree-sitter, remoto GitHub, MCP server.

## Uso (verificar CLI real)
- `npx repomix` / `repomix --include "src/**" --ignore "**/*.test.*"`
- Saída com contagem de tokens; útil para contexto de projeto grande.

## Integração Makai
- **Nativo leve**: ferramenta `dev.pack_repository`/`dev.count_tokens` pode usar repomix CLI quando disponível, ou fallback local (walk+filter+concat+estimativa tokens).
- **MCP**: repomix tem modo MCP; pode ser registrado como MCP opcional.
- Segurança: respeitar .gitignore, excluir segredos (`.env`, keys), não enviar sem necessidade.
