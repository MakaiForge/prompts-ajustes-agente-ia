# Ferramenta não responde / sem resultado (tool sem resposta)

Data: 2026-12-07
Escopo: classes de falha em que uma chamada de ferramenta (shell, read, MCP, execute) não entrega
resultado à IA, retorna vazio invertido como sucesso, ou trava a sessão.

## Sintomas observados

1. Chamada de ferramenta retorna sem resultado, ou `(no output)` com exit 0, mesmo com comando e
   `workdir` válidos.
2. Sessão parece travar depois de tool calls (sem output, processo pendurado).
3. Após compactação, a IA emite tool calls como TEXTO literal; as tools nunca rodam.
4. `execute` (code mode) retorna `null` para todo código, inclusive quando deveria lançar erro.
5. A IA não recebe o resultado da tool e às vezes segue como se tivesse recebido.

## Como a ferramenta realmente funciona (fluxo real no fork)

- Execução: `packages/core/src/shell.ts` roda o comando, captura stdout/stderr em arquivo e expõe
  status `running | exited | timeout | killed` (`packages/schema/src/shell.ts`). Há timeout próprio
  do comando e o resultado é montado em `packages/core/src/shell/result.ts` (inclusive o literal
  `(no output)` quando o capture está vazio).
- Resultado para a IA: `packages/core/src/session/runner/step.ts`. Quando faltam resultados, usa
  `RESULT_MISSING = { type: "tool.result-missing", message: "Provider did not return a tool result" }`
  e chama `publisher.failUnsettledTools(RESULT_MISSING, "hosted")` e `failAssistant`.
- Publicação: `packages/core/src/session/runner/publish-llm-event.ts` implementa
  `failUnsettledTools(error, scope)` → `failTools(error, scope)`.
- Retry: `packages/core/src/session/runner/retry.ts` traz retry do MODEL CALL (política, backoff,
  evento `RetryScheduled`) — NÃO retry/fallback da ferramenta em si.
- Conversão para o LLM: `packages/core/src/session/runner/to-llm-message.ts`.

## Causa raiz (o que é bug do runtime vs. o que é design)

Bug do runtime (upstream OpenCode, herdado):
- Race de coleta de saída no shell: o processo pode terminar antes do leitor drenar stdout/stderr
  (issue upstream #35511; equivalente em `packages/core/src/shell.ts`).
- Tool calls emitidas como texto literal após compactação (upstream #50814).
- Tool part com `state.status: "error"` gera `tool_use` órfão e trava a sessão (upstream #57373).
- `execute` retornando `null` (upstream #62923); `run` pendurando após tool calls (#17516/#26220).

Lacuna de design (do agente, não do runtime):
- Não existe política de TIMEOUT + FALLBACK entre ferramentas quando uma não responde. Há timeout do
  comando e retry do model call, mas nada que diga "essa tool não respondeu em N s, tente uma
  equivalente (idempotente) e reporte qual falhou".
- Não há orquestração de idempotência: um timeout não cancela o processo; repetir/ trocar de tool
  numa ação de escrita pode duplicar o efeito.

## Comparação com o openbot (CopilotKit) — referência

No openbot (v1.2.12, commit 925fec7) o tratamento de "não rodou" é explícito e por caso
(`shared/approval-outcomes.ts`): `DECLINED_BY_PERSON`, `ALREADY_WAITING` (não reabre request
idêntica), `OUTCOME_UNKNOWN` ("começou mas não se sabe se terminou; NÃO repete, checa antes"),
`NOT_RUN_UNANSWERED`, `notCarriedOut(reason)`. `shared/tool-steps.ts` roda ações em ordem e para no
primeiro erro. Conclusão: o openbot NÃO faz fallback cego entre tools; ele garante idempotência e
diagnóstico estruturado. Isso é a parte que falta aqui.

## Mitigação implementada

- `script/tool-fallback.ts`: `comFallback([...])` com `timeoutMs` por tentativa, `idempotente`,
  cadeia shell → read → websearch, e retorno `talvezExecutou` quando uma tool não-idempotente
  estoura o timeout (pode ter rodado).
- `AGENTS.md` §7: regra de operação (não repetir chamada idêntica; 3 falhas → parar e reportar).
- `knowledge/errors/tool-not-responding.md`: guia de diagnóstico.

## Corrigido / Implementado / Pendente

- [x] Documentado (este arquivo).
- [x] Helper de fallback com timeout e sinalização de idempotência (`script/tool-fallback.ts`).
- [x] Regra no AGENTS.md §7 e knowledge (`protocols/tool-usage.md`, `errors/tool-not-responding.md`).
- [x] Timeout por tipo de tool no executor real: `packages/core/src/tool.ts` (`TOOL_TIMEOUT_MS`,
      `IDEMPOTENT_TOOLS`, `Effect.timeoutOption`). Verificação: tsc limpo; teste do padrão
      timeoutOption 2 pass / 0 fail.
- [ ] Fallback AUTOMÁTICO entre tools distintas no loop (hoje: timeout gera erro claro + sinal de
      idempotência; a troca de tool é decisão do agente).
- [x] Race de saída do shell: NÃO se reproduz nesta versão. O código já usa o latch `outputDone` e só
      publica o status terminal depois da drenagem; os 10 testes de `session-shell.test.ts` (saída
      completa antes do exit) passam. Mantido como coberto por teste em vez de "corrigido".
- [x] Retry automático de tool idempotente após timeout (uma vez) em `packages/core/src/tool.ts`.
      Verificação: tsc limpo; suíte core de shell/tools 15 pass / 0 fail.
- [ ] Fallback para uma tool DIFERENTE no mesmo id: exige substituir o resultado antes de assentar
      a tool call (contrato do provider); a troca de tool hoje é decisão do modelo.
- [ ] Testes de regressão para os casos 2, 3 e 4.

## Referências

- `docs/KNOWN-UPSTREAM-ISSUES.md`
- upstream: https://github.com/anomalyco/opencode/issues/35511
- https://github.com/anomalyco/opencode/issues/50814
- https://github.com/anomalyco/opencode/issues/57373
- https://github.com/anomalyco/opencode/issues/62923
- openbot: https://github.com/CopilotKit/openbot