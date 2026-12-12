# BUG — "Todo update failed / No tool named todowrite" ao abrir chats

Data: 2026-12-12
Sessão de origem: `ses_d9ab4ac46ffe40DB5iEdhxBQsb` (título "Unclear question", DB `~/.local/share/makai/makai.db`)
Severidade: cosmética/UX com efeito colateral de loop de tool (o modelo insiste em chamar uma tool inexistente)

## Sintoma

Ao abrir/reabrir um chat aparece a linha:

```
⚙ Todo update failed
No tool named "todowrite" is currently available. Please use a tool from the available tool list.
```

O mesmo padrão já ocorreu com `webfetch` (`No tool named "webfetch" ...`), o que confirma que o
problema é de **tool ausente no conjunto exposto ao modelo**, não de renderização isolada.

## Causa raiz

1. Neste fork `todowrite` é uma tool **experimental opt-in**. Em
   `packages/schema/src/config/flag.ts`:

   ```ts
   export const optInOnly: ReadonlySet<Key> = new Set(["todo", "opencode_api"])
   ```

   e a resolução (`packages/core/src/flag/resolve.ts`) mantém flags `optInOnly` **off** em todos os
   canais, mesmo em build `local`/`dev`, a menos que venham de `OPENCODE_FLAGS=todo` ou de
   `"experimental": { "todo": true }` no config.

2. O plugin da tool só registra `todowrite` quando a flag está habilitada
   (`packages/core/src/tool/plugin/todo.ts:52`):

   ```ts
   const enabled = () => flags.resolve(loaded.entries).todo.enabled
   ...
   if (!enabled()) return
   editor.add({ name, ... })
   ```

3. O config default empacotado (`packages/cli/assets/opencode-defaults/opencode.jsonc`) **não**
   definia `experimental.todo`, então `todowrite` não entrava na lista de tools. O modelo, por
   conta própria (hábito de usar todo-list para tarefas com 3+ passos), chamava `todowrite` e o
   servidor respondia `No tool named "todowrite"`.

4. O TUI renderiza qualquer parte de tool com `state.status === "error"` como falha. Em
   `packages/session-ui/src/timeline/place.ts` a timeline "current" forçava mostrar falhas
   (`const shows = failed || ...`), então a chamada que falhou **ficou persistida** no SQLite e
   reaparecia como "Todo update failed" **toda vez que o chat era aberto de novo**. Isso explica o
   "acontece na abertura dos chats": não é uma chamada nova, é o replay da parte de tool com erro.

Evidência (parte persistida na DB):

```json
{"type":"tool","name":"todowrite","state":{"status":"error",
 "error":{"type":"tool.execution","message":"No tool named \"todowrite\" is currently available. Please use a tool from the available tool list."}}}
```

## Correção aplicada

1. `packages/cli/assets/opencode-defaults/opencode.jsonc`
   — habilita a flag pela via oficial (opt-in declarado), então `todowrite` passa a existir em toda
   instalação nova/rebuild:

   ```jsonc
   "experimental": {
     "todo": true
   },
   ```

2. `packages/session-ui/src/timeline/place.ts`
   — mantém `todowrite` oculto inclusive quando falha, alinhando a timeline "current" à "next"
   (que já fazia `fact.name !== "todowrite"`). Assim uma parte antiga com erro não vira alarme ao
   reabrir o chat:

   ```ts
   const shows =
     fact.tool === "todowrite" ? false : failed || (fact.tool === "question" ? settled : setting !== "hidden")
   ```

3. `packages/session-ui/src/timeline/place.test.ts`
   — teste de regressão: `todowrite` com `status: "error"` fica `hidden` em qualquer preset.

4. `script/preflight.ts`
   — guard de build: falha o preflight se o config default não tiver `experimental.todo=true`,
   impedindo regressão no empacotamento.

## Aplicação no ambiente atual (sem rebuild)

Para o app já instalado passar a ter a tool e a parar de mostrar o erro após reiniciar:

- `~/.config/makai/opencode.json` → adicionado `"experimental": { "todo": true }`
  (backup: `opencode.json.bak-todofix-<timestamp>`).
- `~/.local/share/makai/bootstrap-assets/*/opencode-defaults/opencode.jsonc` → mesma flag.
- Cópias geradas de build (`.cache/bootstrap-assets`, `dist/cli-linux-x64/assets`) e
  `runtime/config/makai_coder/opencode.jsonc` → mesma flag.

> Alternativa válida sem tocar config: subir o app com `OPENCODE_FLAGS=todo`.

## Verificação reproduzível

```bash
cd packages/session-ui && bun test src/timeline/place.test.ts
# 9 pass, 0 fail

cd <raiz do fork> && bun script/preflight.ts
# default config: experimental.todo=true
# OK (sem problemas criticos)
```

Depois de reiniciar o app, `todowrite` deve aparecer na lista de tools e novas chamadas devem
retornar `Todos updated: ...` em vez de `No tool named "todowrite"`. Chats antigos deixam de exibir
a linha "Todo update failed" porque a timeline oculta a falha de `todowrite`.

## Rollback

- Reverter `experimental.todo` no config ativo (ou remover) e restaurar o backup
  `~/.config/makai/opencode.json.bak-todofix-*`.
- `git revert` do commit do fork (`fix(todo): habilita todowrite e oculta falha persistida`).

## Arquivos alterados

- `packages/cli/assets/opencode-defaults/opencode.jsonc`
- `packages/session-ui/src/timeline/place.ts`
- `packages/session-ui/src/timeline/place.test.ts`
- `script/preflight.ts`
- `docs/BUGS-TODOWRITE-2026-12-12.md` (este documento)
