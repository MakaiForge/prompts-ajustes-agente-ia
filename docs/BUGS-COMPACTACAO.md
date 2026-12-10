# Bugs de compactação de contexto — diagnóstico e correções

Data: 2026-12-07
Arquivo corrigido: `packages/core/src/session/compaction.ts`

## Sintoma

Um chat ficava preso em "compactando contexto" por mais de 10 minutos, sem terminar nem falhar.
No banco (`~/.local/share/makai/makai-local.db`) a última mensagem da sessão era uma compactação:

```json
{"time":{"created":1796621053538},"status":"running","reason":"auto","summary":""}
```

E antes dela havia várias compactações automáticas com `"status":"failed"`,
`"error":{"type":"compaction.interrupted"}`, e eventos `idle` com `"outcome":"interrupted"`.

## Causa 1 — espera sem deadline

`SessionCompaction` grava o estado `running` (evento `Compaction.Started`) antes de qualquer espera.
Ao usar um resumo de background já pronto, `usePrecomputed` fazia:

```ts
const exit = yield* Fiber.await(held.fiber).pipe(Effect.onInterrupt(() => Fiber.interrupt(held.fiber)))
```

Sem timeout. Se o provider travasse ou o stream nunca terminasse, a compactação esperava para sempre
(os timeouts do provider são de 5 min por cabeçalho e 15 min por trecho, e há retries).

## Causa 2 — estado `running` órfão

O fechamento do `running` só acontecia via `Effect.onInterrupt`, que roda numa interrupção limpa.
Se o fiber morresse por defeito (defect) ou o processo fosse morto (SIGKILL), nenhum handler rodava
e a mensagem ficava `running` no banco para sempre — ninguém mais ia fechá-la.

## Correções aplicadas

1. **Deadline na espera do resumo de background** (`usePrecomputed`):

```ts
const awaited = yield* Fiber.await(held.fiber).pipe(
  Effect.timeoutOption(COMPACTION_DEADLINE),
  Effect.onInterrupt(() => Fiber.interrupt(held.fiber)),
)
if (Option.isNone(awaited)) {
  yield* Fiber.interrupt(held.fiber)
  yield* Effect.logWarning("background compaction timed out", { ... })
  return undefined
}
```

com `const COMPACTION_DEADLINE = "20 minutes"`. No timeout a compactação cai no caminho normal
(resumo do zero) em vez de ficar presa.

2. **Fechar o `running` também em defeito/kill tratável** (`Service.of({ compact })`):
um `Effect.onExit` publica `Compaction.Failed` para qualquer falha que não seja interrupção pura
(`!Exit.isFailure(exit) || Cause.hasInterruptsOnly(exit.cause)`), sem duplicar o que o
`onInterrupt` já publicou.

## Verificação

- `bunx tsc -p packages/core/tsconfig.json --noEmit` → sem erros.
- `bun test test/session-compaction.test.ts` → 53 pass, 0 fail.
- `bun test test/session-native-compaction.test.ts test/session-compaction-transport.test.ts` → 8 pass, 0 fail.

## Destravamento manual do chat

Com backup do banco, a mensagem presa foi marcada como falha:

```sh
cp makai-local.db makai-local.db.bak-$(date +%Y%m%d-%H%M%S)
sqlite3 makai-local.db "UPDATE session_message
  SET data=json_set(data,'\$.status','failed','\$.error.type','compaction.interrupted',
    '\$.error.message','Compaction was interrupted (reconciled)')
  WHERE rowid=242 AND json_extract(data,'\$.status')='running';"
```

## Pendência conhecida

Um **SIGKILL** (ou crash) durante a compactação ainda pode deixar o `running` órfão, porque nenhum
handler roda. O lugar para reconciliar isso no boot é
`packages/core/src/session/execution/restart.ts`, que já recupera claims de execução órfãos
(`listSuspended`, `countResume`, `releaseOrphanedChildClaims`). Ainda não implementado.

## Modo dev vs. binário

As correções estão em `packages/core`, o pacote que o binário `makai` também compila
(`packages/cli/script/build.ts`). Rodar em dev (`abrir-makai.sh`) não muda o código que é
distribuído: o comportamento corrigido persiste no binário. O que muda no modo dev é só o
servidor isolado e a porta (3084 em dev; 49374 no instalado).

