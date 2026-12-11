# Agente para no meio do raciocínio / loop de tool-repair + erro 2API input/output

Data: 2026-12-11
Escopo: sessão `ses_d9c704e31ffezUWdscByJ8rxvN` (título "erros 2api é chat"), rodando modelos free
bancados via `opencode2api`. Sintoma relatado pelo usuário: "o agente para no meio do raciocínio" e
"não segue todas as ordens do prompt".

## Fonte da evidência
- DB: `~/.local/share/makai/makai-ui-audit-fixes.db` (a sessão **não** está em `opencode.db`).
- Log: `~/.local/share/makai/log/opencode.log` (linhas 16088, 16096, 16408–16410) e
  `~/.local/share/makai/opencode2api/opencode2api.out.log`.
- 504 mensagens / 1041 parts; 413 de 418 respostas em `flint-v1.1-free` (1 `glm-5.3-flash`,
  4 `subq-savant-1.4-free`). Idles: 23 `succeeded`, 1 `provider.quota`, 1 `provider.invalid-request`.

## Falhas observadas (na ordem)
1. **Quota** — `glm-5.3-flash` → HTTP 402 ("saldo OpenCode API vazio"); `Failed to drain Session`;
   fallback `No available fallback models for session`.
2. **provider.invalid-request** — `input/10/output: must be string; must be array; must match a schema
   in anyOf`. Payload de `tool_result.output` inválido no índice 10 do array de entrada.
3. **Loop de tool-repair** — 49 erros de ferramenta:
   - 40× `shell` chamado com `{"code": ...}` → `command: Missing key` (modelo confunde `shell`,
     que exige `command`, com `execute`, que exige `code`).
   - `tool-repair: "bash" reparado para "shell" 4x/5x/6x com o mesmo input. Pare de repetir`.
   - nomes de tool malformados: `bashcp_...`, `bashcp<tool_call>bash</arg_key>...` (vazamento de XML).
   - `skill` com `{"name": ...}` em vez de `{"id": ...}`.
4. **Texto repetido** — bloco do assistant idêntico 3× ("Vou investigar de fato agora...").
5. **Compactação** — 2 background compactions; uma falhou com `Compaction produced no summary`.
6. **Anomalia de runtime** — 508 de 508 tool parts têm `"executed": false`, apesar de
   `state.status: "completed"` (459) / `"error"` (49).

## Causa raiz
- **Modelo free com tool-calling fraco**: `flint-v1.1-free` confunde os contratos `shell`/`execute`,
  emite nomes de tool corrompidos e repete a mesma chamada após erro.
- **tool-repair não corrige**: ao receber `bash`→`shell`, só renomeia e avisa; não valida o argumento
  (`command`) nem encerra o step. O modelo ignora o aviso e repete → loop infinito de raciocínio.
- **2API / serialização**: o `tool_result.output` enviado ao upstream sai fora do schema esperado
  (`string | array | anyOf`) → 400 → turno abortado.
- **Runtime**: `executed: false` incoerente com `state.status: completed` pode fazer o runner
  reenviar o mesmo step, reforçando o loop.

## Correções
- **Config**: criar `~/.config/makai/AGENT-HIERARCHY.md` — a referência em `AGENTS.md:2` apontava para
  arquivo inexistente. (Feito.)
- **Runtime shell/tool-repair** (`packages/core/src/shell.ts`, publisher de tool): aceitar `code` como
  alias de `command` (ou schema explícito ensinando `command`); ao detectar repetição do **mesmo input**
  com `Missing key`, devolver erro instrutivo e **encerrar o step** em vez de re-disparar.
- **2API** (`opencode2api/internal/gateway/toolshape.go` e montagem de mensagens): normalizar
  `tool_result.output` para `string` ou array de blocos válidos antes de enviar ao upstream; validar
  o `output` de cada índice.
- **Compactação**: garantir summary não vazio (retry com template) e não substituir por vazio.
- **Flag `executed`**: marcar `true` quando `state.status` for terminal (`completed`/`error`); auditar
  a serialização da tool part.

## Como reproduzir / validar
1. Sessão com modelo free + tarefa que exige ferramenta; observar `opencode.log`.
2. No DB: tool parts com `executed: false`; tool errors `Missing key`.
3. Após correção: `bun test` no core, rebuild e repetir o cenário.

## Encaminhamento
- Relacionado: `BUGS-FERRAMENTAS.md`, `BUGS-COMPACTACAO.md`, `PENDENCIAS-2API-MULTICHAT.md`.
- A divergência entre este `AGENTS.md` (repo) e o `AGENTS.md` ativo em `~/.config/makai/` (371 linhas
  de diff) também deve ser reconciliada: a config ativa usa `[UNRESTRICTED-LAB]`+`[MAKAI-CORE]` e não
  deriva deste repo.
