# Bugs conhecidos do upstream (OpenCode) que afetam o Makai

Sintoma comum: **ferramenta não responde / sessão sem output**. Não é específico do fork.

## Casos rastreados

- [#35511](https://github.com/anomalyco/opencode/issues/35511) (fechado) —
  shell tool retorna `(no output)` com exit 0 mesmo com `workdir` válido.
  Causa apontada: race de coleta de output em `packages/core/src/shell.ts`
  (o processo sai antes do leitor drenar stdout/stderr).
- [#50814](https://github.com/anomalyco/opencode/issues/50814) (aberto) —
  após compactação, o modelo emite tool calls como texto literal; as tools nunca rodam
  e a sessão parece não produzir saída.
- [#57373](https://github.com/anomalyco/opencode/issues/57373) —
  tool part com `state.status: "error"` gera `tool_use` órfão e trava a sessão.
- [#17516](https://github.com/anomalyco/opencode/issues/17516) —
  `opencode run` pendura depois das tool calls; o processo não termina.
- [#62923](https://github.com/anomalyco/opencode/issues/62923) —
  code mode: `execute` retorna `null` para todo código, inclusive erros lançados.

## Mitigações no fork

1. **Fallback de ferramenta**: `script/tool-fallback.ts` (shell → read → websearch, sem repetir).
2. **Regra no AGENTS.md §7**: não repetir chamada idêntica; 3 falhas → parar e reportar.
3. **Retry/timeout**: `maxRetries` e `toolMs` (timeout por tool) nas configurações do provider.
   Cuidado com retry de tools não idempotentes (ex.: MCP de escrita pode executar 2–3x).
4. **Não confiar em output vazio**: tratar `(no output)` como possível falha, não sucesso.

## Correção na raiz (pendente)

Revisar o race em `packages/core/src/shell.ts` (equivalente ao do #35511): garantir que o
leitor de stdout/stderr drene antes de resolver o exit code. Requer reprodução + teste.