## Sobre pastas por sessão

O banco guarda tudo: `~/.local/share/makai/makai.db` / `makai-local.db`
(tabelas `session_v2`, `session_message`, `session_inbox`). Uma pasta oculta por chat com JSON
por mensagem duplicaria esse banco e quebraria buscas (FTS) e transações. Se o objetivo é só separar
por área de trabalho, o caminho certo é o `workspace_id`/`project_id` já existente no banco, não
uma pasta por sessão.

## Memory anchor — contexto persistente nativo (2026-12-09)

Além do deadline, a compactação agora persiste um `memory-anchor` determinístico em
`metadata.memory_anchor` (regras, decisões, todos, arquivos, tools, erros, ponteiros) e o injeta no
contexto do LLM via `to-llm-message` logo depois do resumo. O `summary` do modelo **não** é mutado;
as mensagens originais seguem como fonte de verdade. Guia completo e verificável:
`runtime/config/makai_coder/knowledge/makai/memory-anchor.md` (indexado no `INDEX.md`).

Arquivos:

- `packages/core/src/session/memory/manifest.ts` — tipos + `extract`/`merge`/`render`.
- `packages/core/src/session/compaction.ts` — extrai e persiste o anchor após cada compaction.
- `packages/core/src/session/runner/to-llm-message.ts` — injeta `<memory-anchor>` no checkpoint.

## Correções de ferramentas/ambiente desta entrega

- **Saída de shell resumida por engano** — um comando curto que imprimia a palavra "error" era
  trocado pelo resumo de build. `packages/util/src/build-progress.ts` ganhou `looksLikeBuildLog`
  (só marcadores stage/step/exit ou log longo optam pelo resumo) e `packages/core/src/shell/result.ts`
  passou a usá-lo antes de `summarizeBuildLog`.
- **`os.homedir()` ignorando `HOME` no Bun 1.4.5** — `packages/core/test/preload.ts` agora
  sobrescreve `os.homedir` para a home isolada do teste (Bun lê `passwd` no boot e não relê o `HOME`).
- **Timeouts apertados em testes pesados** — `video-generation` (reinício duplo de grafo + `eventually`
  de 10s) e `PluginSupervisor` (ativação fria com os ~35 tools extras do fork) ganharam
  `timeout`/`setDefaultTimeout(30_000)`.

Verificação (alvo desta entrega):

```bash
cd packages/core && bun check --no-script -b          # 0 erros (1.194 arquivos)
cd packages/core && bun test test/session-memory.test.ts test/session-compaction.test.ts \
  test/session-native-compaction.test.ts test/session-compaction-transport.test.ts \
  test/config/compaction.test.ts test/session-runner.test.ts test/session-shell.test.ts \
  test/preload.test.ts test/tool-shell.test.ts test/machine-path.test.ts
cd packages/util && bun test src/build-progress.test.ts
```

### Prova real do anchor (sem build)

Ferramenta reprodutível (valida manifest, prova extração e prova a injeção no contexto):

```bash
cd packages/core
bun script/memory-anchor-verify.ts selftest   # extrai regra/erro/arquivo/progresso + acumula
bun script/memory-anchor-verify.ts e2e        # <memory-anchor> depois do <summary>, v=2 ignorado
bun script/memory-anchor-verify.ts verify /tmp/makai/anchor-sample.json
```

Saídas reais (2026-12-09): `PASS selftest`, `PASS e2e`, `PASS verify`. Doc com as saídas completas:
`knowledge/makai/memory-anchor-verify.md`. O mesmo verificador é executável pelo knowledge via
`knowledge/makai/tools/run-anchor-verify.ts` (localiza a raiz do repo via `$MAKAI_REPO`, subindo de
`import.meta.dir` ou do cwd, e delega).

Anchor inválido (`v!=1`, `updatedAt` não numérico, campo faltando) agora reporta `FAIL` com o motivo
e sai `1` em vez de crashar dentro de `render` (`RangeError: Invalid Date` era o sintoma).

Suíte completa do core (sem build em paralelo): **8214 pass, 0 fail**, 8237 testes, 422 arquivos,
~428s. Typecheck core 0 erros (1.194 arquivos), util 0 erros (77).
