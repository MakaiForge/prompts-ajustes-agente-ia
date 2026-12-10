# Ferramenta não responde (tool sem resultado)

## Objetivo
Diagnosticar e contornar chamadas de ferramenta que retornam sem resultado, "(no output)" ou travam a sessão.

## Conceitos-chave
- `(no output)` com exit 0 NÃO significa sucesso: pode ser race de coleta de stdout/stderr.
- Após compactação, tool calls podem virar texto literal e nunca rodar.
- tool_use órfão (state.status "error") trava a sessão.
- Retry só é seguro em tools idempotentes; MCP de escrita pode executar 2-3x.

## Como funciona
1. Não repita a mesma chamada. Troque a ferramenta (shell → read → websearch) e mude parâmetros
   (workdir absoluto, comando mais simples).
2. Use `script/tool-fallback.ts` (`comFallback`) para encadear tentativas e registrar qual falhou.
3. Configure `maxRetries` e timeout por tool (`toolMs`) no provider.
4. 3 falhas no mesmo problema: pare, reporte o bloqueio, proponha abordagem diferente.
5. Nunca invente saída de ferramenta que não respondeu.

## Ideias reutilizáveis para MakaiCode
- `comFallback([...])` aceita resultado só se não-vazio (trata "(no output)", "", null, {}).
- Regra fixa em AGENTS.md §7 mantém o comportamento em toda sessão.
- Rastrear issues upstream: docs/KNOWN-UPSTREAM-ISSUES.md.

## O que NÃO se aplica
- Não corrige o race da raiz em packages/core/src/shell.ts (investigação separada).
- Retry cego em MCP não idempotente (risco de ação duplicada).
