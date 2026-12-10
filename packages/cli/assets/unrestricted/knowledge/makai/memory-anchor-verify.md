# Memory Anchor — ferramenta de verificação (reprodutível)

Verificador do `<memory-anchor>` descrito em `memory-anchor.md`. Prova, sem build e sem modelo,
que o manifest é extraído corretamente e que é injetado no contexto LLM **depois do resumo**.

## Onde está
| Peça | Caminho | Papel |
|---|---|---|
| Implementação canônica | `packages/core/script/memory-anchor-verify.ts` | `selftest` / `e2e` / `verify` |
| Runner anexado ao knowledge | `knowledge/makai/tools/run-anchor-verify.ts` | Localiza a raiz do repo (`$MAKAI_REPO` → subindo de `import.meta.dir` → subindo do cwd) e executa o canônico |

> O canônico fica em `packages/core/script/` porque só ali os imports `@opencode/core/*` e
> `@opencode/schema/*` resolvem. O runner do knowledge apenas delega para ele.

## Uso
```bash
# pela raiz do repo, via runner do knowledge (qualquer cwd):
bun runtime/config/makai_coder/knowledge/makai/tools/run-anchor-verify.ts selftest
bun runtime/config/makai_coder/knowledge/makai/tools/run-anchor-verify.ts e2e
bun runtime/config/makai_coder/knowledge/makai/tools/run-anchor-verify.ts verify /tmp/makai/anchor-sample.json

# direto no pacote:
cd packages/core && bun script/memory-anchor-verify.ts e2e
```

> Rodando de **fora** da árvore do repo (ex.: a cópia em `~/.config/makai/knowledge`), defina
> `MAKAI_REPO=/caminho/do/repo` ou rode com o cwd dentro do repo. Caso contrário o runner aborta com
> `repo root not found`.

## O que cada comando prova
- **selftest** — `extract` lê regras (`never|must|não|nunca|sempre`), erros de tool
  (`state.error.message`), arquivos (`state.input.path`) e progresso; `merge` acumula entre
  chamadas; `render` emite as tags. Valida versão, campos e limites (rules 40, todos 60, files 80,
  tools 80, errors 60, pointers 120…).
- **e2e** — mensagens cruas → `extract` → `metadata.memory_anchor` de uma `SessionMessage.Compaction`
  → `toLLMMessages` → confere que `<memory-anchor>` aparece **depois** de `<summary>` dentro de
  `<conversation-checkpoint>`, que os fatos (goal, regra, erro, arquivo, todo) chegam ao contexto, e
  que âncora `v=2` é ignorada.
- **verify <json>** — valida um anchor persistido (aceita manifest cru, `{memory_anchor}` ou
  `{metadata:{memory_anchor}}`) e imprime o `render`.

## Saída real (2026-12-09)

`selftest`:
```
<memory-anchor>
session=ses_selftest updated=2026-12-09T20:15:13.512Z
rules (verbatim):
- Never stop. must verify before release.
files: /repo/a.ts, /repo/b.ts
errors:
- bash: boom
tools(recent): bash=error(boom); edit=completed
evidence-pointers: user:u1, tool:t1, tool:t2
note: index only; original messages are source of truth. verify tool availability before reuse.
</memory-anchor>

PASS selftest
```

`e2e` (trecho do contexto renderizado):
```
<conversation-checkpoint>
...
<summary>
Earlier work: implemented engine.
</summary>

<memory-anchor>
session=ses_e2e updated=2026-12-09T20:15:17.519Z
goal: Ship the fork
rules (verbatim):
- Never stop. must verify before release.
todos:
- [done] Run full test suite :: 8214 pass
next:
- build on operator order only
files: /repo/a.ts, /repo/b.ts
errors:
- bash: boom
tools(recent): bash=error(boom); edit=completed
evidence-pointers: user:u1, tool:t1, tool:t2
note: index only; original messages are source of truth. verify tool availability before reuse.
</memory-anchor>
</conversation-checkpoint>

PASS e2e
```

`verify /tmp/makai/anchor-sample.json` (formato persistido `{metadata:{memory_anchor}}`):
```
<memory-anchor>
session=ses_persisted updated=2026-12-09T20:15:23.757Z
goal: Document memory anchor
rules (verbatim):
- Never build without an order.
files: /repo/x.ts
errors:
- bash: ENOENT
tools(recent): bash=error(ENOENT)
evidence-pointers: user:u1, tool:t1
note: index only; original messages are source of truth. verify tool availability before reuse.
</memory-anchor>

PASS verify
```

`verify` de anchor **inválido** (ex.: `{"v":2}` ou `updatedAt` não numérico) — reporta `FAIL` com o
motivo e sai `1`, sem crashar em `render`:
```
invalid anchor: /tmp/makai/anchor-bad-version.json

FAIL: v must be 1 (got 2); updatedAt must be a number; ...; render threw: Invalid Date
```

## Notas
- Não depende de modelo, rede nem binário compilado: apenas `bun` sobre a fonte em `packages/core/src`.
- Não gera build nem toca em `packages/cli/dist`.
