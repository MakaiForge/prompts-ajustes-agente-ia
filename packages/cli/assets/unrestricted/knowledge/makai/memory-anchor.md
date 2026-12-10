# Memory Anchor — Motor de Contexto Persistente (nativo do fork)

## O que é
`memory-anchor` é um manifest **determinístico** que sobrevive ao *compaction* da sessão. Ele não
substitui o resumo: atua como índice de alta fidelidade (regras, decisões, todos, arquivos, tools,
erros, ponteiros). As **mensagens originais continuam sendo a fonte de verdade**; o anchor só evita
que detalhes desapareçam quando o resumo parafraseia ou resume demais.

## Arquivos (fonte canônica)
| Arquivo | Papel |
|---|---|
| `packages/core/src/session/memory/manifest.ts` | Tipos + `empty`/`merge`/`extract`/`render` |
| `packages/core/src/session/memory/index.ts` | Re-export do módulo |
| `packages/core/src/session/compaction.ts` | Extrai e persiste em `metadata.memory_anchor` |
| `packages/core/src/session/runner/to-llm-message.ts` | Injeta `<memory-anchor>` no `<conversation-checkpoint>` |
| `packages/core/test/session-memory.test.ts` | Testes unitários + injeção de contexto |

## Fluxo
1. Ao terminar a compaction, `publish(...)` roda a extração:
   - `user.text` → regras (linhas iniciadas por `never|do not|don't|não|nunca|sempre|must not|must`) e ponteiros.
   - `assistant.content[type=tool]` → tools, erros (`state.error.message`), arquivos (`state.input.path`) e ponteiros.
   - `assistant.content[type=text]` → progresso (`done|fixed|corrig|conclu|implemented|verific`).
2. `merge(prev, next)` deduplica e limita: rules/constraints 40, decisions/todos 60, files 80,
   tools 80, skills 60, errors 60, pointers 120. Todo `done` nunca regride; decisão `superseded`
   nunca reativa.
3. O resultado é persistido em `metadata.memory_anchor` (o schema aceita `Record<string, unknown>`),
   acumulando entre compactions via o `prev` vindo do próprio metadata.
4. `toLLMMessages` renderiza `<memory-anchor>…</memory-anchor>` e injeta **depois do resumo**, tanto no
   caminho de texto quanto após uma janela nativa.
5. `render(manifest, maxChars=4000)` trunca mantendo a tag de fechamento.

## Garantias
- O `summary` do modelo/hook **não é mutado** (contrato de compaction preservado; clientes e testes intactos).
- Anchor de versão desconhecida (`v !== 1`) é ignorado.
- Extração é heurística e envolta em `try/catch`: nunca derruba a compaction.
- IDs e timestamps tornam a saída não-determinística por design; asserções usam `toContain`/`stringContaining`.

## Verificação (reprodutível)
```bash
cd packages/core
bun check --no-script -b
bun test test/session-memory.test.ts
bun test test/session-compaction.test.ts test/session-native-compaction.test.ts \
  test/session-compaction-transport.test.ts test/config/compaction.test.ts
bun test test/leaked-tool-call.test.ts
```
Estado desta entrega: typecheck 0 erros (1.194 arquivos); 62 compaction + 7 memory + 6 leaked-tool-call
verdes; 303 testes relevantes (MCP, runner, compaction, memória) verdes.

## Armadilhas
- **Nunca** escreva `\b` em regex via heredoc cru: o byte pode virar `0x08` (backspace) e a regex
  deixa de casar silenciosamente. Verifique com `repr()` e varra caracteres de controle.
- **Não** mute `message.summary`: quebra testes de contrato e a exibição em clientes. A injeção é no
  contexto LLM (`to-llm-message`), não no texto do resumo.
- Se alterar o schema do metadata, suba a versão `v` e trate o caso antigo no `to-llm-message`.
